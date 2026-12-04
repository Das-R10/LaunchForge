import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv, getProviderCapabilities } from "@/lib/env";
import { dbQueryOne, dbQuery } from "@/lib/db/client";
import type { UserRecord } from "@/lib/types";

const SESSION_COOKIE_NAME = "lf_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export class AuthError extends Error {
  status: number;
  constructor(message = "Authentication required", status = 401) {
    super(message);
    this.status = status;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function deriveAesKey(): Buffer {
  const { authSecret } = getServerEnv();
  return crypto.createHash("sha256").update(authSecret).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveAesKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    deriveAesKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(userId: string, email: string): string {
  const { authSecret } = getServerEnv();
  const payload: SessionPayload = {
    sub: userId,
    email,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", authSecret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const { authSecret } = getServerEnv();
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", authSecret)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function getCookieSecurityOptions() {
  const env = getServerEnv();
  const isHttps =
    env.frontendUrl.startsWith("https://") || env.apiBaseUrl.startsWith("https://");

  let isCrossOrigin = false;
  try {
    isCrossOrigin =
      new URL(env.frontendUrl).origin !== new URL(env.apiBaseUrl).origin;
  } catch {
    isCrossOrigin = env.frontendUrl !== env.apiBaseUrl;
  }

  return {
    httpOnly: true,
    sameSite: (isCrossOrigin && isHttps ? "none" : "lax") as "none" | "lax",
    secure: isHttps,
    path: "/",
  };
}

export async function setSessionCookie(userId: string, email: string): Promise<string> {
  const token = signSessionToken(userId, email);
  const cookieStore = await cookies();
  const opts = getCookieSecurityOptions();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    ...opts,
    maxAge: SESSION_TTL_SECONDS,
  });
  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const opts = getCookieSecurityOptions();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...opts,
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<UserRecord | null> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const caps = getProviderCapabilities();

  if (caps.authMode === "supabase") {
    const sbAccessToken = cookieStore.get("sb-access-token")?.value;
    if (sbAccessToken) {
      const env = getServerEnv();
      const sb = createClient(env.supabaseUrl, env.supabaseAnonKey);
      const { data } = await sb.auth.getUser(sbAccessToken);
      if (data.user?.id) {
        const existing = await dbQueryOne<UserRecord>(
          `SELECT id, email, name, auth_provider, avatar_url, github_username, created_at
           FROM users WHERE id = $1`,
          [data.user.id]
        );
        if (existing) return existing;
      }
    }
  }

  const token = bearerToken || cookieToken;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  return dbQueryOne<UserRecord>(
    `SELECT id, email, name, auth_provider, avatar_url, github_username, created_at
     FROM users WHERE id = $1`,
    [payload.sub]
  );
}

export async function requireUser(): Promise<UserRecord> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Please sign in to access LaunchForge AI.", 401);
  }
  return user;
}

export async function getUserGithubToken(userId: string): Promise<string | null> {
  const row = await dbQueryOne<{ github_token_encrypted: string | null }>(
    `SELECT github_token_encrypted FROM users WHERE id = $1`,
    [userId]
  );
  if (!row?.github_token_encrypted) {
    return getServerEnv().githubToken || null;
  }
  try {
    return decryptSecret(row.github_token_encrypted);
  } catch {
    return getServerEnv().githubToken || null;
  }
}

export async function createOrEnsureUser(params: {
  id?: string;
  email: string;
  name: string;
  password?: string;
  authProvider?: string;
  avatarUrl?: string | null;
  githubUsername?: string | null;
  githubToken?: string | null;
}): Promise<UserRecord> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await dbQueryOne<UserRecord>(
    `SELECT id, email, name, auth_provider, avatar_url, github_username, created_at
     FROM users WHERE email = $1`,
    [normalizedEmail]
  );
  if (existing) {
    if (params.githubToken) {
      await dbQuery(
        `UPDATE users SET github_token_encrypted = $1, github_username = COALESCE($2, github_username), updated_at = NOW() WHERE id = $3`,
        [encryptSecret(params.githubToken), params.githubUsername ?? null, existing.id]
      );
    }
    return existing;
  }

  const userId = params.id || crypto.randomUUID();
  const passwordHash = params.password ? hashPassword(params.password) : null;
  const encryptedToken = params.githubToken
    ? encryptSecret(params.githubToken)
    : null;

  await dbQuery(
    `INSERT INTO users (id, email, name, password_hash, auth_provider, avatar_url, github_username, github_token_encrypted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      userId,
      normalizedEmail,
      params.name.trim(),
      passwordHash,
      params.authProvider || "email",
      params.avatarUrl ?? null,
      params.githubUsername ?? null,
      encryptedToken,
    ]
  );

  const created = await dbQueryOne<UserRecord>(
    `SELECT id, email, name, auth_provider, avatar_url, github_username, created_at
     FROM users WHERE id = $1`,
    [userId]
  );

  if (!created) {
    throw new Error("Failed to create user record.");
  }
  return created;
}
