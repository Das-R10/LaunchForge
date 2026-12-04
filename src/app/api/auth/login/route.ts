import { NextResponse } from "next/server";
import { z } from "zod";
import { dbQueryOne } from "@/lib/db/client";
import { setSessionCookie, verifyPassword } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/security/rate-limit";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`login:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait." },
        { status: 429 }
      );
    }

    const body = LoginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const row = await dbQueryOne<{
      id: string;
      email: string;
      name: string;
      password_hash: string | null;
    }>(
      `SELECT id, email, name, password_hash
       FROM users WHERE email = $1`,
      [email]
    );

    if (!row || !row.password_hash || !verifyPassword(body.password, row.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const sessionToken = await setSessionCookie(row.id, row.email);
    return NextResponse.json({
      user: {
        id: row.id,
        email: row.email,
        name: row.name,
      },
      sessionToken,
    });
  } catch (err) {
    return handleApiError(err, "auth/login");
  }
}
