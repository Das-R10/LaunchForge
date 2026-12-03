import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { generateCreativeConcepts } from "@/lib/ai/engine";
import type { ProductIntelligenceReport } from "@/lib/types";

const GenerateSchema = z.object({
  preferredDurationSec: z.union([z.literal(15), z.literal(20), z.literal(30)]).default(20),
});

const SelectSchema = z.object({
  conceptId: z.string().uuid(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = GenerateSchema.parse(await req.json().catch(() => ({})));

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );
    if (!analysis) {
      return NextResponse.json(
        { error: "Run Product Intelligence analysis before generating creative concepts." },
        { status: 400 }
      );
    }

    const { concepts, modelUsed, promptVersion } = await generateCreativeConcepts(
      analysis.report_json,
      body.preferredDurationSec
    );

    await dbQuery(`DELETE FROM creative_concepts WHERE project_id = $1`, [id]);

    const insertedIds: string[] = [];
    for (const c of concepts) {
      const cid = crypto.randomUUID();
      insertedIds.push(cid);
      await dbQuery(
        `INSERT INTO creative_concepts (id, project_id, user_id, concept_key, title, rationale, target_audience, hook, script, visual_direction, cta, estimated_duration_sec, is_selected)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, FALSE)`,
        [
          cid,
          id,
          user.id,
          c.conceptKey,
          c.title,
          c.rationale,
          c.targetAudience,
          c.hook,
          c.script,
          c.visualDirection,
          c.cta,
          c.estimatedDurationSec,
        ]
      );
    }

    const rows = await dbQuery(
      `SELECT * FROM creative_concepts WHERE project_id = $1 ORDER BY created_at ASC`,
      [id]
    );

    return NextResponse.json(
      { concepts: rows, modelUsed, promptVersion },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/concepts POST");
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    const body = SelectSchema.parse(await req.json());

    const concept = await dbQueryOne(
      `SELECT id FROM creative_concepts WHERE id = $1 AND project_id = $2`,
      [body.conceptId, id]
    );
    if (!concept) {
      return NextResponse.json({ error: "Concept not found" }, { status: 404 });
    }

    await dbQuery(
      `UPDATE creative_concepts SET is_selected = (id = $1), updated_at = NOW() WHERE project_id = $2`,
      [body.conceptId, id]
    );
    await dbQuery(
      `UPDATE projects SET active_concept_id = $1, status = 'concept_selected', updated_at = NOW() WHERE id = $2`,
      [body.conceptId, id]
    );

    const concepts = await dbQuery(
      `SELECT * FROM creative_concepts WHERE project_id = $1 ORDER BY created_at ASC`,
      [id]
    );
    return NextResponse.json({ concepts, selectedConceptId: body.conceptId });
  } catch (err) {
    return handleApiError(err, "projects/[id]/concepts PATCH");
  }
}
