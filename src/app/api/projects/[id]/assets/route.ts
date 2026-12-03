import crypto from "crypto";
import path from "path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { saveStoredBuffer } from "@/lib/storage/adapter";
import {
  generateImageAsset,
  generateMotionVideoAsset,
  generateMusicAsset,
  generateVoiceoverAsset,
} from "@/lib/providers/media-adapters";

const GenerateAssetSchema = z.object({
  action: z.enum(["image", "thumbnail", "video", "voice", "music"]),
  name: z.string().max(120).optional(),
  prompt: z.string().max(2000).optional(),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  durationSec: z.number().min(2).max(45).default(20),
  voiceStyle: z.string().max(40).optional(),
  gender: z.enum(["male", "female", "neutral"]).optional(),
  speed: z.number().min(0.75).max(1.3).optional(),
  mood: z.string().max(60).optional(),
  tempo: z.enum(["slow", "medium", "fast"]).optional(),
  providerPreference: z
    .enum(["auto", "openai", "elevenlabs", "runway", "replicate", "local"])
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);

    const contentType = req.headers.get("content-type") || "";

    // 1) Multipart file upload (real product screenshots, logos, audio)
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const kind = String(formData.get("kind") || "screenshot") as
        | "screenshot"
        | "logo"
        | "image"
        | "voice"
        | "music"
        | "video";

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Missing uploaded file." }, { status: 400 });
      }
      if (file.size > 25 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Uploaded file exceeds 25MB limit." },
          { status: 400 }
        );
      }

      const ext = path.extname(file.name) || ".png";
      const assetId = crypto.randomUUID();
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${id}/uploads/${assetId}${ext}`,
        buffer,
        file.type || "application/octet-stream"
      );

      await dbQuery(
        `INSERT INTO assets (id, project_id, user_id, kind, provider, name, storage_key, public_url, mime_type, file_size_bytes, metadata)
         VALUES ($1, $2, $3, $4, 'user-upload', $5, $6, $7, $8, $9, $10::jsonb)`,
        [
          assetId,
          id,
          user.id,
          kind,
          file.name,
          stored.storageKey,
          stored.publicUrl,
          file.type || "application/octet-stream",
          stored.sizeBytes,
          JSON.stringify({ originalName: file.name }),
        ]
      );

      const asset = await dbQueryOne(`SELECT * FROM assets WHERE id = $1`, [assetId]);
      return NextResponse.json({ asset }, { status: 201 });
    }

    // 2) AI / Studio asset generation via provider adapters (auto-selected on server)
    const body = GenerateAssetSchema.parse(await req.json());

    let generated;
    if (body.action === "image" || body.action === "thumbnail") {
      generated = await generateImageAsset({
        projectId: id,
        kind: body.action,
        prompt: body.prompt || `${project.name} abstract dark studio backdrop`,
        aspectRatio: body.aspectRatio,
        brandPrimary: project.brand_kit?.primaryColor,
        brandSecondary: project.brand_kit?.secondaryColor,
        title: project.name,
        providerPreference:
          body.providerPreference === "openai" || body.providerPreference === "local"
            ? body.providerPreference
            : "auto",
      });
    } else if (body.action === "video") {
      generated = await generateMotionVideoAsset({
        projectId: id,
        prompt: body.prompt || `${project.name} kinetic motion backdrop`,
        durationSec: body.durationSec,
        aspectRatio: body.aspectRatio,
        providerPreference:
          body.providerPreference === "runway" ||
          body.providerPreference === "replicate" ||
          body.providerPreference === "local"
            ? body.providerPreference
            : "auto",
      });
    } else if (body.action === "voice") {
      generated = await generateVoiceoverAsset({
        projectId: id,
        text: body.prompt || `Introducing ${project.name}. ${project.tagline || ""}`,
        voiceStyle: body.voiceStyle,
        gender: body.gender,
        speed: body.speed,
        providerPreference:
          body.providerPreference === "openai" ||
          body.providerPreference === "elevenlabs" ||
          body.providerPreference === "local"
            ? body.providerPreference
            : "auto",
      });
    } else {
      generated = await generateMusicAsset({
        projectId: id,
        mood: body.mood || "energetic-synth",
        tempo: body.tempo || "medium",
        durationSec: body.durationSec,
        providerPreference:
          body.providerPreference === "replicate" || body.providerPreference === "local"
            ? body.providerPreference
            : "auto",
      });
    }

    const assetId = crypto.randomUUID();
    const assetName =
      body.name ||
      `${body.action.charAt(0).toUpperCase() + body.action.slice(1)} (${generated.provider})`;

    await dbQuery(
      `INSERT INTO assets (id, project_id, user_id, kind, provider, name, prompt, storage_key, public_url, mime_type, duration_sec, file_size_bytes, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb)`,
      [
        assetId,
        id,
        user.id,
        body.action,
        generated.provider,
        assetName,
        body.prompt ?? null,
        generated.storageKey,
        generated.publicUrl,
        generated.mimeType,
        generated.durationSec ?? null,
        generated.fileSizeBytes,
        JSON.stringify({ ...generated.metadata, isFallback: generated.isFallback }),
      ]
    );

    await dbQuery(
      `UPDATE projects SET status = CASE WHEN status IN ('draft','analyzed','concept_selected','storyboard_ready') THEN 'assets_ready' ELSE status END, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    const asset = await dbQueryOne(`SELECT * FROM assets WHERE id = $1`, [assetId]);
    return NextResponse.json({ asset, isFallback: generated.isFallback }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "projects/[id]/assets POST");
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const assetId = new URL(req.url).searchParams.get("assetId");
    if (!assetId) {
      return NextResponse.json({ error: "assetId is required" }, { status: 400 });
    }
    await dbQuery(
      `DELETE FROM assets WHERE id = $1 AND project_id = $2 AND user_id = $3`,
      [assetId, id, user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "projects/[id]/assets DELETE");
  }
}
