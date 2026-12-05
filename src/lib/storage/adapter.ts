import fs from "fs/promises";
import os from "os";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { getProviderCapabilities, getServerEnv } from "@/lib/env";

const LOCAL_DEV_STORAGE_ROOT = path.resolve(process.cwd(), "storage");
const SCRATCH_STORAGE_ROOT = path.resolve(os.tmpdir(), "launchforge-scratch");

export interface StoredFileResult {
  storageKey: string;
  publicUrl: string;
  sizeBytes: number;
  localPath: string;
}

export function sanitizeStorageKey(key: string): string {
  const normalized = key
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\.\.+/g, "");
  if (!normalized || normalized.includes("..")) {
    throw new Error("Invalid storage key");
  }
  return normalized;
}

/**
 * Returns the active local working directory for media processing.
 * In Supabase production mode this resolves inside the OS temp directory (ephemeral scratch),
 * while local development defaults to ./storage.
 */
export function getLocalStorageRoot(): string {
  const caps = getProviderCapabilities();
  const env = getServerEnv();
  if (caps.storageMode === "supabase" || env.storageStrict) {
    return SCRATCH_STORAGE_ROOT;
  }
  return LOCAL_DEV_STORAGE_ROOT;
}

export function resolveLocalStoragePath(key: string): string {
  const cleanKey = sanitizeStorageKey(key);
  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, cleanKey);
  if (!fullPath.startsWith(root)) {
    throw new Error("Path traversal detected in storage key");
  }
  return fullPath;
}

function getSupabaseAdminClient() {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error(
      "Supabase Storage requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getSupabasePublicUrl(storageKey: string): string | null {
  const caps = getProviderCapabilities();
  if (caps.storageMode !== "supabase") return null;
  const env = getServerEnv();
  const sb = getSupabaseAdminClient();
  const { data } = sb.storage
    .from(env.supabaseBucket)
    .getPublicUrl(sanitizeStorageKey(storageKey));
  return data.publicUrl;
}

export async function saveStoredBuffer(
  storageKey: string,
  buffer: Buffer,
  mimeType: string
): Promise<StoredFileResult> {
  const cleanKey = sanitizeStorageKey(storageKey);
  const env = getServerEnv();
  const caps = getProviderCapabilities();

  if (env.storageStrict && caps.storageMode !== "supabase") {
    throw new Error(
      "STORAGE_STRICT=true forbids local filesystem persistence; configure Supabase Storage credentials."
    );
  }

  const localPath = resolveLocalStoragePath(cleanKey);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, buffer);

  if (caps.storageMode === "supabase") {
    const sb = getSupabaseAdminClient();
    const { error } = await sb.storage
      .from(env.supabaseBucket)
      .upload(cleanKey, buffer, { contentType: mimeType, upsert: true });

    if (error) {
      throw new Error(`Supabase Storage upload failed for ${cleanKey}: ${error.message}`);
    }

    const { data } = sb.storage.from(env.supabaseBucket).getPublicUrl(cleanKey);
    return {
      storageKey: cleanKey,
      publicUrl: data.publicUrl,
      sizeBytes: buffer.byteLength,
      localPath,
    };
  }

  return {
    storageKey: cleanKey,
    publicUrl: `/api/files/${cleanKey}`,
    sizeBytes: buffer.byteLength,
    localPath,
  };
}

/**
 * Ensures an asset is present locally in scratch disk (downloading from Supabase Storage
 * when running in a separate Render worker container).
 */
export async function ensureStoredFileLocal(storageKey: string): Promise<string> {
  const cleanKey = sanitizeStorageKey(storageKey);
  const localPath = resolveLocalStoragePath(cleanKey);

  try {
    const stat = await fs.stat(localPath);
    if (stat.isFile() && stat.size > 0) {
      return localPath;
    }
  } catch {
    // Download below if missing locally
  }

  const caps = getProviderCapabilities();
  if (caps.storageMode !== "supabase") {
    throw new Error(`Local stored asset not found: ${cleanKey}`);
  }

  const env = getServerEnv();
  const sb = getSupabaseAdminClient();
  const { data, error } = await sb.storage
    .from(env.supabaseBucket)
    .download(cleanKey);

  if (error || !data) {
    throw new Error(
      `Failed to download asset "${cleanKey}" from Supabase Storage: ${error?.message || "No data"}`
    );
  }

  const buf = Buffer.from(await data.arrayBuffer());
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, buf);
  return localPath;
}

export async function readStoredBuffer(storageKey: string): Promise<Buffer> {
  const localPath = await ensureStoredFileLocal(storageKey);
  return fs.readFile(localPath);
}
