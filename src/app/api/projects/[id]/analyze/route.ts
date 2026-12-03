import crypto from "crypto";
import { NextResponse } from "next/server";
import { getUserGithubToken, requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError, requireOwnedProject } from "@/lib/api-utils";
import { ingestGithubRepository, type GithubEvidence } from "@/lib/ingest/github";
import { ingestWebsiteUrl, type WebsiteEvidence } from "@/lib/ingest/website";
import { captureWebsiteScreenshots } from "@/lib/ingest/screenshot";
import { generateProductIntelligence } from "@/lib/ai/engine";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const project = await requireOwnedProject(id, user.id);

    const rl = checkRateLimit(`analyze:${user.id}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for product analysis." },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { force?: boolean };

    // Return cached analysis unless force=true
    if (!body.force) {
      const existing = await dbQueryOne(
        `SELECT * FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [id]
      );
      if (existing) {
        return NextResponse.json({ analysis: existing, cached: true });
      }
    }

    await dbQuery(
      `UPDATE projects SET status = 'analyzing', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    let githubEvidence: GithubEvidence | null = null;
    let websiteEvidence: WebsiteEvidence | null = null;
    const evidenceSources: string[] = [];

    if (project.github_url) {
      const ghToken = await getUserGithubToken(user.id);
      githubEvidence = await ingestGithubRepository(project.github_url, ghToken);
      evidenceSources.push(`github:${githubEvidence.fullName}`);
    }

    if (project.website_url) {
      websiteEvidence = await ingestWebsiteUrl(project.website_url);
      evidenceSources.push(`website:${websiteEvidence.finalUrl}`);
    }

    const targetSiteUrl = project.website_url || githubEvidence?.homepage || null;
    if (targetSiteUrl && !websiteEvidence) {
      try {
        websiteEvidence = await ingestWebsiteUrl(targetSiteUrl);
        evidenceSources.push(`website:${websiteEvidence.finalUrl}`);
      } catch {
        // optional homepage crawl failure does not block GitHub repo analysis
      }
    }

    // Capture real public website screenshots with isolated Playwright if a website is present
    let capturedScreenshotCount = 0;
    if (websiteEvidence?.crawledPages?.length) {
      const shotResult = await captureWebsiteScreenshots({
        projectId: id,
        urls: websiteEvidence.crawledPages.slice(0, 2),
        includeMobile: true,
        maxPages: 2,
      }).catch(() => ({ screenshots: [], skipped: [] }));

      for (const shot of shotResult.screenshots) {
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
        capturedScreenshotCount++;
      }
    }

    if (project.manual_input && Object.keys(project.manual_input).length > 0) {
      evidenceSources.push("manual_input");
    }

    const { report, modelUsed, promptVersion } = await generateProductIntelligence({
      projectName: project.name,
      github: githubEvidence,
      website: websiteEvidence,
      manual: project.manual_input,
      brandKit: project.brand_kit,
    });

    const analysisId = crypto.randomUUID();
    const rawSignals = {
      github: githubEvidence
        ? {
            fullName: githubEvidence.fullName,
            stars: githubEvidence.stars,
            primaryLanguage: githubEvidence.primaryLanguage,
            languages: githubEvidence.languages,
            topics: githubEvidence.topics,
            implementedPathCount: githubEvidence.implementedPaths.length,
            roadmapHintCount: githubEvidence.roadmapHints.length,
          }
        : null,
      website: websiteEvidence
        ? {
            finalUrl: websiteEvidence.finalUrl,
            crawledPages: websiteEvidence.crawledPages,
            brandColors: websiteEvidence.brandColors,
          }
        : null,
    };

    await dbQuery(
      `INSERT INTO product_analyses (id, project_id, user_id, model_used, prompt_version, evidence_sources, report_json, raw_signals)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)`,
      [
        analysisId,
        id,
        user.id,
        modelUsed,
        promptVersion,
        JSON.stringify(evidenceSources),
        JSON.stringify(report),
        JSON.stringify(rawSignals),
      ]
    );

    const updatedBrandKit = {
      ...project.brand_kit,
      primaryColor:
        project.brand_kit?.primaryColor || report.brandIdentity.primaryColor,
      secondaryColor:
        project.brand_kit?.secondaryColor || report.brandIdentity.secondaryColor,
    };

    await dbQuery(
      `UPDATE projects
       SET status = 'analyzed',
           name = COALESCE(NULLIF($1, ''), name),
           tagline = $2,
           brand_kit = $3::jsonb,
           updated_at = NOW()
       WHERE id = $4`,
      [report.productName, report.tagline, JSON.stringify(updatedBrandKit), id]
    );

    const analysis = await dbQueryOne(
      `SELECT * FROM product_analyses WHERE id = $1`,
      [analysisId]
    );

    return NextResponse.json(
      { analysis, cached: false, capturedScreenshotCount },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "projects/[id]/analyze POST");
  }
}
