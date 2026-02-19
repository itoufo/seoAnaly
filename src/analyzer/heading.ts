import { HtmlParser } from '../scraper/parser';
import { HeadingAnalysis, HeadingItem } from '../types';

export function analyzeHeadings(parser: HtmlParser): HeadingAnalysis {
  const headings = parser.getHeadings();
  const issues: string[] = [];

  // Count H1s
  const h1s = headings.filter((h) => h.level === 1);
  const h1Count = h1s.length;
  const h1Texts = h1s.map((h) => h.text);

  // Check H1 count
  if (h1Count === 0) {
    issues.push('H1タグが存在しません。ページの主題を示すH1を1つ追加してください');
  } else if (h1Count > 1) {
    issues.push(`H1タグが${h1Count}個あります。H1は1ページに1つが推奨です`);
  }

  // Check hierarchy
  const hasProperHierarchy = checkHierarchy(headings, issues);

  // Check empty headings
  const emptyHeadings = headings.filter((h) => !h.text || h.text.length === 0);
  if (emptyHeadings.length > 0) {
    issues.push(`空の見出しタグが${emptyHeadings.length}個あります`);
  }

  // Check very long headings
  const longHeadings = headings.filter((h) => h.text.length > 70);
  if (longHeadings.length > 0) {
    issues.push(`70文字を超える長い見出しが${longHeadings.length}個あります`);
  }

  const structure: HeadingItem[] = headings.map((h) => ({
    tag: h.tag,
    text: h.text.substring(0, 100) + (h.text.length > 100 ? '...' : ''),
    level: h.level,
  }));

  return {
    h1Count,
    h1Texts,
    structure,
    hasProperHierarchy,
    issues,
  };
}

function checkHierarchy(
  headings: { tag: string; text: string; level: number }[],
  issues: string[]
): boolean {
  if (headings.length === 0) return true;

  let isProper = true;
  let previousLevel = 0;

  for (let i = 0; i < headings.length; i++) {
    const current = headings[i];

    // First heading should be H1
    if (i === 0 && current.level !== 1) {
      issues.push('最初の見出しがH1ではありません');
      isProper = false;
    }

    // Check for skipped levels (e.g., H1 -> H3, skipping H2)
    if (previousLevel > 0 && current.level > previousLevel + 1) {
      issues.push(
        `見出しレベルが飛んでいます（H${previousLevel}の後にH${current.level}）`
      );
      isProper = false;
    }

    previousLevel = current.level;
  }

  return isProper;
}
