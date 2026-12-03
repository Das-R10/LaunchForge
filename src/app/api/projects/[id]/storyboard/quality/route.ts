import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { evaluateCreativeQuality } from "@/lib/ai/engine";
import type {
  ProductIntelligenceReport,
  StoryboardSceneInput,
  StoryboardSceneRecord,
} from "@/lib/types";

const QualitySchema = z.object({
  storyboardId: z.string().uuid(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = QualitySchema.parse(await req.json());

    const sb = await dbQueryOne<{ id: string; visual_style: string }>(
      `SELECT id, visual_style FROM storyboards WHERE id = $1 AND project_id = $2 AND user_id = $3`,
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
        { error: "Product analysis required for quality evaluation." },
        { status: 400 }
      );
    }

    const rows = await dbQuery<StoryboardSceneRecord>(
      `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
      [sb.id]
    );

    const scenes: StoryboardSceneInput[] = rows.map((r) => ({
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

    const qualityReport = await evaluateCreativeQuality({
      report: analysis.report_json,
      scenes,
      visualStyle: sb.visual_style,
    });

    await dbQuery(
      `UPDATE storyboards SET quality_report = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(qualityReport), sb.id]
    );

    return NextResponse.json({ qualityReport });
  } catch (err) {
    return handleApiError(err, "projects/[id]/storyboard/quality POST");
  }
}
