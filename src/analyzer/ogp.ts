import { HtmlParser } from '../scraper/parser';
import { OgpAnalysis } from '../types';

export function analyzeOgp(parser: HtmlParser): OgpAnalysis {
  const ogTags = parser.getOgTags();
  const twitterTags = parser.getTwitterTags();
  const issues: string[] = [];

  const ogTitle = ogTags['og:title'];
  const ogDescription = ogTags['og:description'];
  const ogImage = ogTags['og:image'];
  const ogUrl = ogTags['og:url'];
  const ogType = ogTags['og:type'];

  const twitterCard = twitterTags['twitter:card'];
  const twitterTitle = twitterTags['twitter:title'];
  const twitterDescription = twitterTags['twitter:description'];
  const twitterImage = twitterTags['twitter:image'];

  // OGP checks
  if (!ogTitle) {
    issues.push('og:titleが設定されていません。SNSでシェアされた際のタイトルを設定してください');
  }

  if (!ogDescription) {
    issues.push('og:descriptionが設定されていません。SNSでシェアされた際の説明文を設定してください');
  }

  if (!ogImage) {
    issues.push('og:imageが設定されていません。SNSでシェアされた際のサムネイル画像を設定してください');
  } else {
    // Check if image URL is absolute
    if (!ogImage.startsWith('http')) {
      issues.push('og:imageは絶対URLで指定する必要があります');
    }
  }

  if (!ogUrl) {
    issues.push('og:urlが設定されていません。ページの正規URLを設定してください');
  }

  if (!ogType) {
    issues.push('og:typeが設定されていません（website, article等）');
  }

  // Twitter Card checks
  if (!twitterCard) {
    issues.push('twitter:cardが設定されていません。Twitterでのカード表示タイプを指定してください');
  } else {
    const validCards = ['summary', 'summary_large_image', 'app', 'player'];
    if (!validCards.includes(twitterCard)) {
      issues.push(`twitter:cardの値が不正です（${twitterCard}）。summary, summary_large_image等を使用してください`);
    }
  }

  // Check for OGP fallback (Twitter uses OGP if twitter:* not set)
  if (!twitterTitle && !ogTitle) {
    issues.push('twitter:titleとog:titleの両方がありません。Twitterでの表示に影響します');
  }

  if (!twitterImage && !ogImage) {
    issues.push('twitter:imageとog:imageの両方がありません。Twitterでサムネイルが表示されません');
  }

  // Image size recommendation
  if (ogImage) {
    issues.push('（参考）og:imageは1200x630px以上を推奨。サイズが小さいと表示が粗くなる場合があります');
  }

  return {
    ogTitle,
    ogDescription,
    ogImage,
    ogUrl,
    ogType,
    twitterCard,
    twitterTitle,
    twitterDescription,
    twitterImage,
    issues,
  };
}
