import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/session";
import { GithubAuthRequiredError } from "@/lib/ingest/github";
import { ProviderExecutionError } from "@/lib/providers/media-adapters";
import { dbQueryOne } from "@/lib/db/client";
import { logger } from "@/lib/logger";
import type { ProjectRecord } from "@/lib/types";
import { ZodError } from "zod";

export function handleApiError(err: unknown, context?: string) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof GithubAuthRequiredError) {
    return NextResponse.json(
      { error: err.message, code: "GITHUB_AUTH_REQUIRED" },
      { status: 403 }
    );
  }
  if (err instanceof ProviderExecutionError) {
    return NextResponse.json(
      { error: err.message, code: "PROVIDER_ERROR", provider: err.provider },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation error",
        details: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      },
      { status: 400 }
    );
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  logger.error("API error", { context, error: message });
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function requireOwnedProject(
  projectId: string,
  userId: string
): Promise<ProjectRecord> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(projectId)) {
    throw new AuthError("Invalid project ID", 400);
  }

  const project = await dbQueryOne<ProjectRecord>(
    `SELECT * FROM projects WHERE id = $1 AND user_id = $2`,
    [projectId, userId]
  );

  if (!project) {
    throw new AuthError("Project not found or access denied", 404);
  }
  return project;
}
