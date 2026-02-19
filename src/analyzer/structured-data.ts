import { HtmlParser } from '../scraper/parser';
import { StructuredDataAnalysis, StructuredDataItem } from '../types';

const COMMON_SCHEMA_TYPES = [
  'Organization',
  'Person',
  'Article',
  'NewsArticle',
  'BlogPosting',
  'Product',
  'LocalBusiness',
  'WebSite',
  'WebPage',
  'BreadcrumbList',
  'FAQPage',
  'HowTo',
  'Event',
  'Recipe',
  'Review',
  'VideoObject',
];

export function analyzeStructuredData(parser: HtmlParser): StructuredDataAnalysis {
  const jsonLdItems = parser.getJsonLd();
  const issues: string[] = [];
  const items: StructuredDataItem[] = [];
  const schemaTypes: string[] = [];

  const hasJsonLd = jsonLdItems.length > 0;

  if (!hasJsonLd) {
    issues.push(
      '構造化データ（JSON-LD）が見つかりません。リッチリザルト表示のため追加を検討してください'
    );
  }

  for (const jsonLd of jsonLdItems) {
    const type = extractType(jsonLd);
    if (type) {
      schemaTypes.push(type);
      items.push({
        type,
        data: jsonLd,
      });

      // Validate common required properties
      validateSchemaItem(type, jsonLd, issues);
    }
  }

  // Suggest common types if missing
  if (hasJsonLd && !schemaTypes.includes('WebSite')) {
    issues.push('（参考）WebSiteスキーマの追加を検討してください。サイト検索ボックスの表示に有効です');
  }

  if (hasJsonLd && !schemaTypes.includes('BreadcrumbList')) {
    issues.push(
      '（参考）BreadcrumbListスキーマの追加を検討してください。パンくずリストがリッチリザルトで表示されます'
    );
  }

  return {
    hasJsonLd,
    items,
    schemaTypes,
    issues,
  };
}

function extractType(jsonLd: Record<string, unknown>): string | null {
  const type = jsonLd['@type'];
  if (typeof type === 'string') {
    return type;
  }
  if (Array.isArray(type) && type.length > 0) {
    return type[0] as string;
  }
  return null;
}

function validateSchemaItem(
  type: string,
  data: Record<string, unknown>,
  issues: string[]
): void {
  switch (type) {
    case 'Article':
    case 'NewsArticle':
    case 'BlogPosting':
      if (!data.headline) {
        issues.push(`${type}スキーマにheadlineプロパティがありません`);
      }
      if (!data.author) {
        issues.push(`${type}スキーマにauthorプロパティがありません`);
      }
      if (!data.datePublished) {
        issues.push(`${type}スキーマにdatePublishedプロパティがありません`);
      }
      if (!data.image) {
        issues.push(`${type}スキーマにimageプロパティがありません`);
      }
      break;

    case 'Product':
      if (!data.name) {
        issues.push('Productスキーマにnameプロパティがありません');
      }
      if (!data.offers) {
        issues.push('Productスキーマにoffersプロパティがありません。価格情報を追加してください');
      }
      if (!data.image) {
        issues.push('Productスキーマにimageプロパティがありません');
      }
      break;

    case 'Organization':
    case 'LocalBusiness':
      if (!data.name) {
        issues.push(`${type}スキーマにnameプロパティがありません`);
      }
      if (!data.logo && type === 'Organization') {
        issues.push('Organizationスキーマにlogoプロパティがありません');
      }
      break;

    case 'BreadcrumbList':
      if (!data.itemListElement) {
        issues.push('BreadcrumbListスキーマにitemListElementプロパティがありません');
      }
      break;

    case 'FAQPage':
      if (!data.mainEntity) {
        issues.push('FAQPageスキーマにmainEntityプロパティがありません');
      }
      break;
  }
}
