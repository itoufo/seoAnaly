import { HtmlParser } from '../scraper/parser';
import { ContentAnalysis } from '../types';

const MIN_TEXT_LENGTH = 300;
const OPTIMAL_TEXT_LENGTH = 1000;

export function analyzeContent(parser: HtmlParser): ContentAnalysis {
  const text = parser.getTextContent();
  const paragraphCount = parser.getParagraphCount();
  const listCount = parser.getListCount();
  const tableCount = parser.getTableCount();

  const textLength = text.length;
  const wordCount = countWords(text);
  const issues: string[] = [];

  // Check text length
  if (textLength < MIN_TEXT_LENGTH) {
    issues.push(
      `コンテンツが少なすぎます（${textLength}文字）。SEOには最低${MIN_TEXT_LENGTH}文字以上を推奨`
    );
  } else if (textLength < OPTIMAL_TEXT_LENGTH) {
    issues.push(
      `コンテンツがやや少なめです（${textLength}文字）。${OPTIMAL_TEXT_LENGTH}文字以上あるとより良いです`
    );
  }

  // Check paragraph structure
  if (paragraphCount === 0 && textLength > 100) {
    issues.push('段落（p）タグが使用されていません。コンテンツを段落で構造化してください');
  }

  // Check if content is too dense (no lists)
  if (textLength > 500 && listCount === 0) {
    issues.push('リスト（ul/ol）が使用されていません。読みやすさのためにリストの活用を検討してください');
  }

  return {
    textLength,
    paragraphCount,
    listCount,
    tableCount,
    wordCount,
    issues,
  };
}

function countWords(text: string): number {
  // Count Japanese characters and English words
  const japaneseChars = text.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g);
  const englishWords = text.match(/[a-zA-Z]+/g);

  const japaneseCount = japaneseChars?.length ?? 0;
  const englishCount = englishWords?.length ?? 0;

  // Japanese: roughly 1 character = 1 word equivalent
  // English: count actual words
  return Math.round(japaneseCount / 2) + englishCount;
}
