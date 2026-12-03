import { describe, expect, it } from "vitest";
import { parseGithubRepoUrl } from "@/lib/ingest/github";
import {
  generateCampaignCopy,
  generateCreativeConcepts,
  generateProductIntelligence,
  generateStoryboard,
} from "@/lib/ai/engine";

describe("GitHub Parsing & AI Synthesis Pipeline", () => {
  it("parses valid GitHub URLs and rejects invalid hosts", () => {
    expect(parseGithubRepoUrl("https://github.com/vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
    });
    expect(parseGithubRepoUrl("https://github.com/acme/launchforge.git/")).toEqual({
      owner: "acme",
      repo: "launchforge",
    });
    expect(() => parseGithubRepoUrl("https://gitlab.com/acme/app")).toThrow();
  });

  it("generates evidence-grounded intelligence, 3 concepts, timed storyboard, and marketing copy", async () => {
    const intel = await generateProductIntelligence({
      projectName: "PulseStack",
      github: {
        owner: "acme",
        repo: "pulsestack",
        fullName: "acme/pulsestack",
        htmlUrl: "https://github.com/acme/pulsestack",
        description: "Real-time release telemetry for TypeScript services",
        homepage: "https://pulsestack.dev",
        topics: ["observability", "typescript"],
        stars: 420,
        forks: 35,
        primaryLanguage: "TypeScript",
        languages: ["TypeScript", "SQL"],
        license: "MIT",
        defaultBranch: "main",
        readmeExcerpt:
          "# PulseStack\n- Sub-second commit correlation\n- OpenTelemetry ingest\n## Roadmap\n- [ ] Mobile alerting app",
        manifestSummary: {
          name: "pulsestack",
          version: "1.2.0",
          description: "Release telemetry",
          dependencies: ["next", "opentelemetry"],
          scripts: ["dev", "build"],
        },
        implementedPaths: ["src/app/api/ingest/route.ts", "src/lib/correlator.ts"],
        roadmapHints: ["Mobile alerting app"],
        keySourceSnippets: [],
      },
    });

    expect(intel.report.productName).toBeTruthy();
    expect(intel.report.coreFunctionality.some((f) => f.status === "implemented")).toBe(true);
    expect(intel.report.coreFunctionality.some((f) => f.status === "roadmap")).toBe(true);

    const concepts = await generateCreativeConcepts(intel.report, 20);
    expect(concepts.concepts).toHaveLength(3);
    expect(new Set(concepts.concepts.map((c) => c.conceptKey)).size).toBe(3);

    const sb20 = await generateStoryboard({
      report: intel.report,
      concept: concepts.concepts[0],
      targetDurationSec: 20,
    });
    const sum20 = sb20.scenes.reduce((acc, s) => acc + s.durationSec, 0);
    expect(Math.round(sum20)).toBe(20);
    expect(sb20.scenes[0].startSec).toBe(0);

    const copy = await generateCampaignCopy({
      report: intel.report,
      concept: concepts.concepts[0],
      productUrl: "https://github.com/acme/pulsestack",
    });
    expect(copy.copy.alternativeHooks).toHaveLength(3);
    expect(copy.copy.productHuntTagline.length).toBeLessThanOrEqual(60);
  });
});
