import * as cheerio from 'cheerio';
import { PageData } from '../types';

export class HtmlParser {
  private $: cheerio.CheerioAPI;
  private pageData: PageData;

  constructor(pageData: PageData) {
    this.pageData = pageData;
    this.$ = cheerio.load(pageData.html);
  }

  get html(): string {
    return this.pageData.html;
  }

  get url(): string {
    return this.pageData.url;
  }

  get status(): number {
    return this.pageData.status;
  }

  get responseTime(): number {
    return this.pageData.responseTime;
  }

  get headers(): Record<string, string> {
    return this.pageData.headers;
  }

  // Meta tags
  getTitle(): string | null {
    return this.$('title').text() || null;
  }

  getMetaDescription(): string | null {
    return this.$('meta[name="description"]').attr('content') || null;
  }

  getMetaViewport(): string | null {
    return this.$('meta[name="viewport"]').attr('content') || null;
  }

  getCanonical(): string | null {
    return this.$('link[rel="canonical"]').attr('href') || null;
  }

  getMetaRobots(): string | null {
    return this.$('meta[name="robots"]').attr('content') || null;
  }

  getCharset(): string | null {
    const metaCharset = this.$('meta[charset]').attr('charset');
    if (metaCharset) return metaCharset;

    const contentType = this.$('meta[http-equiv="Content-Type"]').attr('content');
    if (contentType) {
      const match = contentType.match(/charset=([^\s;]+)/i);
      return match ? match[1] : null;
    }
    return null;
  }

  // Headings
  getHeadings(): { tag: string; text: string; level: number }[] {
    const headings: { tag: string; text: string; level: number }[] = [];
    this.$('h1, h2, h3, h4, h5, h6').each((_, el) => {
      const tag = el.tagName.toLowerCase();
      const text = this.$(el).text().trim();
      const level = parseInt(tag.replace('h', ''), 10);
      headings.push({ tag, text, level });
    });
    return headings;
  }

  // Content
  getTextContent(): string {
    // Remove script and style tags
    const clone = this.$.root().clone();
    clone.find('script, style, noscript').remove();
    return clone.text().replace(/\s+/g, ' ').trim();
  }

  getParagraphCount(): number {
    return this.$('p').length;
  }

  getListCount(): number {
    return this.$('ul, ol').length;
  }

  getTableCount(): number {
    return this.$('table').length;
  }

  // Images
  getImages(): { src: string; alt: string | null; loading: string | null }[] {
    const images: { src: string; alt: string | null; loading: string | null }[] = [];
    this.$('img').each((_, el) => {
      const src = this.$(el).attr('src') || '';
      const alt = this.$(el).attr('alt') ?? null;
      const loading = this.$(el).attr('loading') ?? null;
      images.push({ src, alt, loading });
    });
    return images;
  }

  // Links
  getLinks(): { href: string; text: string; rel: string | null; target: string | null }[] {
    const links: { href: string; text: string; rel: string | null; target: string | null }[] = [];
    this.$('a[href]').each((_, el) => {
      const href = this.$(el).attr('href') || '';
      const text = this.$(el).text().trim();
      const rel = this.$(el).attr('rel') ?? null;
      const target = this.$(el).attr('target') ?? null;
      links.push({ href, text, rel, target });
    });
    return links;
  }

  // OGP
  getOgTags(): Record<string, string | null> {
    return {
      'og:title': this.$('meta[property="og:title"]').attr('content') || null,
      'og:description': this.$('meta[property="og:description"]').attr('content') || null,
      'og:image': this.$('meta[property="og:image"]').attr('content') || null,
      'og:url': this.$('meta[property="og:url"]').attr('content') || null,
      'og:type': this.$('meta[property="og:type"]').attr('content') || null,
    };
  }

  // Twitter Cards
  getTwitterTags(): Record<string, string | null> {
    return {
      'twitter:card': this.$('meta[name="twitter:card"]').attr('content') || null,
      'twitter:title': this.$('meta[name="twitter:title"]').attr('content') || null,
      'twitter:description': this.$('meta[name="twitter:description"]').attr('content') || null,
      'twitter:image': this.$('meta[name="twitter:image"]').attr('content') || null,
    };
  }

  // JSON-LD
  getJsonLd(): Record<string, unknown>[] {
    const jsonLdScripts: Record<string, unknown>[] = [];
    this.$('script[type="application/ld+json"]').each((_, el) => {
      try {
        const content = this.$(el).html();
        if (content) {
          jsonLdScripts.push(JSON.parse(content));
        }
      } catch {
        // Invalid JSON, skip
      }
    });
    return jsonLdScripts;
  }

  // Inline styles and scripts count
  getInlineStyleCount(): number {
    return this.$('style').length + this.$('[style]').length;
  }

  getInlineScriptCount(): number {
    let count = 0;
    this.$('script').each((_, el) => {
      const src = this.$(el).attr('src');
      if (!src) count++;
    });
    return count;
  }

  // HTML size
  getHtmlSize(): number {
    return Buffer.byteLength(this.pageData.html, 'utf8');
  }

  // --- LLMO Analysis Methods ---

  // Detect definition sentences (「〇〇とは」patterns)
  getDefinitionSentences(): string[] {
    const text = this.getTextContent();
    const patterns = [
      /[^\s。]{2,30}とは[、,].{5,100}[。.]/g,
      /[^\s。]{2,30}\s*(?:is|are|refers to|means)\s+.{5,100}[.]/gi,
      /[^\s。]{2,30}とは[^\s。]{5,100}(?:です|ます|こと|もの)[。.]/g,
    ];

    const sentences: string[] = [];
    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches) {
        for (const match of matches) {
          if (sentences.length < 10) {
            sentences.push(match.substring(0, 120));
          }
        }
      }
    }
    return sentences;
  }

  // Detect Q&A structure (FAQ-like patterns)
  getQaStructures(): { question: string; hasAnswer: boolean }[] {
    const qaItems: { question: string; hasAnswer: boolean }[] = [];

    // Check for FAQ schema in headings
    this.$('h2, h3, h4, dt').each((_, el) => {
      const text = this.$(el).text().trim();
      if (text.match(/[？?]$/) || text.match(/^(Q\.|Q:|質問|FAQ)/i)) {
        const nextEl = this.$(el).next();
        const hasAnswer = nextEl.length > 0 && nextEl.text().trim().length > 10;
        qaItems.push({ question: text.substring(0, 100), hasAnswer });
      }
    });

    // Check for dl/dt/dd structure
    this.$('dl').each((_, dl) => {
      this.$(dl).find('dt').each((_, dt) => {
        const question = this.$(dt).text().trim();
        const dd = this.$(dt).next('dd');
        const hasAnswer = dd.length > 0 && dd.text().trim().length > 10;
        if (question.length > 5 && !qaItems.some((q) => q.question === question)) {
          qaItems.push({ question: question.substring(0, 100), hasAnswer });
        }
      });
    });

    return qaItems;
  }

  // Detect summary/conclusion sections
  hasSummarySection(): boolean {
    const summaryKeywords = ['まとめ', '結論', '要約', 'summary', 'conclusion', 'key takeaway'];
    let found = false;

    this.$('h2, h3').each((_, el) => {
      const text = this.$(el).text().trim().toLowerCase();
      if (summaryKeywords.some((kw) => text.includes(kw))) {
        found = true;
        return false; // break
      }
    });

    return found;
  }

  // Check for about/company page links
  hasAboutPageLink(): boolean {
    const aboutPatterns = [
      /\/about/i, /\/company/i, /\/corporate/i,
      /\/kaisha/i, /\/about-us/i, /\/profile/i,
    ];

    let found = false;
    this.$('a[href]').each((_, el) => {
      const href = this.$(el).attr('href') || '';
      const text = this.$(el).text().trim();

      if (
        aboutPatterns.some((p) => p.test(href)) ||
        /会社概要|会社案内|about\s*us|企業情報|運営者情報/i.test(text)
      ) {
        found = true;
        return false; // break
      }
    });

    return found;
  }

  // Detect author information
  getAuthorInfo(): { found: boolean; name: string | null } {
    // Check meta author
    const metaAuthor = this.$('meta[name="author"]').attr('content') || null;
    if (metaAuthor) return { found: true, name: metaAuthor };

    // Check common author patterns in HTML
    const authorSelectors = [
      '[class*="author"]', '[id*="author"]',
      '[class*="writer"]', '[class*="byline"]',
      '[rel="author"]', '.author-name', '.post-author',
    ];

    for (const selector of authorSelectors) {
      const el = this.$(selector).first();
      if (el.length > 0) {
        const text = el.text().trim();
        if (text.length > 1 && text.length < 100) {
          return { found: true, name: text };
        }
      }
    }

    return { found: false, name: null };
  }

  // Count citations (blockquote, cite elements)
  getCitationCount(): number {
    return this.$('blockquote').length + this.$('cite').length + this.$('q').length;
  }

  // Check for publish/update dates
  getDateInfo(): { hasPublishDate: boolean; hasUpdateDate: boolean } {
    let hasPublishDate = false;
    let hasUpdateDate = false;

    // Check time elements
    this.$('time[datetime]').each((_, el) => {
      const itemprop = this.$(el).attr('itemprop') || '';
      if (itemprop.includes('datePublished') || itemprop.includes('dateCreated')) {
        hasPublishDate = true;
      }
      if (itemprop.includes('dateModified')) {
        hasUpdateDate = true;
      }
    });

    // Check meta tags
    if (this.$('meta[property="article:published_time"]').length > 0) {
      hasPublishDate = true;
    }
    if (this.$('meta[property="article:modified_time"]').length > 0) {
      hasUpdateDate = true;
    }

    // Check JSON-LD for dates
    const jsonLd = this.getJsonLd();
    for (const ld of jsonLd) {
      if (ld.datePublished) hasPublishDate = true;
      if (ld.dateModified) hasUpdateDate = true;
    }

    return { hasPublishDate, hasUpdateDate };
  }

  // Get heading texts for clarity analysis
  getHeadingTexts(): string[] {
    const texts: string[] = [];
    this.$('h1, h2, h3').each((_, el) => {
      texts.push(this.$(el).text().trim());
    });
    return texts;
  }
}
