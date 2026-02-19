import { HtmlParser } from '../scraper/parser';
import { MetaAnalysis } from '../types';

const TITLE_MIN_LENGTH = 30;
const TITLE_MAX_LENGTH = 60;
const DESCRIPTION_MIN_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 160;

export function analyzeMeta(parser: HtmlParser): MetaAnalysis {
  const title = parser.getTitle();
  const description = parser.getMetaDescription();
  const viewport = parser.getMetaViewport();
  const canonical = parser.getCanonical();
  const robots = parser.getMetaRobots();
  const charset = parser.getCharset();

  // Title analysis
  const titleLength = title?.length ?? 0;
  const titleIssues: string[] = [];
  if (!title) {
    titleIssues.push('titleタグが存在しません');
  } else if (titleLength < TITLE_MIN_LENGTH) {
    titleIssues.push(`titleが短すぎます（${titleLength}文字）。${TITLE_MIN_LENGTH}〜${TITLE_MAX_LENGTH}文字を推奨`);
  } else if (titleLength > TITLE_MAX_LENGTH) {
    titleIssues.push(`titleが長すぎます（${titleLength}文字）。検索結果で途切れる可能性があります`);
  }

  // Description analysis
  const descriptionLength = description?.length ?? 0;
  const descriptionIssues: string[] = [];
  if (!description) {
    descriptionIssues.push('meta descriptionが存在しません');
  } else if (descriptionLength < DESCRIPTION_MIN_LENGTH) {
    descriptionIssues.push(`descriptionが短すぎます（${descriptionLength}文字）。${DESCRIPTION_MIN_LENGTH}〜${DESCRIPTION_MAX_LENGTH}文字を推奨`);
  } else if (descriptionLength > DESCRIPTION_MAX_LENGTH) {
    descriptionIssues.push(`descriptionが長すぎます（${descriptionLength}文字）。検索結果で途切れる可能性があります`);
  }

  // Viewport analysis
  const viewportIssues: string[] = [];
  if (!viewport) {
    viewportIssues.push('viewportメタタグが存在しません。モバイル対応に問題があります');
  } else if (!viewport.includes('width=device-width')) {
    viewportIssues.push('viewportにwidth=device-widthが設定されていません');
  }

  // Canonical analysis
  const canonicalIssues: string[] = [];
  let canonicalIsValid = false;
  if (canonical) {
    try {
      new URL(canonical);
      canonicalIsValid = true;
    } catch {
      canonicalIssues.push('canonical URLの形式が不正です');
    }
  }

  // Robots analysis
  const robotsLower = robots?.toLowerCase() ?? '';
  const noindex = robotsLower.includes('noindex');
  const nofollow = robotsLower.includes('nofollow');
  const robotsIssues: string[] = [];
  if (noindex) {
    robotsIssues.push('noindexが設定されています。検索エンジンにインデックスされません');
  }
  if (nofollow) {
    robotsIssues.push('nofollowが設定されています。リンクがフォローされません');
  }

  // Charset analysis
  const charsetIssues: string[] = [];
  const isUtf8 = charset?.toLowerCase().includes('utf-8') ?? false;
  if (!charset) {
    charsetIssues.push('文字エンコーディングが指定されていません');
  } else if (!isUtf8) {
    charsetIssues.push(`UTF-8以外の文字エンコーディング（${charset}）が使用されています`);
  }

  return {
    title: {
      exists: !!title,
      value: title,
      length: titleLength,
      isOptimal: titleLength >= TITLE_MIN_LENGTH && titleLength <= TITLE_MAX_LENGTH,
      issues: titleIssues,
    },
    description: {
      exists: !!description,
      value: description,
      length: descriptionLength,
      isOptimal: descriptionLength >= DESCRIPTION_MIN_LENGTH && descriptionLength <= DESCRIPTION_MAX_LENGTH,
      issues: descriptionIssues,
    },
    viewport: {
      exists: !!viewport,
      value: viewport,
      isResponsive: viewport?.includes('width=device-width') ?? false,
    },
    canonical: {
      exists: !!canonical,
      value: canonical,
      isValid: canonicalIsValid,
    },
    robots: {
      exists: !!robots,
      value: robots,
      noindex,
      nofollow,
    },
    charset: {
      exists: !!charset,
      value: charset,
      isUtf8,
    },
  };
}
