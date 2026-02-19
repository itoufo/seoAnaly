// SEO Analysis Types

export type DiagnosisPlan = 'quick' | 'standard' | 'full';

export interface AnalysisOptions {
  url: string;
  plan: DiagnosisPlan;
  output?: string;
  compare?: string[];
  pdf?: boolean;
}

// Meta Analysis
export interface MetaAnalysis {
  title: {
    exists: boolean;
    value: string | null;
    length: number;
    isOptimal: boolean; // 30-60 chars
    issues: string[];
  };
  description: {
    exists: boolean;
    value: string | null;
    length: number;
    isOptimal: boolean; // 120-160 chars
    issues: string[];
  };
  viewport: {
    exists: boolean;
    value: string | null;
    isResponsive: boolean;
  };
  canonical: {
    exists: boolean;
    value: string | null;
    isValid: boolean;
  };
  robots: {
    exists: boolean;
    value: string | null;
    noindex: boolean;
    nofollow: boolean;
  };
  charset: {
    exists: boolean;
    value: string | null;
    isUtf8: boolean;
  };
}

// Heading Analysis
export interface HeadingItem {
  tag: string;
  text: string;
  level: number;
}

export interface HeadingAnalysis {
  h1Count: number;
  h1Texts: string[];
  structure: HeadingItem[];
  hasProperHierarchy: boolean;
  issues: string[];
}

// Content Analysis
export interface ContentAnalysis {
  textLength: number;
  paragraphCount: number;
  listCount: number;
  tableCount: number;
  wordCount: number;
  issues: string[];
}

// Image Analysis
export interface ImageItem {
  src: string;
  alt: string | null;
  hasAlt: boolean;
  isLazyLoaded: boolean;
  format: string;
}

export interface ImageAnalysis {
  total: number;
  withAlt: number;
  withoutAlt: number;
  lazyLoaded: number;
  formats: Record<string, number>;
  images: ImageItem[];
  issues: string[];
}

// Link Analysis
export interface LinkItem {
  href: string;
  text: string;
  isInternal: boolean;
  isNofollow: boolean;
  isNewTab: boolean;
}

export interface LinkAnalysis {
  totalLinks: number;
  internalLinks: number;
  externalLinks: number;
  nofollowLinks: number;
  emptyAnchorTexts: number;
  links: LinkItem[];
  issues: string[];
}

// Technical Analysis
export interface TechnicalAnalysis {
  https: boolean;
  htmlSize: number;
  domElements: number;
  inlineStyleCount: number;
  inlineScriptCount: number;
  responseStatus: number;
  responseTime: number;
  issues: string[];
}

// OGP Analysis (Standard/Full)
export interface OgpAnalysis {
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogUrl: string | null;
  ogType: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  issues: string[];
}

// Structured Data Analysis (Standard/Full)
export interface StructuredDataItem {
  type: string;
  data: Record<string, unknown>;
}

export interface StructuredDataAnalysis {
  hasJsonLd: boolean;
  items: StructuredDataItem[];
  schemaTypes: string[];
  issues: string[];
}

// Robots/Sitemap Analysis (Standard/Full)
export interface RobotsAnalysis {
  exists: boolean;
  content: string | null;
  allowsIndexing: boolean;
  sitemapUrls: string[];
  issues: string[];
}

export interface SitemapAnalysis {
  exists: boolean;
  url: string | null;
  urlCount: number;
  issues: string[];
}

// Lighthouse Analysis (Standard/Full)
export interface LighthouseScore {
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
}

export interface CoreWebVitals {
  lcp: number | null; // Largest Contentful Paint
  fid: number | null; // First Input Delay
  cls: number | null; // Cumulative Layout Shift
  inp: number | null; // Interaction to Next Paint
}

export interface LighthouseAnalysis {
  scores: LighthouseScore;
  coreWebVitals?: CoreWebVitals;
  recommendations: string[];
  issues: string[];
}

// LLMO Analysis
export type AiBotStatus = 'allowed' | 'blocked' | 'unknown';

export interface LlmoAnalysis {
  // AI Crawler Access
  llmsTxt: { exists: boolean; hasH1: boolean; url: string | null };
  llmsFullTxt: { exists: boolean; url: string | null };
  aiBotAccess: {
    gptBot: AiBotStatus;
    claudeBot: AiBotStatus;
    perplexityBot: AiBotStatus;
    googleExtended: AiBotStatus;
    bytespider: AiBotStatus;
  };

  // Structured Data (LLMO specific)
  hasOrganizationSchema: boolean;
  hasAuthorSchema: boolean;
  hasFaqSchema: boolean;
  hasHowToSchema: boolean;
  hasBreadcrumbSchema: boolean;

  // Content AI Readability
  hasDefinitionSentence: boolean;
  definitionSentences: string[];
  hasQaStructure: boolean;
  qaCount: number;
  hasSummarySection: boolean;
  headingClarity: number;
  structuredContentRatio: number;

  // Entity & Trust
  hasAboutPageLink: boolean;
  hasAuthorInfo: boolean;
  citationCount: number;
  hasPublishDate: boolean;
  hasUpdateDate: boolean;

  issues: string[];
}

// AI Response Analysis
export interface AiResponseQuery {
  query: string;
  type: 'recognition' | 'topic' | 'reputation';
  response: string;
  recognized: boolean;
  sentiment: 'positive' | 'neutral' | 'negative' | 'unknown';
  detailLevel: 'high' | 'medium' | 'low' | 'none';
}

export interface AiResponseAnalysis {
  queries: AiResponseQuery[];
  overallRecognition: 'high' | 'medium' | 'low' | 'none';
  overallSentiment: 'positive' | 'neutral' | 'negative' | 'unknown';
  overallDetailLevel: 'high' | 'medium' | 'low' | 'none';
  issues: string[];
}

// Search Ranking Analysis
export interface SearchRankingQuery {
  query: string;
  rank: number | null; // null = not found in top 20
  topUrl: string | null; // the URL that ranked
}

export interface SearchRankingAnalysis {
  queries: SearchRankingQuery[];
  bestRank: number | null;
  averageRank: number | null; // average of found queries only
  queriesInTop10: number;
  queriesInTop20: number;
  totalQueries: number;
  issues: string[];
}

// Score Categories
export interface ScoreCategory {
  name: string;
  score: number;
  maxScore: number;
  weight: number;
  issues: string[];
}

// Full Analysis Result
export interface AnalysisResult {
  url: string;
  analyzedAt: string;
  plan: DiagnosisPlan;

  // Quick (梅)
  meta: MetaAnalysis;
  headings: HeadingAnalysis;
  content: ContentAnalysis;
  images: ImageAnalysis;
  links: LinkAnalysis;
  technical: TechnicalAnalysis;
  llmo: LlmoAnalysis;

  // Standard (竹)
  ogp?: OgpAnalysis;
  structuredData?: StructuredDataAnalysis;
  robots?: RobotsAnalysis;
  sitemap?: SitemapAnalysis;
  lighthouse?: LighthouseAnalysis;
  screenshot?: string; // base64 or file path

  // Full (松)
  lighthouseDetailed?: LighthouseAnalysis;
  competitors?: AnalysisResult[];
  mobileScreenshot?: string;
  desktopScreenshot?: string;

  // External evaluation (API key dependent)
  aiResponse?: AiResponseAnalysis;
  searchRanking?: SearchRankingAnalysis;

  // Scores
  totalScore: number;
  categories: ScoreCategory[];
  prioritizedActions: ActionItem[];
}

export interface ActionItem {
  priority: 'high' | 'medium' | 'low';
  category: string;
  issue: string;
  recommendation: string;
  impact: string;
  effort: 'easy' | 'medium' | 'hard';
}

// Page Data from Scraper
export interface PageData {
  url: string;
  html: string;
  status: number;
  responseTime: number;
  headers: Record<string, string>;
}
