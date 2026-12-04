"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Film,
  Loader2,
  RefreshCw,
  Terminal,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch } from "@/lib/api-client";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ProgressBar,
  Select,
} from "@/components/ui/primitives";
import { formatRelativeDate } from "@/lib/utils";
import type { AspectRatio, ProjectRecord } from "@/lib/types";

interface RenderJobRow {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  stage: string;
  attempt: number;
  max_attempts: number;
  aspect_ratio: AspectRatio;
  resolution: string;
  fps: 24 | 30;
  watermarked: boolean;
  error_message: string | null;
  logs: Array<{
    timestamp: string;
    stage: string;
    progress: number;
    message: string;
  }>;
  created_at: string;
}

export default function RenderProgressPage() {
  const params = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [jobs, setJobs] = useState<RenderJobRow[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [fps, setFps] = useState<24 | 30>(30);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    const [projRes, renderRes] = await Promise.all([
      apiFetch(`/api/projects/${params.id}`).then((r) => r.json()),
      apiFetch(`/api/projects/${params.id}/render`).then((r) => r.json()),
    ]);
    setProject(projRes.project || null);
    setJobs(renderRes.jobs || []);
  }, [params.id]);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const hasActiveJob = jobs.some(
    (j) => j.status === "queued" || j.status === "processing"
  );

  useEffect(() => {
    if (!hasActiveJob) return;
    const timer = setInterval(() => {
      void fetchJobs();
    }, 2000);
    return () => clearInterval(timer);
  }, [hasActiveJob, fetchJobs]);

  async function handleStartRender() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aspectRatio, fps }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to enqueue render job.");
        return;
      }
      await fetchJobs();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetry(retryJobId: string) {
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch(`/api/projects/${params.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryJobId }),
      });
      await fetchJobs();
    } finally {
      setSubmitting(false);
    }
  }

  const latestJob = jobs[0] || null;

  return (
    <StudioShell
      title="Render Pipeline & Progress"
      subtitle="Remotion H.264 rendering with FFmpeg audio mixing and persistent job logs."
      actions={
        <div className="flex items-center gap-2.5">
          <Select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            className="w-36"
          >
            <option value="16:9">16:9</option>
            <option value="9:16">9:16</option>
            <option value="1:1">1:1</option>
          </Select>
          <Select
            value={String(fps)}
            onChange={(e) => setFps(Number(e.target.value) as 24 | 30)}
            className="w-28"
          >
            <option value="30">30 FPS</option>
            <option value="24">24 FPS</option>
          </Select>
          <Button onClick={handleStartRender} loading={submitting}>
            <Film className="h-4 w-4" />
            New Render
          </Button>
        </div>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        {!latestJob ? (
          <Card className="p-12 text-center space-y-4">
            <Film className="h-10 w-10 text-[#7C5CFF] mx-auto" />
            <h2 className="text-lg font-semibold text-white">
              Ready to Render MP4
            </h2>
            <p className="text-sm text-slate-400">
              Start a background Remotion render job to compile your storyboard,
              screenshots, voiceover, and music into a downloadable MP4.
            </p>
            <Button size="lg" onClick={handleStartRender} loading={submitting}>
              Start MP4 Render
            </Button>
          </Card>
        ) : (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {latestJob.status === "completed" ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                ) : latestJob.status === "failed" ? (
                  <RefreshCw className="h-6 w-6 text-rose-400" />
                ) : (
                  <Loader2 className="h-6 w-6 text-[#7C5CFF] animate-spin" />
                )}
                <div>
                  <div className="font-semibold text-white flex items-center gap-2">
                    Render Job ({latestJob.aspect_ratio} • {latestJob.resolution} @{" "}
                    {latestJob.fps}fps)
                    <Badge
                      tone={
                        latestJob.status === "completed"
                          ? "emerald"
                          : latestJob.status === "failed"
                            ? "rose"
                            : "blue"
                      }
                    >
                      {latestJob.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Stage: {latestJob.stage} • Attempt {latestJob.attempt}/
                    {latestJob.max_attempts} •{" "}
                    {formatRelativeDate(latestJob.created_at)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {latestJob.status === "failed" ? (
                  <Button
                    variant="secondary"
                    onClick={() => handleRetry(latestJob.id)}
                    loading={submitting}
                  >
                    <RefreshCw className="h-4 w-4" /> Retry Render
                  </Button>
                ) : null}
                {latestJob.status === "completed" ? (
                  <Link href={`/projects/${params.id}/export`}>
                    <Button>
                      View Export & Campaign Copy{" "}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Progress</span>
                <span className="font-mono text-white">{latestJob.progress}%</span>
              </div>
              <ProgressBar value={latestJob.progress} />
            </div>

            {latestJob.error_message ? (
              <AlertBanner
                tone="error"
                title="Render Error"
                description={latestJob.error_message}
              />
            ) : null}

            {/* Structured Render Logs */}
            <div className="rounded-xl bg-[#07090D] border border-white/[0.08] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400 pb-1 border-b border-white/[0.06]">
                <Terminal className="h-3.5 w-3.5" />
                Render Worker Logs
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto font-mono text-xs">
                {(latestJob.logs || []).map((log, i) => (
                  <div key={i} className="flex gap-3 text-slate-300">
                    <span className="text-slate-500 shrink-0">
                      [{new Date(log.timestamp).toLocaleTimeString()}]
                    </span>
                    <span className="text-[#A78BFA] shrink-0">
                      {log.stage} ({log.progress}%)
                    </span>
                    <span>{log.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}
      </div>
    </StudioShell>
  );
}
