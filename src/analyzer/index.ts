import { PlaywrightScraper, scraper } from '../scraper/playwright';
import { HtmlParser } from '../scraper/parser';
import { analyzeMeta } from './meta';
import { analyzeHeadings } from './heading';
import { analyzeContent } from './content';
import { analyzeImages } from './image';
import { analyzeLinks } from './link';
import { analyzeTechnical } from './technical';
import { analyzeOgp } from './ogp';
import { analyzeStructuredData } from './structured-data';
import { analyzeLlmo } from './llmo';
import { analyzeAiResponse } from './ai-response';
import { analyzeSearchRanking } from './search-ranking';
import { calculateScores } from '../reporter/scorer';
import {
  AnalysisOptions,
  AnalysisResult,
  DiagnosisPlan,
} from '../types';

export async function analyzeUrl(options: AnalysisOptions): Promise<AnalysisResult> {
  const { url, plan } = options;

  console.log(`\n🔍 分析開始: ${url}`);
  console.log(`📋 診断プラン: ${getPlanName(plan)}\n`);

  try {
    await scraper.init();

    // Fetch page
    console.log('📥 ページを取得中...');
    const pageData = await scraper.fetchPage(url);
    const parser = new HtmlParser(pageData);

    // Get DOM element count
    console.log('🔢 DOM要素を計測中...');
    const domElements = await scraper.getDomElementCount(url);

    // Basic analysis (梅 - Quick)
    console.log('📊 基本分析を実行中...');
    const meta = analyzeMeta(parser);
    const headings = analyzeHeadings(parser);
    const content = analyzeContent(parser);
    const images = analyzeImages(parser);
    const links = analyzeLinks(parser);
    const technical = analyzeTechnical(parser, domElements);

    // LLMO analysis (全プラン)
    console.log('🤖 LLMO（LLM最適化）を分析中...');
    const llmo = await analyzeLlmo(parser, scraper);

    // External evaluation (API key dependent)
    console.log('🌐 外部評価を実行中...');
    const [aiResponse, searchRanking] = await Promise.all([
      analyzeAiResponse(parser),
      analyzeSearchRanking(parser),
    ]);

    let result: AnalysisResult = {
      url,
      analyzedAt: new Date().toISOString(),
      plan,
      meta,
      headings,
      content,
      images,
      links,
      technical,
      llmo,
      totalScore: 0,
      categories: [],
      prioritizedActions: [],
    };

    if (aiResponse) result.aiResponse = aiResponse;
    if (searchRanking) result.searchRanking = searchRanking;

    // Standard analysis (竹)
    if (plan === 'standard' || plan === 'full') {
      console.log('🔗 OGP・構造化データを分析中...');
      result.ogp = analyzeOgp(parser);
      result.structuredData = analyzeStructuredData(parser);

      // TODO: robots.txt, sitemap.xml analysis
      // TODO: Lighthouse basic score

      // Screenshot
      if (plan === 'standard' || plan === 'full') {
        console.log('📸 スクリーンショットを撮影中...');
        try {
          const screenshot = await scraper.takeScreenshot(url, { fullPage: false });
          result.screenshot = `data:image/png;base64,${screenshot.toString('base64')}`;
        } catch (e) {
          console.log('⚠️ スクリーンショットの取得に失敗しました');
        }
      }
    }

    // Full analysis (松)
    if (plan === 'full') {
      console.log('📱 モバイルスクリーンショットを撮影中...');
      try {
        const mobileScreenshot = await scraper.takeScreenshot(url, { mobile: true });
        result.mobileScreenshot = `data:image/png;base64,${mobileScreenshot.toString('base64')}`;

        const desktopScreenshot = await scraper.takeScreenshot(url, { fullPage: false });
        result.desktopScreenshot = `data:image/png;base64,${desktopScreenshot.toString('base64')}`;
      } catch (e) {
        console.log('⚠️ スクリーンショットの取得に失敗しました');
      }

      // TODO: Lighthouse detailed analysis
      // TODO: Competitor comparison
    }

    // Calculate scores
    console.log('🎯 スコアを計算中...');
    const scores = calculateScores(result);
    result.totalScore = scores.totalScore;
    result.categories = scores.categories;
    result.prioritizedActions = scores.prioritizedActions;

    console.log(`\n✅ 分析完了! 総合スコア: ${result.totalScore}/100\n`);

    return result;
  } finally {
    await scraper.close();
  }
}

function getPlanName(plan: DiagnosisPlan): string {
  switch (plan) {
    case 'quick':
      return '🌸 梅（簡易診断）';
    case 'standard':
      return '🎋 竹（標準診断）';
    case 'full':
      return '🌲 松（フル診断）';
    default:
      return plan;
  }
}

export { analyzeMeta } from './meta';
export { analyzeHeadings } from './heading';
export { analyzeContent } from './content';
export { analyzeImages } from './image';
export { analyzeLinks } from './link';
export { analyzeTechnical } from './technical';
export { analyzeOgp } from './ogp';
export { analyzeStructuredData } from './structured-data';
export { analyzeLlmo } from './llmo';
export { analyzeAiResponse } from './ai-response';
export { analyzeSearchRanking } from './search-ranking';
