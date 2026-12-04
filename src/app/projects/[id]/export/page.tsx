"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Film,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import { AlertBanner, Badge, Button, Card } from "@/components/ui/primitives";
import { formatBytes, formatRelativeDate } from "@/lib/utils";
import type { ProjectRecord } from "@/lib/types";

interface RenderOutputRow {
  id: string;
  aspect_ratio: string;
  resolution: string;
  fps: number;
  duration_sec: number;
  file_size_bytes: number;
  download_url: string;
  thumbnail_url: string | null;
  watermarked: boolean;
  created_at: string;
}

interface CampaignCopyRow {
  id: string;
  alternative_hooks: string[];
  instagram_caption: string;
  linkedin_announcement: string;
  youtube_title: string;
  youtube_description: string;
  product_hunt_tagline: string;
  hashtags: string[];
  short_description: string;
}

export default function ExportAndCampaignPage() {
  const params = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [outputs, setOutputs] = useState<RenderOutputRow[]>([]);
  const [copy, setCopy] = useState<CampaignCopyRow | null>(null);
  const [generatingCopy, setGeneratingCopy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/projects/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setProject(data.project || null);
        setOutputs(data.renderOutputs || []);
        setCopy(data.campaignCopy || null);
      });
  }, [params.id]);

  async function handleGenerateCopy() {
    setGeneratingCopy(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/campaign`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate campaign copy.");
        return;
      }
      setCopy(data.campaignCopy);
    } finally {
      setGeneratingCopy(false);
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <StudioShell
      title="Export & Campaign Kit"
      subtitle="Download rendered MP4 videos and launch-ready social copy."
      actions={
        <Button onClick={handleGenerateCopy} loading={generatingCopy}>
          <Megaphone className="h-4 w-4" />
          {copy ? "Regenerate Copy" : "Generate Marketing Copy"}
        </Button>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-8">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        {/* Rendered MP4 Videos */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Film className="h-4 w-4 text-[#7C5CFF]" />
            Rendered Video Exports ({outputs.length})
          </h2>

          {outputs.length === 0 ? (
            <Card className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">
                No MP4 exports rendered yet.
              </p>
              <Link href={`/projects/${params.id}/render`}>
                <Button>Go to Render Pipeline</Button>
              </Link>
            </Card>
          ) : (
            <div className="grid lg:grid-cols-2 gap-6">
              {outputs.map((out) => (
                <Card key={out.id} className="p-5 space-y-4">
                  <video
                    controls
                    poster={out.thumbnail_url ? resolveMediaUrl(out.thumbnail_url) : undefined}
                    src={resolveMediaUrl(out.download_url)}
                    className="w-full rounded-xl bg-black border border-white/10 max-h-[360px]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge tone="violet">{out.aspect_ratio}</Badge>
                        <Badge tone="blue">
                          {out.resolution} • {out.fps}fps
                        </Badge>
                        <Badge tone="neutral">
                          {formatBytes(out.file_size_bytes)}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {out.duration_sec.toFixed(1)}s • Rendered{" "}
                        {formatRelativeDate(out.created_at)}
                      </div>
                    </div>

                    <a href={`${resolveMediaUrl(out.download_url)}?download=1`} download>
                      <Button>
                        <Download className="h-4 w-4" /> Download MP4
                      </Button>
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Marketing Campaign Copy */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#3B82F6]" />
              Marketing Campaign Copy
            </h2>
          </div>

          {!copy ? (
            <Card className="p-10 text-center space-y-4">
              <p className="text-sm text-slate-400">
                Generate platform-tailored hooks, Instagram Reel caption, LinkedIn
                announcement, YouTube title/description, Product Hunt tagline, and
                hashtags.
              </p>
              <Button onClick={handleGenerateCopy} loading={generatingCopy}>
                Generate Marketing Copy
              </Button>
            </Card>
          ) : (
            <div className="grid lg:grid-cols-2 gap-5">
              {[
                {
                  key: "ph",
                  label: "Product Hunt Tagline",
                  text: copy.product_hunt_tagline,
                },
                {
                  key: "hooks",
                  label: "3 Alternative Hooks",
                  text: (copy.alternative_hooks || [])
                    .map((h, i) => `${i + 1}. ${h}`)
                    .join("\n"),
                },
                {
                  key: "ig",
                  label: "Instagram Reels / TikTok Caption",
                  text: copy.instagram_caption,
                },
                {
                  key: "li",
                  label: "LinkedIn Launch Announcement",
                  text: copy.linkedin_announcement,
                },
                {
                  key: "yt",
                  label: "YouTube Title & Description",
                  text: `${copy.youtube_title}\n\n${copy.youtube_description}`,
                },
                {
                  key: "short",
                  label: "Short Description & Hashtags",
                  text: `${copy.short_description}\n\n${(copy.hashtags || []).join(" ")}`,
                },
              ].map((block) => (
                <Card key={block.key} className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#A78BFA]">
                      {block.label}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyText(block.key, block.text)}
                    >
                      {copiedKey === block.key ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </Button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-200 leading-relaxed">
                    {block.text}
                  </pre>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </StudioShell>
  );
}
