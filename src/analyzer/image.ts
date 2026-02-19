import { HtmlParser } from '../scraper/parser';
import { ImageAnalysis, ImageItem } from '../types';

const MODERN_FORMATS = ['webp', 'avif'];

export function analyzeImages(parser: HtmlParser): ImageAnalysis {
  const rawImages = parser.getImages();
  const issues: string[] = [];
  const formats: Record<string, number> = {};

  const images: ImageItem[] = rawImages.map((img) => {
    const format = getImageFormat(img.src);
    formats[format] = (formats[format] || 0) + 1;

    return {
      src: img.src,
      alt: img.alt,
      hasAlt: img.alt !== null && img.alt.length > 0,
      isLazyLoaded: img.loading === 'lazy',
      format,
    };
  });

  const total = images.length;
  const withAlt = images.filter((img) => img.hasAlt).length;
  const withoutAlt = total - withAlt;
  const lazyLoaded = images.filter((img) => img.isLazyLoaded).length;

  // Check for missing alt attributes
  if (withoutAlt > 0) {
    issues.push(
      `${withoutAlt}枚の画像にalt属性がありません。アクセシビリティとSEOのために追加してください`
    );
  }

  // Check for empty alt attributes
  const emptyAlts = images.filter((img) => img.alt === '').length;
  if (emptyAlts > 0) {
    issues.push(
      `${emptyAlts}枚の画像のalt属性が空です。装飾画像でなければ説明を追加してください`
    );
  }

  // Check for lazy loading
  if (total > 3 && lazyLoaded === 0) {
    issues.push(
      '画像にlazy loading（loading="lazy"）が設定されていません。ページ速度改善のため検討してください'
    );
  }

  // Check for modern formats
  const modernFormatCount = MODERN_FORMATS.reduce(
    (sum, fmt) => sum + (formats[fmt] || 0),
    0
  );
  const oldFormatCount = total - modernFormatCount;

  if (total > 0 && oldFormatCount > 0) {
    const oldFormats = Object.entries(formats)
      .filter(([fmt]) => !MODERN_FORMATS.includes(fmt))
      .map(([fmt, count]) => `${fmt}: ${count}枚`)
      .join(', ');
    issues.push(
      `WebP/AVIFなどの最新フォーマットの使用を検討してください（現在: ${oldFormats}）`
    );
  }

  // Check alt quality (too short or generic)
  const shortAlts = images.filter(
    (img) => img.hasAlt && img.alt!.length < 5
  ).length;
  if (shortAlts > 0) {
    issues.push(
      `${shortAlts}枚の画像のalt属性が短すぎます（5文字未満）。より説明的なaltを検討してください`
    );
  }

  return {
    total,
    withAlt,
    withoutAlt,
    lazyLoaded,
    formats,
    images: images.slice(0, 50), // Limit to first 50 for report
    issues,
  };
}

function getImageFormat(src: string): string {
  if (!src) return 'unknown';

  // Handle data URLs
  if (src.startsWith('data:')) {
    const match = src.match(/data:image\/([^;]+)/);
    return match ? match[1] : 'unknown';
  }

  // Handle regular URLs
  const extension = src.split('?')[0].split('.').pop()?.toLowerCase();

  const formatMap: Record<string, string> = {
    jpg: 'jpeg',
    jpeg: 'jpeg',
    png: 'png',
    gif: 'gif',
    webp: 'webp',
    avif: 'avif',
    svg: 'svg',
    ico: 'ico',
  };

  return extension && formatMap[extension] ? formatMap[extension] : 'unknown';
}
