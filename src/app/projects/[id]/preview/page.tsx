"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Player } from "@remotion/player";
import { Film, Layers, Play } from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import { AlertBanner, Badge, Button, Card, Select } from "@/components/ui/primitives";
import { AdComposition } from "@/remotion/AdComposition";
import { buildAdCompositionProps } from "@/lib/remotion-props";
import { VISUAL_STYLE_THEMES } from "@/remotion/styles";
import type {
  AspectRatio,
  AssetRecord,
  BrandKit,
  ProductIntelligenceReport,
  ProjectRecord,
  StoryboardSceneRecord,
  VisualStyle,
} from "@/lib/types";

export default function VideoPreviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [report, setReport] = useState<ProductIntelligenceReport | null>(null);
  const [scenes, setScenes] = useState<StoryboardSceneRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [fps, setFps] = useState<24 | 30>(30);
  const [visualStyle, setVisualStyle] = useState<VisualStyle>("cinematic-dark");
  const [musicVolume, setMusicVolume] = useState(0.25);
  const [voiceVolume, setVoiceVolume] = useState(1.0);
  const [startingRender, setStartingRender] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/projects/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setProject(data.project || null);
        setReport(data.analysis?.report_json || null);
        setScenes(data.scenes || []);
        setAssets(data.assets || []);
        if (data.storyboard?.aspect_ratio) setAspectRatio(data.storyboard.aspect_ratio);
        if (data.storyboard?.fps) setFps(data.storyboard.fps);
        if (data.storyboard?.visual_style) setVisualStyle(data.storyboard.visual_style);
        if (typeof data.storyboard?.music_volume === "number") {
          setMusicVolume(data.storyboard.music_volume);
        }
        if (typeof data.storyboard?.voice_volume === "number") {
          setVoiceVolume(data.storyboard.voice_volume);
        }
      });
  }, [params.id]);

  const inputProps = useMemo(() => {
    if (!project) return null;
    return buildAdCompositionProps({
      projectName: project.name,
      tagline: project.tagline,
      websiteUrl: project.website_url,
      githubUrl: project.github_url,
      brandKit: (project.brand_kit || {}) as BrandKit,
      report,
      aspectRatio,
      visualStyle,
      musicVolume,
      voiceVolume,
      watermarked: false,
      scenes,
      assets,
      resolveAssetUrl: (asset) => resolveMediaUrl(asset.public_url),
    });
  }, [project, report, aspectRatio, visualStyle, musicVolume, voiceVolume, scenes, assets]);

  const totalSec = scenes.reduce((acc, s) => acc + Number(s.duration_sec || 4), 0);
  const durationInFrames = Math.max(30, Math.round(totalSec * fps));

  const compDims =
    aspectRatio === "9:16"
      ? { width: 1080, height: 1920 }
      : aspectRatio === "1:1"
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };

  async function handleStartRender() {
    setStartingRender(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aspectRatio, fps, visualStyle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start render job.");
        return;
      }
      router.push(`/projects/${params.id}/render`);
    } finally {
      setStartingRender(false);
    }
  }

  return (
    <StudioShell
      title="Interactive Remotion Preview"
      subtitle="Switch visual styles, aspect ratios, and inspect audio synchronization before rendering."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={visualStyle}
            onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
            className="w-48"
          >
            {Object.values(VISUAL_STYLE_THEMES).map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            className="w-40"
          >
            <option value="16:9">16:9 Landscape</option>
            <option value="9:16">9:16 Reels/Shorts</option>
            <option value="1:1">1:1 Square</option>
          </Select>
          <Button
            onClick={handleStartRender}
            loading={startingRender}
            disabled={scenes.length === 0}
          >
            <Film className="h-4 w-4" />
            Render 1080p MP4
          </Button>
        </div>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        {scenes.length === 0 || !inputProps ? (
          <Card className="p-12 text-center space-y-4">
            <Layers className="h-10 w-10 text-[#7C5CFF] mx-auto" />
            <p className="text-sm text-slate-300">
              Generate or save a storyboard first to preview your video.
            </p>
            <Link href={`/projects/${params.id}/storyboard`}>
              <Button>Open Storyboard Editor</Button>
            </Link>
          </Card>
        ) : (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-white">
                <Play className="h-4 w-4 text-[#7C5CFF]" />
                Live Remotion Studio Player
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="emerald">
                  {VISUAL_STYLE_THEMES[visualStyle].label}
                </Badge>
                <Badge tone="violet">{aspectRatio}</Badge>
                <Badge tone="blue">{totalSec.toFixed(1)}s @ {fps}fps</Badge>
              </div>
            </div>

            <div className="flex justify-center bg-[#06080D] rounded-2xl border border-white/[0.08] p-4">
              <div
                style={{
                  width:
                    aspectRatio === "9:16"
                      ? 360
                      : aspectRatio === "1:1"
                        ? 520
                        : "100%",
                  maxWidth: 920,
                }}
              >
                <Player
                  component={
                    AdComposition as unknown as React.FC<Record<string, unknown>>
                  }
                  inputProps={inputProps as unknown as Record<string, unknown>}
                  durationInFrames={durationInFrames}
                  compositionWidth={compDims.width}
                  compositionHeight={compDims.height}
                  fps={fps}
                  controls
                  style={{
                    width: "100%",
                    borderRadius: 14,
                    overflow: "hidden",
                  }}
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <Link href={`/projects/${params.id}/storyboard`}>
                <Button variant="secondary">Edit Storyboard & Audio Mix</Button>
              </Link>
              <Button onClick={handleStartRender} loading={startingRender}>
                Render Final MP4 Video
              </Button>
            </div>
          </Card>
        )}
      </div>
    </StudioShell>
  );
}
