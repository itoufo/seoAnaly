import { HtmlParser } from '../scraper/parser';
import { PlaywrightScraper } from '../scraper/playwright';
import { LlmoAnalysis, AiBotStatus } from '../types';

const AI_BOT_NAMES: Record<string, string> = {
  gptBot: 'GPTBot',
  claudeBot: 'ClaudeBot',
  perplexityBot: 'PerplexityBot',
  googleExtended: 'Google-Extended',
  bytespider: 'Bytespider',
};

export async function analyzeLlmo(
  parser: HtmlParser,
  scraper: PlaywrightScraper
): Promise<LlmoAnalysis> {
  const issues: string[] = [];
  const baseUrl = parser.url;

  // --- A. AI Crawler Access ---
  const [llmsTxtResult, llmsFullTxtResult, robotsTxtResult] = await Promise.all([
    scraper.fetchLlmsTxt(baseUrl),
    scraper.fetchLlmsFullTxt(baseUrl),
    scraper.fetchRobotsTxt(baseUrl),
  ]);

  const llmsTxt = {
    exists: llmsTxtResult.exists,
    hasH1: llmsTxtResult.hasH1,
    url: llmsTxtResult.exists ? `${new URL(baseUrl).origin}/llms.txt` : null,
  };

  const llmsFullTxt = {
    exists: llmsFullTxtResult.exists,
    url: llmsFullTxtResult.exists ? `${new URL(baseUrl).origin}/llms-full.txt` : null,
  };

  if (!llmsTxt.exists) {
    issues.push('llms.txtが設置されていません。AIがサイト構造を理解するためにllms.txtの設置を推奨します');
  } else if (!llmsTxt.hasH1) {
    issues.push('llms.txtにH1（# タイトル）がありません。仕様に従ったフォーマットにしてください');
  }

  if (!llmsFullTxt.exists && llmsTxt.exists) {
    issues.push('（参考）llms-full.txtの設置も検討してください。完全なドキュメントをAIに提供できます');
  }

  // Parse robots.txt for AI bot access
  const aiBotAccess = parseAiBotAccess(robotsTxtResult.content);

  const blockedBots = Object.entries(aiBotAccess)
    .filter(([_, status]) => status === 'blocked')
    .map(([key]) => AI_BOT_NAMES[key])
    .filter(Boolean);

  if (blockedBots.length > 0) {
    issues.push(
      `robots.txtで以下のAIボットがブロックされています: ${blockedBots.join(', ')}。意図的でなければ許可を検討してください`
    );
  }

  const unknownBots = Object.entries(aiBotAccess)
    .filter(([_, status]) => status === 'unknown')
    .map(([key]) => AI_BOT_NAMES[key])
    .filter(Boolean);

  if (unknownBots.length > 0 && robotsTxtResult.exists) {
    issues.push(
      `（参考）robots.txtにAIボット（${unknownBots.join(', ')}）の設定がありません。明示的に許可/制限を設定すると管理が容易になります`
    );
  }

  // --- B. Structured Data (LLMO specific) ---
  const jsonLd = parser.getJsonLd();
  const allTypes = extractAllSchemaTypes(jsonLd);

  const hasOrganizationSchema = allTypes.some((t) =>
    ['Organization', 'LocalBusiness', 'Corporation'].includes(t)
  );
  const hasAuthorSchema = jsonLd.some(
    (ld) => ld.author && typeof ld.author === 'object'
  );
  const hasFaqSchema = allTypes.includes('FAQPage');
  const hasHowToSchema = allTypes.includes('HowTo');
  const hasBreadcrumbSchema = allTypes.includes('BreadcrumbList');

  if (!hasOrganizationSchema) {
    issues.push(
      'Organization/LocalBusinessスキーマがありません。AIにエンティティ（組織）を正確に認識させるために追加を推奨'
    );
  }

  if (!hasAuthorSchema) {
    issues.push(
      '著者情報のスキーマ（Author）がありません。E-E-A-T向上のためArticle/BlogPostingスキーマに著者を追加してください'
    );
  }

  if (!hasFaqSchema) {
    issues.push(
      '（参考）FAQPageスキーマの追加を検討してください。Q&A形式はAIに引用されやすいコンテンツです'
    );
  }

  if (!hasBreadcrumbSchema) {
    issues.push(
      '（参考）BreadcrumbListスキーマの追加を検討してください。サイト構造をAIに伝えることができます'
    );
  }

  // --- C. Content AI Readability ---
  const definitionSentences = parser.getDefinitionSentences();
  const hasDefinitionSentence = definitionSentences.length > 0;

  const qaStructures = parser.getQaStructures();
  const hasQaStructure = qaStructures.length > 0;
  const qaCount = qaStructures.length;

  const hasSummarySection = parser.hasSummarySection();

  const headingTexts = parser.getHeadingTexts();
  const headingClarity = calculateHeadingClarity(headingTexts);

  const listCount = parser.getListCount();
  const tableCount = parser.getTableCount();
  const textLength = parser.getTextContent().length;
  const structuredContentRatio = textLength > 0
    ? Math.min(100, ((listCount * 50 + tableCount * 100) / textLength) * 1000)
    : 0;

  if (!hasDefinitionSentence) {
    issues.push(
      'コンテンツ冒頭に定義文（「〇〇とは〜」）がありません。AIが概念を正確に理解するために定義文の追加を推奨'
    );
  }

  if (!hasQaStructure) {
    issues.push(
      'Q&A形式のコンテンツがありません。AIは質問に対する明確な回答を抽出しやすいため、FAQ形式の追加を検討してください'
    );
  }

  if (!hasSummarySection) {
    issues.push(
      '「まとめ」「結論」セクションがありません。AIがコンテンツの要点を把握しやすくなるため追加を推奨'
    );
  }

  if (headingClarity < 50) {
    issues.push(
      '見出しの明確さが低いです。見出しにトピックキーワードを含めると、AIがコンテンツ構造を理解しやすくなります'
    );
  }

  // --- D. Entity & Trust ---
  const hasAboutPageLink = parser.hasAboutPageLink();
  const authorInfo = parser.getAuthorInfo();
  const citationCount = parser.getCitationCount();
  const dateInfo = parser.getDateInfo();

  if (!hasAboutPageLink) {
    issues.push(
      '会社概要/Aboutページへのリンクが見つかりません。AIが運営主体を認識するためにリンクを設置してください'
    );
  }

  if (!authorInfo.found) {
    issues.push(
      '著者情報が記載されていません。E-E-A-Tの観点から、コンテンツの著者名・専門性を明示してください'
    );
  }

  if (citationCount === 0 && textLength > 500) {
    issues.push(
      '引用・出典（blockquote/cite）がありません。信頼性のある情報源からの引用を含めることで、AIからの信頼度が向上します'
    );
  }

  if (!dateInfo.hasPublishDate) {
    issues.push(
      'コンテンツの公開日が明示されていません。time要素やJSON-LDでdatePublishedを設定してください'
    );
  }

  if (!dateInfo.hasUpdateDate) {
    issues.push(
      '（参考）コンテンツの更新日が明示されていません。最新情報であることをAIに伝えるためdateModifiedの設定を推奨'
    );
  }

  return {
    llmsTxt,
    llmsFullTxt,
    aiBotAccess,
    hasOrganizationSchema,
    hasAuthorSchema,
    hasFaqSchema,
    hasHowToSchema,
    hasBreadcrumbSchema,
    hasDefinitionSentence,
    definitionSentences,
    hasQaStructure,
    qaCount,
    hasSummarySection,
    headingClarity,
    structuredContentRatio,
    hasAboutPageLink,
    hasAuthorInfo: authorInfo.found,
    citationCount,
    hasPublishDate: dateInfo.hasPublishDate,
    hasUpdateDate: dateInfo.hasUpdateDate,
    issues,
  };
}

function parseAiBotAccess(
  robotsTxt: string | null
): LlmoAnalysis['aiBotAccess'] {
  const result: LlmoAnalysis['aiBotAccess'] = {
    gptBot: 'unknown',
    claudeBot: 'unknown',
    perplexityBot: 'unknown',
    googleExtended: 'unknown',
    bytespider: 'unknown',
  };

  if (!robotsTxt) return result;

  const lines = robotsTxt.split('\n').map((l) => l.trim());
  let currentAgent = '';

  for (const line of lines) {
    if (line.startsWith('#') || line === '') continue;

    const agentMatch = line.match(/^User-agent:\s*(.+)/i);
    if (agentMatch) {
      currentAgent = agentMatch[1].trim();
      continue;
    }

    const disallowMatch = line.match(/^Disallow:\s*(.*)/i);
    const allowMatch = line.match(/^Allow:\s*(.*)/i);

    if (!disallowMatch && !allowMatch) continue;

    for (const [key, botName] of Object.entries(AI_BOT_NAMES)) {
      const botKey = key as keyof LlmoAnalysis['aiBotAccess'];
      if (
        currentAgent === '*' ||
        currentAgent.toLowerCase() === botName.toLowerCase()
      ) {
        if (disallowMatch) {
          const path = disallowMatch[1].trim();
          if (path === '/' || path === '') {
            // Disallow: / means blocked, Disallow: (empty) means allowed
            result[botKey] = path === '/' ? 'blocked' : 'allowed';
          }
        }
        if (allowMatch) {
          const path = allowMatch[1].trim();
          if (path === '/' || path === '') {
            result[botKey] = 'allowed';
          }
        }
      }
    }
  }

  return result;
}

function extractAllSchemaTypes(jsonLdItems: Record<string, unknown>[]): string[] {
  const types: string[] = [];

  function extractType(obj: Record<string, unknown>): void {
    const type = obj['@type'];
    if (typeof type === 'string') {
      types.push(type);
    } else if (Array.isArray(type)) {
      types.push(...(type as string[]));
    }

    // Check @graph
    if (Array.isArray(obj['@graph'])) {
      for (const item of obj['@graph'] as Record<string, unknown>[]) {
        extractType(item);
      }
    }
  }

  for (const item of jsonLdItems) {
    extractType(item);
  }

  return types;
}

function calculateHeadingClarity(headings: string[]): number {
  if (headings.length === 0) return 0;

  let clearCount = 0;

  for (const heading of headings) {
    // A "clear" heading is one that:
    // 1. Is not too short (> 5 chars)
    // 2. Is not too long (< 60 chars)
    // 3. Contains meaningful words (not just numbers or generic text)
    const isClear =
      heading.length > 5 &&
      heading.length < 60 &&
      !/^[\d\s.]+$/.test(heading) &&
      !/^(section|chapter|part)\s*\d+$/i.test(heading);

    if (isClear) clearCount++;
  }

  return Math.round((clearCount / headings.length) * 100);
}
