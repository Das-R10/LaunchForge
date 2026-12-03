import { sanitizeUntrustedText } from "@/lib/security/sanitize";

export class GithubAuthRequiredError extends Error {
  status = 403;
  constructor(message: string) {
    super(message);
  }
}

export interface GithubEvidence {
  owner: string;
  repo: string;
  fullName: string;
  htmlUrl: string;
  description: string;
  homepage: string | null;
  topics: string[];
  stars: number;
  forks: number;
  primaryLanguage: string | null;
  languages: string[];
  license: string | null;
  defaultBranch: string;
  readmeExcerpt: string;
  manifestSummary: {
    name?: string;
    version?: string;
    description?: string;
    dependencies: string[];
    scripts: string[];
  };
  implementedPaths: string[];
  roadmapHints: string[];
  keySourceSnippets: Array<{ path: string; excerpt: string }>;
}

export function parseGithubRepoUrl(rawUrl: string): { owner: string; repo: string } {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid GitHub repository URL.");
  }
  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
    throw new Error("URL must point to github.com.");
  }
  const segments = url.pathname
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.git$/i, "")
    .split("/")
    .filter(Boolean);

  if (segments.length < 2) {
    throw new Error("GitHub URL must include both owner and repository name.");
  }
  return { owner: segments[0], repo: segments[1] };
}

async function githubFetchJson<T>(
  apiPath: string,
  token: string | null
): Promise<{ ok: boolean; status: number; rateLimited?: boolean; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "LaunchForgeAI/1.0",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`https://api.github.com${apiPath}`, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      const rateLimited =
        res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0";
      return { ok: false, status: res.status, rateLimited, data: null };
    }
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRawRepoFile(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  token: string | null
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.raw+json",
      "User-Agent": "LaunchForgeAI/1.0",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const encodedPath = filePath
      .split("/")
      .map(encodeURIComponent)
      .join("/");
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
      { headers, signal: controller.signal }
    );
    if (!res.ok) return null;
    const text = await res.text();
    return text.slice(0, 18000);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractRoadmapLines(readme: string): string[] {
  const lines = readme.split("\n");
  const hints: string[] = [];
  let inRoadmapSection = false;
  for (const line of lines) {
    if (/^#{1,3}\s+.*(roadmap|todo|upcoming|planned|future)/i.test(line)) {
      inRoadmapSection = true;
      continue;
    }
    if (inRoadmapSection && /^#{1,3}\s+/.test(line)) {
      inRoadmapSection = false;
    }
    if (inRoadmapSection && /^\s*[-*]\s+/.test(line)) {
      hints.push(sanitizeUntrustedText(line.replace(/^\s*[-*]\s+/, ""), 180));
    } else if (/^\s*-\s*\[\s\]\s+/.test(line)) {
      hints.push(sanitizeUntrustedText(line.replace(/^\s*-\s*\[\s\]\s+/, ""), 180));
    }
  }
  return hints.slice(0, 12);
}

export async function ingestGithubRepository(
  rawUrl: string,
  token: string | null
): Promise<GithubEvidence> {
  const { owner, repo } = parseGithubRepoUrl(rawUrl);

  const metaRes = await githubFetchJson<{
    full_name: string;
    html_url: string;
    description: string | null;
    homepage: string | null;
    topics?: string[];
    stargazers_count: number;
    forks_count: number;
    language: string | null;
    license?: { spdx_id?: string; name?: string } | null;
    default_branch: string;
    private?: boolean;
  }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, token);

  if (!metaRes.ok || !metaRes.data) {
    if (metaRes.rateLimited) {
      throw new Error(
        "GitHub public API rate limit reached (60 requests/hour without a token). Add GITHUB_TOKEN in .env.local or save a personal GitHub token in Account Settings."
      );
    }
    if (metaRes.status === 404 || metaRes.status === 401 || metaRes.status === 403) {
      if (!token) {
        throw new GithubAuthRequiredError(
          `Repository "${owner}/${repo}" could not be accessed publicly (HTTP ${metaRes.status}). If this is a private repository, authorize GitHub OAuth or add a GitHub access token in Settings.`
        );
      }
      throw new Error(
        `GitHub repository "${owner}/${repo}" returned HTTP ${metaRes.status}. Verify the URL and your token permissions.`
      );
    }
    throw new Error(`Failed to fetch GitHub repository metadata (HTTP ${metaRes.status}).`);
  }

  const meta = metaRes.data;
  const branch = meta.default_branch || "main";

  const [langsRes, treeRes] = await Promise.all([
    githubFetchJson<Record<string, number>>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`,
      token
    ),
    githubFetchJson<{ tree?: Array<{ path: string; type: string; size?: number }> }>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      token
    ),
  ]);

  const treeFiles = (treeRes.data?.tree || [])
    .filter((n) => n.type === "blob")
    .map((n) => n.path);

  // Locate README and manifests
  const readmePath =
    treeFiles.find((p) => /^readme(\.md|\.mdx|\.txt)?$/i.test(p)) || "README.md";
  const packageJsonPath = treeFiles.find((p) => p === "package.json");
  const pyprojectPath = treeFiles.find((p) => p === "pyproject.toml");

  const [readmeRaw, pkgRaw, pyRaw] = await Promise.all([
    fetchRawRepoFile(owner, repo, branch, readmePath, token),
    packageJsonPath
      ? fetchRawRepoFile(owner, repo, branch, packageJsonPath, token)
      : Promise.resolve(null),
    pyprojectPath
      ? fetchRawRepoFile(owner, repo, branch, pyprojectPath, token)
      : Promise.resolve(null),
  ]);

  const manifestSummary: GithubEvidence["manifestSummary"] = {
    dependencies: [],
    scripts: [],
  };

  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw) as {
        name?: string;
        version?: string;
        description?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        scripts?: Record<string, string>;
      };
      manifestSummary.name = pkg.name;
      manifestSummary.version = pkg.version;
      manifestSummary.description = pkg.description;
      manifestSummary.dependencies = Object.keys({
        ...(pkg.dependencies || {}),
      }).slice(0, 35);
      manifestSummary.scripts = Object.keys(pkg.scripts || {}).slice(0, 20);
    } catch {
      // ignore malformed package.json
    }
  } else if (pyRaw) {
    const depMatches = pyRaw.match(/[a-zA-Z0-9_-]+\s*[><=]/g) || [];
    manifestSummary.dependencies = depMatches
      .map((d) => d.replace(/[><=\s]/g, ""))
      .slice(0, 25);
  }

  // Pick representative implemented source files (routes, app entrypoints, core libs)
  const candidateFiles = treeFiles
    .filter(
      (p) =>
        /\.(ts|tsx|js|jsx|py|go|rs)$/i.test(p) &&
        !p.includes("node_modules/") &&
        !p.includes("dist/") &&
        !p.includes(".test.") &&
        !p.includes(".spec.") &&
        (p.includes("app/") ||
          p.includes("src/") ||
          p.includes("pages/") ||
          p.includes("api/") ||
          p.includes("routes") ||
          p.includes("lib/") ||
          p.endsWith("main.py") ||
          p.endsWith("index.ts"))
    )
    .slice(0, 5);

  const snippetTexts = await Promise.all(
    candidateFiles.map(async (filePath) => {
      const content = await fetchRawRepoFile(owner, repo, branch, filePath, token);
      return content
        ? { path: filePath, excerpt: sanitizeUntrustedText(content, 2000) }
        : null;
    })
  );

  const implementedPaths = treeFiles
    .filter(
      (p) =>
        !p.startsWith(".") &&
        !p.includes("node_modules/") &&
        (/\.(ts|tsx|py|go|rs|js|jsx)$/i.test(p) || p.endsWith("Dockerfile"))
    )
    .slice(0, 80);

  return {
    owner,
    repo,
    fullName: meta.full_name,
    htmlUrl: meta.html_url,
    description: sanitizeUntrustedText(meta.description || "", 500),
    homepage: meta.homepage || null,
    topics: meta.topics || [],
    stars: meta.stargazers_count,
    forks: meta.forks_count,
    primaryLanguage: meta.language,
    languages: Object.keys(langsRes.data || {}).slice(0, 8),
    license: meta.license?.spdx_id || meta.license?.name || null,
    defaultBranch: branch,
    readmeExcerpt: sanitizeUntrustedText(readmeRaw || "", 8000),
    manifestSummary,
    implementedPaths,
    roadmapHints: extractRoadmapLines(readmeRaw || ""),
    keySourceSnippets: snippetTexts.filter(
      (s): s is { path: string; excerpt: string } => s !== null
    ),
  };
}
