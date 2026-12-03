import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import os from "os";
import path from "path";
import crypto from "crypto";
import OpenAI from "openai";
import { getServerEnv } from "@/lib/env";
import { saveStoredBuffer, resolveLocalStoragePath } from "@/lib/storage/adapter";

const execFileAsync = promisify(execFile);

export class ProviderExecutionError extends Error {
  status = 502;
  provider: string;
  constructor(provider: string, message: string) {
    super(`[${provider}] ${message}`);
    this.provider = provider;
  }
}

export interface GeneratedMediaOutput {
  provider: string;
  isFallback: boolean;
  costUsd: number;
  storageKey: string;
  publicUrl: string;
  localPath: string;
  mimeType: string;
  fileSizeBytes: number;
  durationSec?: number;
  metadata: Record<string, unknown>;
}

export async function probeMediaDurationSec(filePath: string): Promise<number> {
  try {
    const env = getServerEnv();
    const ffprobePath = env.ffmpegPath.replace(/ffmpeg(\.exe)?$/i, "ffprobe$1");
    const { stdout } = await execFileAsync(
      ffprobePath === env.ffmpegPath ? "ffprobe" : ffprobePath,
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { timeout: 10_000 }
    );
    const val = parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0 ? Number(val.toFixed(2)) : 0;
  } catch {
    return 0;
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function pollReplicatePrediction(
  token: string,
  predictionId: string,
  timeoutMs = 120_000
): Promise<unknown> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const res = await fetch(
      `https://api.replicate.com/v1/predictions/${predictionId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      }
    );
    if (!res.ok) {
      throw new Error(`Replicate poll failed with HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      status: string;
      output?: unknown;
      error?: string;
    };
    if (data.status === "succeeded") return data.output;
    if (data.status === "failed" || data.status === "canceled") {
      throw new Error(data.error || `Replicate prediction ${data.status}`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error("Replicate prediction timed out.");
}

// =============================================================================
// 1. IMAGE GENERATION ADAPTER (OpenAI Images -> explicit local fallback)
// =============================================================================
export async function generateImageAsset(params: {
  projectId: string;
  kind: "image" | "thumbnail";
  prompt: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  brandPrimary?: string;
  brandSecondary?: string;
  title?: string;
  providerPreference?: "auto" | "openai" | "local";
}): Promise<GeneratedMediaOutput> {
  const env = getServerEnv();
  const assetId = crypto.randomUUID();
  const primary = params.brandPrimary || "#7C5CFF";
  const secondary = params.brandSecondary || "#3B82F6";
  const pref = params.providerPreference || "auto";

  if (pref === "openai" && !env.openaiApiKey) {
    throw new ProviderExecutionError(
      "openai-image",
      "OPENAI_API_KEY is not configured. Configure it or select Local Studio Backdrop."
    );
  }

  if (pref !== "local" && env.openaiApiKey) {
    try {
      const client = new OpenAI({
        apiKey: env.openaiApiKey,
        baseURL: env.openaiBaseUrl,
        timeout: 60_000,
      });
      const size =
        params.aspectRatio === "9:16"
          ? "1024x1792"
          : params.aspectRatio === "16:9"
            ? "1792x1024"
            : "1024x1024";

      const model = env.openaiImageModel || "dall-e-3";
      const result = await client.images.generate({
        model,
        prompt: `${params.prompt}. High-craft dark SaaS studio aesthetic, clean composition, no garbled text.`,
        size: size as "1024x1024" | "1792x1024" | "1024x1792",
        response_format: "b64_json",
      });

      const b64 = result.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error("OpenAI returned no image payload.");
      }

      const buffer = Buffer.from(b64, "base64");
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.png`,
        buffer,
        "image/png"
      );
      const costUsd = params.aspectRatio === "1:1" ? 0.04 : 0.08;
      return {
        provider: `openai:${model}`,
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "image/png",
        fileSizeBytes: stored.sizeBytes,
        metadata: { size, prompt: params.prompt, costUsd },
      };
    } catch (err) {
      // Never silently swallow a configured premium provider failure
      throw new ProviderExecutionError(
        "openai-image",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const dims =
    params.aspectRatio === "9:16"
      ? { w: 1080, h: 1920 }
      : params.aspectRatio === "1:1"
        ? { w: 1080, h: 1080 }
        : { w: 1920, h: 1080 };

  const headline = escapeXml((params.title || params.prompt).slice(0, 48));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dims.w}" height="${dims.h}" viewBox="0 0 ${dims.w} ${dims.h}">
  <defs>
    <radialGradient id="g1" cx="25%" cy="20%" r="70%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.48" />
      <stop offset="55%" stop-color="#111625" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#090B10" stop-opacity="1" />
    </radialGradient>
    <radialGradient id="g2" cx="80%" cy="80%" r="60%">
      <stop offset="0%" stop-color="${secondary}" stop-opacity="0.38" />
      <stop offset="100%" stop-color="#090B10" stop-opacity="0" />
    </radialGradient>
    <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M 64 0 L 0 0 0 64" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${dims.w}" height="${dims.h}" fill="#090B10"/>
  <rect width="${dims.w}" height="${dims.h}" fill="url(#g1)"/>
  <rect width="${dims.w}" height="${dims.h}" fill="url(#g2)"/>
  <rect width="${dims.w}" height="${dims.h}" fill="url(#grid)"/>
  <circle cx="${Math.round(dims.w * 0.72)}" cy="${Math.round(dims.h * 0.34)}" r="${Math.round(dims.w * 0.16)}" fill="none" stroke="${primary}" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="${Math.round(dims.w * 0.72)}" cy="${Math.round(dims.h * 0.34)}" r="${Math.round(dims.w * 0.24)}" fill="none" stroke="${secondary}" stroke-opacity="0.2" stroke-width="1.5"/>
  <rect x="${Math.round(dims.w * 0.08)}" y="${Math.round(dims.h * 0.12)}" width="${Math.round(dims.w * 0.84)}" height="${Math.round(dims.h * 0.76)}" rx="28" fill="rgba(16,20,31,0.55)" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
  <text x="${Math.round(dims.w * 0.13)}" y="${Math.round(dims.h * 0.48)}" fill="#F8FAFC" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${Math.round(dims.w * 0.036)}" font-weight="700">${headline}</text>
  <text x="${Math.round(dims.w * 0.13)}" y="${Math.round(dims.h * 0.55)}" fill="#94A3B8" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${Math.round(dims.w * 0.018)}">LaunchForge Studio Procedural Backdrop</text>
</svg>`;

  const stored = await saveStoredBuffer(
    `projects/${params.projectId}/assets/${assetId}.svg`,
    Buffer.from(svg, "utf8"),
    "image/svg+xml"
  );

  return {
    provider: "local-procedural-studio",
    isFallback: true,
    costUsd: 0,
    storageKey: stored.storageKey,
    publicUrl: stored.publicUrl,
    localPath: stored.localPath,
    mimeType: "image/svg+xml",
    fileSizeBytes: stored.sizeBytes,
    metadata: {
      dimensions: `${dims.w}x${dims.h}`,
      costUsd: 0,
      note: "Local procedural backdrop (no OPENAI_API_KEY configured).",
    },
  };
}

// =============================================================================
// 2. VIDEO CLIP GENERATION ADAPTER (Runway -> Replicate -> local FFmpeg motion)
// =============================================================================
export async function generateMotionVideoAsset(params: {
  projectId: string;
  prompt: string;
  durationSec: number;
  aspectRatio: "16:9" | "9:16" | "1:1";
  providerPreference?: "auto" | "runway" | "replicate" | "local";
}): Promise<GeneratedMediaOutput> {
  const env = getServerEnv();
  const assetId = crypto.randomUUID();
  const pref = params.providerPreference || "auto";

  if (pref === "runway" && !env.runwayApiKey) {
    throw new ProviderExecutionError(
      "runway",
      "RUNWAY_API_KEY is not configured."
    );
  }
  if (pref === "replicate" && !env.replicateApiToken) {
    throw new ProviderExecutionError(
      "replicate",
      "REPLICATE_API_TOKEN is not configured."
    );
  }

  // Runway Gen-3 / Gen-4 Text-to-Video API
  if ((pref === "runway" || pref === "auto") && env.runwayApiKey) {
    try {
      const ratio =
        params.aspectRatio === "9:16"
          ? "720:1280"
          : params.aspectRatio === "1:1"
            ? "960:960"
            : "1280:720";
      const createRes = await fetch("https://api.dev.runwayml.com/v1/text_to_video", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.runwayApiKey}`,
          "X-Runway-Version": "2024-11-06",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gen4_turbo",
          promptText: params.prompt,
          ratio,
          duration: 5,
        }),
      });
      if (!createRes.ok) {
        const text = await createRes.text();
        throw new Error(`Runway API HTTP ${createRes.status}: ${text}`);
      }
      const { id: taskId } = (await createRes.json()) as { id: string };
      let outputUrl: string | null = null;
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const taskRes = await fetch(`https://api.dev.runwayml.com/v1/tasks/${taskId}`, {
          headers: {
            Authorization: `Bearer ${env.runwayApiKey}`,
            "X-Runway-Version": "2024-11-06",
          },
        });
        const task = (await taskRes.json()) as {
          status: string;
          output?: string[];
          failure?: string;
        };
        if (task.status === "SUCCEEDED" && task.output?.[0]) {
          outputUrl = task.output[0];
          break;
        }
        if (task.status === "FAILED") {
          throw new Error(task.failure || "Runway task failed");
        }
      }
      if (!outputUrl) throw new Error("Runway task timed out");

      const vidBuf = Buffer.from(await (await fetch(outputUrl)).arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.mp4`,
        vidBuf,
        "video/mp4"
      );
      const costUsd = 0.25;
      return {
        provider: "runway-gen4-turbo",
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "video/mp4",
        fileSizeBytes: stored.sizeBytes,
        durationSec: 5,
        metadata: { taskId, ratio, costUsd },
      };
    } catch (err) {
      throw new ProviderExecutionError(
        "runway",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Replicate Video Model
  if ((pref === "replicate" || pref === "auto") && env.replicateApiToken) {
    try {
      const createRes = await fetch(
        "https://api.replicate.com/v1/models/minimax/video-01/predictions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.replicateApiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            input: { prompt: params.prompt, prompt_optimizer: true },
          }),
        }
      );
      if (!createRes.ok) {
        throw new Error(`Replicate HTTP ${createRes.status}`);
      }
      const pred = (await createRes.json()) as { id: string };
      const out = await pollReplicatePrediction(env.replicateApiToken, pred.id);
      const videoUrl = Array.isArray(out) ? String(out[0]) : String(out);
      const vidBuf = Buffer.from(await (await fetch(videoUrl)).arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.mp4`,
        vidBuf,
        "video/mp4"
      );
      const costUsd = 0.12;
      return {
        provider: "replicate-video",
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "video/mp4",
        fileSizeBytes: stored.sizeBytes,
        durationSec: 5,
        metadata: { predictionId: pred.id, costUsd },
      };
    } catch (err) {
      throw new ProviderExecutionError(
        "replicate-video",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Local FFmpeg motion shader
  const dims =
    params.aspectRatio === "9:16"
      ? "720x1280"
      : params.aspectRatio === "1:1"
        ? "720x720"
        : "1280x720";
  const dur = Math.min(10, Math.max(3, Math.round(params.durationSec)));
  const storageKey = `projects/${params.projectId}/assets/${assetId}.mp4`;
  const outPath = resolveLocalStoragePath(storageKey);
  await fs.mkdir(path.dirname(outPath), { recursive: true });

  const filterGraph = `color=c=#0B0D13:s=${dims}:r=30:d=${dur},geq=r='clip(16+28*sin(2*PI*(X/W+T*0.25))+22*cos(2*PI*(Y/H-T*0.18)),0,255)':g='clip(18+24*cos(2*PI*(X/W-T*0.2))+20*sin(2*PI*(Y/H+T*0.15)),0,255)':b='clip(34+65*sin(2*PI*(X/W+Y/H+T*0.2)),0,255)'`;

  await execFileAsync(
    env.ffmpegPath,
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      filterGraph,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "ultrafast",
      outPath,
    ],
    { timeout: 30_000 }
  );

  const stat = await fs.stat(outPath);
  const buffer = await fs.readFile(outPath);
  const stored = await saveStoredBuffer(storageKey, buffer, "video/mp4");

  return {
    provider: "local-ffmpeg-motion",
    isFallback: true,
    costUsd: 0,
    storageKey: stored.storageKey,
    publicUrl: stored.publicUrl,
    localPath: stored.localPath,
    mimeType: "video/mp4",
    fileSizeBytes: stat.size,
    durationSec: dur,
    metadata: {
      dimensions: dims,
      costUsd: 0,
      note: "Local FFmpeg motion shader (no RUNWAY_API_KEY or REPLICATE_API_TOKEN configured).",
    },
  };
}

// =============================================================================
// 3. VOICEOVER GENERATION ADAPTER (OpenAI TTS / ElevenLabs / Local SAPI)
// =============================================================================
export async function generateVoiceoverAsset(params: {
  projectId: string;
  text: string;
  voiceStyle?: string;
  gender?: "male" | "female" | "neutral";
  speed?: number;
  providerPreference?: "auto" | "openai" | "elevenlabs" | "local";
}): Promise<GeneratedMediaOutput> {
  const env = getServerEnv();
  const assetId = crypto.randomUUID();
  const cleanText = params.text.trim() || "Introducing your next product launch.";
  const speed = Math.min(1.3, Math.max(0.75, params.speed ?? 1.0));
  const voice = params.voiceStyle || (params.gender === "female" ? "nova" : "onyx");
  const pref = params.providerPreference || "auto";

  if (pref === "openai" && !env.openaiApiKey) {
    throw new ProviderExecutionError("openai-tts", "OPENAI_API_KEY is not configured.");
  }
  if (pref === "elevenlabs" && !env.elevenLabsApiKey) {
    throw new ProviderExecutionError(
      "elevenlabs",
      "ELEVENLABS_API_KEY is not configured."
    );
  }

  // 1) OpenAI TTS
  if ((pref === "openai" || (pref === "auto" && env.openaiApiKey)) && env.openaiApiKey) {
    try {
      const client = new OpenAI({
        apiKey: env.openaiApiKey,
        baseURL: env.openaiBaseUrl,
        timeout: 45_000,
      });
      const resp = await client.audio.speech.create({
        model: env.openaiTtsModel,
        voice: voice as "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer",
        input: cleanText,
        speed,
        response_format: "mp3",
      });
      const buffer = Buffer.from(await resp.arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.mp3`,
        buffer,
        "audio/mpeg"
      );
      const durationSec = await probeMediaDurationSec(stored.localPath);
      const costUsd = Number(((cleanText.length / 1000) * 0.015).toFixed(5));
      return {
        provider: `openai:${env.openaiTtsModel}`,
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "audio/mpeg",
        fileSizeBytes: stored.sizeBytes,
        durationSec:
          durationSec ||
          Math.max(2, Number((cleanText.split(/\s+/).length / 2.4).toFixed(1))),
        metadata: { voice, speed, characters: cleanText.length, costUsd },
      };
    } catch (err) {
      throw new ProviderExecutionError(
        "openai-tts",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // 2) ElevenLabs TTS
  if (
    (pref === "elevenlabs" || (pref === "auto" && env.elevenLabsApiKey)) &&
    env.elevenLabsApiKey
  ) {
    try {
      const voiceId =
        params.gender === "female"
          ? "EXAVITQu4vr4xnSDxMaL"
          : "pNInz6obpgDQGcFmaJgB";
      const resp = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": env.elevenLabsApiKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: cleanText,
            model_id: "eleven_multilingual_v2",
            voice_settings: { stability: 0.45, similarity_boost: 0.78 },
          }),
        }
      );
      if (!resp.ok) {
        const errBody = await resp.text();
        throw new Error(`ElevenLabs HTTP ${resp.status}: ${errBody}`);
      }
      const buffer = Buffer.from(await resp.arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.mp3`,
        buffer,
        "audio/mpeg"
      );
      const durationSec = await probeMediaDurationSec(stored.localPath);
      const costUsd = Number(((cleanText.length / 1000) * 0.03).toFixed(5));
      return {
        provider: "elevenlabs",
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "audio/mpeg",
        fileSizeBytes: stored.sizeBytes,
        durationSec: durationSec || 4,
        metadata: { voiceId, characters: cleanText.length, costUsd },
      };
    } catch (err) {
      throw new ProviderExecutionError(
        "elevenlabs",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // 3) Local Windows SAPI SpeechSynthesizer -> FFmpeg MP3
  const storageKey = `projects/${params.projectId}/assets/${assetId}.mp3`;
  const outMp3Path = resolveLocalStoragePath(storageKey);
  await fs.mkdir(path.dirname(outMp3Path), { recursive: true });
  const tmpWav = path.join(os.tmpdir(), `lf-tts-${assetId}.wav`);

  let usedSapi = false;
  if (process.platform === "win32") {
    try {
      const rate = Math.round((speed - 1) * 5);
      const genderHint = params.gender === "female" ? "Female" : "Male";
      const b64Text = Buffer.from(cleanText, "utf8").toString("base64");
      const psScript = [
        "Add-Type -AssemblyName System.Speech;",
        "$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;",
        `$synth.Rate = ${rate};`,
        `try { $synth.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::${genderHint}); } catch {}`,
        `$synth.SetOutputToWaveFile('${tmpWav.replace(/'/g, "''")}');`,
        `$text = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${b64Text}'));`,
        "$synth.Speak($text);",
        "$synth.Dispose();",
      ].join(" ");

      await execFileAsync(
        "powershell",
        ["-NoProfile", "-NonInteractive", "-Command", psScript],
        { timeout: 25_000 }
      );

      await execFileAsync(
        env.ffmpegPath,
        ["-y", "-i", tmpWav, "-ar", "44100", "-ac", "2", "-b:a", "192k", outMp3Path],
        { timeout: 20_000 }
      );
      usedSapi = true;
    } finally {
      await fs.unlink(tmpWav).catch(() => {});
    }
  }

  if (!usedSapi) {
    const estDur = Math.max(
      3,
      Math.min(35, Number((cleanText.split(/\s+/).length / 2.3).toFixed(1)))
    );
    await execFileAsync(
      env.ffmpegPath,
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `anullsrc=r=44100:cl=stereo:d=${estDur}`,
        "-b:a",
        "128k",
        outMp3Path,
      ],
      { timeout: 15_000 }
    );
  }

  const buffer = await fs.readFile(outMp3Path);
  const stored = await saveStoredBuffer(storageKey, buffer, "audio/mpeg");
  const durationSec = await probeMediaDurationSec(stored.localPath);

  return {
    provider: usedSapi ? "local-windows-sapi-tts" : "local-silent-cadence",
    isFallback: true,
    costUsd: 0,
    storageKey: stored.storageKey,
    publicUrl: stored.publicUrl,
    localPath: stored.localPath,
    mimeType: "audio/mpeg",
    fileSizeBytes: stored.sizeBytes,
    durationSec: durationSec || 4,
    metadata: {
      voice,
      speed,
      costUsd: 0,
      note: usedSapi
        ? "Local Windows SpeechSynthesizer (no OPENAI_API_KEY or ELEVENLABS_API_KEY configured)."
        : "Silent cadence placeholder (no TTS API keys configured).",
    },
  };
}

// =============================================================================
// 4. BACKGROUND MUSIC GENERATION ADAPTER (Replicate MusicGen -> Local FFmpeg)
// =============================================================================
export async function generateMusicAsset(params: {
  projectId: string;
  mood: string;
  tempo: "slow" | "medium" | "fast";
  durationSec: number;
  providerPreference?: "auto" | "replicate" | "local";
}): Promise<GeneratedMediaOutput> {
  const env = getServerEnv();
  const assetId = crypto.randomUUID();
  const dur = Math.min(45, Math.max(10, Math.round(params.durationSec)));
  const pref = params.providerPreference || "auto";

  if (pref === "replicate" && !env.replicateApiToken) {
    throw new ProviderExecutionError(
      "replicate-musicgen",
      "REPLICATE_API_TOKEN is not configured."
    );
  }

  if ((pref === "replicate" || pref === "auto") && env.replicateApiToken) {
    try {
      const prompt = `${params.mood.replace(/-/g, " ")}, ${params.tempo} tempo, clean modern SaaS product launch instrumental underscore, no vocals`;
      const createRes = await fetch(
        "https://api.replicate.com/v1/models/meta/musicgen/predictions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.replicateApiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            input: {
              prompt,
              duration: Math.min(30, dur),
              output_format: "mp3",
            },
          }),
        }
      );
      if (!createRes.ok) {
        throw new Error(`Replicate MusicGen HTTP ${createRes.status}`);
      }
      const pred = (await createRes.json()) as { id: string };
      const out = await pollReplicatePrediction(env.replicateApiToken, pred.id);
      const audioUrl = Array.isArray(out) ? String(out[0]) : String(out);
      const audioBuf = Buffer.from(await (await fetch(audioUrl)).arrayBuffer());
      const stored = await saveStoredBuffer(
        `projects/${params.projectId}/assets/${assetId}.mp3`,
        audioBuf,
        "audio/mpeg"
      );
      const actualDur = await probeMediaDurationSec(stored.localPath);
      const costUsd = 0.05;
      return {
        provider: "replicate-musicgen",
        isFallback: false,
        costUsd,
        storageKey: stored.storageKey,
        publicUrl: stored.publicUrl,
        localPath: stored.localPath,
        mimeType: "audio/mpeg",
        fileSizeBytes: stored.sizeBytes,
        durationSec: actualDur || dur,
        metadata: { mood: params.mood, tempo: params.tempo, costUsd },
      };
    } catch (err) {
      throw new ProviderExecutionError(
        "replicate-musicgen",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const storageKey = `projects/${params.projectId}/assets/${assetId}.mp3`;
  const outMp3Path = resolveLocalStoragePath(storageKey);
  await fs.mkdir(path.dirname(outMp3Path), { recursive: true });

  const pulseHz =
    params.tempo === "fast" ? 2.2 : params.tempo === "slow" ? 0.8 : 1.4;

  const chordMap: Record<string, [number, number, number, number]> = {
    "energetic-synth": [110, 164.81, 220, 277.18],
    "cinematic-ambient": [82.41, 123.47, 164.81, 246.94],
    "upbeat-tech": [130.81, 196.0, 261.63, 329.63],
    "minimal-pulse": [98.0, 146.83, 196.0, 293.66],
  };
  const [f1, f2, f3, f4] = chordMap[params.mood] || chordMap["energetic-synth"];

  const expr = `0.18*sin(2*PI*${f1}*t)*(0.6+0.4*sin(2*PI*${pulseHz}*t))+0.14*sin(2*PI*${f2}*t)+0.11*sin(2*PI*${f3}*t)*(0.5+0.5*cos(2*PI*${pulseHz / 2}*t))+0.08*sin(2*PI*${f4}*t)`;

  const fadeOutStart = Math.max(1, dur - 1.5);
  await execFileAsync(
    env.ffmpegPath,
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc=${expr}:s=44100:d=${dur}`,
      "-af",
      `lowpass=f=1800,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=1.5`,
      "-ar",
      "44100",
      "-ac",
      "2",
      "-b:a",
      "192k",
      outMp3Path,
    ],
    { timeout: 25_000 }
  );

  const buffer = await fs.readFile(outMp3Path);
  const stored = await saveStoredBuffer(storageKey, buffer, "audio/mpeg");
  const actualDuration = await probeMediaDurationSec(stored.localPath);

  return {
    provider: "local-ffmpeg-ambient-synth",
    isFallback: true,
    costUsd: 0,
    storageKey: stored.storageKey,
    publicUrl: stored.publicUrl,
    localPath: stored.localPath,
    mimeType: "audio/mpeg",
    fileSizeBytes: stored.sizeBytes,
    durationSec: actualDuration || dur,
    metadata: {
      mood: params.mood,
      tempo: params.tempo,
      costUsd: 0,
    },
  };
}

// =============================================================================
// 5. AUDIO MIXER (VOICEOVER + DUCKED BACKGROUND MUSIC WITH FADES)
// =============================================================================
export async function mixAudioTracks(params: {
  projectId: string;
  renderJobId: string;
  durationSec: number;
  voicePath?: string | null;
  musicPath?: string | null;
  voiceVolume?: number;
  musicVolume?: number;
  musicFadeInSec?: number;
  musicFadeOutSec?: number;
}): Promise<string | null> {
  if (!params.voicePath && !params.musicPath) {
    return null;
  }

  const env = getServerEnv();
  const outKey = `projects/${params.projectId}/renders/${params.renderJobId}-audio.mp3`;
  const outPath = resolveLocalStoragePath(outKey);
  await fs.mkdir(path.dirname(outPath), { recursive: true });

  const voiceVol = params.voiceVolume ?? 1.0;
  const musicVol = params.musicVolume ?? 0.24;
  const fadeIn = Math.max(0.1, params.musicFadeInSec ?? 0.8);
  const fadeOutDur = Math.max(0.1, params.musicFadeOutSec ?? 1.5);
  const fadeOutStart = Math.max(0.5, params.durationSec - fadeOutDur);

  if (params.voicePath && params.musicPath) {
    await execFileAsync(
      env.ffmpegPath,
      [
        "-y",
        "-i",
        params.voicePath,
        "-stream_loop",
        "-1",
        "-i",
        params.musicPath,
        "-filter_complex",
        `[0:a]apad=whole_dur=${params.durationSec},volume=${voiceVol}[v];[1:a]atrim=0:${params.durationSec},afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${fadeOutStart}:d=${fadeOutDur},volume=${musicVol}[m];[v][m]amix=inputs=2:duration=first:dropout_transition=2[out]`,
        "-map",
        "[out]",
        "-t",
        String(params.durationSec),
        "-ar",
        "44100",
        "-ac",
        "2",
        "-b:a",
        "192k",
        outPath,
      ],
      { timeout: 30_000 }
    );
    return outPath;
  }

  const singlePath = params.voicePath || params.musicPath;
  if (!singlePath) return null;

  const vol = params.voicePath ? voiceVol : musicVol;
  await execFileAsync(
    env.ffmpegPath,
    [
      "-y",
      "-i",
      singlePath,
      "-af",
      `apad=whole_dur=${params.durationSec},atrim=0:${params.durationSec},afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${fadeOutStart}:d=${fadeOutDur},volume=${vol}`,
      "-t",
      String(params.durationSec),
      "-ar",
      "44100",
      "-ac",
      "2",
      "-b:a",
      "192k",
      outPath,
    ],
    { timeout: 25_000 }
  );
  return outPath;
}
