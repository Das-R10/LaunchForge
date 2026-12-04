import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";

export async function GET() {
  const env = getServerEnv();
  if (!env.githubClientId || !env.githubClientSecret) {
    return NextResponse.json(
      {
        error:
          "GitHub OAuth is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, or save a personal GitHub token in Account Settings.",
      },
      { status: 501 }
    );
  }

  const redirectUri = `${env.apiBaseUrl.replace(/\/+$/, "")}/api/auth/github/callback`;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", env.githubClientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "repo read:user user:email");
  return NextResponse.redirect(url.toString());
}
