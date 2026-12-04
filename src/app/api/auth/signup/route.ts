import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrEnsureUser,
  setSessionCookie,
} from "@/lib/auth/session";
import { dbQueryOne } from "@/lib/db/client";
import { handleApiError } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/security/rate-limit";

const SignupSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(80),
  password: z.string().min(6).max(128),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`signup:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many signup attempts. Please wait." },
        { status: 429 }
      );
    }

    const body = SignupSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const existing = await dbQueryOne<{ id: string }>(
      `SELECT id FROM users WHERE email = $1`,
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const user = await createOrEnsureUser({
      email,
      name: body.name,
      password: body.password,
      authProvider: "email",
    });

    const sessionToken = await setSessionCookie(user.id, user.email);
    return NextResponse.json({ user, sessionToken }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "auth/signup");
  }
}
