import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { generateCampaignCopy } from "@/lib/ai/engine";
import { generateImageAsset } from "@/lib/providers/media-adapters";
import type { CreativeConceptInput, ProductIntelligenceReport } from "@/lib/types";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );
    if (!analysis) {
      return NextResponse.json(
        { error: "Product analysis is required before generating marketing copy." },
        { status: 400 }
      );
    }

    const conceptRow = await dbQueryOne<{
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
      `SELECT * FROM creative_concepts WHERE project_id = $1 ORDER BY is_selected DESC, created_at ASC LIMIT 1`,
      [id]
    );

    const conceptInput: CreativeConceptInput | null = conceptRow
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
      : null;

    const { copy, modelUsed, promptVersion } = await generateCampaignCopy({
      report: analysis.report_json,
      concept: conceptInput,
      productUrl: project.website_url || project.github_url,
    });

    // Ensure a campaign thumbnail asset exists
    let thumbnailAsset = await dbQueryOne<{ id: string }>(
      `SELECT id FROM assets WHERE project_id = $1 AND kind = 'thumbnail' ORDER BY created_at DESC LIMIT 1`,
      [id]
    );

    if (!thumbnailAsset) {
      const thumb = await generateImageAsset({
        projectId: id,
        kind: "thumbnail",
        prompt: `${analysis.report_json.productName}: ${analysis.report_json.tagline}`,
        aspectRatio: "16:9",
        brandPrimary: project.brand_kit?.primaryColor,
        brandSecondary: project.brand_kit?.secondaryColor,
        title: `${analysis.report_json.productName} — ${analysis.report_json.tagline}`,
      });
      const thumbId = crypto.randomUUID();
      await dbQuery(
        `INSERT INTO assets (id, project_id, user_id, kind, provider, name, prompt, storage_key, public_url, mime_type, file_size_bytes, metadata)
         VALUES ($1, $2, $3, 'thumbnail', $4, $5, $6, $7, $8, $9, $10, $11::jsonb)`,
        [
          thumbId,
          id,
          user.id,
          thumb.provider,
          `${analysis.report_json.productName} Campaign Thumbnail`,
          analysis.report_json.tagline,
          thumb.storageKey,
          thumb.publicUrl,
          thumb.mimeType,
          thumb.fileSizeBytes,
          JSON.stringify(thumb.metadata),
        ]
      );
      thumbnailAsset = { id: thumbId };
    }

    const latestOutput = await dbQueryOne<{ id: string }>(
      `SELECT id FROM render_outputs WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id]
    );

    const copyId = crypto.randomUUID();
    await dbQuery(`DELETE FROM campaign_copy WHERE project_id = $1`, [id]);
    await dbQuery(
      `INSERT INTO campaign_copy (id, project_id, user_id, render_output_id, alternative_hooks, instagram_caption, linkedin_announcement, youtube_title, youtube_description, product_hunt_tagline, hashtags, short_description, thumbnail_asset_id)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)`,
      [
        copyId,
        id,
        user.id,
        latestOutput?.id ?? null,
        JSON.stringify(copy.alternativeHooks),
        copy.instagramCaption,
        copy.linkedinAnnouncement,
        copy.youtubeTitle,
        copy.youtubeDescription,
        copy.productHuntTagline,
        JSON.stringify(copy.hashtags),
        copy.shortDescription,
        thumbnailAsset.id,
      ]
    );

    const saved = await dbQueryOne(`SELECT * FROM campaign_copy WHERE id = $1`, [
      copyId,
    ]);
    return NextResponse.json(
      { campaignCopy: saved, modelUsed, promptVersion },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/campaign POST");
  }
}
