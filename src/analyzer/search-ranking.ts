import { HtmlParser } from '../scraper/parser';
import { SearchRankingAnalysis, SearchRankingQuery } from '../types';

const SERPAPI_URL = 'https://serpapi.com/search.json';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Use OpenAI to generate competitive search queries that a potential
 * customer would actually type into Google.
 */
async function generateCompetitiveQueries(parser: HtmlParser): Promise<string[]> {
  const apiKey = process.env.OPENAI_API_KEY;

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

  // If OpenAI key is available, use AI to generate queries
  if (apiKey) {
    try {
      const response = await fetch(OPENAI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-5.2',
          messages: [
            {
              role: 'system',
              content: `あなたはSEOの専門家です。与えられたサイト情報から、そのサイトの見込み客・ターゲットユーザーが実際にGoogleで検索しそうな「競合キーワード」を生成してください。

ルール:
- ブランド名・サイト名・ドメイン名を含むキーワードは絶対に除外（指名検索は当然1位なので無意味）
- 集客に直結する一般検索キーワードを出す
- キーワードの粒度を混ぜる:
  - ビッグKW（2語）: 「地域 おすすめ」「地域 業種」
  - ミドルKW（2-3語）: 「地域 業種 おすすめ」「地域 ニーズ」
  - ロングテールKW（3-4語）: 「地域 業種 特徴 ニーズ」
- 実際にGoogleに打ち込む自然な検索フレーズにする（短くて自然に）
- 12個ちょうど出力する
- 1行に1キーワード、番号なし、余計な説明なし`,
            },
            {
              role: 'user',
              content: `以下のサイトの見込み客が検索しそうな競合キーワードを12個生成してください:\n\n${siteContext}`,
            },
          ],
          max_completion_tokens: 200,
          temperature: 0.5,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          choices: { message: { content: string } }[];
        };
        const text = data.choices[0]?.message?.content || '';
        const queries = text
          .split('\n')
          .map((line) => line.replace(/^[\d.)\-•\s]+/, '').trim())
          .filter((line) => line.length >= 3 && line.length <= 50);

        if (queries.length >= 3) {
          return queries.slice(0, 12);
        }
      }
    } catch {
      // Fall through to heuristic
    }
  }

  // Fallback: heuristic extraction (no OpenAI available)
  return extractQueriesHeuristic(parser);
}

/**
 * Fallback heuristic when OpenAI is not available.
 * Extracts topic-based queries from page content.
 */
function extractQueriesHeuristic(parser: HtmlParser): string[] {
  const queries: string[] = [];
  const seen = new Set<string>();

  const addQuery = (text: string | null) => {
    if (!text) return;
    const cleaned = text.trim().substring(0, 60);
    if (cleaned.length < 3) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    queries.push(cleaned);
  };

  const desc = parser.getMetaDescription() || '';

  // Extract location + category patterns from description
  const locationMatch = desc.match(/([\u4e00-\u9fff]{2,6}[都道府県市区町村郡])/);
  const location = locationMatch ? locationMatch[1] : null;

  // Extract key nouns from description
  const segments = desc
    .split(/[、。・,.\s/／「」（）()]+/)
    .filter((s) => s.length >= 2 && s.length <= 10);

  if (location) {
    for (const seg of segments.slice(0, 4)) {
      addQuery(`${location} ${seg}`);
    }
  }

  // Use H1/title keywords without brand
  const title = parser.getTitle() || '';
  const cleaned = title.replace(/【[^】]*】/g, '').replace(/\s*[|\-–—].*$/, '').trim();
  if (cleaned.length >= 3 && cleaned.length <= 30) {
    addQuery(cleaned);
  }

  // Add description first phrase
  const firstPhrase = desc.substring(0, 40).replace(/[。.!！].*$/, '').trim();
  addQuery(firstPhrase);

  return queries.slice(0, 12);
}

async function searchSerpApi(
  apiKey: string,
  query: string,
  targetDomain: string
): Promise<SearchRankingQuery> {
  const params = new URLSearchParams({
    engine: 'google',
    q: query,
    gl: 'jp',
    hl: 'ja',
    num: '20',
    api_key: apiKey,
  });

  const response = await fetch(`${SERPAPI_URL}?${params.toString()}`);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`SerpAPI error: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as {
    organic_results?: { position: number; link: string }[];
  };

  const organicResults = data.organic_results || [];
  const targetDomainLower = targetDomain.toLowerCase();

  for (const result of organicResults) {
    try {
      const resultDomain = new URL(result.link).hostname.toLowerCase();
      if (
        resultDomain === targetDomainLower ||
        resultDomain.endsWith(`.${targetDomainLower}`) ||
        targetDomainLower.endsWith(`.${resultDomain}`)
      ) {
        return {
          query,
          rank: result.position,
          topUrl: result.link,
        };
      }
    } catch {
      // Invalid URL in result, skip
    }
  }

  return { query, rank: null, topUrl: null };
}

export async function analyzeSearchRanking(parser: HtmlParser): Promise<SearchRankingAnalysis | null> {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    console.log('  ⚠️ SERPAPI_API_KEY が未設定のため、検索順位チェックをスキップします');
    return null;
  }

  console.log('  📈 Google検索順位を確認中...');

  const queryTexts = await generateCompetitiveQueries(parser);
  if (queryTexts.length === 0) {
    return {
      queries: [],
      bestRank: null,
      averageRank: null,
      queriesInTop10: 0,
      queriesInTop20: 0,
      totalQueries: 0,
      issues: ['検索クエリを抽出できませんでした'],
    };
  }

  console.log(`    生成キーワード: ${queryTexts.length}件`);

  const targetDomain = getDomain(parser.url);
  const queries: SearchRankingQuery[] = [];

  for (const queryText of queryTexts) {
    try {
      const result = await searchSerpApi(apiKey, queryText, targetDomain);
      queries.push(result);
      console.log(
        `    「${queryText}」→ ${result.rank !== null ? `${result.rank}位` : '圏外'}`
      );
    } catch (e) {
      console.log(`    ⚠️ 検索失敗: 「${queryText}」 ${e instanceof Error ? e.message : String(e)}`);
      queries.push({ query: queryText, rank: null, topUrl: null });
    }
  }

  const rankedQueries = queries.filter((q) => q.rank !== null);
  const ranks = rankedQueries.map((q) => q.rank!);

  const bestRank = ranks.length > 0 ? Math.min(...ranks) : null;
  const averageRank = ranks.length > 0 ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length) : null;
  const queriesInTop10 = ranks.filter((r) => r <= 10).length;
  const queriesInTop20 = ranks.length;
  const totalQueries = queries.length;

  const issues: string[] = [];

  if (rankedQueries.length === 0) {
    issues.push('すべての検索クエリで上位20位以内にランクインしていません');
  } else if (rankedQueries.length < totalQueries / 2) {
    issues.push('半数以上の検索クエリで上位20位以内にランクインしていません');
  }

  if (queriesInTop10 === 0 && rankedQueries.length > 0) {
    issues.push('上位10位以内にランクインしているクエリがありません');
  }

  if (averageRank !== null && averageRank > 50) {
    issues.push('検索順位の平均が50位を超えています');
  }

  return {
    queries,
    bestRank,
    averageRank,
    queriesInTop10,
    queriesInTop20,
    totalQueries,
    issues,
  };
}
