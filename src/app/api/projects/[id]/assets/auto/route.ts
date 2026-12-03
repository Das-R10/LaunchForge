import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import {
  generateMusicAsset,
  generateVoiceoverAsset,
} from "@/lib/providers/media-adapters";
import type { StoryboardSceneRecord } from "@/lib/types";

/**
 * Automatically selects the best available server-side voice & music providers
 * and generates synchronized narration + background underscore for the active storyboard.
 */
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);

    const storyboard = await dbQueryOne<{
      id: string;
      music_mood: string | null;
      voice_style: string | null;
      target_duration_sec: number;
    }>(
      project.active_storyboard_id
        ? `SELECT id, music_mood, voice_style, target_duration_sec FROM storyboards WHERE id = $1 AND project_id = $2`
        : `SELECT id, music_mood, voice_style, target_duration_sec FROM storyboards WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      project.active_storyboard_id ? [project.active_storyboard_id, id] : [id]
    );

    const scenes = storyboard
      ? await dbQuery<StoryboardSceneRecord>(
          `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
          [storyboard.id]
        )
      : [];

    const narrationText =
      scenes
        .map((s) => s.narration)
        .filter(Boolean)
        .join(" ")
        .trim() || `Introducing ${project.name}. ${project.tagline || ""}`;

    const totalSec = Math.max(
      15,
      Math.round(
        scenes.reduce((acc, s) => acc + Number(s.duration_sec || 0), 0) ||
          storyboard?.target_duration_sec ||
          20
      )
    );

    const [voiceOut, musicOut] = await Promise.all([
      generateVoiceoverAsset({
        projectId: id,
        text: narrationText,
        voiceStyle: storyboard?.voice_style || "onyx",
        providerPreference: "auto",
      }),
      generateMusicAsset({
        projectId: id,
        mood: storyboard?.music_mood || "energetic-synth",
        tempo: "medium",
        durationSec: totalSec,
        providerPreference: "auto",
      }),
    ]);

    const createdAssets = [];
    for (const [kind, out, label] of [
      ["voice", voiceOut, "Voiceover Narration"] as const,
      ["music", musicOut, "Background Music"] as const,
    ]) {
      const assetId = crypto.randomUUID();
      await dbQuery(
        `INSERT INTO assets (id, project_id, user_id, kind, provider, name, prompt, storage_key, public_url, mime_type, duration_sec, file_size_bytes, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb)`,
        [
          assetId,
          id,
          user.id,
          kind,
          out.provider,
          label,
          kind === "voice" ? narrationText.slice(0, 300) : storyboard?.music_mood || "energetic-synth",
          out.storageKey,
          out.publicUrl,
          out.mimeType,
          out.durationSec ?? null,
          out.fileSizeBytes,
          JSON.stringify({ ...out.metadata, isFallback: out.isFallback }),
        ]
      );
      const row = await dbQueryOne(`SELECT * FROM assets WHERE id = $1`, [assetId]);
      if (row) createdAssets.push(row);
    }

    await dbQuery(
      `UPDATE projects SET status = CASE WHEN status IN ('draft','analyzed','concept_selected','storyboard_ready') THEN 'assets_ready' ELSE status END, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    return NextResponse.json({ assets: createdAssets }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "projects/[id]/assets/auto POST");
  }
}
