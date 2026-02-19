import {
  AnalysisResult,
  ScoreCategory,
  ActionItem,
  MetaAnalysis,
  HeadingAnalysis,
  ContentAnalysis,
  ImageAnalysis,
  LinkAnalysis,
  TechnicalAnalysis,
  LlmoAnalysis,
  AiResponseAnalysis,
  SearchRankingAnalysis,
} from '../types';

interface CategoryWeight {
  name: string;
  weight: number;
  maxScore: number;
}

const CATEGORY_WEIGHTS: Record<string, CategoryWeight> = {
  meta: { name: 'メタ情報', weight: 14, maxScore: 100 },
  headings: { name: '見出し構造', weight: 10, maxScore: 100 },
  content: { name: 'コンテンツ', weight: 10, maxScore: 100 },
  images: { name: '画像最適化', weight: 11, maxScore: 100 },
  links: { name: 'リンク構造', weight: 11, maxScore: 100 },
  technical: { name: '技術的SEO', weight: 15, maxScore: 100 },
  llmo: { name: 'LLM最適化', weight: 12, maxScore: 100 },
  aiResponse: { name: 'AIレスポンス', weight: 9, maxScore: 100 },
  searchRanking: { name: '検索順位', weight: 8, maxScore: 100 },
};

export function calculateScores(result: AnalysisResult): {
  totalScore: number;
  categories: ScoreCategory[];
  prioritizedActions: ActionItem[];
} {
  const categories: ScoreCategory[] = [];
  const allIssues: { category: string; issue: string; severity: number }[] = [];

  // Meta score
  const metaScore = calculateMetaScore(result.meta);
  categories.push({
    name: CATEGORY_WEIGHTS.meta.name,
    score: metaScore,
    maxScore: CATEGORY_WEIGHTS.meta.maxScore,
    weight: CATEGORY_WEIGHTS.meta.weight,
    issues: result.meta.title.issues
      .concat(result.meta.description.issues)
      .filter(Boolean),
  });
  collectIssues(allIssues, 'メタ情報', result.meta.title.issues.concat(result.meta.description.issues));

  // Headings score
  const headingsScore = calculateHeadingsScore(result.headings);
  categories.push({
    name: CATEGORY_WEIGHTS.headings.name,
    score: headingsScore,
    maxScore: CATEGORY_WEIGHTS.headings.maxScore,
    weight: CATEGORY_WEIGHTS.headings.weight,
    issues: result.headings.issues,
  });
  collectIssues(allIssues, '見出し構造', result.headings.issues);

  // Content score
  const contentScore = calculateContentScore(result.content);
  categories.push({
    name: CATEGORY_WEIGHTS.content.name,
    score: contentScore,
    maxScore: CATEGORY_WEIGHTS.content.maxScore,
    weight: CATEGORY_WEIGHTS.content.weight,
    issues: result.content.issues,
  });
  collectIssues(allIssues, 'コンテンツ', result.content.issues);

  // Images score
  const imagesScore = calculateImagesScore(result.images);
  categories.push({
    name: CATEGORY_WEIGHTS.images.name,
    score: imagesScore,
    maxScore: CATEGORY_WEIGHTS.images.maxScore,
    weight: CATEGORY_WEIGHTS.images.weight,
    issues: result.images.issues,
  });
  collectIssues(allIssues, '画像最適化', result.images.issues);

  // Links score
  const linksScore = calculateLinksScore(result.links);
  categories.push({
    name: CATEGORY_WEIGHTS.links.name,
    score: linksScore,
    maxScore: CATEGORY_WEIGHTS.links.maxScore,
    weight: CATEGORY_WEIGHTS.links.weight,
    issues: result.links.issues,
  });
  collectIssues(allIssues, 'リンク構造', result.links.issues);

  // Technical score
  const technicalScore = calculateTechnicalScore(result.technical);
  categories.push({
    name: CATEGORY_WEIGHTS.technical.name,
    score: technicalScore,
    maxScore: CATEGORY_WEIGHTS.technical.maxScore,
    weight: CATEGORY_WEIGHTS.technical.weight,
    issues: result.technical.issues,
  });
  collectIssues(allIssues, '技術的SEO', result.technical.issues);

  // LLMO score
  const llmoScore = calculateLlmoScore(result.llmo);
  categories.push({
    name: CATEGORY_WEIGHTS.llmo.name,
    score: llmoScore,
    maxScore: CATEGORY_WEIGHTS.llmo.maxScore,
    weight: CATEGORY_WEIGHTS.llmo.weight,
    issues: result.llmo.issues,
  });
  collectIssues(allIssues, 'LLM最適化', result.llmo.issues);

  // AI Response score (optional - only if API key was available)
  if (result.aiResponse) {
    const aiResponseScore = calculateAiResponseScore(result.aiResponse);
    categories.push({
      name: CATEGORY_WEIGHTS.aiResponse.name,
      score: aiResponseScore,
      maxScore: CATEGORY_WEIGHTS.aiResponse.maxScore,
      weight: CATEGORY_WEIGHTS.aiResponse.weight,
      issues: result.aiResponse.issues,
    });
    collectIssues(allIssues, 'AIレスポンス', result.aiResponse.issues);
  }

  // Search Ranking score (optional - only if API key was available)
  if (result.searchRanking) {
    const searchRankingScore = calculateSearchRankingScore(result.searchRanking);
    categories.push({
      name: CATEGORY_WEIGHTS.searchRanking.name,
      score: searchRankingScore,
      maxScore: CATEGORY_WEIGHTS.searchRanking.maxScore,
      weight: CATEGORY_WEIGHTS.searchRanking.weight,
      issues: result.searchRanking.issues,
    });
    collectIssues(allIssues, '検索順位', result.searchRanking.issues);
  }

  // Calculate total weighted score
  let totalWeightedScore = 0;
  let totalWeight = 0;

  for (const category of categories) {
    totalWeightedScore += (category.score / category.maxScore) * category.weight;
    totalWeight += category.weight;
  }

  const totalScore = Math.round((totalWeightedScore / totalWeight) * 100);

  // Generate prioritized actions
  const prioritizedActions = generateActions(allIssues);

  return {
    totalScore,
    categories,
    prioritizedActions,
  };
}

function calculateMetaScore(meta: MetaAnalysis): number {
  let score = 100;

  // Title
  if (!meta.title.exists) score -= 25;
  else if (!meta.title.isOptimal) score -= 10;

  // Description
  if (!meta.description.exists) score -= 25;
  else if (!meta.description.isOptimal) score -= 10;

  // Viewport
  if (!meta.viewport.exists) score -= 15;
  else if (!meta.viewport.isResponsive) score -= 5;

  // Canonical
  if (!meta.canonical.exists) score -= 10;
  else if (!meta.canonical.isValid) score -= 5;

  // Robots (noindex is a big issue)
  if (meta.robots.noindex) score -= 20;

  // Charset
  if (!meta.charset.exists) score -= 5;
  else if (!meta.charset.isUtf8) score -= 3;

  return Math.max(0, score);
}

function calculateHeadingsScore(headings: HeadingAnalysis): number {
  let score = 100;

  if (headings.h1Count === 0) score -= 30;
  else if (headings.h1Count > 1) score -= 15;

  if (!headings.hasProperHierarchy) score -= 25;

  // Deduct for each issue
  score -= Math.min(headings.issues.length * 5, 30);

  return Math.max(0, score);
}

function calculateContentScore(content: ContentAnalysis): number {
  let score = 100;

  if (content.textLength < 300) score -= 40;
  else if (content.textLength < 1000) score -= 20;

  if (content.paragraphCount === 0) score -= 15;
  if (content.listCount === 0 && content.textLength > 500) score -= 10;

  score -= Math.min(content.issues.length * 5, 20);

  return Math.max(0, score);
}

function calculateImagesScore(images: ImageAnalysis): number {
  if (images.total === 0) return 100;

  let score = 100;

  // Alt attribute ratio
  const altRatio = images.withAlt / images.total;
  if (altRatio < 0.5) score -= 30;
  else if (altRatio < 0.8) score -= 15;
  else if (altRatio < 1) score -= 5;

  // Lazy loading
  const lazyRatio = images.lazyLoaded / images.total;
  if (images.total > 3 && lazyRatio < 0.5) score -= 15;

  // Modern formats
  const modernFormats = (images.formats['webp'] || 0) + (images.formats['avif'] || 0);
  const modernRatio = modernFormats / images.total;
  if (modernRatio < 0.5) score -= 10;

  return Math.max(0, score);
}

function calculateLinksScore(links: LinkAnalysis): number {
  let score = 100;

  if (links.totalLinks === 0) return 80;

  // Empty anchor texts
  const emptyRatio = links.emptyAnchorTexts / links.totalLinks;
  if (emptyRatio > 0.2) score -= 20;
  else if (emptyRatio > 0.1) score -= 10;

  // Internal link ratio
  if (links.internalLinks === 0) score -= 15;

  // External link ratio (too many is bad)
  const externalRatio = links.externalLinks / links.totalLinks;
  if (externalRatio > 0.7) score -= 15;

  score -= Math.min(links.issues.length * 3, 20);

  return Math.max(0, score);
}

function calculateTechnicalScore(technical: TechnicalAnalysis): number {
  let score = 100;

  if (!technical.https) score -= 30;
  if (technical.htmlSize > 500 * 1024) score -= 15;
  if (technical.domElements > 1500) score -= 10;
  if (technical.responseTime > 3000) score -= 20;
  else if (technical.responseTime > 1000) score -= 10;
  if (technical.responseStatus >= 400) score -= 30;

  score -= Math.min(technical.issues.length * 3, 15);

  return Math.max(0, score);
}

function calculateLlmoScore(llmo: LlmoAnalysis): number {
  let score = 100;

  // AI Crawler (25 points)
  if (!llmo.llmsTxt.exists) score -= 10;
  else if (!llmo.llmsTxt.hasH1) score -= 3;

  const blockedBots = Object.values(llmo.aiBotAccess).filter((s) => s === 'blocked').length;
  if (blockedBots >= 3) score -= 15;
  else if (blockedBots > 0) score -= blockedBots * 3;

  // Structured Data LLMO (20 points)
  if (!llmo.hasOrganizationSchema) score -= 8;
  if (!llmo.hasAuthorSchema) score -= 5;
  if (!llmo.hasFaqSchema) score -= 4;
  if (!llmo.hasBreadcrumbSchema) score -= 3;

  // Content AI Readability (30 points)
  if (!llmo.hasDefinitionSentence) score -= 10;
  if (!llmo.hasQaStructure) score -= 8;
  if (!llmo.hasSummarySection) score -= 5;
  if (llmo.headingClarity < 50) score -= 7;

  // Entity & Trust (25 points)
  if (!llmo.hasAboutPageLink) score -= 7;
  if (!llmo.hasAuthorInfo) score -= 8;
  if (llmo.citationCount === 0) score -= 5;
  if (!llmo.hasPublishDate) score -= 5;

  return Math.max(0, score);
}

function calculateAiResponseScore(aiResponse: AiResponseAnalysis): number {
  let score = 100;

  // Recognition (-40 or -20)
  if (aiResponse.overallRecognition === 'none') score -= 40;
  else if (aiResponse.overallRecognition === 'low') score -= 20;

  // Detail level (-20 or -15)
  if (aiResponse.overallDetailLevel === 'none') score -= 20;
  else if (aiResponse.overallDetailLevel === 'low') score -= 15;

  // Sentiment (-20)
  if (aiResponse.overallSentiment === 'negative') score -= 20;

  return Math.max(0, score);
}

function calculateSearchRankingScore(searchRanking: SearchRankingAnalysis): number {
  let score = 100;

  const { queries, queriesInTop10, totalQueries, averageRank } = searchRanking;
  const rankedCount = queries.filter((q) => q.rank !== null).length;

  // All queries out of top 20 (-40) or more than half out (-25)
  if (rankedCount === 0 && totalQueries > 0) score -= 40;
  else if (rankedCount < totalQueries / 2) score -= 25;

  // No queries in top 10 (-30)
  if (queriesInTop10 === 0 && totalQueries > 0) score -= 30;

  // Average rank > 50 (-20)
  if (averageRank !== null && averageRank > 50) score -= 20;

  return Math.max(0, score);
}

function collectIssues(
  allIssues: { category: string; issue: string; severity: number }[],
  category: string,
  issues: string[]
): void {
  for (const issue of issues) {
    // Determine severity based on keywords
    let severity = 50;
    if (issue.includes('存在しません') || issue.includes('ありません')) severity = 90;
    else if (issue.includes('推奨') || issue.includes('検討')) severity = 40;
    else if (issue.includes('参考')) severity = 20;

    allIssues.push({ category, issue, severity });
  }
}

function generateActions(
  issues: { category: string; issue: string; severity: number }[]
): ActionItem[] {
  const sorted = issues.sort((a, b) => b.severity - a.severity);

  return sorted.slice(0, 20).map((item) => {
    const priority =
      item.severity >= 70 ? 'high' : item.severity >= 40 ? 'medium' : 'low';
    const effort = item.severity >= 70 ? 'easy' : item.severity >= 40 ? 'medium' : 'hard';

    return {
      priority,
      category: item.category,
      issue: item.issue,
      recommendation: generateRecommendation(item.issue),
      impact: priority === 'high' ? '大' : priority === 'medium' ? '中' : '小',
      effort,
    };
  });
}

function generateRecommendation(issue: string): string {
  if (issue.includes('titleタグ')) {
    return '30〜60文字のわかりやすいtitleを設定してください';
  }
  if (issue.includes('description')) {
    return '120〜160文字の魅力的なmeta descriptionを設定してください';
  }
  if (issue.includes('H1')) {
    return 'ページの主題を表すH1タグを1つ設定してください';
  }
  if (issue.includes('alt')) {
    return '画像の内容を説明するalt属性を追加してください';
  }
  if (issue.includes('HTTPS')) {
    return 'SSL証明書を導入しHTTPSに移行してください';
  }
  if (issue.includes('og:')) {
    return 'SNSシェア時の表示を改善するためOGPタグを設定してください';
  }
  if (issue.includes('llms.txt')) {
    return 'llms.txtをルートディレクトリに設置し、サイトの概要をMarkdown形式で記述してください';
  }
  if (issue.includes('AIボット')) {
    return 'robots.txtでAIボットのアクセスを許可する設定を検討してください';
  }
  if (issue.includes('Organization') || issue.includes('エンティティ')) {
    return 'JSON-LDでOrganizationスキーマを追加し、組織情報を構造化してください';
  }
  if (issue.includes('定義文')) {
    return 'コンテンツ冒頭に「〇〇とは〜」形式の定義文を追加してください';
  }
  if (issue.includes('Q&A') || issue.includes('FAQ')) {
    return 'よくある質問と回答をQ&A形式で追加し、FAQPageスキーマも実装してください';
  }
  if (issue.includes('著者')) {
    return '著者名・専門性・プロフィールをコンテンツ内に明示してください';
  }
  if (issue.includes('公開日')) {
    return 'time要素やJSON-LDでdatePublishedを設定してください';
  }
  if (issue.includes('AI') && issue.includes('認識')) {
    return 'サイトの知名度向上、構造化データの充実、外部メディアでの言及を増やしてください';
  }
  if (issue.includes('AI') && issue.includes('詳細')) {
    return 'コンテンツの充実、FAQの追加、ナレッジベースの構築を検討してください';
  }
  if (issue.includes('ネガティブ')) {
    return 'レビューや評判の改善、ポジティブなコンテンツの発信を検討してください';
  }
  if (issue.includes('検索クエリ') && issue.includes('ランクイン')) {
    return 'SEO対策の強化、コンテンツの質と量の改善、被リンクの獲得を進めてください';
  }
  if (issue.includes('上位10位')) {
    return 'ターゲットキーワードの最適化、コンテンツの網羅性向上を検討してください';
  }
  if (issue.includes('平均') && issue.includes('50位')) {
    return '検索意図に合致したコンテンツの作成、内部リンク最適化を進めてください';
  }
  return '上記の問題点を修正してください';
}
