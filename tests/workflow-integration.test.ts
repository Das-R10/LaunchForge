import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { createOrEnsureUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { generateImageAsset, generateMusicAsset } from "@/lib/providers/media-adapters";
import fs from "fs/promises";

describe("Database & Studio Media Integration", () => {
  it("creates user, persists project, and synthesizes real local assets", async () => {
    const email = `vitest-${Date.now()}@launchforge.test`;
    const user = await createOrEnsureUser({
      email,
      name: "Vitest Studio User",
      password: "Password123!",
    });

    const projectId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO projects (id, user_id, name, status, source_types)
       VALUES ($1, $2, 'Integration Demo', 'draft', '["manual"]'::jsonb)`,
      [projectId, user.id]
    );

    const img = await generateImageAsset({
      projectId,
      kind: "image",
      prompt: "Dark studio backdrop",
      aspectRatio: "16:9",
      title: "Integration Demo",
    });
    const imgStat = await fs.stat(img.localPath);
    expect(imgStat.size).toBeGreaterThan(200);

    const music = await generateMusicAsset({
      projectId,
      mood: "energetic-synth",
      tempo: "medium",
      durationSec: 10,
    });
    const musicStat = await fs.stat(music.localPath);
    expect(musicStat.size).toBeGreaterThan(1000);

    await dbQuery(`DELETE FROM users WHERE id = $1`, [user.id]);
    const deleted = await dbQueryOne(`SELECT id FROM users WHERE id = $1`, [user.id]);
    expect(deleted).toBeNull();
  });
});
