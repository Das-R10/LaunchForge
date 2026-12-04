import { NextResponse, type NextRequest } from "next/server";

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const addUrl = (raw?: string) => {
    if (!raw) return;
    try {
      allowed.add(new URL(raw.trim()).origin);
    } catch {
      const cleaned = raw.trim().replace(/\/+$/, "");
      if (cleaned) allowed.add(cleaned);
    }
  };

  addUrl(process.env.FRONTEND_URL);
  addUrl(process.env.NEXT_PUBLIC_APP_URL);
  addUrl(process.env.API_BASE_URL);

  const rawCors = process.env.CORS_ALLOWED_ORIGINS || "";
  for (const part of rawCors.split(",")) {
    addUrl(part);
  }

  return allowed;
}

function applyCorsHeaders(res: NextResponse, origin: string) {
  res.headers.set("Access-Control-Allow-Origin", origin);
  res.headers.set("Access-Control-Allow-Credentials", "true");
  res.headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  );
  res.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With"
  );
  res.headers.set("Access-Control-Max-Age", "86400");
  res.headers.set("Vary", "Origin");
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const deployRole = process.env.DEPLOY_ROLE?.trim() || "all";

  // When running frontend-only on Netlify, prevent backend/render handlers from executing in Netlify Functions
  if (deployRole === "frontend" && pathname !== "/api/health") {
    return NextResponse.json(
      {
        error:
          "This route belongs to the Render backend API service. Configure NEXT_PUBLIC_API_URL to target Render.",
      },
      { status: 503 }
    );
  }

  const origin = req.headers.get("origin");
  const allowedOrigins = getAllowedOrigins();
  const isAllowedOrigin = Boolean(origin && allowedOrigins.has(origin));

  if (req.method === "OPTIONS") {
    const res = new NextResponse(null, { status: 204 });
    if (isAllowedOrigin && origin) {
      applyCorsHeaders(res, origin);
    }
    return res;
  }

  const res = NextResponse.next();
  if (isAllowedOrigin && origin) {
    applyCorsHeaders(res, origin);
  }
  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
