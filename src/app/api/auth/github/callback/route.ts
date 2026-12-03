import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import {
  createOrEnsureUser,
  getCurrentUser,
  setSessionCookie,
} from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/client";
import { encryptSecret } from "@/lib/auth/session";

export async function GET(req: Request) {
  const env = getServerEnv();
  const code = new URL(req.url).searchParams.get("code");

  if (!code || !env.githubClientId || !env.githubClientSecret) {
    return NextResponse.redirect(`${env.appUrl}/auth?error=github_oauth_failed`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: env.githubClientId,
        client_secret: env.githubClientSecret,
        code,
      }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${env.appUrl}/auth?error=github_token_missing`);
    }

    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
      },
    });
    const ghUser = (await ghUserRes.json()) as {
      login: string;
      name?: string;
      email?: string;
      avatar_url?: string;
    };

    const currentUser = await getCurrentUser();
    if (currentUser) {
      await dbQuery(
        `UPDATE users SET github_username = $1, github_token_encrypted = $2, updated_at = NOW() WHERE id = $3`,
        [ghUser.login, encryptSecret(tokenData.access_token), currentUser.id]
      );
      return NextResponse.redirect(`${env.appUrl}/dashboard?github=connected`);
    }

    const email = ghUser.email || `${ghUser.login}@users.noreply.github.com`;
    const user = await createOrEnsureUser({
      email,
      name: ghUser.name || ghUser.login,
      authProvider: "github",
      avatarUrl: ghUser.avatar_url || null,
      githubUsername: ghUser.login,
      githubToken: tokenData.access_token,
    });

    await setSessionCookie(user.id, user.email);
    return NextResponse.redirect(`${env.appUrl}/dashboard`);
  } catch {
    return NextResponse.redirect(`${env.appUrl}/auth?error=github_oauth_error`);
  }
}
