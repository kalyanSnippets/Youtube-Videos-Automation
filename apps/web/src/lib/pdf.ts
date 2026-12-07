import { chromium, type Browser } from "playwright-core";

/**
 * HTML → PDF with headless Chromium (playwright-core). On the VPS the browser is installed once by
 * deploy.sh (`playwright-core install chromium`); CHROMIUM_PATH can point to another Chrome.
 */
let browser: Promise<Browser> | null = null;

function getBrowser(): Promise<Browser> {
  browser ??= chromium
    .launch({ headless: true, args: ["--no-sandbox"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) })
    .then((b) => {
      b.on("disconnected", () => (browser = null));
      return b;
    });
  browser.catch(() => (browser = null));
  return browser;
}

export async function htmlToPdf(html: string): Promise<Buffer> {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
    return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
  } finally {
    await page.close().catch(() => undefined);
  }
}
