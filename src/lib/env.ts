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

export function getServerEnv() {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    authSecret:
      process.env.APP_AUTH_SECRET ||
      "launchforge-local-dev-signing-secret-change-in-production",
    databaseUrl: process.env.DATABASE_URL?.trim() || "",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
    supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "launchforge-assets",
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
  const hasSupabase = Boolean(
    env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey
  );
  const hasOpenAI = Boolean(env.openaiApiKey);
  const hasElevenLabs = Boolean(env.elevenLabsApiKey);
  const hasRunway = Boolean(env.runwayApiKey);
  const hasReplicate = Boolean(env.replicateApiToken);
  const hasGitHubOAuth = Boolean(env.githubClientId && env.githubClientSecret);

  return {
    databaseMode: env.databaseUrl ? "postgres" : "pglite-local",
    authMode: hasSupabase ? "supabase" : "local-session",
    storageMode: hasSupabase ? "supabase" : "local-disk",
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
