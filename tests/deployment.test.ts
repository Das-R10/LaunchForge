import fs from "fs";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { apiUrl, resolveMediaUrl } from "@/lib/api-client";
import { saveStoredBuffer } from "@/lib/storage/adapter";
import { dbQuery } from "@/lib/db/client";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("Split Deployment Architecture (Netlify + Render + Supabase)", () => {
  it("resolves frontend API URLs and Supabase/relative media URLs cleanly", () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(apiUrl("/api/projects")).toBe("/api/projects");
    expect(resolveMediaUrl("/api/files/a.mp4")).toBe("/api/files/a.mp4");

    process.env.NEXT_PUBLIC_API_URL = "https://launchforge-api.onrender.com/";
    expect(apiUrl("/api/projects")).toBe(
      "https://launchforge-api.onrender.com/api/projects"
    );
    expect(resolveMediaUrl("/api/files/a.mp4")).toBe(
      "https://launchforge-api.onrender.com/api/files/a.mp4"
    );
    expect(
      resolveMediaUrl(
        "https://xyz.supabase.co/storage/v1/object/public/launchforge-assets/demo.mp4"
      )
    ).toBe(
      "https://xyz.supabase.co/storage/v1/object/public/launchforge-assets/demo.mp4"
    );
  });

  it("enforces strict CORS headers on Render API and blocks non-health routes on Netlify frontend role", () => {
    process.env.DEPLOY_ROLE = "api";
    process.env.FRONTEND_URL = "https://launchforge-app.netlify.app";
    process.env.CORS_ALLOWED_ORIGINS = "https://launchforge-app.netlify.app";

    const preflightReq = new NextRequest("https://launchforge-api.onrender.com/api/projects", {
      method: "OPTIONS",
      headers: { origin: "https://launchforge-app.netlify.app" },
    });
    const preflightRes = middleware(preflightReq);
    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers.get("access-control-allow-origin")).toBe(
      "https://launchforge-app.netlify.app"
    );
    expect(preflightRes.headers.get("access-control-allow-credentials")).toBe("true");

    const evilReq = new NextRequest("https://launchforge-api.onrender.com/api/projects", {
      method: "GET",
      headers: { origin: "https://evil.example.com" },
    });
    const evilRes = middleware(evilReq);
    expect(evilRes.headers.get("access-control-allow-origin")).toBeNull();

    // Verify Netlify frontend role blocks heavy/backend API handlers
    process.env.DEPLOY_ROLE = "frontend";
    const blockedRes = middleware(
      new NextRequest("https://launchforge-app.netlify.app/api/projects/123/render", {
        method: "POST",
      })
    );
    expect(blockedRes.status).toBe(503);

    const allowedHealthRes = middleware(
      new NextRequest("https://launchforge-app.netlify.app/api/health", {
        method: "GET",
      })
    );
    expect(allowedHealthRes.status).toBe(200);
  });

  it("forbids local filesystem persistence when STORAGE_STRICT=true without Supabase Storage", async () => {
    process.env.STORAGE_STRICT = "true";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    await expect(
      saveStoredBuffer("projects/test/video.mp4", Buffer.from("mp4"), "video/mp4")
    ).rejects.toThrow(/STORAGE_STRICT=true forbids local filesystem persistence/i);
  });

  it("includes required Netlify, Render, Docker, and Supabase deployment config files", async () => {
    const root = process.cwd();
    const netlifyToml = fs.readFileSync(path.join(root, "netlify.toml"), "utf8");
    const renderYaml = fs.readFileSync(path.join(root, "render.yaml"), "utf8");
    const dockerfile = fs.readFileSync(path.join(root, "Dockerfile"), "utf8");
    const deploymentDoc = fs.readFileSync(path.join(root, "DEPLOYMENT.md"), "utf8");

    expect(netlifyToml).toContain('DEPLOY_ROLE = "frontend"');
    expect(renderYaml).toContain("launchforge-api");
    expect(renderYaml).toContain("launchforge-worker");
    expect(renderYaml).toContain("healthCheckPath: /api/health");
    expect(renderYaml).toContain("RENDER_WORKER_MODE");
    expect(renderYaml).toContain("external");
    expect(dockerfile).toContain("ffmpeg");
    expect(dockerfile).toContain("chromium");
    expect(deploymentDoc).toContain("Netlify");
    expect(deploymentDoc).toContain("Render");
    expect(deploymentDoc).toContain("Supabase");

    const pkgJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    expect(pkgJson.dependencies["@tailwindcss/postcss"]).toBeTruthy();
    expect(pkgJson.dependencies.tailwindcss).toBeTruthy();
    expect(pkgJson.dependencies.tsx).toBeTruthy();
    expect(pkgJson.dependencies.typescript).toBeTruthy();

    const gitignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
    expect(gitignore).toContain("/storage/");
    expect(gitignore.split(/\r?\n/).some((line) => line.trim() === "storage/")).toBe(false);

    const dbCheck = await dbQuery<{ ok: number }>("SELECT 1 AS ok");
    expect(dbCheck[0]?.ok).toBe(1);
  });
});
