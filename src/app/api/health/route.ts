import { execFile } from "child_process";
import { promisify } from "util";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDb } from "@/lib/db/client";
import { getProviderCapabilities, getServerEnv } from "@/lib/env";

const execFileAsync = promisify(execFile);

export async function GET() {
  const env = getServerEnv();
  const capabilities = getProviderCapabilities();

  const checks: {
    database: { ok: boolean; mode: string; error?: string };
    storage: { ok: boolean; mode: string; bucket?: string; error?: string };
    ffmpeg: { ok: boolean };
    queue?: { queued: number; processing: number };
  } = {
    database: { ok: false, mode: capabilities.databaseMode },
    storage: {
      ok: true,
      mode: capabilities.storageMode,
      bucket: capabilities.storageMode === "supabase" ? env.supabaseBucket : undefined,
    },
    ffmpeg: { ok: false },
  };

  if (env.deployRole === "frontend") {
    return NextResponse.json({
      status: "ok",
      role: "frontend",
      apiTargetConfigured: Boolean(process.env.NEXT_PUBLIC_API_URL),
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const db = await getDb();
    await db.query("SELECT 1 AS ok");
    checks.database.ok = true;

    const counts = await db.query<{ status: string; count: number }>(
      `SELECT status, COUNT(*)::int AS count FROM render_jobs WHERE status IN ('queued', 'processing') GROUP BY status`
    );
    const queued = counts.rows.find((r) => r.status === "queued")?.count ?? 0;
    const processing = counts.rows.find((r) => r.status === "processing")?.count ?? 0;
    checks.queue = { queued, processing };
  } catch (err) {
    checks.database.error = String(err);
  }

  if (capabilities.storageMode === "supabase") {
    try {
      const sb = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await sb.storage.getBucket(env.supabaseBucket);
      if (error) {
        checks.storage.ok = false;
        checks.storage.error = error.message;
      }
    } catch (err) {
      checks.storage.ok = false;
      checks.storage.error = String(err);
    }
  }

  try {
    await execFileAsync(env.ffmpegPath, ["-version"], { timeout: 5000 });
    checks.ffmpeg.ok = true;
  } catch {
    checks.ffmpeg.ok = false;
  }

  const healthy = checks.database.ok && checks.storage.ok;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "error",
      role: env.deployRole,
      capabilities,
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
