import { chromium, Browser, Page } from 'playwright';
import { PageData, DiagnosisPlan } from '../types';

export class PlaywrightScraper {
  private browser: Browser | null = null;

  async init(): Promise<void> {
    this.browser = await chromium.launch({
      headless: true,
    });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async fetchPage(url: string): Promise<PageData> {
    if (!this.browser) {
      await this.init();
    }

    const context = await this.browser!.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });
    const page = await context.newPage();
    const startTime = Date.now();

    try {
      const response = await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });

      const responseTime = Date.now() - startTime;
      const html = await page.content();
      const status = response?.status() ?? 0;
      const headers: Record<string, string> = {};

      const responseHeaders = response?.headers() ?? {};
      for (const [key, value] of Object.entries(responseHeaders)) {
        headers[key.toLowerCase()] = value;
      }

      return {
        url,
        html,
        status,
        responseTime,
        headers,
      };
    } finally {
      await page.close();
      await context.close();
    }
  }

  async takeScreenshot(
    url: string,
    options: { mobile?: boolean; fullPage?: boolean } = {}
  ): Promise<Buffer> {
    if (!this.browser) {
      await this.init();
    }

    const context = await this.browser!.newContext({
      viewport: options.mobile
        ? { width: 375, height: 812 }
        : { width: 1920, height: 1080 },
      userAgent: options.mobile
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
        : undefined,
      isMobile: options.mobile ?? false,
      hasTouch: options.mobile ?? false,
    });

    const page = await context.newPage();

    try {

      await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });

      const screenshot = await page.screenshot({
        fullPage: options.fullPage ?? false,
        type: 'png',
      });

      return screenshot;
    } finally {
      await page.close();
      await context.close();
    }
  }

  async getDomElementCount(url: string): Promise<number> {
    if (!this.browser) {
      await this.init();
    }

    const context = await this.browser!.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });
    const page = await context.newPage();

    try {
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      const count = await page.evaluate(() => {
        return document.getElementsByTagName('*').length;
      });

      return count;
    } finally {
      await page.close();
      await context.close();
    }
  }
  async fetchTextFile(url: string): Promise<{ exists: boolean; content: string | null; status: number }> {
    if (!this.browser) {
      await this.init();
    }

    const page = await this.browser!.newPage();

    try {
      const response = await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 10000,
      });

      const status = response?.status() ?? 0;

      if (status >= 200 && status < 300) {
        const content = await page.evaluate(() => document.body.innerText);
        return { exists: true, content, status };
      }

      return { exists: false, content: null, status };
    } catch {
      return { exists: false, content: null, status: 0 };
    } finally {
      await page.close();
    }
  }

  async fetchLlmsTxt(baseUrl: string): Promise<{ exists: boolean; content: string | null; hasH1: boolean }> {
    const origin = new URL(baseUrl).origin;
    const result = await this.fetchTextFile(`${origin}/llms.txt`);

    let hasH1 = false;
    if (result.content) {
      hasH1 = /^#\s+.+/m.test(result.content);
    }

    return { exists: result.exists, content: result.content, hasH1 };
  }

  async fetchLlmsFullTxt(baseUrl: string): Promise<{ exists: boolean }> {
    const origin = new URL(baseUrl).origin;
    const result = await this.fetchTextFile(`${origin}/llms-full.txt`);
    return { exists: result.exists };
  }

  async fetchRobotsTxt(baseUrl: string): Promise<{ exists: boolean; content: string | null }> {
    const origin = new URL(baseUrl).origin;
    const result = await this.fetchTextFile(`${origin}/robots.txt`);
    return { exists: result.exists, content: result.content };
  }
}

export const scraper = new PlaywrightScraper();
