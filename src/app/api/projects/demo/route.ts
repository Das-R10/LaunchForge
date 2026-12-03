import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import { handleApiError } from "@/lib/api-utils";

export async function POST() {
  try {
    const user = await requireUser();
    const projectId = crypto.randomUUID();
    const manualInput = {
      productName: "PulseStack",
      category: "Developer Observability & Incident Automation",
      targetAudience: "Engineering leads, SREs, and fast-moving SaaS teams",
      problemSolved:
        "Teams waste hours correlating noisy logs, deployment commits, and alert fatigue across disconnected tools.",
      keyFeatures: [
        "Real-time GitHub commit-to-latency correlation",
        "Zero-config OpenTelemetry ingestion pipeline",
        "Automated Slack & PagerDuty root-cause briefs",
        "Sub-second anomaly timeline across microservices",
      ],
      usp: "Pinpoint the exact commit behind any production regression in under 10 seconds.",
      tone: "cinematic",
      ctaUrl: "https://pulsestack.dev",
    };

    const brandKit = {
      primaryColor: "#7C5CFF",
      secondaryColor: "#3B82F6",
      backgroundColor: "#090B10",
      accentColor: "#22D3EE",
      fontFamily: "Inter",
    };

    await dbQuery(
      `INSERT INTO projects (id, user_id, name, tagline, status, source_types, github_url, manual_input, brand_kit)
       VALUES ($1, $2, $3, $4, 'draft', $5::jsonb, $6, $7::jsonb, $8::jsonb)`,
      [
        projectId,
        user.id,
        "PulseStack Sample App",
        "Pinpoint production regressions in under 10 seconds",
        JSON.stringify(["manual"]),
        null,
        JSON.stringify(manualInput),
        JSON.stringify(brandKit),
      ]
    );

    const project = await dbQueryOne(`SELECT * FROM projects WHERE id = $1`, [
      projectId,
    ]);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "projects/demo POST");
  }
}
