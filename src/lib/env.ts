export type DeployRole = "all" | "frontend" | "api" | "worker";

export interface ProviderCapabilities {
  databaseMode: "postgres" | "pglite-local";
  authMode: "supabase" | "local-session";
  storageMode: "supabase" | "local-disk";
  aiMode: "openai" | "local-fallback";
  imageMode: "openai" | "local-procedural";
  voiceMode: "openai-tts" | "elevenlabs" | "local-tts";
  videoMode: "runway" | "replicate" | "local-ffmpeg-motion";
  musicMode: "replicate-musicgen" | "local-ffmpeg-synth";
  renderWorkerMode: "inline" | "external";
  githubOAuthEnabled: boolean;
  githubTokenConfigured: boolean;
}

function normalizeOrigin(rawUrl: string): string {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return rawUrl.replace(/\/+$/, "");
  }
}

export function getServerEnv() {
  const frontendUrl =
    process.env.FRONTEND_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";

  const apiBaseUrl =
    process.env.API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    frontendUrl;

  const rawRole = (process.env.DEPLOY_ROLE?.trim() || "all") as DeployRole;
  const deployRole: DeployRole = ["all", "frontend", "api", "worker"].includes(rawRole)
    ? rawRole
    : "all";

  const rawCors = process.env.CORS_ALLOWED_ORIGINS?.trim() || "";
  const corsOrigins = new Set<string>(
    rawCors
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map(normalizeOrigin)
  );
  if (frontendUrl) {
    corsOrigins.add(normalizeOrigin(frontendUrl));
  }

  return {
    deployRole,
    appUrl: frontendUrl,
    frontendUrl,
    apiBaseUrl,
    corsAllowedOrigins: Array.from(corsOrigins),
    authSecret:
      process.env.APP_AUTH_SECRET ||
      "launchforge-local-dev-signing-secret-change-in-production",
    databaseUrl: process.env.DATABASE_URL?.trim() || "",
    requirePostgres: process.env.REQUIRE_POSTGRES?.trim() === "true",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
    supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "launchforge-assets",
    storageStrict: process.env.STORAGE_STRICT?.trim() === "true",
    openaiApiKey: process.env.OPENAI_API_KEY?.trim() || "",
    openaiBaseUrl: process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1",
    openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    openaiImageModel: process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-1",
    openaiTtsModel: process.env.OPENAI_TTS_MODEL?.trim() || "tts-1",
    elevenLabsApiKey: process.env.ELEVENLABS_API_KEY?.trim() || "",
    replicateApiToken: process.env.REPLICATE_API_TOKEN?.trim() || "",
    runwayApiKey: process.env.RUNWAY_API_KEY?.trim() || "",
    githubClientId: process.env.GITHUB_CLIENT_ID?.trim() || "",
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() || "",
    githubToken: process.env.GITHUB_TOKEN?.trim() || "",
    ffmpegPath: process.env.FFMPEG_PATH?.trim() || "ffmpeg",
    remotionConcurrency: Number(process.env.REMOTION_CONCURRENCY || "2"),
    renderWorkerMode: (
      process.env.RENDER_WORKER_MODE?.trim() === "external" ? "external" : "inline"
    ) as "inline" | "external",
  };
}

export function getProviderCapabilities(): ProviderCapabilities {
  const env = getServerEnv();
  const hasSupabaseStorage = Boolean(
    env.supabaseUrl && env.supabaseServiceRoleKey
  );
  const hasSupabaseAuth = Boolean(
    env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey
  );
  const hasOpenAI = Boolean(env.openaiApiKey);
  const hasElevenLabs = Boolean(env.elevenLabsApiKey);
  const hasRunway = Boolean(env.runwayApiKey);
  const hasReplicate = Boolean(env.replicateApiToken);
  const hasGitHubOAuth = Boolean(env.githubClientId && env.githubClientSecret);

  return {
    databaseMode: env.databaseUrl ? "postgres" : "pglite-local",
    authMode: hasSupabaseAuth ? "supabase" : "local-session",
    storageMode: hasSupabaseStorage ? "supabase" : "local-disk",
    aiMode: hasOpenAI ? "openai" : "local-fallback",
    imageMode: hasOpenAI ? "openai" : "local-procedural",
    voiceMode: hasOpenAI
      ? "openai-tts"
      : hasElevenLabs
        ? "elevenlabs"
        : "local-tts",
    videoMode: hasRunway
      ? "runway"
      : hasReplicate
        ? "replicate"
        : "local-ffmpeg-motion",
    musicMode: hasReplicate ? "replicate-musicgen" : "local-ffmpeg-synth",
    renderWorkerMode: env.renderWorkerMode,
    githubOAuthEnabled: hasGitHubOAuth,
    githubTokenConfigured: Boolean(env.githubToken),
  };
}
