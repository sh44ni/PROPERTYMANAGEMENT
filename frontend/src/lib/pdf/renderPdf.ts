import fs from 'fs';
import os from 'os';
import path from 'path';
import puppeteer, { type Browser } from 'puppeteer-core';

const MAX_CONCURRENT = 2;
const RENDER_TIMEOUT_MS = 25_000;

let activeRenders = 0;
const waitQueue: Array<() => void> = [];

async function acquireSlot(): Promise<void> {
  while (activeRenders >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => {
      waitQueue.push(resolve);
    });
  }
  activeRenders += 1;
}

function releaseSlot(): void {
  activeRenders = Math.max(0, activeRenders - 1);
  const next = waitQueue.shift();
  if (next) next();
}

function isAccessibleFile(filePath: string): boolean {
  try {
    fs.accessSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function findPuppeteerCachedChrome(): string | null {
  const cacheDirs = ['/root/.cache/puppeteer/chrome'];
  const homeCache = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
  if (!cacheDirs.includes(homeCache)) {
    cacheDirs.push(homeCache);
  }

  for (const cacheDir of cacheDirs) {
    try {
      const entries = fs.readdirSync(cacheDir).sort((a, b) => b.localeCompare(a));
      for (const entry of entries) {
        const candidates = [
          path.join(cacheDir, entry, 'chrome-linux64', 'chrome'),
          path.join(cacheDir, entry, 'chrome-linux', 'chrome'),
          path.join(cacheDir, entry, 'chrome-win64', 'chrome.exe'),
        ];
        for (const candidate of candidates) {
          if (isAccessibleFile(candidate)) return candidate;
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function resolveChromeExecutable(): string {
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  if (envPath && isAccessibleFile(envPath)) {
    return envPath;
  }

  const cachedChrome = findPuppeteerCachedChrome();
  if (cachedChrome) {
    return cachedChrome;
  }

  const systemCandidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);

  for (const candidate of systemCandidates) {
    if (isAccessibleFile(candidate)) return candidate;
  }

  // Snap Chromium is checked last because it requires pipe mode and is slower to boot
  if (isAccessibleFile('/snap/bin/chromium')) {
    return '/snap/bin/chromium';
  }

  throw new Error('Chrome/Chromium not found. Set PUPPETEER_EXECUTABLE_PATH or install Chrome.');
}

function shouldUsePipe(executablePath: string): boolean {
  if (process.env.PUPPETEER_PIPE === 'true') return true;
  if (process.env.PUPPETEER_PIPE === 'false') return false;
  return executablePath.toLowerCase().includes('snap');
}

export async function renderHtmlToPdf(html: string, timeoutMs = RENDER_TIMEOUT_MS): Promise<Buffer> {
  await acquireSlot();
  let browser: Browser | null = null;
  try {
    const executablePath = resolveChromeExecutable();
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      pipe: shouldUsePipe(executablePath),
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
      ],
    });

    const page = await browser.newPage();
    page.setDefaultTimeout(timeoutMs);
    page.setDefaultNavigationTimeout(timeoutMs);

    await page.setContent(html, { waitUntil: 'load', timeout: timeoutMs });
    await Promise.race([
      page.evaluate(() => document.fonts.ready),
      new Promise<void>((resolve) => setTimeout(resolve, 5000)),
    ]);

    const pdfBytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      timeout: timeoutMs,
    });

    return Buffer.from(pdfBytes);
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    releaseSlot();
  }
}
