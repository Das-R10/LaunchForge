import { NextResponse } from "next/server";
import { z } from "zod";
import {
  encryptSecret,
  getCurrentUser,
  requireUser,
} from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/client";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err, "auth/me");
  }
}

const TokenSchema = z.object({
  githubToken: z.string().min(10).max(255),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = TokenSchema.parse(await req.json());
    await dbQuery(
      `UPDATE users SET github_token_encrypted = $1, updated_at = NOW() WHERE id = $2`,
      [encryptSecret(body.githubToken.trim()), user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "auth/me PATCH");
  }
}
