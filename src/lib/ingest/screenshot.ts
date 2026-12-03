import fs from "fs";
import crypto from "crypto";
import { chromium, type Browser } from "playwright-core";
import { validatePublicHttpUrl, isPrivateOrReservedIp } from "@/lib/security/ssrf";
import { saveStoredBuffer } from "@/lib/storage/adapter";
import { logger } from "@/lib/logger";
import net from "net";

export interface CapturedScreenshot {
  id: string;
  url: string;
  pageTitle: string;
  viewportLabel: "desktop" | "mobile";
  width: number;
  height: number;
  responsiveOk: boolean;
  storageKey: string;
  publicUrl: string;
  localPath: string;
  fileSizeBytes: number;
  authWallDetected: boolean;
}

const CANDIDATE_BROWSER_PATHS = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  process.env.REMOTION_CHROME_EXECUTABLE,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
].filter((p): p is string => Boolean(p));

export function findBrowserExecutable(): string | null {
  for (const p of CANDIDATE_BROWSER_PATHS) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // continue
    }
  }
  return null;
}

async function isSubresourceAllowed(rawUrl: string): Promise<boolean> {
  if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "metadata.google.internal"
    ) {
      return false;
    }
    if (net.isIP(host) && isPrivateOrReservedIp(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function captureWebsiteScreenshots(params: {
  projectId: string;
  urls: string[];
  includeMobile?: boolean;
  maxPages?: number;
}): Promise<{
  screenshots: CapturedScreenshot[];
  skipped: Array<{ url: string; reason: string }>;
  browserPath: string | null;
}> {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    return {
      screenshots: [],
      skipped: params.urls.map((url) => ({
        url,
        reason: "No Chromium/Chrome/Edge executable found on host for Playwright capture.",
      })),
      browserPath: null,
    };
  }

  const maxPages = Math.min(4, Math.max(1, params.maxPages ?? 3));
  const uniqueUrls = Array.from(new Set(params.urls.map((u) => u.trim()).filter(Boolean))).slice(
    0,
    maxPages
  );

  const screenshots: CapturedScreenshot[] = [];
  const skipped: Array<{ url: string; reason: string }> = [];

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    for (const rawUrl of uniqueUrls) {
      try {
        const safeUrl = await validatePublicHttpUrl(rawUrl);

        // 1. Desktop Capture (1440x900)
        const desktopCtx = await browser.newContext({
          viewport: { width: 1440, height: 900 },
          deviceScaleFactor: 1,
          ignoreHTTPSErrors: false,
          userAgent:
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 LaunchForgePreview/1.0",
        });

        await desktopCtx.route("**/*", async (route) => {
          const allowed = await isSubresourceAllowed(route.request().url());
          if (!allowed) {
            await route.abort("blockedbyclient");
          } else {
            await route.continue();
          }
        });

        const page = await desktopCtx.newPage();
        page.setDefaultTimeout(15_000);

        const resp = await page.goto(safeUrl.toString(), {
          waitUntil: "networkidle",
          timeout: 18_000,
        }).catch(() =>
          page.goto(safeUrl.toString(), {
            waitUntil: "domcontentloaded",
            timeout: 15_000,
          })
        );

        await page.waitForTimeout(700);

        const status = resp?.status() ?? 200;
        const finalUrl = page.url();
        const isAuthWall =
          status === 401 ||
          status === 403 ||
          /\/(login|signin|sign-in|auth)\b/i.test(new URL(finalUrl).pathname);

        if (isAuthWall) {
          skipped.push({
            url: rawUrl,
            reason: `Skipped private/authenticated page (status ${status}, final URL ${finalUrl}). LaunchForge never bypasses authentication.`,
          });
          await desktopCtx.close();
          continue;
        }

        const pageTitle = (await page.title()) || safeUrl.hostname;
        const layoutCheck = await page.evaluate(() => {
          const docEl = document.documentElement;
          const hasViewportMeta = Boolean(
            document.querySelector('meta[name="viewport"]')
          );
          const overflow = docEl.scrollWidth > window.innerWidth + 12;
          return { hasViewportMeta, overflow };
        });

        const desktopBuf = await page.screenshot({
          type: "png",
          fullPage: false,
        });
        const desktopId = crypto.randomUUID();
        const desktopStored = await saveStoredBuffer(
          `projects/${params.projectId}/screenshots/${desktopId}-desktop.png`,
          Buffer.from(desktopBuf),
          "image/png"
        );

        screenshots.push({
          id: desktopId,
          url: finalUrl,
          pageTitle,
          viewportLabel: "desktop",
          width: 1440,
          height: 900,
          responsiveOk: !layoutCheck.overflow,
          storageKey: desktopStored.storageKey,
          publicUrl: desktopStored.publicUrl,
          localPath: desktopStored.localPath,
          fileSizeBytes: desktopStored.sizeBytes,
          authWallDetected: false,
        });

        await desktopCtx.close();

        // 2. Optional Mobile Responsive Capture (390x844)
        if (params.includeMobile) {
          const mobileCtx = await browser.newContext({
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
            deviceScaleFactor: 2,
          });
          await mobileCtx.route("**/*", async (route) => {
            const allowed = await isSubresourceAllowed(route.request().url());
            if (!allowed) await route.abort("blockedbyclient");
            else await route.continue();
          });

          const mPage = await mobileCtx.newPage();
          mPage.setDefaultTimeout(14_000);
          await mPage.goto(safeUrl.toString(), {
            waitUntil: "domcontentloaded",
            timeout: 15_000,
          });
          await mPage.waitForTimeout(600);
          const mOverflow = await mPage.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth + 8
          );
          const mobileBuf = await mPage.screenshot({
            type: "png",
            fullPage: false,
          });
          const mobileId = crypto.randomUUID();
          const mobileStored = await saveStoredBuffer(
            `projects/${params.projectId}/screenshots/${mobileId}-mobile.png`,
            Buffer.from(mobileBuf),
            "image/png"
          );

          screenshots.push({
            id: mobileId,
            url: mPage.url(),
            pageTitle: `${pageTitle} (Mobile)`,
            viewportLabel: "mobile",
            width: 390,
            height: 844,
            responsiveOk: !mOverflow,
            storageKey: mobileStored.storageKey,
            publicUrl: mobileStored.publicUrl,
            localPath: mobileStored.localPath,
            fileSizeBytes: mobileStored.sizeBytes,
            authWallDetected: false,
          });

          await mobileCtx.close();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn("Playwright screenshot failed for URL", { url: rawUrl, error: msg });
        skipped.push({ url: rawUrl, reason: msg });
      }
    }
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }

  return { screenshots, skipped, browserPath: executablePath };
}
