"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Image as ImageIcon,
  Mic,
  Music,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import type { AssetRecord, ProjectRecord, StoryboardSceneRecord } from "@/lib/types";

export default function VoiceAndMediaPage() {
  const params = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [scenes, setScenes] = useState<StoryboardSceneRecord[]>([]);

  const [captureUrlsText, setCaptureUrlsText] = useState("");
  const [voiceScript, setVoiceScript] = useState("");
  const [voiceGender, setVoiceGender] = useState<"male" | "female">("male");
  const [musicMood, setMusicMood] = useState("energetic-synth");
  const [uploadKind, setUploadKind] = useState<"screenshot" | "logo" | "voice" | "music">(
    "screenshot"
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const res = await apiFetch(`/api/projects/${params.id}`);
    const data = await res.json();
    setProject(data.project || null);
    setAssets(data.assets || []);
    setScenes(data.scenes || []);
    if (data.project?.website_url && !captureUrlsText) {
      setCaptureUrlsText(data.project.website_url);
    }
    if (data.scenes?.length && !voiceScript) {
      setVoiceScript(
        data.scenes
          .map((s: StoryboardSceneRecord) => s.narration)
          .filter(Boolean)
          .join(" ")
      );
    }
  }, [params.id, voiceScript, captureUrlsText]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleAutoGenerateAudio() {
    setBusyAction("auto-audio");
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/assets/auto`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate audio tracks.");
        return;
      }
      setAssets((prev) => [...(data.assets || []), ...prev]);
      setNotice("Generated synchronized voiceover and background music.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCaptureScreenshots() {
    setBusyAction("screenshots");
    setError(null);
    setNotice(null);
    try {
      const urls = captureUrlsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch(`/api/projects/${params.id}/screenshots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urls: urls.length ? urls : undefined,
          includeMobile: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Screenshot capture failed");
        return;
      }
      if (data.assets?.length) {
        setAssets((prev) => [...data.assets, ...prev]);
        setNotice(`Captured ${data.assets.length} website screenshot(s).`);
      } else {
        setError(
          data.skipped?.[0]?.reason ||
            "No screenshots captured for that URL."
        );
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerate(action: string, payload: Record<string, unknown>) {
    setBusyAction(action);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Failed to generate ${action}`);
        return;
      }
      setAssets((prev) => [data.asset, ...prev]);
      setNotice(`Generated ${action} track.`);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyAction("upload");
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", uploadKind);
      const res = await apiFetch(`/api/projects/${params.id}/assets`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
        return;
      }
      setAssets((prev) => [data.asset, ...prev]);
      setNotice(`Uploaded ${file.name}.`);
    } finally {
      setBusyAction(null);
      e.target.value = "";
    }
  }

  async function handleDeleteAsset(assetId: string) {
    await apiFetch(`/api/projects/${params.id}/assets?assetId=${assetId}`, {
      method: "DELETE",
    });
    setAssets((prev) => prev.filter((a) => a.id !== assetId));
  }

  const totalSec = Math.max(
    15,
    Math.round(
      scenes.reduce((acc, s) => acc + Number(s.duration_sec || 0), 0) || 20
    )
  );

  return (
    <StudioShell
      title="Voice & Media"
      subtitle="Generate voiceover and music automatically, capture product screenshots, or upload your own media."
      actions={
        <>
          <Button
            variant="secondary"
            loading={busyAction === "auto-audio"}
            onClick={handleAutoGenerateAudio}
          >
            <Sparkles className="h-4 w-4 text-[#A78BFA]" />
            Auto-Generate Voice & Music
          </Button>
          <Link href={`/projects/${params.id}/preview`}>
            <Button>
              Preview & Render <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}
        {notice ? <AlertBanner tone="success" title={notice} /> : null}

        {/* Screenshot Capture + File Upload */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#A78BFA]" />
              Capture Product Screenshots
            </h2>
            <p className="text-xs text-slate-400">
              Capture live public pages in desktop and mobile layouts to showcase your real product.
            </p>
            <div className="flex gap-2.5">
              <Input
                value={captureUrlsText}
                onChange={(e) => setCaptureUrlsText(e.target.value)}
                placeholder="https://yourproduct.com"
                className="flex-1"
              />
              <Button
                loading={busyAction === "screenshots"}
                onClick={handleCaptureScreenshots}
              >
                Capture
              </Button>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#22D3EE]" />
              Upload Screenshots, Logos or Audio
            </h2>
            <p className="text-xs text-slate-400">
              Add authentic product UI captures, brand marks, or custom audio files.
            </p>
            <div className="flex items-center gap-2.5">
              <Select
                value={uploadKind}
                onChange={(e) =>
                  setUploadKind(e.target.value as typeof uploadKind)
                }
                className="flex-1"
              >
                <option value="screenshot">Product Screenshot</option>
                <option value="logo">Brand Logo</option>
                <option value="voice">Custom Voiceover</option>
                <option value="music">Custom Music</option>
              </Select>
              <label className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] text-white text-sm font-medium cursor-pointer hover:brightness-110 shrink-0">
                <Upload className="h-4 w-4" />
                {busyAction === "upload" ? "Uploading..." : "Upload File"}
                <input
                  type="file"
                  accept="image/*,audio/*,video/*"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
            </div>
          </Card>
        </div>

        {/* Voiceover & Music Customization */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#7C5CFF]" />
              Voiceover Narration
            </h3>
            <Textarea
              rows={3}
              value={voiceScript}
              onChange={(e) => setVoiceScript(e.target.value)}
              placeholder="Narration script..."
            />
            <div className="flex items-center gap-3">
              <Select
                value={voiceGender}
                onChange={(e) =>
                  setVoiceGender(e.target.value as "male" | "female")
                }
                className="w-40"
              >
                <option value="male">Male Voice</option>
                <option value="female">Female Voice</option>
              </Select>
              <Button
                loading={busyAction === "voice"}
                onClick={() =>
                  handleGenerate("voice", {
                    prompt: voiceScript,
                    gender: voiceGender,
                  })
                }
              >
                Generate Voiceover
              </Button>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Music className="h-4 w-4 text-[#3B82F6]" />
              Background Music
            </h3>
            <p className="text-xs text-slate-400">
              Automatically ducked beneath your narration and matched to your {totalSec}s storyboard.
            </p>
            <div className="flex items-center gap-3">
              <Select
                value={musicMood}
                onChange={(e) => setMusicMood(e.target.value)}
                className="flex-1"
              >
                <option value="energetic-synth">Energetic Synth</option>
                <option value="cinematic-ambient">Cinematic Ambient</option>
                <option value="upbeat-tech">Upbeat Tech</option>
                <option value="minimal-pulse">Minimal Pulse</option>
              </Select>
              <Button
                variant="secondary"
                loading={busyAction === "music"}
                onClick={() =>
                  handleGenerate("music", {
                    mood: musicMood,
                    tempo: "medium",
                    durationSec: totalSec,
                  })
                }
              >
                Generate Music
              </Button>
            </div>
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-[#22D3EE]" />
                Need an extra studio backdrop?
              </span>
              <Button
                size="sm"
                variant="outline"
                loading={busyAction === "image"}
                onClick={() =>
                  handleGenerate("image", {
                    prompt: `${project?.name || "Product"} dark studio backdrop`,
                    aspectRatio: "16:9",
                  })
                }
              >
                Generate Backdrop
              </Button>
            </div>
          </Card>
        </div>

        {/* Media Library */}
        <Card className="p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">
            Project Media ({assets.length})
          </h3>
          {assets.length === 0 ? (
            <p className="text-xs text-slate-400">
              No media assets added yet. Click &ldquo;Auto-Generate Voice & Music&rdquo; above or upload screenshots.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-xl border border-white/[0.08] bg-[#090B10] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-medium text-white truncate">
                        {asset.name}
                      </div>
                      <Badge tone="neutral">{asset.kind}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAsset(asset.id)}
                      className="text-rose-400 hover:text-rose-300 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {asset.mime_type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(asset.public_url)}
                      alt={asset.name}
                      className="w-full h-36 object-cover object-top rounded-lg border border-white/10"
                    />
                  ) : null}

                  {asset.mime_type.startsWith("audio/") ? (
                    <audio controls src={resolveMediaUrl(asset.public_url)} className="w-full h-9" />
                  ) : null}

                  {asset.mime_type.startsWith("video/") ? (
                    <video
                      controls
                      src={resolveMediaUrl(asset.public_url)}
                      className="w-full h-36 object-cover rounded-lg"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </StudioShell>
  );
}
