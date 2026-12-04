import http from "http";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { getProviderCapabilities, getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { buildAdCompositionProps } from "@/lib/remotion-props";
import {
  ensureStoredFileLocal,
  getLocalStorageRoot,
  resolveLocalStoragePath,
  saveStoredBuffer,
} from "@/lib/storage/adapter";
import { mixAudioTracks } from "@/lib/providers/media-adapters";
import type {
  AssetRecord,
  BrandKit,
  ProductIntelligenceReport,
  ProjectRecord,
  StoryboardSceneRecord,
  VisualStyle,
} from "@/lib/types";

const execFileAsync = promisify(execFile);

const globalForRemotion = globalThis as unknown as {
  __launchforgeBundleUrl?: Promise<string>;
  __launchforgeActiveJobs?: Set<string>;
};

async function getRemotionBundleUrl(): Promise<string> {
  if (!globalForRemotion.__launchforgeBundleUrl) {
    globalForRemotion.__launchforgeBundleUrl = (async () => {
      const { bundle } = await import("@remotion/bundler");
      const entryPoint = path.resolve(process.cwd(), "src", "remotion", "index.ts");
      return bundle({
        entryPoint,
        onProgress: () => {},
      });
    })();
  }
  return globalForRemotion.__launchforgeBundleUrl;
}

async function startEphemeralAssetServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const root = getLocalStorageRoot();
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const cleanRel = urlPath.replace(/^\/+/, "").replace(/\.\.+/g, "");
      const filePath = path.resolve(root, cleanRel);
      if (!filePath.startsWith(root)) {
        res.statusCode = 403;
        res.end("Forbidden");
        return;
      }
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mime =
        ext === ".png"
          ? "image/png"
          : ext === ".jpg" || ext === ".jpeg"
            ? "image/jpeg"
            : ext === ".svg"
              ? "image/svg+xml"
              : ext === ".mp3"
                ? "audio/mpeg"
                : ext === ".mp4"
                  ? "video/mp4"
                  : "application/octet-stream";
      res.setHeader("Content-Type", mime);
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end("Not found");
    }
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

async function appendJobLog(
  jobId: string,
  stage: string,
  progress: number,
  message: string
) {
  const row = await dbQueryOne<{ logs: Array<Record<string, unknown>> }>(
    `SELECT logs FROM render_jobs WHERE id = $1`,
    [jobId]
  );
  const logs = Array.isArray(row?.logs) ? row.logs : [];
  logs.push({
    timestamp: new Date().toISOString(),
    stage,
    progress,
    message,
  });

  await dbQuery(
    `UPDATE render_jobs
     SET stage = $1, progress = $2, logs = $3::jsonb, heartbeat_at = NOW(), updated_at = NOW()
     WHERE id = $4`,
    [stage, Math.min(100, Math.max(0, Math.round(progress))), JSON.stringify(logs), jobId]
  );
}

/**
 * Recovers render jobs orphaned by a crashed worker whose heartbeat stopped updating.
 */
export async function recoverStaleRenderJobs(staleAfterSeconds = 90): Promise<number> {
  const staleJobs = await dbQuery<{
    id: string;
    project_id: string;
    user_id: string;
    attempt: number;
    max_attempts: number;
  }>(
    `SELECT id, project_id, user_id, attempt, max_attempts
     FROM render_jobs
     WHERE status = 'processing'
       AND COALESCE(heartbeat_at, started_at, updated_at) < NOW() - ($1 * INTERVAL '1 second')`,
    [staleAfterSeconds]
  );

  for (const job of staleJobs) {
    if (job.attempt < job.max_attempts) {
      await appendJobLog(
        job.id,
        "recovered",
        0,
        `Worker heartbeat timed out after ${staleAfterSeconds}s; re-queuing (attempt ${job.attempt + 1}/${job.max_attempts}).`
      );
      await dbQuery(
        `UPDATE render_jobs
         SET status = 'queued', attempt = attempt + 1, worker_id = NULL, heartbeat_at = NULL, updated_at = NOW()
         WHERE id = $1`,
        [job.id]
      );
    } else {
      await appendJobLog(
        job.id,
        "failed",
        100,
        "Render job exceeded max retry attempts after worker failure."
      );
      await dbQuery(
        `UPDATE render_jobs
         SET status = 'failed', error_message = 'Worker crashed repeatedly after max attempts', worker_id = NULL, completed_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [job.id]
      );
      await dbQuery(
        `UPDATE projects SET status = 'failed', updated_at = NOW() WHERE id = $1`,
        [job.project_id]
      );
    }
  }

  return staleJobs.length;
}

export async function claimNextQueuedJob(workerId: string): Promise<string | null> {
  const candidate = await dbQueryOne<{ id: string }>(
    `SELECT id FROM render_jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1`
  );
  if (!candidate) return null;

  const claimed = await dbQueryOne<{ id: string }>(
    `UPDATE render_jobs
     SET status = 'processing', worker_id = $1, heartbeat_at = NOW(), started_at = COALESCE(started_at, NOW()), updated_at = NOW()
     WHERE id = $2 AND status = 'queued'
     RETURNING id`,
    [workerId, candidate.id]
  );

  return claimed?.id ?? null;
}

export function enqueueRenderJob(renderJobId: string) {
  const env = getServerEnv();
  if (env.renderWorkerMode === "external") {
    logger.info("Render job queued for dedicated worker process", { renderJobId });
    return;
  }

  if (!globalForRemotion.__launchforgeActiveJobs) {
    globalForRemotion.__launchforgeActiveJobs = new Set();
  }
  if (globalForRemotion.__launchforgeActiveJobs.has(renderJobId)) {
    return;
  }
  globalForRemotion.__launchforgeActiveJobs.add(renderJobId);

  setImmediate(() => {
    executeRenderJob(renderJobId, "inline-worker")
      .catch((err) => {
        logger.error("Inline render worker error", {
          renderJobId,
          error: String(err),
        });
      })
      .finally(() => {
        globalForRemotion.__launchforgeActiveJobs?.delete(renderJobId);
      });
  });
}

export async function executeRenderJob(
  renderJobId: string,
  workerId = `worker-${process.pid}`
): Promise<{
  outputId: string;
  storageKey: string;
  downloadUrl: string;
}> {
  const job = await dbQueryOne<{
    id: string;
    project_id: string;
    storyboard_id: string;
    user_id: string;
    attempt: number;
    max_attempts: number;
    aspect_ratio: "16:9" | "9:16" | "1:1";
    resolution: string;
    fps: 24 | 30;
    watermarked: boolean;
    visual_style?: VisualStyle;
  }>(`SELECT * FROM render_jobs WHERE id = $1`, [renderJobId]);

  if (!job) {
    throw new Error(`Render job ${renderJobId} not found`);
  }

  await dbQuery(
    `UPDATE render_jobs SET status = 'processing', worker_id = $1, heartbeat_at = NOW(), started_at = COALESCE(started_at, NOW()), updated_at = NOW() WHERE id = $2`,
    [workerId, renderJobId]
  );
  await dbQuery(
    `UPDATE projects SET status = 'rendering', updated_at = NOW() WHERE id = $1`,
    [job.project_id]
  );

  const heartbeatTimer = setInterval(() => {
    void dbQuery(
      `UPDATE render_jobs SET heartbeat_at = NOW() WHERE id = $1 AND status = 'processing'`,
      [renderJobId]
    ).catch(() => {});
  }, 10_000);

  let assetServer: { baseUrl: string; close: () => Promise<void> } | null = null;

  try {
    await appendJobLog(
      renderJobId,
      "preparing-assets",
      10,
      `Worker ${workerId} preparing storyboard and media assets`
    );

    const project = await dbQueryOne<ProjectRecord>(
      `SELECT * FROM projects WHERE id = $1`,
      [job.project_id]
    );
    if (!project) throw new Error("Project not found");

    const storyboard = await dbQueryOne<{
      id: string;
      visual_style?: VisualStyle;
      music_volume?: number;
      voice_volume?: number;
      music_fade_in_sec?: number;
      music_fade_out_sec?: number;
    }>(`SELECT * FROM storyboards WHERE id = $1`, [job.storyboard_id]);

    const analysis = await dbQueryOne<{ report_json: ProductIntelligenceReport }>(
      `SELECT report_json FROM product_analyses WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [job.project_id]
    );

    const scenes = await dbQuery<StoryboardSceneRecord>(
      `SELECT * FROM storyboard_scenes WHERE storyboard_id = $1 ORDER BY scene_number ASC`,
      [job.storyboard_id]
    );
    if (scenes.length === 0) {
      throw new Error("Storyboard has no scenes to render.");
    }

    const assets = await dbQuery<AssetRecord>(
      `SELECT * FROM assets WHERE project_id = $1 ORDER BY created_at DESC`,
      [job.project_id]
    );

    const totalDurationSec = scenes.reduce(
      (acc, s) => acc + Number(s.duration_sec || 4),
      0
    );

    const visualAssets = assets.filter(
      (a) =>
        a.kind === "screenshot" ||
        a.kind === "image" ||
        a.kind === "logo" ||
        a.kind === "thumbnail"
    );
    await Promise.all(
      visualAssets.map((a) => ensureStoredFileLocal(a.storage_key).catch(() => null))
    );

    assetServer = await startEphemeralAssetServer();

    const voiceAsset = assets.find((a) => a.kind === "voice");
    const musicAsset = assets.find((a) => a.kind === "music");
    const localVoicePath = voiceAsset
      ? await ensureStoredFileLocal(voiceAsset.storage_key)
      : null;
    const localMusicPath = musicAsset
      ? await ensureStoredFileLocal(musicAsset.storage_key)
      : null;

    await appendJobLog(
      renderJobId,
      "mixing-audio",
      22,
      "Synchronizing voiceover and music bed with FFmpeg"
    );

    let mixedAudioPath: string | null = null;
    if (localVoicePath || localMusicPath) {
      mixedAudioPath = await mixAudioTracks({
        projectId: job.project_id,
        renderJobId: job.id,
        durationSec: totalDurationSec,
        voicePath: localVoicePath,
        musicPath: localMusicPath,
        voiceVolume: storyboard?.voice_volume ?? 1.0,
        musicVolume: storyboard?.music_volume ?? 0.25,
        musicFadeInSec: storyboard?.music_fade_in_sec ?? 0.8,
        musicFadeOutSec: storyboard?.music_fade_out_sec ?? 1.5,
      });
    }

    const visualStyle =
      job.visual_style || storyboard?.visual_style || "cinematic-dark";

    const compositionProps = buildAdCompositionProps({
      projectName: project.name,
      tagline: project.tagline,
      websiteUrl: project.website_url,
      githubUrl: project.github_url,
      brandKit: (project.brand_kit || {}) as BrandKit,
      report: analysis?.report_json || null,
      aspectRatio: job.aspect_ratio,
      visualStyle,
      musicVolume: storyboard?.music_volume ?? 0.25,
      voiceVolume: storyboard?.voice_volume ?? 1.0,
      musicFadeInSec: storyboard?.music_fade_in_sec ?? 0.8,
      musicFadeOutSec: storyboard?.music_fade_out_sec ?? 1.5,
      watermarked: job.watermarked,
      scenes,
      assets,
      resolveAssetUrl: (asset) => `${assetServer!.baseUrl}/${asset.storage_key}`,
    });

    const renderInputProps = {
      ...compositionProps,
      voiceoverUrl: null,
      musicUrl: null,
    };

    await appendJobLog(
      renderJobId,
      "bundling-remotion",
      35,
      `Bundling Remotion composition (${visualStyle})`
    );
    const serveUrl = await getRemotionBundleUrl();

    const compositionId =
      job.aspect_ratio === "9:16"
        ? "LaunchForgeAd-9-16"
        : job.aspect_ratio === "1:1"
          ? "LaunchForgeAd-1-1"
          : "LaunchForgeAd-16-9";

    const { selectComposition, renderMedia } = await import("@remotion/renderer");

    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps: renderInputProps as unknown as Record<string, unknown>,
    });

    const videoOnlyKey = `projects/${job.project_id}/renders/${job.id}-raw.mp4`;
    const videoOnlyPath = resolveLocalStoragePath(videoOnlyKey);
    await fs.mkdir(path.dirname(videoOnlyPath), { recursive: true });

    await appendJobLog(
      renderJobId,
      "rendering-frames",
      45,
      `Rendering ${composition.durationInFrames} frames at ${composition.width}x${composition.height}`
    );

    let lastLoggedPct = 45;
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: videoOnlyPath,
      inputProps: renderInputProps as unknown as Record<string, unknown>,
      concurrency: getServerEnv().remotionConcurrency,
      onProgress: ({ progress }) => {
        const mapped = Math.round(45 + progress * 40);
        if (mapped >= lastLoggedPct + 12) {
          lastLoggedPct = mapped;
          void appendJobLog(
            renderJobId,
            "rendering-frames",
            mapped,
            `Rendered ${Math.round(progress * 100)}% of video frames`
          );
        }
      },
    });

    await appendJobLog(
      renderJobId,
      "encoding-mp4",
      88,
      "Encoding final MP4 H.264 with synchronized audio"
    );

    const finalKey = `projects/${job.project_id}/renders/${job.id}.mp4`;
    const finalPath = resolveLocalStoragePath(finalKey);
    const env = getServerEnv();

    if (mixedAudioPath) {
      await execFileAsync(
        env.ffmpegPath,
        [
          "-y",
          "-i",
          videoOnlyPath,
          "-i",
          mixedAudioPath,
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          "-shortest",
          finalPath,
        ],
        { timeout: 60_000 }
      );
      await fs.unlink(videoOnlyPath).catch(() => {});
      await fs.unlink(mixedAudioPath).catch(() => {});
    } else {
      await execFileAsync(
        env.ffmpegPath,
        [
          "-y",
          "-i",
          videoOnlyPath,
          "-c:v",
          "copy",
          "-movflags",
          "+faststart",
          finalPath,
        ],
        { timeout: 30_000 }
      );
      await fs.unlink(videoOnlyPath).catch(() => {});
    }

    const thumbKey = `projects/${job.project_id}/renders/${job.id}-thumb.jpg`;
    const thumbPath = resolveLocalStoragePath(thumbKey);
    await execFileAsync(
      env.ffmpegPath,
      [
        "-y",
        "-ss",
        "1.5",
        "-i",
        finalPath,
        "-vframes",
        "1",
        "-q:v",
        "2",
        thumbPath,
      ],
      { timeout: 15_000 }
    ).catch(() => {});

    const finalBuffer = await fs.readFile(finalPath);
    const storedVideo = await saveStoredBuffer(finalKey, finalBuffer, "video/mp4");

    let thumbUrl: string | null = null;
    try {
      const thumbBuf = await fs.readFile(thumbPath);
      const storedThumb = await saveStoredBuffer(thumbKey, thumbBuf, "image/jpeg");
      thumbUrl = storedThumb.publicUrl;
    } catch {
      thumbUrl = null;
    }

    // Remove temporary local scratch artifacts in Supabase Storage mode so workers do not retain files locally
    if (getProviderCapabilities().storageMode === "supabase") {
      await fs.unlink(finalPath).catch(() => {});
      await fs.unlink(thumbPath).catch(() => {});
    }

    const outputId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO render_outputs (id, render_job_id, project_id, user_id, format, aspect_ratio, resolution, fps, duration_sec, file_size_bytes, storage_key, download_url, thumbnail_url, watermarked)
       VALUES ($1, $2, $3, $4, 'mp4', $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        outputId,
        job.id,
        job.project_id,
        job.user_id,
        job.aspect_ratio,
        job.watermarked ? "720p" : "1080p",
        job.fps,
        totalDurationSec,
        storedVideo.sizeBytes,
        storedVideo.storageKey,
        storedVideo.publicUrl,
        thumbUrl,
        job.watermarked,
      ]
    );

    await appendJobLog(
      renderJobId,
      "completed",
      100,
      "Final MP4 ready for preview and download"
    );
    await dbQuery(
      `UPDATE render_jobs SET status = 'completed', progress = 100, completed_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [renderJobId]
    );
    await dbQuery(
      `UPDATE projects SET status = 'completed', updated_at = NOW() WHERE id = $1`,
      [job.project_id]
    );

    return {
      outputId,
      storageKey: storedVideo.storageKey,
      downloadUrl: storedVideo.publicUrl,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error("Render job failed", { renderJobId, attempt: job.attempt, error: errMsg });
    await appendJobLog(renderJobId, "failed", 100, `Render error: ${errMsg}`);

    if (job.attempt < job.max_attempts) {
      await dbQuery(
        `UPDATE render_jobs
         SET status = 'queued', attempt = attempt + 1, worker_id = NULL, error_message = $1, updated_at = NOW()
         WHERE id = $2`,
        [errMsg, renderJobId]
      );
      if (getServerEnv().renderWorkerMode !== "external") {
        setTimeout(() => enqueueRenderJob(renderJobId), 2000);
      }
    } else {
      await dbQuery(
        `UPDATE render_jobs
         SET status = 'failed', error_message = $1, worker_id = NULL, completed_at = NOW(), updated_at = NOW()
         WHERE id = $2`,
        [errMsg, renderJobId]
      );
      await dbQuery(
        `UPDATE projects SET status = 'failed', updated_at = NOW() WHERE id = $1`,
        [job.project_id]
      );
    }

    throw err;
  } finally {
    clearInterval(heartbeatTimer);
    if (assetServer) {
      await assetServer.close().catch(() => {});
    }
  }
}
