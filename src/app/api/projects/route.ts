import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError } from "@/lib/api-utils";
import { BrandKitSchema, ManualProductInputSchema } from "@/lib/types";

const CreateProjectSchema = z.object({
  name: z.string().min(1).max(120),
  githubUrl: z.string().url().optional().or(z.literal("")),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  manualInput: ManualProductInputSchema.optional(),
  brandKit: BrandKitSchema.optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const projects = await dbQuery(
      `SELECT p.*,
        (SELECT COUNT(*)::int FROM render_outputs ro WHERE ro.project_id = p.id) AS output_count,
        (SELECT status FROM render_jobs rj WHERE rj.project_id = p.id ORDER BY rj.created_at DESC LIMIT 1) AS latest_render_status,
        (SELECT download_url FROM render_outputs ro WHERE ro.project_id = p.id ORDER BY ro.created_at DESC LIMIT 1) AS latest_download_url,
        COALESCE(
          (SELECT thumbnail_url FROM render_outputs ro WHERE ro.project_id = p.id AND ro.thumbnail_url IS NOT NULL ORDER BY ro.created_at DESC LIMIT 1),
          (SELECT public_url FROM assets a WHERE a.project_id = p.id AND a.kind IN ('screenshot', 'thumbnail', 'image') ORDER BY a.created_at DESC LIMIT 1)
        ) AS preview_thumbnail_url
       FROM projects p
       WHERE p.user_id = $1
       ORDER BY p.updated_at DESC`,
      [user.id]
    );

    const recentJobs = await dbQuery(
      `SELECT rj.*, p.name AS project_name
       FROM render_jobs rj
       JOIN projects p ON p.id = rj.project_id
       WHERE rj.user_id = $1
       ORDER BY rj.created_at DESC
       LIMIT 10`,
      [user.id]
    );

    return NextResponse.json({ projects, recentJobs });
  } catch (err) {
    return handleApiError(err, "projects GET");
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = CreateProjectSchema.parse(await req.json());

    const sourceTypes: string[] = [];
    if (body.githubUrl) sourceTypes.push("github");
    if (body.websiteUrl) sourceTypes.push("website");
    if (body.manualInput && Object.keys(body.manualInput).length > 0) {
      sourceTypes.push("manual");
    }

    if (sourceTypes.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one product source (GitHub URL, Website URL, or Manual Description)." },
        { status: 400 }
      );
    }

    const projectId = crypto.randomUUID();
    const brandKit = BrandKitSchema.parse(body.brandKit || {});

    await dbQuery(
      `INSERT INTO projects (id, user_id, name, status, source_types, github_url, website_url, manual_input, brand_kit)
       VALUES ($1, $2, $3, 'draft', $4::jsonb, $5, $6, $7::jsonb, $8::jsonb)`,
      [
        projectId,
        user.id,
        body.name.trim(),
        JSON.stringify(sourceTypes),
        body.githubUrl || null,
        body.websiteUrl || null,
        JSON.stringify(body.manualInput || {}),
        JSON.stringify(brandKit),
      ]
    );

    const project = await dbQueryOne(`SELECT * FROM projects WHERE id = $1`, [
      projectId,
    ]);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "projects POST");
  }
}
