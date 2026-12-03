import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import {
  createOrEnsureUser,
  hashPassword,
  verifyPassword,
  encryptSecret,
  decryptSecret,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import {
  generateProductIntelligence,
  generateCreativeConcepts,
  generateStoryboard,
  generateCampaignCopy,
  selectRecommendedDirectionAndStyle,
} from "@/lib/ai/engine";
import {
  generateImageAsset,
  generateMusicAsset,
} from "@/lib/providers/media-adapters";

describe("LaunchForge Core Workflow Integration", () => {
  it("hashes passwords, encrypts tokens, and signs session JWTs", () => {
    const hash = hashPassword("super-secure-123");
    expect(verifyPassword("super-secure-123", hash)).toBe(true);
    expect(verifyPassword("wrong-pass", hash)).toBe(false);

    const enc = encryptSecret("ghp_test_token_123456");
    expect(decryptSecret(enc)).toBe("ghp_test_token_123456");

    const token = signSessionToken("00000000-0000-0000-0000-000000000001", "a@b.com");
    const decoded = verifySessionToken(token);
    expect(decoded?.sub).toBe("00000000-0000-0000-0000-000000000001");
  });

  it("runs DB persistence, auto-selection, AI pipeline, and local asset generation", async () => {
    const email = `test-${crypto.randomUUID().slice(0, 8)}@launchforge.dev`;
    const user = await createOrEnsureUser({
      email,
      name: "Integration Tester",
      password: "Password123!",
    });
    expect(user.email).toBe(email);

    const projectId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO projects (id, user_id, name, status, source_types, manual_input, brand_kit)
       VALUES ($1, $2, $3, 'draft', '["manual"]'::jsonb, $4::jsonb, $5::jsonb)`,
      [
        projectId,
        user.id,
        "PulseStack",
        JSON.stringify({
          productName: "PulseStack",
          category: "Observability",
          targetAudience: "SREs and Founders",
          problemSolved: "Slow root-cause triage during incidents",
          keyFeatures: ["Commit correlation", "OpenTelemetry tracing", "Slack alerts"],
          usp: "Find the breaking commit in 10 seconds",
        }),
        JSON.stringify({ primaryColor: "#7C5CFF", secondaryColor: "#3B82F6" }),
      ]
    );

    const intel = await generateProductIntelligence({
      projectName: "PulseStack",
      manual: {
        productName: "PulseStack",
        problemSolved: "Slow root-cause triage during incidents",
        keyFeatures: ["Commit correlation", "OpenTelemetry tracing"],
      },
    });
    expect(intel.report.productName).toBe("PulseStack");
    expect(intel.report.coreFunctionality.length).toBeGreaterThan(0);

    const autoSelection = selectRecommendedDirectionAndStyle(intel.report);
    expect(autoSelection.aspectRatio).toBe("16:9");
    expect(autoSelection.durationSec).toBe(20);

    const concepts = await generateCreativeConcepts(intel.report, 20);
    expect(concepts.concepts).toHaveLength(3);

    const sb = await generateStoryboard({
      report: intel.report,
      concept: concepts.concepts[0],
      targetDurationSec: 20,
    });
    expect(sb.scenes.length).toBeGreaterThanOrEqual(4);
    const totalDur = sb.scenes.reduce((a, s) => a + s.durationSec, 0);
    expect(Math.round(totalDur)).toBe(20);

    const copyRes = await generateCampaignCopy({
      report: intel.report,
      concept: concepts.concepts[0],
      productUrl: "https://pulsestack.dev",
    });
    expect(copyRes.copy.alternativeHooks).toHaveLength(3);

    const img = await generateImageAsset({
      projectId,
      kind: "thumbnail",
      prompt: "PulseStack launch thumbnail",
      aspectRatio: "16:9",
    });
    expect(img.fileSizeBytes).toBeGreaterThan(100);

    const music = await generateMusicAsset({
      projectId,
      mood: "energetic-synth",
      tempo: "medium",
      durationSec: 10,
    });
    expect(music.fileSizeBytes).toBeGreaterThan(1000);

    const checkRow = await dbQueryOne<{ id: string }>(
      `SELECT id FROM projects WHERE id = $1`,
      [projectId]
    );
    expect(checkRow?.id).toBe(projectId);
  });
});
