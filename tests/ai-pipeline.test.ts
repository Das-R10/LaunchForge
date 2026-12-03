import { describe, expect, it } from "vitest";
import { parseGithubRepoUrl } from "@/lib/ingest/github";
import {
  generateCampaignCopy,
  generateCreativeConcepts,
  generateProductIntelligence,
  generateStoryboard,
} from "@/lib/ai/engine";
import {
  CampaignCopyOutputSchema,
  ProductIntelligenceReportSchema,
} from "@/lib/types";

describe("GitHub URL Parser", () => {
  it("extracts owner and repo from standard GitHub URLs", () => {
    expect(parseGithubRepoUrl("https://github.com/vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
    });
    expect(parseGithubRepoUrl("https://github.com/acme/forge.git")).toEqual({
      owner: "acme",
      repo: "forge",
    });
  });

  it("rejects non-GitHub URLs or incomplete paths", () => {
    expect(() => parseGithubRepoUrl("https://gitlab.com/a/b")).toThrow();
    expect(() => parseGithubRepoUrl("https://github.com/onlyowner")).toThrow();
  });
});

describe("AI Pipeline & Evidence Grounding", () => {
  it("generates validated intelligence, 3 concepts, exact-duration storyboard, and campaign copy", async () => {
    const intel = await generateProductIntelligence({
      projectName: "PulseStack",
      github: {
        owner: "acme",
        repo: "pulsestack",
        fullName: "acme/pulsestack",
        htmlUrl: "https://github.com/acme/pulsestack",
        description: "OpenTelemetry incident correlation platform",
        homepage: "https://pulsestack.dev",
        topics: ["observability", "opentelemetry"],
        stars: 420,
        forks: 28,
        primaryLanguage: "TypeScript",
        languages: ["TypeScript", "SQL"],
        license: "MIT",
        defaultBranch: "main",
        readmeExcerpt:
          "# PulseStack\n- Real-time latency correlation\n- Automated Slack root-cause summaries\n## Roadmap\n- [ ] Mobile pager app",
        manifestSummary: {
          name: "pulsestack",
          version: "1.2.0",
          description: "Incident automation",
          dependencies: ["next", "pg", "zod"],
          scripts: ["dev", "build"],
        },
        implementedPaths: ["src/app/api/ingest/route.ts", "src/lib/correlate.ts"],
        roadmapHints: ["Mobile pager app"],
        keySourceSnippets: [],
      },
      manual: null,
      website: null,
    });

    expect(() => ProductIntelligenceReportSchema.parse(intel.report)).not.toThrow();
    expect(
      intel.report.coreFunctionality.some((f) => f.status === "implemented")
    ).toBe(true);
    expect(
      intel.report.coreFunctionality.some((f) => f.status === "roadmap")
    ).toBe(true);

    const { concepts } = await generateCreativeConcepts(intel.report, 20);
    expect(concepts).toHaveLength(3);

    const sb = await generateStoryboard({
      report: intel.report,
      concept: concepts[0],
      targetDurationSec: 20,
    });
    const sumSec = sb.scenes.reduce((acc, s) => acc + s.durationSec, 0);
    expect(Math.round(sumSec)).toBe(20);
    expect(sb.scenes[0].startSec).toBe(0);

    const { copy } = await generateCampaignCopy({
      report: intel.report,
      concept: concepts[0],
      productUrl: "https://pulsestack.dev",
    });
    expect(() => CampaignCopyOutputSchema.parse(copy)).not.toThrow();
    expect(copy.alternativeHooks).toHaveLength(3);
  });
});
