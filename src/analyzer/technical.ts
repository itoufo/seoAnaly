import { HtmlParser } from '../scraper/parser';
import { TechnicalAnalysis } from '../types';

const MAX_HTML_SIZE = 500 * 1024; // 500KB
const MAX_DOM_ELEMENTS = 1500;
const MAX_INLINE_STYLES = 10;
const MAX_INLINE_SCRIPTS = 5;

export function analyzeTechnical(
  parser: HtmlParser,
  domElements: number
): TechnicalAnalysis {
  const url = new URL(parser.url);
  const https = url.protocol === 'https:';
  const htmlSize = parser.getHtmlSize();
  const inlineStyleCount = parser.getInlineStyleCount();
  const inlineScriptCount = parser.getInlineScriptCount();
  const responseStatus = parser.status;
  const responseTime = parser.responseTime;

  const issues: string[] = [];

  // HTTPS check
  if (!https) {
    issues.push('HTTPSが使用されていません。セキュリティとSEOのためHTTPSへの移行を強く推奨');
  }

  // HTML size check
  if (htmlSize > MAX_HTML_SIZE) {
    const sizeKB = Math.round(htmlSize / 1024);
    issues.push(
      `HTMLサイズが大きすぎます（${sizeKB}KB）。${Math.round(MAX_HTML_SIZE / 1024)}KB以下を推奨`
    );
  }

  // DOM elements check
  if (domElements > MAX_DOM_ELEMENTS) {
    issues.push(
      `DOM要素数が多すぎます（${domElements}個）。${MAX_DOM_ELEMENTS}個以下を推奨。レンダリングパフォーマンスに影響します`
    );
  }

  // Inline styles check
  if (inlineStyleCount > MAX_INLINE_STYLES) {
    issues.push(
      `インラインスタイルが多すぎます（${inlineStyleCount}個）。外部CSSファイルへの移行を検討してください`
    );
  }

  // Inline scripts check
  if (inlineScriptCount > MAX_INLINE_SCRIPTS) {
    issues.push(
      `インラインスクリプトが多すぎます（${inlineScriptCount}個）。外部JSファイルへの移行を検討してください`
    );
  }

  // Response status check
  if (responseStatus >= 400) {
    issues.push(`HTTPステータスエラー: ${responseStatus}`);
  } else if (responseStatus >= 300 && responseStatus < 400) {
    issues.push(`リダイレクトが発生しています（${responseStatus}）`);
  }

  // Response time check
  if (responseTime > 3000) {
    issues.push(
      `サーバー応答時間が遅いです（${(responseTime / 1000).toFixed(1)}秒）。3秒以内を目標にしてください`
    );
  } else if (responseTime > 1000) {
    issues.push(
      `サーバー応答時間がやや遅いです（${(responseTime / 1000).toFixed(1)}秒）。1秒以内が理想的です`
    );
  }

  return {
    https,
    htmlSize,
    domElements,
    inlineStyleCount,
    inlineScriptCount,
    responseStatus,
    responseTime,
    issues,
  };
}
