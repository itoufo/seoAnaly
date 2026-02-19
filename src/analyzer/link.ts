import { HtmlParser } from '../scraper/parser';
import { LinkAnalysis, LinkItem } from '../types';

export function analyzeLinks(parser: HtmlParser): LinkAnalysis {
  const rawLinks = parser.getLinks();
  const pageUrl = new URL(parser.url);
  const issues: string[] = [];

  const links: LinkItem[] = rawLinks.map((link) => {
    const isInternal = checkIfInternal(link.href, pageUrl);
    const isNofollow = link.rel?.includes('nofollow') ?? false;
    const isNewTab = link.target === '_blank';

    return {
      href: link.href,
      text: link.text.substring(0, 100),
      isInternal,
      isNofollow,
      isNewTab,
    };
  });

  const totalLinks = links.length;
  const internalLinks = links.filter((l) => l.isInternal).length;
  const externalLinks = totalLinks - internalLinks;
  const nofollowLinks = links.filter((l) => l.isNofollow).length;
  const emptyAnchorTexts = links.filter((l) => !l.text || l.text.trim() === '').length;

  // Check for empty anchor texts
  if (emptyAnchorTexts > 0) {
    issues.push(
      `${emptyAnchorTexts}個のリンクにアンカーテキストがありません。クリック可能な要素には説明的なテキストを追加してください`
    );
  }

  // Check internal link count
  if (totalLinks > 0 && internalLinks === 0) {
    issues.push('内部リンクがありません。サイト内の関連ページへのリンクを追加してください');
  }

  // Check for excessive external links
  if (externalLinks > totalLinks * 0.5 && totalLinks > 10) {
    issues.push(
      `外部リンクの割合が高いです（${externalLinks}/${totalLinks}）。内部リンクを増やすことを検討してください`
    );
  }

  // Check for generic anchor texts
  const genericTexts = ['こちら', 'ここ', 'クリック', 'click here', 'here', 'more', '詳細'];
  const genericAnchors = links.filter((l) =>
    genericTexts.some((gt) => l.text.toLowerCase().includes(gt))
  ).length;
  if (genericAnchors > 0) {
    issues.push(
      `${genericAnchors}個のリンクに汎用的なアンカーテキスト（「こちら」「クリック」など）が使用されています。より説明的なテキストを推奨`
    );
  }

  // Check for broken hash links
  const hashLinks = links.filter((l) => l.href.startsWith('#') && l.href !== '#');
  if (hashLinks.length > 0) {
    issues.push(
      `ページ内リンク（#）が${hashLinks.length}個あります。対応するIDが存在することを確認してください`
    );
  }

  // Check for javascript: links
  const jsLinks = links.filter((l) => l.href.toLowerCase().startsWith('javascript:'));
  if (jsLinks.length > 0) {
    issues.push(
      `javascript:リンクが${jsLinks.length}個あります。アクセシビリティの観点から通常のリンクに置き換えることを推奨`
    );
  }

  // External links without noopener
  const externalWithoutNoopener = rawLinks.filter((l) => {
    const isExternal = !checkIfInternal(l.href, pageUrl);
    const hasNoopener = l.rel?.includes('noopener') ?? false;
    return isExternal && l.target === '_blank' && !hasNoopener;
  }).length;
  if (externalWithoutNoopener > 0) {
    issues.push(
      `${externalWithoutNoopener}個の外部リンク（target="_blank"）にrel="noopener"がありません。セキュリティ上追加を推奨`
    );
  }

  return {
    totalLinks,
    internalLinks,
    externalLinks,
    nofollowLinks,
    emptyAnchorTexts,
    links: links.slice(0, 100), // Limit for report
    issues,
  };
}

function checkIfInternal(href: string, pageUrl: URL): boolean {
  if (!href) return false;

  // Hash links are internal
  if (href.startsWith('#')) return true;

  // Relative paths are internal
  if (href.startsWith('/') && !href.startsWith('//')) return true;

  // Check absolute URLs
  try {
    const linkUrl = new URL(href, pageUrl.origin);
    return linkUrl.hostname === pageUrl.hostname;
  } catch {
    // Invalid URL, treat as internal (relative path)
    return !href.includes('://');
  }
}
