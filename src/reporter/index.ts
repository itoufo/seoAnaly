import * as fs from 'fs';
import * as path from 'path';
import Handlebars from 'handlebars';
import { AnalysisResult, DiagnosisPlan } from '../types';

const TEMPLATE_PATH = path.join(__dirname, 'templates', 'report.hbs');

export async function generateReport(
  result: AnalysisResult,
  outputPath?: string
): Promise<string> {
  // Read template
  const templateSource = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  const template = Handlebars.compile(templateSource);

  // Prepare data for template
  const data = prepareTemplateData(result);

  // Generate HTML
  const html = template(data);

  // Write to file
  const finalPath = outputPath || getDefaultOutputPath(result.url);
  const dir = path.dirname(finalPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(finalPath, html, 'utf-8');

  return finalPath;
}

function prepareTemplateData(result: AnalysisResult): Record<string, unknown> {
  return {
    ...result,
    planName: getPlanName(result.plan),
    scoreClass: getScoreClass(result.totalScore),
    analyzedAt: formatDate(result.analyzedAt),

    // Categories with bar colors
    categories: result.categories.map((cat) => ({
      ...cat,
      barColor: getBarColor(cat.score),
    })),

    // Prioritized actions with icons
    prioritizedActions: result.prioritizedActions.map((action) => ({
      ...action,
      icon: getActionIcon(action.priority),
    })),

    // Headings with indent
    headings: {
      ...result.headings,
      structure: result.headings.structure.map((h) => ({
        ...h,
        indent: (h.level - 1) * 20,
      })),
    },

    // Images
    images: {
      ...result.images,
      allHaveAlt: result.images.withoutAlt === 0,
    },
    formatsText: Object.entries(result.images.formats)
      .map(([fmt, count]) => `${fmt}: ${count}`)
      .join(', '),

    // Links
    links: {
      ...result.links,
      hasEmptyAnchors: result.links.emptyAnchorTexts > 0,
    },

    // Technical
    technical: {
      ...result.technical,
      htmlSizeOk: result.technical.htmlSize < 500 * 1024,
      domOk: result.technical.domElements < 1500,
      responseOk: result.technical.responseTime < 1000,
      statusOk: result.technical.responseStatus >= 200 && result.technical.responseStatus < 400,
    },
    htmlSizeKB: Math.round(result.technical.htmlSize / 1024),
    responseTimeSec: (result.technical.responseTime / 1000).toFixed(2),

    // LLMO
    llmo: {
      ...result.llmo,
      aiBotAccessList: Object.entries(result.llmo.aiBotAccess).map(([key, status]) => ({
        name: getBotDisplayName(key),
        status,
        statusText: status === 'allowed' ? '許可' : status === 'blocked' ? 'ブロック' : '未設定',
        statusClass: status === 'allowed' ? 'status-ok' : status === 'blocked' ? 'status-error' : 'status-warning',
      })),
    },

    // AI Response
    aiResponse: result.aiResponse ? {
      ...result.aiResponse,
      recognitionText: getRecognitionText(result.aiResponse.overallRecognition),
      recognitionClass: getRecognitionClass(result.aiResponse.overallRecognition),
      sentimentText: getSentimentText(result.aiResponse.overallSentiment),
      sentimentClass: getSentimentClass(result.aiResponse.overallSentiment),
      detailText: getDetailText(result.aiResponse.overallDetailLevel),
      queries: result.aiResponse.queries.map((q) => ({
        ...q,
        typeText: q.type === 'recognition' ? '広域質問' : q.type === 'topic' ? '中域質問' : '具体質問',
        recognizedText: q.recognized ? '言及あり' : '言及なし',
        recognizedClass: q.recognized ? 'status-ok' : 'status-error',
        sentimentText: getSentimentText(q.sentiment),
        detailText: getDetailText(q.detailLevel),
        responsePreview: q.response.substring(0, 150) + (q.response.length > 150 ? '...' : ''),
      })),
    } : null,

    // Search Ranking
    searchRanking: result.searchRanking ? {
      ...result.searchRanking,
      queries: result.searchRanking.queries.map((q) => ({
        ...q,
        rankText: q.rank !== null ? `${q.rank}位` : '圏外',
        rankClass: q.rank !== null
          ? q.rank <= 10 ? 'status-ok' : q.rank <= 20 ? 'status-warning' : 'status-error'
          : 'status-error',
      })),
    } : null,

    // OGP (for standard/full)
    ogp: result.ogp,
    structuredData: result.structuredData ? {
      ...result.structuredData,
      schemaTypes: result.structuredData.schemaTypes.join(', '),
    } : null,

    // Screenshots
    screenshot: result.screenshot,
    mobileScreenshot: result.mobileScreenshot,
    desktopScreenshot: result.desktopScreenshot,
  };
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

function getScoreClass(score: number): string {
  if (score >= 80) return 'score-high';
  if (score >= 50) return 'score-medium';
  return 'score-low';
}

function getBarColor(score: number): string {
  if (score >= 80) return '#22c55e';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

function getActionIcon(priority: string): string {
  switch (priority) {
    case 'high':
      return '🔴';
    case 'medium':
      return '🟡';
    case 'low':
      return '🟢';
    default:
      return '⚪';
  }
}

function getBotDisplayName(key: string): string {
  const names: Record<string, string> = {
    gptBot: 'GPTBot',
    claudeBot: 'ClaudeBot',
    perplexityBot: 'PerplexityBot',
    googleExtended: 'Google-Extended',
    bytespider: 'Bytespider',
  };
  return names[key] || key;
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRecognitionText(level: string): string {
  switch (level) {
    case 'high': return '高い';
    case 'medium': return '中程度';
    case 'low': return '低い';
    default: return 'なし';
  }
}

function getRecognitionClass(level: string): string {
  switch (level) {
    case 'high': return 'status-ok';
    case 'medium': return 'status-warning';
    default: return 'status-error';
  }
}

function getSentimentText(sentiment: string): string {
  switch (sentiment) {
    case 'positive': return 'ポジティブ';
    case 'neutral': return 'ニュートラル';
    case 'negative': return 'ネガティブ';
    default: return '不明';
  }
}

function getSentimentClass(sentiment: string): string {
  switch (sentiment) {
    case 'positive': return 'status-ok';
    case 'neutral': return 'status-warning';
    case 'negative': return 'status-error';
    default: return 'status-warning';
  }
}

function getDetailText(level: string): string {
  switch (level) {
    case 'high': return '詳細';
    case 'medium': return '中程度';
    case 'low': return '少ない';
    default: return 'なし';
  }
}

function getDefaultOutputPath(url: string): string {
  const hostname = new URL(url).hostname.replace(/\./g, '_');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return path.join(process.cwd(), 'outputs', `${hostname}_${timestamp}.html`);
}

export { calculateScores } from './scorer';
