import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { regenerateSingleScene } from "@/lib/ai/engine";
import type {
  ProductIntelligenceReport,
  StoryboardSceneInput,
  StoryboardSceneRecord,
} from "@/lib/types";

const RegenSceneSchema = z.object({
  storyboardId: z.string().uuid(),
  sceneNumber: z.number().int().min(1),
  instruction: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = RegenSceneSchema.parse(await req.json());

    const sb = await dbQueryOne<{ id: string }>(
      `SELECT id FROM storyboards WHERE id = $1 AND project_id = $2 AND user_id = $3`,
      [body.storyboardId, id, user.id]
    );
    if (!sb) {
      return NextResponse.json({ error: "Storyboard not found" }, { status: 404 });
    }

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );
    if (!analysis) {
      return NextResponse.json(
        { error: "Product intelligence report not found." },
        { status: 400 }
      );
    }

    const rows = await dbQuery<StoryboardSceneRecord>(
      `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
      [sb.id]
    );

    const allScenes: StoryboardSceneInput[] = rows.map((r) => ({
      sceneNumber: r.scene_number,
      startSec: Number(r.start_sec),
      durationSec: Number(r.duration_sec),
      narration: r.narration,
      onScreenText: r.on_screen_text,
      subText: r.sub_text,
      visualDescription: r.visual_description,
      backgroundStyle: r.background_style,
      animationType: r.animation_type,
      transitionType: r.transition_type,
      templateComponent: r.template_component,
      assetRefs: r.asset_refs || [],
    }));

    const targetIdx = allScenes.findIndex(
      (s) => s.sceneNumber === body.sceneNumber
    );
    if (targetIdx === -1) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const regen = await regenerateSingleScene({
      report: analysis.report_json,
      targetScene: allScenes[targetIdx],
      allScenes,
      instruction: body.instruction,
    });

    const rowToUpdate = rows[targetIdx];
    await dbQuery(
      `UPDATE storyboard_scenes
       SET narration = $1,
           on_screen_text = $2,
           sub_text = $3,
           visual_description = $4,
           background_style = $5,
           animation_type = $6,
           transition_type = $7,
           template_component = $8,
           updated_at = NOW()
       WHERE id = $9`,
      [
        regen.scene.narration,
        regen.scene.onScreenText,
        regen.scene.subText,
        regen.scene.visualDescription,
        regen.scene.backgroundStyle,
        regen.scene.animationType,
        regen.scene.transitionType,
        regen.scene.templateComponent,
        rowToUpdate.id,
      ]
    );

    const updatedScene = await dbQueryOne<StoryboardSceneRecord>(
      `SELECT * FROM storyboard_scenes WHERE id = $1`,
      [rowToUpdate.id]
    );

    return NextResponse.json({
      scene: updatedScene,
      modelUsed: regen.modelUsed,
    });
  } catch (err) {
    return handleApiError(err, "projects/[id]/storyboard/scene POST");
  }
}
