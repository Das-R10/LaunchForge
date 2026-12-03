import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { captureWebsiteScreenshots } from "@/lib/ingest/screenshot";
import { checkRateLimit } from "@/lib/security/rate-limit";

const CaptureSchema = z.object({
  urls: z.array(z.string().url()).min(1).max(4).optional(),
  includeMobile: z.boolean().default(true),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireOwnedProject(id, user.id);

    const screenshots = await dbQuery(
      `SELECT * FROM assets WHERE project_id = $1 AND kind = 'screenshot' ORDER BY created_at DESC`,
      [id]
    );
    return NextResponse.json({ screenshots });
  } catch (err) {
    return handleApiError(err, "projects/[id]/screenshots GET");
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

    const rl = checkRateLimit(`screenshots:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for screenshot capture." },
        { status: 429 }
      );
    }

    const body = CaptureSchema.parse(await req.json().catch(() => ({})));
    const urls =
      body.urls && body.urls.length > 0
        ? body.urls
        : project.website_url
          ? [project.website_url]
          : [];

    if (urls.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one public URL or configure a website URL on the project." },
        { status: 400 }
      );
    }

    const result = await captureWebsiteScreenshots({
      projectId: id,
      urls,
      includeMobile: body.includeMobile,
      maxPages: 3,
    });

    const createdAssets = [];
    for (const shot of result.screenshots) {
      await dbQuery(
        `INSERT INTO assets (id, project_id, user_id, kind, provider, name, prompt, storage_key, public_url, mime_type, file_size_bytes, metadata)
         VALUES ($1, $2, $3, 'screenshot', 'playwright-chromium', $4, $5, $6, $7, 'image/png', $8, $9::jsonb)`,
        [
          shot.id,
          id,
          user.id,
          `${shot.pageTitle.slice(0, 50)} (${shot.viewportLabel})`,
          shot.url,
          shot.storageKey,
          shot.publicUrl,
          shot.fileSizeBytes,
          JSON.stringify({
            url: shot.url,
            viewport: shot.viewportLabel,
            width: shot.width,
            height: shot.height,
            responsiveOk: shot.responsiveOk,
            isFallback: false,
            costUsd: 0,
          }),
        ]
      );
      const row = await dbQueryOne(`SELECT * FROM assets WHERE id = $1`, [shot.id]);
      if (row) createdAssets.push(row);
    }

    return NextResponse.json(
      {
        assets: createdAssets,
        skipped: result.skipped,
        browserUsed: Boolean(result.browserPath),
      },
      { status: createdAssets.length > 0 ? 201 : 200 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/screenshots POST");
  }
}
