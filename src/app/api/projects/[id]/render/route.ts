import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import {
  enqueueRenderJob,
  recoverStaleRenderJobs,
} from "@/lib/worker/render-worker";
import { VisualStyleSchema } from "@/lib/types";

const StartRenderSchema = z.object({
  storyboardId: z.string().uuid().optional(),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional(),
  fps: z.union([z.literal(24), z.literal(30)]).optional(),
  visualStyle: VisualStyleSchema.optional(),
  retryJobId: z.string().uuid().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);

    await recoverStaleRenderJobs(90).catch(() => 0);

    const jobs = await dbQuery(
      `SELECT * FROM render_jobs WHERE project_id = $1 ORDER BY created_at DESC`,
      [id]
    );
    const outputs = await dbQuery(
      `SELECT * FROM render_outputs WHERE project_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    return NextResponse.json({ jobs, outputs });
  } catch (err) {
    return handleApiError(err, "projects/[id]/render GET");
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);
    const body = StartRenderSchema.parse(await req.json().catch(() => ({})));

    if (body.retryJobId) {
      const existingJob = await dbQueryOne<{ id: string; status: string }>(
        `SELECT id, status FROM render_jobs WHERE id = $1 AND project_id = $2 AND user_id = $3`,
        [body.retryJobId, id, user.id]
      );
      if (!existingJob) {
        return NextResponse.json({ error: "Render job not found" }, { status: 404 });
      }
      await dbQuery(
        `UPDATE render_jobs SET status = 'queued', progress = 0, stage = 'queued', error_message = NULL, attempt = 1, updated_at = NOW() WHERE id = $1`,
        [existingJob.id]
      );
      enqueueRenderJob(existingJob.id);
      const job = await dbQueryOne(`SELECT * FROM render_jobs WHERE id = $1`, [
        existingJob.id,
      ]);
      return NextResponse.json({ job });
    }

    const storyboard = await dbQueryOne<{
      id: string;
      aspect_ratio: "16:9" | "9:16" | "1:1";
      fps: 24 | 30;
      visual_style?: string;
    }>(
      body.storyboardId
        ? `SELECT id, aspect_ratio, fps, visual_style FROM storyboards WHERE id = $1 AND project_id = $2`
        : project.active_storyboard_id
          ? `SELECT id, aspect_ratio, fps, visual_style FROM storyboards WHERE id = $1 AND project_id = $2`
          : `SELECT id, aspect_ratio, fps, visual_style FROM storyboards WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      body.storyboardId
        ? [body.storyboardId, id]
        : project.active_storyboard_id
          ? [project.active_storyboard_id, id]
          : [id]
    );

    if (!storyboard) {
      return NextResponse.json(
        { error: "Generate a storyboard before rendering." },
        { status: 400 }
      );
    }

    const jobId = crypto.randomUUID();
    const aspectRatio = body.aspectRatio || storyboard.aspect_ratio;
    const fps = body.fps || storyboard.fps;
    const visualStyle = body.visualStyle || storyboard.visual_style || "cinematic-dark";

    await dbQuery(
      `INSERT INTO render_jobs (id, project_id, storyboard_id, user_id, status, progress, stage, aspect_ratio, resolution, fps, watermarked, visual_style, logs)
       VALUES ($1, $2, $3, $4, 'queued', 0, 'queued', $5, '1080p', $6, FALSE, $7, $8::jsonb)`,
      [
        jobId,
        id,
        storyboard.id,
        user.id,
        aspectRatio,
        fps,
        visualStyle,
        JSON.stringify([
          {
            timestamp: new Date().toISOString(),
            stage: "queued",
            progress: 0,
            message: "Render job queued for Remotion H.264 pipeline",
          },
        ]),
      ]
    );

    enqueueRenderJob(jobId);

    const job = await dbQueryOne(`SELECT * FROM render_jobs WHERE id = $1`, [jobId]);
    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "projects/[id]/render POST");
  }
}
