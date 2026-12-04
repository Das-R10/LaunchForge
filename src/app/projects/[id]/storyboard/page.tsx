"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Player } from "@remotion/player";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CopyPlus,
  Film,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  ProgressBar,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { AdComposition } from "@/remotion/AdComposition";
import { buildAdCompositionProps } from "@/lib/remotion-props";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import { VISUAL_STYLE_THEMES } from "@/remotion/styles";
import type {
  AnimationType,
  AspectRatio,
  AssetRecord,
  BrandKit,
  CreativeQualityReport,
  ProductIntelligenceReport,
  ProjectRecord,
  StoryboardSceneRecord,
  TemplateComponent,
  TransitionType,
  VisualStyle,
} from "@/lib/types";

interface StoryboardRow {
  id: string;
  title: string;
  aspect_ratio: AspectRatio;
  target_duration_sec: 15 | 20 | 30;
  fps: 24 | 30;
  visual_style?: VisualStyle;
  music_mood: string;
  voice_style: string;
  music_volume?: number;
  voice_volume?: number;
  music_fade_in_sec?: number;
  music_fade_out_sec?: number;
  quality_report?: CreativeQualityReport | null;
}

export default function StoryboardEditorPage() {
  const [projectId, setProjectId] = useState<string>("");
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [report, setReport] = useState<ProductIntelligenceReport | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardRow | null>(null);
  const [scenes, setScenes] = useState<StoryboardSceneRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const [regenInstruction, setRegenInstruction] = useState("");
  const [regeneratingScene, setRegeneratingScene] = useState(false);
  const [evaluatingQuality, setEvaluatingQuality] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const segs = window.location.pathname.split("/");
    const pid = segs[2] || "";
    setProjectId(pid);
    if (!pid) return;

    apiFetch(`/api/projects/${pid}`)
      .then((r) => r.json())
      .then((data) => {
        setProject(data.project || null);
        setReport(data.analysis?.report_json || null);
        setStoryboard(data.storyboard || null);
        setScenes(data.scenes || []);
        setAssets(data.assets || []);
      });
  }, []);

  const totalDuration = scenes.reduce(
    (acc, s) => acc + Number(s.duration_sec || 0),
    0
  );

  function reindexScenes(list: StoryboardSceneRecord[]): StoryboardSceneRecord[] {
    let cursor = 0;
    return list.map((s, i) => {
      const updated = {
        ...s,
        scene_number: i + 1,
        start_sec: Number(cursor.toFixed(2)),
      };
      cursor += Number(s.duration_sec || 3);
      return updated;
    });
  }

  function updateScene(idx: number, patch: Partial<StoryboardSceneRecord>) {
    setScenes((prev) =>
      reindexScenes(prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
    );
  }

  function addScene() {
    const newScene: StoryboardSceneRecord = {
      id: `temp-${Date.now()}`,
      storyboard_id: storyboard?.id || "",
      user_id: "",
      scene_number: scenes.length + 1,
      start_sec: totalDuration,
      duration_sec: 3,
      narration: "Highlighting another verified product capability.",
      on_screen_text: "Built for Production",
      sub_text: "Fast, reliable, ready to scale",
      visual_description: "Clean studio frame with kinetic typography.",
      background_style: "charcoal-glow",
      animation_type: "spring-up",
      transition_type: "crossfade",
      template_component: "ProductReveal",
      asset_refs: [],
    };
    setScenes((prev) => reindexScenes([...prev, newScene]));
    setSelectedIdx(scenes.length);
  }

  function duplicateScene(idx: number) {
    const src = scenes[idx];
    if (!src) return;
    const copy: StoryboardSceneRecord = {
      ...src,
      id: `dup-${Date.now()}`,
      on_screen_text: `${src.on_screen_text} (Copy)`,
    };
    const next = [...scenes];
    next.splice(idx + 1, 0, copy);
    setScenes(reindexScenes(next));
    setSelectedIdx(idx + 1);
  }

  function removeScene(idx: number) {
    if (scenes.length <= 1) return;
    setScenes((prev) => reindexScenes(prev.filter((_, i) => i !== idx)));
    setSelectedIdx((i) => Math.max(0, Math.min(i, scenes.length - 2)));
  }

  function reorderScene(fromIdx: number, toIdx: number) {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= scenes.length ||
      toIdx >= scenes.length
    ) {
      return;
    }
    const copy = [...scenes];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setScenes(reindexScenes(copy));
    setSelectedIdx(toIdx);
  }

  function toggleAssetRef(idx: number, assetId: string) {
    const current = scenes[idx]?.asset_refs || [];
    const next = current.includes(assetId)
      ? current.filter((a) => a !== assetId)
      : [...current, assetId];
    updateScene(idx, { asset_refs: next });
  }

  function replacePrimaryAsset(idx: number, assetId: string) {
    if (!assetId) {
      updateScene(idx, { asset_refs: [] });
      return;
    }
    updateScene(idx, { asset_refs: [assetId] });
  }

  async function saveStoryboardState(): Promise<boolean> {
    if (!storyboard) return false;
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${projectId}/storyboard`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyboardId: storyboard.id,
          title: storyboard.title,
          aspectRatio: storyboard.aspect_ratio,
          fps: storyboard.fps,
          visualStyle: storyboard.visual_style || "cinematic-dark",
          musicMood: storyboard.music_mood,
          voiceStyle: storyboard.voice_style,
          musicVolume: storyboard.music_volume ?? 0.25,
          voiceVolume: storyboard.voice_volume ?? 1.0,
          musicFadeInSec: storyboard.music_fade_in_sec ?? 0.8,
          musicFadeOutSec: storyboard.music_fade_out_sec ?? 1.5,
          scenes: scenes.map((s, i) => ({
            sceneNumber: i + 1,
            startSec: s.start_sec,
            durationSec: Number(s.duration_sec),
            narration: s.narration,
            onScreenText: s.on_screen_text,
            subText: s.sub_text,
            visualDescription: s.visual_description,
            backgroundStyle: s.background_style,
            animationType: s.animation_type,
            transitionType: s.transition_type,
            templateComponent: s.template_component,
            assetRefs: s.asset_refs || [],
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save storyboard");
        return false;
      }
      setStoryboard(data.storyboard);
      setScenes(data.scenes);
      setSavedNotice("Storyboard, visual style, and audio mix saved.");
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerateSelectedScene() {
    if (!storyboard || !scenes[selectedIdx]) return;
    setRegeneratingScene(true);
    setError(null);
    try {
      const ok = await saveStoryboardState();
      if (!ok) return;

      const res = await apiFetch(`/api/projects/${projectId}/storyboard/scene`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyboardId: storyboard.id,
          sceneNumber: selectedIdx + 1,
          instruction: regenInstruction.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to regenerate scene.");
        return;
      }
      setScenes((prev) =>
        prev.map((s, i) => (i === selectedIdx ? data.scene : s))
      );
      setRegenInstruction("");
      setSavedNotice(`Scene ${selectedIdx + 1} regenerated (${data.modelUsed}).`);
    } finally {
      setRegeneratingScene(false);
    }
  }

  async function handleEvaluateQuality() {
    if (!storyboard) return;
    setEvaluatingQuality(true);
    setError(null);
    try {
      await saveStoryboardState();
      const res = await apiFetch(`/api/projects/${projectId}/storyboard/quality`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyboardId: storyboard.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Quality check failed.");
        return;
      }
      setStoryboard((prev) =>
        prev ? { ...prev, quality_report: data.qualityReport } : prev
      );
    } finally {
      setEvaluatingQuality(false);
    }
  }

  async function handleQuickGenerateStoryboard() {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${projectId}/storyboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetDurationSec: 20, aspectRatio: "16:9" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate storyboard");
        return;
      }
      setStoryboard(data.storyboard);
      setScenes(data.scenes);
    } finally {
      setGenerating(false);
    }
  }

  const activeScene = scenes[selectedIdx] || null;
  const visualAssets = assets.filter(
    (a) =>
      a.kind === "screenshot" ||
      a.kind === "image" ||
      a.kind === "logo" ||
      a.kind === "thumbnail"
  );

  const singleScenePreviewProps = useMemo(() => {
    if (!project || !activeScene || !storyboard) return null;
    return buildAdCompositionProps({
      projectName: project.name,
      tagline: project.tagline,
      websiteUrl: project.website_url,
      githubUrl: project.github_url,
      brandKit: (project.brand_kit || {}) as BrandKit,
      report,
      aspectRatio: storyboard.aspect_ratio,
      visualStyle: storyboard.visual_style || "cinematic-dark",
      watermarked: false,
      scenes: [activeScene],
      assets,
      resolveAssetUrl: (asset) => resolveMediaUrl(asset.public_url),
    });
  }, [project, activeScene, storyboard, report, assets]);

  const fps = storyboard?.fps || 30;
  const activeSceneFrames = Math.max(
    30,
    Math.round(Number(activeScene?.duration_sec || 4) * fps)
  );
  const compDims =
    storyboard?.aspect_ratio === "9:16"
      ? { width: 1080, height: 1920 }
      : storyboard?.aspect_ratio === "1:1"
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };

  const quality = storyboard?.quality_report;

  return (
    <StudioShell
      title="Storyboard Studio"
      subtitle="Drag-and-drop scenes, choose visual style, tune audio mixing, and preview individual scenes live."
      actions={
        storyboard ? (
          <>
            <Button
              variant="outline"
              onClick={handleEvaluateQuality}
              loading={evaluatingQuality}
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Quality Check
            </Button>
            <Button variant="secondary" onClick={saveStoryboardState} loading={saving}>
              <Save className="h-4 w-4" />
              Save Timeline
            </Button>
            <Link href={`/projects/${projectId}/assets`}>
              <Button>
                Voice & Media <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </>
        ) : undefined
      }
    >
      <ProjectStageNav projectId={projectId} projectName={project?.name} />

      <div className="space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}
        {savedNotice ? <AlertBanner tone="success" title={savedNotice} /> : null}

        {!storyboard ? (
          <Card className="p-12 text-center space-y-4">
            <Layers className="h-10 w-10 text-[#7C5CFF] mx-auto" />
            <h2 className="text-lg font-semibold text-white">
              No Storyboard Generated Yet
            </h2>
            <p className="text-sm text-slate-400">
              Select a creative concept or generate a default 20-second storyboard now.
            </p>
            <div className="flex justify-center gap-3">
              <Button onClick={handleQuickGenerateStoryboard} loading={generating}>
                Generate 20s Storyboard
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {/* Top Format, Visual Style & Audio Mix Bar */}
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-[240px]">
                  <Input
                    value={storyboard.title}
                    onChange={(e) =>
                      setStoryboard({ ...storyboard, title: e.target.value })
                    }
                    className="max-w-xs font-semibold"
                  />
                  <Badge tone="violet">{totalDuration.toFixed(1)}s total</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Select
                    value={storyboard.visual_style || "cinematic-dark"}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        visual_style: e.target.value as VisualStyle,
                      })
                    }
                    className="w-48"
                  >
                    {Object.values(VISUAL_STYLE_THEMES).map((theme) => (
                      <option key={theme.id} value={theme.id}>
                        Style: {theme.label}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={storyboard.aspect_ratio}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        aspect_ratio: e.target.value as AspectRatio,
                      })
                    }
                    className="w-36"
                  >
                    <option value="16:9">16:9 (1080p)</option>
                    <option value="9:16">9:16 (Vertical)</option>
                    <option value="1:1">1:1 (Square)</option>
                  </Select>
                  <Select
                    value={String(storyboard.fps)}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        fps: Number(e.target.value) as 24 | 30,
                      })
                    }
                    className="w-28"
                  >
                    <option value="30">30 FPS</option>
                    <option value="24">24 FPS</option>
                  </Select>
                  <Button variant="secondary" size="sm" onClick={addScene}>
                    <Plus className="h-3.5 w-3.5" /> Add Scene
                  </Button>
                </div>
              </div>

              {/* Audio Mixing & Fade Controls */}
              <div className="grid sm:grid-cols-4 gap-3 rounded-xl border border-white/[0.06] bg-[#090B10]/70 p-3 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Volume2 className="h-3.5 w-3.5 text-[#7C5CFF]" />
                    Voice Vol: {Math.round((storyboard.voice_volume ?? 1) * 100)}%
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.05"
                    value={storyboard.voice_volume ?? 1.0}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        voice_volume: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#7C5CFF]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">
                    Music Vol: {Math.round((storyboard.music_volume ?? 0.25) * 100)}%
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={storyboard.music_volume ?? 0.25}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        music_volume: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#3B82F6]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">
                    Fade In: {(storyboard.music_fade_in_sec ?? 0.8).toFixed(1)}s
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="3"
                    step="0.2"
                    value={storyboard.music_fade_in_sec ?? 0.8}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        music_fade_in_sec: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#22D3EE]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">
                    Fade Out: {(storyboard.music_fade_out_sec ?? 1.5).toFixed(1)}s
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="4"
                    step="0.2"
                    value={storyboard.music_fade_out_sec ?? 1.5}
                    onChange={(e) =>
                      setStoryboard({
                        ...storyboard,
                        music_fade_out_sec: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#22D3EE]"
                  />
                </label>
              </div>

              {/* Multi-track visual timeline strip (supports Drag & Drop) */}
              <div className="rounded-xl bg-[#090B10] border border-white/[0.08] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>0.0s</span>
                  <span>
                    TIMELINE ({scenes.length} scenes • drag to reorder)
                  </span>
                  <span>{totalDuration.toFixed(1)}s</span>
                </div>
                <div className="flex gap-1.5 w-full overflow-x-auto">
                  {scenes.map((s, idx) => {
                    const widthPct =
                      totalDuration > 0
                        ? (Number(s.duration_sec) / totalDuration) * 100
                        : 100 / Math.max(1, scenes.length);
                    const isSelected = idx === selectedIdx;
                    return (
                      <button
                        key={s.id || idx}
                        type="button"
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIdx !== null) reorderScene(dragIdx, idx);
                          setDragIdx(null);
                        }}
                        onClick={() => setSelectedIdx(idx)}
                        style={{ width: `${widthPct}%` }}
                        className={`min-w-[82px] text-left rounded-lg p-2.5 border transition cursor-pointer ${
                          isSelected
                            ? "border-[#7C5CFF] bg-gradient-to-br from-[#7C5CFF]/30 to-[#3B82F6]/20 text-white"
                            : "border-white/10 bg-[#121723] text-slate-300 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono opacity-80">
                          <span>S{idx + 1}</span>
                          <span>{s.duration_sec}s</span>
                        </div>
                        <div className="text-xs font-semibold truncate mt-1">
                          {s.on_screen_text || s.template_component}
                        </div>
                        <div className="text-[10px] text-[#A5B4FC] truncate">
                          {s.template_component}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>

            {/* AI Creative Quality Scorecard */}
            {quality ? (
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    <span className="font-semibold text-white">
                      Creative Quality Score: {quality.overallScore}/100
                    </span>
                    <Badge
                      tone={
                        quality.verdict === "launch-ready"
                          ? "emerald"
                          : quality.verdict === "needs-polish"
                            ? "amber"
                            : "rose"
                      }
                    >
                      {quality.verdict}
                    </Badge>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    Evaluator: {quality.evaluatedBy || "creative-checker"}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
                  {[
                    ["Hook", quality.hookStrength],
                    ["Clarity", quality.productClarity],
                    ["Variety", quality.visualVariety],
                    ["Pacing", quality.pacing],
                    ["Brand", quality.brandConsistency],
                    ["CTA", quality.ctaEffectiveness],
                    ["Grounded", quality.evidenceGrounding],
                  ].map(([label, val]) => (
                    <div
                      key={String(label)}
                      className="rounded-xl border border-white/[0.07] bg-[#090B10] p-2.5 space-y-1.5"
                    >
                      <div className="flex justify-between text-slate-300">
                        <span>{label}</span>
                        <span className="font-mono font-bold text-white">
                          {val}
                        </span>
                      </div>
                      <ProgressBar value={Number(val)} />
                    </div>
                  ))}
                </div>

                {(quality.issues.length > 0 || quality.recommendations.length > 0) ? (
                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    {quality.issues.length > 0 ? (
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 space-y-1">
                        <div className="font-semibold text-rose-200">
                          Detected Issues
                        </div>
                        {quality.issues.map((iss, i) => (
                          <div key={i} className="text-rose-200/80">
                            • {iss}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {quality.recommendations.length > 0 ? (
                      <div className="rounded-xl bg-[#3B82F6]/10 border border-[#3B82F6]/20 p-3 space-y-1">
                        <div className="font-semibold text-blue-200">
                          Director Recommendations
                        </div>
                        {quality.recommendations.map((rec, i) => (
                          <div key={i} className="text-blue-200/80">
                            • {rec}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            ) : null}

            {/* Split Workspace: Draggable Scene Stack + Inspector with Live Scene Preview */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-3">
                {scenes.map((s, idx) => (
                  <Card
                    key={s.id || idx}
                    className={`p-4 cursor-pointer transition ${
                      idx === selectedIdx
                        ? "border-[#7C5CFF] bg-[#141A29]"
                        : "hover:border-white/20"
                    }`}
                  >
                    <div
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIdx !== null) reorderScene(dragIdx, idx);
                        setDragIdx(null);
                      }}
                      onClick={() => setSelectedIdx(idx)}
                      className="space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <GripVertical className="h-4 w-4 text-slate-500 cursor-grab" />
                          <Badge tone={idx === selectedIdx ? "violet" : "neutral"}>
                            Scene {idx + 1}
                          </Badge>
                          <span className="text-xs font-mono text-slate-400">
                            {s.start_sec.toFixed(1)}s –{" "}
                            {(s.start_sec + Number(s.duration_sec)).toFixed(1)}s
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              duplicateScene(idx);
                            }}
                            className="p-1 text-slate-400 hover:text-white"
                            title="Duplicate scene"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderScene(idx, idx - 1);
                            }}
                            className="p-1 text-slate-400 hover:text-white"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderScene(idx, idx + 1);
                            }}
                            className="p-1 text-slate-400 hover:text-white"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeScene(idx);
                            }}
                            className="p-1 text-rose-400 hover:text-rose-300"
                            title="Delete scene"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="font-semibold text-sm text-white">
                        {s.on_screen_text || "Untitled Scene"}
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2">
                        {s.narration}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Badge tone="blue">{s.template_component}</Badge>
                        <Badge tone="neutral">{s.transition_type}</Badge>
                        {(s.asset_refs?.length || 0) > 0 ? (
                          <Badge tone="emerald">
                            {s.asset_refs.length} asset(s)
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Right Scene Inspector + Live Scene-Level Remotion Preview */}
              <div className="lg:col-span-7 space-y-5">
                {activeScene ? (
                  <Card className="p-6 space-y-5 sticky top-6">
                    <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                      <div className="flex items-center gap-2">
                        <Film className="h-4 w-4 text-[#7C5CFF]" />
                        <h3 className="font-semibold text-white">
                          Scene {selectedIdx + 1} Studio Inspector
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-slate-400">
                        {activeScene.start_sec.toFixed(1)}s →{" "}
                        {(
                          activeScene.start_sec + Number(activeScene.duration_sec)
                        ).toFixed(1)}
                        s
                      </span>
                    </div>

                    {/* Scene-Level Live Remotion Preview */}
                    {singleScenePreviewProps ? (
                      <div className="rounded-xl border border-white/[0.08] bg-[#06080D] p-2.5 flex justify-center">
                        <div
                          style={{
                            width:
                              storyboard.aspect_ratio === "9:16"
                                ? 210
                                : storyboard.aspect_ratio === "1:1"
                                  ? 280
                                  : "100%",
                            maxWidth: 520,
                          }}
                        >
                          <Player
                            component={
                              AdComposition as unknown as React.FC<
                                Record<string, unknown>
                              >
                            }
                            inputProps={
                              {
                                ...singleScenePreviewProps,
                                voiceoverUrl: null,
                                musicUrl: null,
                              } as unknown as Record<string, unknown>
                            }
                            durationInFrames={activeSceneFrames}
                            compositionWidth={compDims.width}
                            compositionHeight={compDims.height}
                            fps={fps}
                            controls
                            loop
                            style={{ width: "100%", borderRadius: 10 }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {/* Single-Scene AI Regeneration Bar */}
                    <div className="flex flex-col sm:flex-row gap-2 rounded-xl border border-[#7C5CFF]/25 bg-[#7C5CFF]/5 p-3">
                      <Input
                        value={regenInstruction}
                        onChange={(e) => setRegenInstruction(e.target.value)}
                        placeholder="Optional direction (e.g. 'Make hook sharper' or 'Highlight pricing')"
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={regeneratingScene}
                        onClick={handleRegenerateSelectedScene}
                      >
                        <Wand2 className="h-3.5 w-3.5 text-[#A78BFA]" />
                        Regenerate Scene
                      </Button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          On-Screen Headline
                        </label>
                        <Input
                          value={activeScene.on_screen_text}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              on_screen_text: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Duration (seconds)
                        </label>
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          step={0.5}
                          value={activeScene.duration_sec}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              duration_sec: Math.max(1, Number(e.target.value)),
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">
                        Sub-text / Feature Callout
                      </label>
                      <Input
                        value={activeScene.sub_text}
                        onChange={(e) =>
                          updateScene(selectedIdx, { sub_text: e.target.value })
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">
                        Voiceover Narration
                      </label>
                      <Textarea
                        rows={2}
                        value={activeScene.narration}
                        onChange={(e) =>
                          updateScene(selectedIdx, { narration: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Remotion Template
                        </label>
                        <Select
                          value={activeScene.template_component}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              template_component: e.target.value as TemplateComponent,
                            })
                          }
                        >
                          <option value="TextAnimation">TextAnimation</option>
                          <option value="LogoReveal">LogoReveal</option>
                          <option value="ProductReveal">ProductReveal</option>
                          <option value="DashboardShowcase">DashboardShowcase</option>
                          <option value="FeatureHighlight">FeatureHighlight</option>
                          <option value="CTAEnding">CTAEnding</option>
                          <option value="CinematicBackground">CinematicBackground</option>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Motion Animation
                        </label>
                        <Select
                          value={activeScene.animation_type}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              animation_type: e.target.value as AnimationType,
                            })
                          }
                        >
                          <option value="spring-up">Spring Up</option>
                          <option value="kinetic-zoom">Kinetic Zoom</option>
                          <option value="slide-left">Slide Left</option>
                          <option value="glow-pulse">Glow Pulse</option>
                          <option value="stagger-cards">Stagger Cards</option>
                          <option value="fade-scale">Fade Scale</option>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Transition
                        </label>
                        <Select
                          value={activeScene.transition_type}
                          onChange={(e) =>
                            updateScene(selectedIdx, {
                              transition_type: e.target.value as TransitionType,
                            })
                          }
                        >
                          <option value="crossfade">Crossfade</option>
                          <option value="whip-slide">Whip Slide (Blur)</option>
                          <option value="zoom-cut">Zoom Cut (Blur)</option>
                          <option value="iris-reveal">Iris Reveal</option>
                          <option value="hard-cut">Hard Cut</option>
                        </Select>
                      </div>
                    </div>

                    {/* Asset Replacement & Pinning */}
                    <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5 text-[#3B82F6]" />
                          Scene Visual Asset (Screenshots / Studio Art)
                        </label>
                        <Link
                          href={`/projects/${projectId}/assets`}
                          className="text-xs text-[#A78BFA] hover:underline flex items-center gap-1"
                        >
                          <Sparkles className="h-3 w-3" /> Capture / Generate Assets
                        </Link>
                      </div>

                      {visualAssets.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No screenshots or image assets yet. Capture live website
                          screenshots or upload product images in Asset Studio.
                        </p>
                      ) : (
                        <>
                          <Select
                            value={activeScene.asset_refs?.[0] || ""}
                            onChange={(e) =>
                              replacePrimaryAsset(selectedIdx, e.target.value)
                            }
                          >
                            <option value="">
                              Auto-assign or procedural architecture cards
                            </option>
                            {visualAssets.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.kind} • {a.provider})
                              </option>
                            ))}
                          </Select>
                          <div className="flex flex-wrap gap-2">
                            {visualAssets.map((asset) => {
                              const pinned = (activeScene.asset_refs || []).includes(
                                asset.id
                              );
                              return (
                                <button
                                  key={asset.id}
                                  type="button"
                                  onClick={() =>
                                    toggleAssetRef(selectedIdx, asset.id)
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer ${
                                    pinned
                                      ? "border-[#7C5CFF] bg-[#7C5CFF]/25 text-white"
                                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25"
                                  }`}
                                >
                                  {pinned ? "✓ " : "+ "}
                                  {asset.name}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </Card>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}
