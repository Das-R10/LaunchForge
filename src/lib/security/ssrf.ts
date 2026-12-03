import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "169.254.169.254",
  "0.0.0.0",
]);

function ipv4ToInt(ip: string): number {
  return ip
    .split(".")
    .map(Number)
    .reduce((acc, octet) => ((acc << 8) | octet) >>> 0, 0);
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.split("%")[0].toLowerCase();

  if (net.isIPv4(cleanIp)) {
    const blockedRanges: Array<[string, number]> = [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10], // CGNAT
      ["127.0.0.0", 8], // loopback
      ["169.254.0.0", 16], // link-local / cloud metadata
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4], // multicast
      ["240.0.0.0", 4], // reserved
    ];
    return blockedRanges.some(([base, bits]) => inCidr4(cleanIp, base, bits));
  }

  if (net.isIPv6(cleanIp)) {
    if (cleanIp === "::" || cleanIp === "::1") return true;
    if (cleanIp.startsWith("fc") || cleanIp.startsWith("fd")) return true; // ULA
    if (cleanIp.startsWith("fe80")) return true; // link-local
    if (cleanIp.startsWith("ff")) return true; // multicast
    if (cleanIp.startsWith("::ffff:")) {
      const mapped = cleanIp.replace("::ffff:", "");
      if (net.isIPv4(mapped)) {
        return isPrivateOrReservedIp(mapped);
      }
    }
    return false;
  }

  return true;
}

export async function validatePublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS URLs are permitted.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs containing credentials are not permitted.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localhost")
  ) {
    throw new Error(`Blocked internal hostname: ${hostname}`);
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("Access to private or reserved IP ranges is blocked.");
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error(`Could not resolve hostname: ${hostname}`);
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error(
        `Hostname ${hostname} resolved to a private or reserved IP address (${record.address}).`
      );
    }
  }

  return parsed;
}

export async function safePublicFetch(
  rawUrl: string,
  options: { timeoutMs?: number; maxBytes?: number; accept?: string } = {}
): Promise<{ finalUrl: string; contentType: string; text: string }> {
  const timeoutMs = options.timeoutMs ?? 12000;
  const maxBytes = options.maxBytes ?? 1_500_000;
  let currentUrl = await validatePublicHttpUrl(rawUrl);

  for (let redirects = 0; redirects < 4; redirects++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "LaunchForgeAI-Crawler/1.0 (+https://launchforge.ai)",
          Accept: options.accept || "text/html,application/xhtml+xml,text/plain",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) {
          throw new Error(`Redirect (${res.status}) missing Location header.`);
        }
        const nextUrl = new URL(loc, currentUrl).toString();
        currentUrl = await validatePublicHttpUrl(nextUrl);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${currentUrl.hostname}`);
      }

      const contentType = res.headers.get("content-type") || "text/html";
      const contentLength = Number(res.headers.get("content-length") || "0");
      if (contentLength > maxBytes) {
        throw new Error(`Response exceeded max allowed size (${maxBytes} bytes).`);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const text = await res.text();
        return {
          finalUrl: currentUrl.toString(),
          contentType,
          text: text.slice(0, maxBytes),
        };
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
          break;
        }
        chunks.push(value);
      }

      const combined = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      return {
        finalUrl: currentUrl.toString(),
        contentType,
        text: combined.toString("utf8"),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Too many redirects while fetching URL.");
}
