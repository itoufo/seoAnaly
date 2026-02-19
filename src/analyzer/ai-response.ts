import { HtmlParser } from '../scraper/parser';
import { AiResponseAnalysis, AiResponseQuery } from '../types';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const QUERY_MODEL = 'gpt-5.2'; // query generation
const ANSWER_MODEL = 'gpt-5.2'; // answering competitive questions

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Extract the brand/site name for mention detection.
 */
function extractBrandNames(parser: HtmlParser): string[] {
  const names: string[] = [];
  const domain = getDomain(parser.url);

  // Domain without TLD (e.g., "ginzanso" from "www.ginzanso.jp")
  const domainBase = domain.replace(/^www\./, '').split('.')[0];
  if (domainBase.length >= 2) names.push(domainBase);

  // H1 text
  const h1s = parser.getHeadings().filter((h) => h.level === 1);
  if (h1s.length > 0) {
    const h1 = h1s[0].text.trim();
    if (h1.length <= 30) names.push(h1);
  }

  // Title: short part before/after separator
  const title = parser.getTitle();
  if (title) {
    const beforeSep = title.match(/^(.+?)\s*[|\-–—]/);
    if (beforeSep && beforeSep[1].trim().length <= 20) {
      names.push(beforeSep[1].trim());
    }
  }

  return [...new Set(names)];
}

/**
 * Use OpenAI to generate competitive questions that a potential customer
 * would ask an AI assistant — where the client hopes their brand appears.
 */
async function generateCompetitiveQuestions(
  apiKey: string,
  parser: HtmlParser
): Promise<{ query: string; type: 'recognition' | 'topic' | 'reputation' }[]> {
  const title = parser.getTitle() || '';
  const desc = parser.getMetaDescription() || '';
  const h1s = parser.getHeadings().filter((h) => h.level === 1).map((h) => h.text);
  const h2s = parser.getHeadings().filter((h) => h.level === 2).map((h) => h.text).slice(0, 10);
  const domain = getDomain(parser.url);

  const siteContext = [
    `URL: ${parser.url}`,
    `ドメイン: ${domain}`,
    `title: ${title}`,
    `description: ${desc}`,
    `H1: ${h1s.join(', ')}`,
    `H2: ${h2s.join(', ')}`,
  ].join('\n');

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: QUERY_MODEL,
        messages: [
          {
            role: 'system',
            content: `あなたはSEOとAI検索最適化の専門家です。
与えられたサイト情報から、そのサイトの見込み客がAIアシスタント（ChatGPT等）に聞きそうな質問を生成してください。

重要なルール:
- ブランド名・サイト名・ドメイン名は質問に含めない（指名質問は無意味）
- 「〇〇でおすすめの△△を教えて」「〇〇に行くならどこがいい？」のような一般的な質問にする
- その回答の中にこのサイト/ブランドが自然に出てきてほしい質問を作る
- 質問の粒度を混ぜる:
  - 広い質問: 「山形でおすすめの温泉は？」
  - 中程度: 「銀山温泉で泊まるならどこがいい？」
  - 具体的: 「露天風呂が自慢の銀山温泉の宿は？」
- 自然な口語体の質問文にする
- 6個ちょうど出力する
- 1行に1つ、番号なし、余計な説明なし`,
          },
          {
            role: 'user',
            content: `以下のサイトの見込み客がAIに聞きそうな質問を6個生成してください:\n\n${siteContext}`,
          },
        ],
        max_completion_tokens: 300,
        temperature: 0.5,
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        choices: { message: { content: string } }[];
      };
      const text = data.choices[0]?.message?.content || '';
      const questions = text
        .split('\n')
        .map((line) => line.replace(/^[\d.)\-•\s]+/, '').trim())
        .filter((line) => line.length >= 5 && line.length <= 80);

      if (questions.length >= 3) {
        // Assign types based on position: broad=recognition, mid=topic, specific=reputation
        return questions.slice(0, 6).map((q, i) => ({
          query: q,
          type: i < 2 ? 'recognition' as const : i < 4 ? 'topic' as const : 'reputation' as const,
        }));
      }
    }
  } catch {
    // Fall through to fallback
  }

  // Fallback: basic generic questions
  return [
    { query: '日本でおすすめの温泉地を教えて', type: 'recognition' as const },
    { query: 'おすすめの旅館を教えてください', type: 'topic' as const },
    { query: '東北地方の人気温泉ランキングは？', type: 'reputation' as const },
  ];
}

async function callOpenAI(apiKey: string, userMessage: string): Promise<string> {
  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: ANSWER_MODEL,
      messages: [
        {
          role: 'system',
          content: 'あなたは旅行・グルメ・サービスなど幅広い知識を持つアシスタントです。ユーザーの質問に対して、具体的な施設名・サービス名を挙げて回答してください。',
        },
        { role: 'user', content: userMessage },
      ],
      max_completion_tokens: 500,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as {
    choices: { message: { content: string } }[];
  };
  return data.choices[0]?.message?.content || '';
}

/**
 * Check if the AI response mentions the brand/site.
 */
function checkMention(text: string, brandNames: string[]): boolean {
  const lower = text.toLowerCase();
  return brandNames.some((name) => lower.includes(name.toLowerCase()));
}

function analyzeResponse(
  text: string,
  brandNames: string[]
): { recognized: boolean; sentiment: AiResponseQuery['sentiment']; detailLevel: AiResponseQuery['detailLevel'] } {
  const mentioned = checkMention(text, brandNames);

  // Sentiment: how is the brand described if mentioned
  let sentiment: AiResponseQuery['sentiment'] = 'unknown';
  if (mentioned) {
    const lower = text.toLowerCase();
    const positivePatterns = ['人気', 'おすすめ', '評判', '魅力', '有名', '人気の', '素晴らしい', '美しい', '上質', '定番'];
    const negativePatterns = ['問題', '注意', '難点', '残念', '高い', '混雑'];

    const posCount = positivePatterns.filter((p) => lower.includes(p)).length;
    const negCount = negativePatterns.filter((p) => lower.includes(p)).length;

    if (posCount > negCount) sentiment = 'positive';
    else if (negCount > posCount) sentiment = 'negative';
    else sentiment = 'neutral';
  }

  // Detail level: how much detail about the brand
  let detailLevel: AiResponseQuery['detailLevel'] = 'none';
  if (mentioned) {
    // Count how many brand-related sentences there are
    const sentences = text.split(/[。.!\n]/).filter((s) =>
      brandNames.some((name) => s.toLowerCase().includes(name.toLowerCase()))
    );
    if (sentences.length >= 3) detailLevel = 'high';
    else if (sentences.length >= 2) detailLevel = 'medium';
    else detailLevel = 'low';
  }

  return { recognized: mentioned, sentiment, detailLevel };
}

function determineOverall(
  queries: AiResponseQuery[]
): {
  recognition: AiResponseAnalysis['overallRecognition'];
  sentiment: AiResponseAnalysis['overallSentiment'];
  detailLevel: AiResponseAnalysis['overallDetailLevel'];
} {
  const mentionedCount = queries.filter((q) => q.recognized).length;
  const total = queries.length;

  let recognition: AiResponseAnalysis['overallRecognition'] = 'none';
  if (mentionedCount >= total * 0.7) recognition = 'high';
  else if (mentionedCount >= total * 0.4) recognition = 'medium';
  else if (mentionedCount > 0) recognition = 'low';

  // Sentiment: from mentioned queries
  const sentiments = queries.filter((q) => q.recognized).map((q) => q.sentiment);
  const posCount = sentiments.filter((s) => s === 'positive').length;
  const negCount = sentiments.filter((s) => s === 'negative').length;
  let sentiment: AiResponseAnalysis['overallSentiment'] = 'unknown';
  if (sentiments.length > 0) {
    if (posCount > negCount) sentiment = 'positive';
    else if (negCount > posCount) sentiment = 'negative';
    else sentiment = 'neutral';
  }

  // Detail level: average
  const detailLevels = queries.filter((q) => q.recognized).map((q) => q.detailLevel);
  const detailScores = { high: 3, medium: 2, low: 1, none: 0 };
  const avgDetail =
    detailLevels.length > 0
      ? detailLevels.reduce((sum, d) => sum + detailScores[d], 0) / detailLevels.length
      : 0;
  let detailLevel: AiResponseAnalysis['overallDetailLevel'] = 'none';
  if (avgDetail >= 2.5) detailLevel = 'high';
  else if (avgDetail >= 1.5) detailLevel = 'medium';
  else if (avgDetail > 0) detailLevel = 'low';

  return { recognition, sentiment, detailLevel };
}

export async function analyzeAiResponse(parser: HtmlParser): Promise<AiResponseAnalysis | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log('  ⚠️ OPENAI_API_KEY が未設定のため、AIレスポンス評価をスキップします');
    return null;
  }

  console.log('  🧠 AIレスポンス評価を実行中...');

  const brandNames = extractBrandNames(parser);
  console.log(`    ブランド検出: ${brandNames.join(', ')}`);

  const queryDefs = await generateCompetitiveQuestions(apiKey, parser);
  console.log(`    競合質問: ${queryDefs.length}件生成`);

  const queries: AiResponseQuery[] = [];

  for (let i = 0; i < queryDefs.length; i++) {
    const def = queryDefs[i];
    try {
      const responseText = await callOpenAI(apiKey, def.query);
      const analysis = analyzeResponse(responseText, brandNames);

      queries.push({
        query: def.query,
        type: def.type,
        response: responseText.substring(0, 500),
        ...analysis,
      });

      const mention = analysis.recognized ? '✓ 言及あり' : '✗ 言及なし';
      console.log(`    「${def.query.substring(0, 35)}...」→ ${mention}`);
    } catch (e) {
      console.log(`    ⚠️ 質問失敗: ${e instanceof Error ? e.message : String(e)}`);
      queries.push({
        query: def.query,
        type: def.type,
        response: '',
        recognized: false,
        sentiment: 'unknown',
        detailLevel: 'none',
      });
    }

    if (i < queryDefs.length - 1) {
      await sleep(500);
    }
  }

  const overall = determineOverall(queries);
  const issues: string[] = [];

  const mentionCount = queries.filter((q) => q.recognized).length;

  if (mentionCount === 0) {
    issues.push('AIの回答にこのサイト/ブランドがまったく登場しません');
  } else if (mentionCount < queries.length * 0.3) {
    issues.push('AIの回答でこのサイト/ブランドが言及される頻度が非常に低いです');
  } else if (mentionCount < queries.length * 0.5) {
    issues.push('AIの回答でこのサイト/ブランドが言及される頻度が低いです');
  }

  if (overall.detailLevel === 'none' && mentionCount > 0) {
    issues.push('AIがブランドに言及する際の情報量が不十分です');
  }

  if (overall.sentiment === 'negative') {
    issues.push('AIがネガティブな文脈でブランドに言及しています');
  }

  return {
    queries,
    overallRecognition: overall.recognition,
    overallSentiment: overall.sentiment,
    overallDetailLevel: overall.detailLevel,
    issues,
  };
}
