import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { BrandKitSchema } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);

    const [
      analysis,
      concepts,
      storyboards,
      assets,
      renderJobs,
      renderOutputs,
      campaignCopy,
    ] = await Promise.all([
      dbQueryOne(
        `SELECT * FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [id]
      ),
      dbQuery(
        `SELECT * FROM creative_concepts WHERE project_id = $1 ORDER BY created_at ASC`,
        [id]
      ),
      dbQuery(
        `SELECT * FROM storyboards WHERE project_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
      dbQuery(
        `SELECT * FROM assets WHERE project_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
      dbQuery(
        `SELECT * FROM render_jobs WHERE project_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
      dbQuery(
        `SELECT * FROM render_outputs WHERE project_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
      dbQueryOne(
        `SELECT * FROM campaign_copy WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [id]
      ),
    ]);

    const activeStoryboard =
      storyboards.find((s) => (s as { id: string }).id === project.active_storyboard_id) ||
      storyboards[0] ||
      null;

    const scenes = activeStoryboard
      ? await dbQuery(
          `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
          [(activeStoryboard as { id: string }).id]
        )
      : [];

    return NextResponse.json({
      project,
      analysis,
      concepts,
      storyboard: activeStoryboard,
      scenes,
      assets,
      renderJobs,
      renderOutputs,
      campaignCopy,
    });
  } catch (err) {
    return handleApiError(err, "projects/[id] GET");
  }
}

const PatchProjectSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  tagline: z.string().max(200).optional(),
  brandKit: BrandKitSchema.optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);
    const body = PatchProjectSchema.parse(await req.json());

    await dbQuery(
      `UPDATE projects
       SET name = COALESCE($1, name),
           tagline = COALESCE($2, tagline),
           brand_kit = COALESCE($3::jsonb, brand_kit),
           updated_at = NOW()
       WHERE id = $4`,
      [
        body.name ?? null,
        body.tagline ?? null,
        body.brandKit ? JSON.stringify({ ...project.brand_kit, ...body.brandKit }) : null,
        id,
      ]
    );

    const updated = await dbQueryOne(`SELECT * FROM projects WHERE id = $1`, [id]);
    return NextResponse.json({ project: updated });
  } catch (err) {
    return handleApiError(err, "projects/[id] PATCH");
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);
    await dbQuery(`DELETE FROM projects WHERE id = $1 AND user_id = $2`, [
      id,
      user.id,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "projects/[id] DELETE");
  }
}
