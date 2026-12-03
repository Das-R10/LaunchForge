import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import {
  evaluateCreativeQuality,
  generateCreativeConcepts,
  generateStoryboard,
  selectRecommendedDirectionAndStyle,
} from "@/lib/ai/engine";
import type { ProductIntelligenceReport } from "@/lib/types";

const GenerateAdSchema = z.object({
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional(),
});

/**
 * Streamlined 1-step advertisement generation:
 * Picks the single recommended creative direction, visual style, duration (20s),
 * and aspect ratio (16:9 default), and builds the full editable storyboard.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = GenerateAdSchema.parse(await req.json().catch(() => ({})));

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );
    if (!analysis) {
      return NextResponse.json(
        { error: "Analyze the product before generating an advertisement." },
        { status: 400 }
      );
    }

    const selection = selectRecommendedDirectionAndStyle(
      analysis.report_json,
      body.aspectRatio
    );

    const conceptsResult = await generateCreativeConcepts(
      analysis.report_json,
      selection.durationSec
    );

    const chosenConcept =
      conceptsResult.concepts.find(
        (c) => c.conceptKey === selection.recommendedConceptKey
      ) || conceptsResult.concepts[0];

    await dbQuery(`DELETE FROM creative_concepts WHERE project_id = $1`, [id]);

    const conceptId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO creative_concepts (id, project_id, user_id, concept_key, title, rationale, target_audience, hook, script, visual_direction, cta, estimated_duration_sec, is_selected)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE)`,
      [
        conceptId,
        id,
        user.id,
        chosenConcept.conceptKey,
        chosenConcept.title,
        chosenConcept.rationale,
        chosenConcept.targetAudience,
        chosenConcept.hook,
        chosenConcept.script,
        chosenConcept.visualDirection,
        chosenConcept.cta,
        chosenConcept.estimatedDurationSec,
      ]
    );

    const generatedSb = await generateStoryboard({
      report: analysis.report_json,
      concept: chosenConcept,
      targetDurationSec: selection.durationSec,
    });

    const qualityReport = await evaluateCreativeQuality({
      report: analysis.report_json,
      scenes: generatedSb.scenes,
      concept: chosenConcept,
      visualStyle: selection.visualStyle,
    });

    const storyboardId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO storyboards (id, project_id, concept_id, user_id, title, aspect_ratio, target_duration_sec, fps, visual_style, quality_report)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 30, $8, $9::jsonb)`,
      [
        storyboardId,
        id,
        conceptId,
        user.id,
        generatedSb.title,
        selection.aspectRatio,
        selection.durationSec,
        selection.visualStyle,
        JSON.stringify(qualityReport),
      ]
    );

    for (const s of generatedSb.scenes) {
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
      `UPDATE projects
       SET active_concept_id = $1,
           active_storyboard_id = $2,
           status = 'storyboard_ready',
           updated_at = NOW()
       WHERE id = $3`,
      [conceptId, storyboardId, id]
    );

    const [concept, storyboard, scenes] = await Promise.all([
      dbQueryOne(`SELECT * FROM creative_concepts WHERE id = $1`, [conceptId]),
      dbQueryOne(`SELECT * FROM storyboards WHERE id = $1`, [storyboardId]),
      dbQuery(
        `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
        [storyboardId]
      ),
    ]);

    return NextResponse.json(
      {
        concept,
        storyboard,
        scenes,
        autoSelection: selection,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/generate-ad POST");
  }
}
