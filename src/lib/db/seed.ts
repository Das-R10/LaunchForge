import crypto from "crypto";
import { createOrEnsureUser } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/client";
import { logger } from "@/lib/logger";

async function seed() {
  const demoUser = await createOrEnsureUser({
    email: "demo@launchforge.ai",
    name: "LaunchForge Demo",
    password: "launchforge-demo-123",
  });

  const existing = await dbQuery<{ id: string }>(
    `SELECT id FROM projects WHERE user_id = $1 LIMIT 1`,
    [demoUser.id]
  );

  if (existing.length === 0) {
    const projectId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO projects (id, user_id, name, tagline, status, source_types, manual_input, brand_kit)
       VALUES ($1, $2, $3, $4, 'draft', $5::jsonb, $6::jsonb, $7::jsonb)`,
      [
        projectId,
        demoUser.id,
        "PulseStack Sample App",
        "Pinpoint production regressions in under 10 seconds",
        JSON.stringify(["manual"]),
        JSON.stringify({
          productName: "PulseStack",
          category: "Developer Observability",
          targetAudience: "Engineering leads & SREs",
          problemSolved: "Correlating noisy logs and deployment commits across microservices",
          keyFeatures: [
            "GitHub commit-to-latency correlation",
            "OpenTelemetry ingestion pipeline",
            "Automated root-cause Slack briefs",
          ],
          usp: "Pinpoint the exact commit behind any regression in 10 seconds.",
          tone: "cinematic",
        }),
        JSON.stringify({
          primaryColor: "#7C5CFF",
          secondaryColor: "#3B82F6",
          backgroundColor: "#090B10",
          accentColor: "#22D3EE",
        }),
      ]
    );
  }

  logger.info("Seeded demo user and sample project", {
    email: "demo@launchforge.ai",
  });
  process.exit(0);
}

seed().catch((err) => {
  logger.error("Seed failed", { error: String(err) });
  process.exit(1);
});
