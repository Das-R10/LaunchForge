import * as cheerio from "cheerio";
import { safePublicFetch } from "@/lib/security/ssrf";
import { sanitizeUntrustedText } from "@/lib/security/sanitize";

export interface WebsiteEvidence {
  url: string;
  finalUrl: string;
  title: string;
  description: string;
  headings: string[];
  featureSignals: string[];
  pricingSignals: string[];
  brandColors: string[];
  navLinks: string[];
  bodyExcerpt: string;
  crawledPages: string[];
}

function extractHexColors(html: string, themeColor?: string): string[] {
  const found = new Set<string>();
  if (themeColor && /^#[0-9a-f]{3,8}$/i.test(themeColor.trim())) {
    found.add(themeColor.trim().toUpperCase());
  }
  const matches = html.match(/#[0-9a-fA-F]{6}\b/g) || [];
  const ignored = new Set(["#FFFFFF", "#000000", "#F9FAFB", "#111827", "#E5E7EB"]);
  for (const hex of matches) {
    const upper = hex.toUpperCase();
    if (!ignored.has(upper)) {
      found.add(upper);
    }
    if (found.size >= 6) break;
  }
  return Array.from(found);
}

export async function ingestWebsiteUrl(rawUrl: string): Promise<WebsiteEvidence> {
  const mainPage = await safePublicFetch(rawUrl);
  const $ = cheerio.load(mainPage.text);

  const title = sanitizeUntrustedText(
    $("title").first().text() ||
      $('meta[property="og:title"]').attr("content") ||
      "",
    200
  );

  const description = sanitizeUntrustedText(
    $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      "",
    600
  );

  const themeColor = $('meta[name="theme-color"]').attr("content");
  const brandColors = extractHexColors(mainPage.text, themeColor);

  // Strip scripts/styles before reading text
  $("script, style, noscript, svg").remove();

  const headings: string[] = [];
  $("h1, h2, h3").each((_, el) => {
    const txt = sanitizeUntrustedText($(el).text(), 180);
    if (txt && txt.length > 2 && headings.length < 25) {
      headings.push(txt);
    }
  });

  const featureSignals: string[] = [];
  $("li, [class*='feature'], [class*='benefit'], [class*='card'] p").each(
    (_, el) => {
      const txt = sanitizeUntrustedText($(el).text(), 220);
      if (txt.length > 15 && txt.length < 200 && featureSignals.length < 25) {
        if (!featureSignals.includes(txt)) {
          featureSignals.push(txt);
        }
      }
    }
  );

  const pricingSignals: string[] = [];
  $("[class*='price'], [class*='pricing'], [id*='pricing']").each((_, el) => {
    const txt = sanitizeUntrustedText($(el).text(), 280);
    if (txt.length > 10 && pricingSignals.length < 8) {
      pricingSignals.push(txt);
    }
  });

  const origin = new URL(mainPage.finalUrl).origin;
  const candidateSubpages: string[] = [];
  const navLinks: string[] = [];

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const text = sanitizeUntrustedText($(el).text(), 60);
    if (text) navLinks.push(text);
    try {
      const resolved = new URL(href, mainPage.finalUrl);
      if (
        resolved.origin === origin &&
        /\/(features|pricing|product|about|docs|solutions)/i.test(resolved.pathname) &&
        !candidateSubpages.includes(resolved.toString())
      ) {
        candidateSubpages.push(resolved.toString());
      }
    } catch {
      // ignore invalid href
    }
  });

  const crawledPages = [mainPage.finalUrl];
  let extraBody = "";

  for (const subUrl of candidateSubpages.slice(0, 2)) {
    try {
      const sub = await safePublicFetch(subUrl, { timeoutMs: 8000, maxBytes: 750_000 });
      crawledPages.push(sub.finalUrl);
      const sub$ = cheerio.load(sub.text);
      sub$("script, style, noscript, svg").remove();
      sub$("h1, h2").each((_, el) => {
        const txt = sanitizeUntrustedText(sub$(el).text(), 160);
        if (txt && headings.length < 35 && !headings.includes(txt)) {
          headings.push(txt);
        }
      });
      if (/pricing/i.test(sub.finalUrl)) {
        const pt = sanitizeUntrustedText(sub$("main, body").text(), 900);
        if (pt) pricingSignals.push(pt);
      } else {
        extraBody += "\n" + sanitizeUntrustedText(sub$("main, body").text(), 2500);
      }
    } catch {
      // skip failing subpages cleanly
    }
  }

  const bodyExcerpt = sanitizeUntrustedText(
    `${$("main").text() || $("body").text()}\n${extraBody}`,
    7500
  );

  return {
    url: rawUrl,
    finalUrl: mainPage.finalUrl,
    title,
    description,
    headings,
    featureSignals,
    pricingSignals,
    brandColors,
    navLinks: Array.from(new Set(navLinks)).slice(0, 20),
    bodyExcerpt,
    crawledPages,
  };
}
