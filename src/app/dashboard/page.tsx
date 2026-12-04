"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clapperboard,
  Download,
  Film,
  Plus,
  Sparkles,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { AlertBanner, Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import { formatRelativeDate } from "@/lib/utils";

interface DashboardProject {
  id: string;
  name: string;
  tagline: string | null;
  status: string;
  output_count: number;
  latest_download_url: string | null;
  preview_thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

function displayProjectStatus(status: string): {
  label: string;
  tone: "emerald" | "blue" | "violet" | "rose" | "neutral";
} {
  switch (status) {
    case "completed":
      return { label: "Completed", tone: "emerald" };
    case "rendering":
      return { label: "Rendering", tone: "blue" };
    case "storyboard_ready":
    case "assets_ready":
    case "concept_selected":
      return { label: "Storyboard Ready", tone: "violet" };
    case "analyzing":
    case "analyzed":
      return { label: "Analyzing", tone: "blue" };
    case "failed":
      return { label: "Needs Attention", tone: "rose" };
    default:
      return { label: "Draft", tone: "neutral" };
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/api/projects")
      .then((r) => r.json())
      .then((projData) => {
        setProjects(projData.projects || []);
      })
      .catch(() => setError("Failed to load recent advertisements."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreateSampleProject() {
    setCreatingDemo(true);
    setError(null);
    try {
      const res = await apiFetch("/api/projects/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create sample project");
        return;
      }
      router.push(`/projects/${data.project.id}/intelligence?autostart=1`);
    } catch {
      setError("Failed to create sample advertisement");
    } finally {
      setCreatingDemo(false);
    }
  }

  return (
    <StudioShell
      title="Your creative studio"
      subtitle="Turn any product repository, website, or brief into a launch-ready video advertisement."
      actions={
        <Link href="/projects/new">
          <Button size="lg">
            <Plus className="h-4 w-4" />
            Create Advertisement
          </Button>
        </Link>
      }
    >
      <div className="space-y-8">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        {/* Simple 4-Step Studio Workflow */}
        <Card className="p-5 border-white/[0.08] bg-[#0E121B]/80">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              {
                num: "01",
                title: "Add your product",
                desc: "Paste a GitHub repo, live website URL, or brief.",
              },
              {
                num: "02",
                title: "Review storyboard",
                desc: "AI crafts a tailored concept and editable timeline.",
              },
              {
                num: "03",
                title: "Add voice & visuals",
                desc: "Synthesize narration, music, and real screenshots.",
              },
              {
                num: "04",
                title: "Render & download",
                desc: "Export a crisp 1080p MP4 plus launch copy.",
              },
            ].map((step) => (
              <div key={step.num} className="flex items-start gap-3">
                <span className="font-mono text-[11px] font-bold text-[#A78BFA] bg-[#7C5CFF]/15 border border-[#7C5CFF]/25 rounded-lg px-2 py-1">
                  {step.num}
                </span>
                <div>
                  <div className="font-semibold text-white">{step.title}</div>
                  <div className="text-slate-400 mt-0.5 leading-relaxed">
                    {step.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent Advertisements */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Recent advertisements
            </h2>
            {projects.length > 0 ? (
              <Link
                href="/history"
                className="text-xs text-[#A78BFA] hover:underline"
              >
                View all projects
              </Link>
            ) : null}
          </div>

          {loading ? (
            <Card className="p-10 text-center text-sm text-slate-400">
              Loading your studio...
            </Card>
          ) : projects.length === 0 ? (
            <Card className="p-12 text-center space-y-5">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-[#7C5CFF]/25 to-[#3B82F6]/20 border border-[#7C5CFF]/30 flex items-center justify-center">
                <Clapperboard className="h-7 w-7 text-[#A78BFA]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-white">
                  Create your first advertisement
                </h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Enter a GitHub repository, product website, or short description
                  to generate a complete storyboard and 1080p video ad.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Link href="/projects/new">
                  <Button size="lg">
                    <Plus className="h-4 w-4" />
                    Create your first advertisement
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleCreateSampleProject}
                  loading={creatingDemo}
                >
                  <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                  Try sample product
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.slice(0, 6).map((p) => {
                const st = displayProjectStatus(p.status);
                return (
                  <Card
                    key={p.id}
                    className="overflow-hidden hover:border-[#7C5CFF]/40 transition flex flex-col justify-between"
                  >
                    {/* Thumbnail Preview */}
                    <Link
                      href={`/projects/${p.id}`}
                      className="block relative h-40 bg-[#07090E] border-b border-white/[0.06] overflow-hidden group"
                    >
                      {p.preview_thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(p.preview_thumbnail_url)}
                          alt={p.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#121726] to-[#090B10]">
                          <Film className="h-7 w-7 text-[#7C5CFF]/70" />
                          <span className="text-xs font-medium text-slate-400">
                            {p.name}
                          </span>
                        </div>
                      )}
                      <div className="absolute top-3 right-3">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                    </Link>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-white truncate">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                          {p.tagline || "Product advertisement in progress"}
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                        <div className="text-[11px] text-slate-500">
                          Created {formatRelativeDate(p.created_at)}
                        </div>
                        <div className="flex items-center gap-2">
                          <Link href={`/projects/${p.id}`} className="flex-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-full"
                            >
                              Continue Editing
                              <ArrowRight className="h-3 w-3" />
                            </Button>
                          </Link>
                          {p.latest_download_url ? (
                            <a
                              href={`${resolveMediaUrl(p.latest_download_url)}?download=1`}
                              download
                            >
                              <Button size="sm" title="Download MP4">
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </StudioShell>
  );
}
