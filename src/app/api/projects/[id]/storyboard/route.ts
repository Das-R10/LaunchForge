import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { generateStoryboard, evaluateCreativeQuality } from "@/lib/ai/engine";
import {
  type CreativeConceptInput,
  type ProductIntelligenceReport,
  StoryboardSceneInputSchema,
  VisualStyleSchema,
} from "@/lib/types";

const CreateStoryboardSchema = z.object({
  conceptId: z.string().uuid().optional(),
  targetDurationSec: z.union([z.literal(15), z.literal(20), z.literal(30)]).default(20),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  fps: z.union([z.literal(24), z.literal(30)]).default(30),
  visualStyle: VisualStyleSchema.default("cinematic-dark"),
});

const UpdateStoryboardSchema = z.object({
  storyboardId: z.string().uuid(),
  title: z.string().min(1).max(150).optional(),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional(),
  targetDurationSec: z.union([z.literal(15), z.literal(20), z.literal(30)]).optional(),
  fps: z.union([z.literal(24), z.literal(30)]).optional(),
  visualStyle: VisualStyleSchema.optional(),
  musicMood: z.string().max(80).optional(),
  voiceStyle: z.string().max(80).optional(),
  musicVolume: z.number().min(0).max(1).optional(),
  voiceVolume: z.number().min(0).max(1.5).optional(),
  musicFadeInSec: z.number().min(0).max(5).optional(),
  musicFadeOutSec: z.number().min(0).max(5).optional(),
  scenes: z.array(StoryboardSceneInputSchema).min(1).max(12),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);
    const body = CreateStoryboardSchema.parse(await req.json().catch(() => ({})));

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );
    if (!analysis) {
      return NextResponse.json(
        { error: "Product analysis is required before generating a storyboard." },
        { status: 400 }
      );
    }

    const conceptRow = await dbQueryOne<{
      id: string;
      concept_key: string;
      title: string;
      rationale: string;
      target_audience: string;
      hook: string;
      script: string;
      visual_direction: string;
      cta: string;
      estimated_duration_sec: number;
    }>(
      body.conceptId
        ? `SELECT * FROM creative_concepts WHERE id = $1 AND project_id = $2`
        : `SELECT * FROM creative_concepts WHERE project_id = $1 ORDER BY is_selected DESC, created_at ASC LIMIT 1`,
      body.conceptId ? [body.conceptId, id] : [id]
    );

    const conceptInput: CreativeConceptInput = conceptRow
      ? {
          conceptKey: conceptRow.concept_key,
          title: conceptRow.title,
          rationale: conceptRow.rationale,
          targetAudience: conceptRow.target_audience,
          hook: conceptRow.hook,
          script: conceptRow.script,
          visualDirection: conceptRow.visual_direction,
          cta: conceptRow.cta,
          estimatedDurationSec: conceptRow.estimated_duration_sec,
        }
      : {
          conceptKey: "cinematic-launch",
          title: `${project.name} Launch`,
          rationale: "Default product launch narrative",
          targetAudience: analysis.report_json.targetAudience,
          hook: `Meet ${project.name}`,
          script: analysis.report_json.productOverview,
          visualDirection: "Dark charcoal studio with luminous product highlights",
          cta: `Start with ${project.name}`,
          estimatedDurationSec: body.targetDurationSec,
        };

    const generated = await generateStoryboard({
      report: analysis.report_json,
      concept: conceptInput,
      targetDurationSec: body.targetDurationSec,
    });

    const qualityReport = await evaluateCreativeQuality({
      report: analysis.report_json,
      scenes: generated.scenes,
      concept: conceptInput,
      visualStyle: body.visualStyle,
    });

    const storyboardId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO storyboards (id, project_id, concept_id, user_id, title, aspect_ratio, target_duration_sec, fps, visual_style, quality_report)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
      [
        storyboardId,
        id,
        conceptRow?.id ?? null,
        user.id,
        generated.title,
        body.aspectRatio,
        body.targetDurationSec,
        body.fps,
        body.visualStyle,
        JSON.stringify(qualityReport),
      ]
    );

    for (const s of generated.scenes) {
      await dbQuery(
        `INSERT INTO storyboard_scenes (id, storyboard_id, user_id, scene_number, start_sec, duration_sec, narration, on_screen_text, sub_text, visual_description, background_style, animation_type, transition_type, template_component, asset_refs)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)`,
        [
          crypto.randomUUID(),
          storyboardId,
          user.id,
          s.sceneNumber,
          s.startSec,
          s.durationSec,
          s.narration,
          s.onScreenText,
          s.subText,
          s.visualDescription,
          s.backgroundStyle,
          s.animationType,
          s.transitionType,
          s.templateComponent,
          JSON.stringify(s.assetRefs || []),
        ]
      );
    }

    await dbQuery(
      `UPDATE projects SET active_storyboard_id = $1, status = 'storyboard_ready', updated_at = NOW() WHERE id = $2`,
      [storyboardId, id]
    );

    const storyboard = await dbQueryOne(`SELECT * FROM storyboards WHERE id = $1`, [
      storyboardId,
    ]);
    const scenes = await dbQuery(
      `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
      [storyboardId]
    );

    return NextResponse.json(
      {
        storyboard,
        scenes,
        modelUsed: generated.modelUsed,
        promptVersion: generated.promptVersion,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/storyboard POST");
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = UpdateStoryboardSchema.parse(await req.json());

    const sb = await dbQueryOne<{ id: string }>(
      `SELECT id FROM storyboards WHERE id = $1 AND project_id = $2 AND user_id = $3`,
      [body.storyboardId, id, user.id]
    );
    if (!sb) {
      return NextResponse.json({ error: "Storyboard not found" }, { status: 404 });
    }

    await dbQuery(
      `UPDATE storyboards
       SET title = COALESCE($1, title),
           aspect_ratio = COALESCE($2, aspect_ratio),
           target_duration_sec = COALESCE($3, target_duration_sec),
           fps = COALESCE($4, fps),
           music_mood = COALESCE($5, music_mood),
           voice_style = COALESCE($6, voice_style),
           visual_style = COALESCE($7, visual_style),
           music_volume = COALESCE($8, music_volume),
           voice_volume = COALESCE($9, voice_volume),
           music_fade_in_sec = COALESCE($10, music_fade_in_sec),
           music_fade_out_sec = COALESCE($11, music_fade_out_sec),
           version = version + 1,
           updated_at = NOW()
       WHERE id = $12`,
      [
        body.title ?? null,
        body.aspectRatio ?? null,
        body.targetDurationSec ?? null,
        body.fps ?? null,
        body.musicMood ?? null,
        body.voiceStyle ?? null,
        body.visualStyle ?? null,
        body.musicVolume ?? null,
        body.voiceVolume ?? null,
        body.musicFadeInSec ?? null,
        body.musicFadeOutSec ?? null,
        body.storyboardId,
      ]
    );

    await dbQuery(`DELETE FROM storyboard_scenes WHERE storyboard_id = $1`, [
      body.storyboardId,
    ]);

    let cursor = 0;
    for (let i = 0; i < body.scenes.length; i++) {
      const s = body.scenes[i];
      const dur = Math.max(1, Number(s.durationSec));
      await dbQuery(
        `INSERT INTO storyboard_scenes (id, storyboard_id, user_id, scene_number, start_sec, duration_sec, narration, on_screen_text, sub_text, visual_description, background_style, animation_type, transition_type, template_component, asset_refs)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)`,
        [
          crypto.randomUUID(),
          body.storyboardId,
          user.id,
          i + 1,
          Number(cursor.toFixed(2)),
          dur,
          s.narration,
          s.onScreenText,
          s.subText || "",
          s.visualDescription,
          s.backgroundStyle,
          s.animationType,
          s.transitionType,
          s.templateComponent,
          JSON.stringify(s.assetRefs || []),
        ]
      );
      cursor += dur;
    }

    const storyboard = await dbQueryOne(`SELECT * FROM storyboards WHERE id = $1`, [
      body.storyboardId,
    ]);
    const scenes = await dbQuery(
      `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
      [body.storyboardId]
    );

    return NextResponse.json({ storyboard, scenes });
  } catch (err) {
    return handleApiError(err, "projects/[id]/storyboard PUT");
  }
}
