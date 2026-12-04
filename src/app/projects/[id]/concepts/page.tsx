"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Check, RefreshCw, Sparkles } from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch } from "@/lib/api-client";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Select,
} from "@/components/ui/primitives";
import type { ProjectRecord } from "@/lib/types";

interface ConceptRow {
  id: string;
  concept_key: string;
  title: string;
  rationale: string;
  target_audience: string;
  hook: string;
  script: string;
  visual_direction: string;
  cta: string;
  estimated_duration_sec: number;
  is_selected: boolean;
}

export default function CreativeConceptsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [concepts, setConcepts] = useState<ConceptRow[]>([]);
  const [duration, setDuration] = useState<15 | 20 | 30>(20);
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [generating, setGenerating] = useState(false);
  const [buildingStoryboard, setBuildingStoryboard] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/projects/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setProject(data.project || null);
        setConcepts(data.concepts || []);
      });
  }, [params.id]);

  async function handleGenerateConcepts() {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/projects/${params.id}/concepts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredDurationSec: duration }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate concepts");
        return;
      }
      setConcepts(data.concepts || []);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSelectAndCreateStoryboard(conceptId: string) {
    setBuildingStoryboard(conceptId);
    setError(null);
    try {
      await apiFetch(`/api/projects/${params.id}/concepts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptId }),
      });

      const sbRes = await apiFetch(`/api/projects/${params.id}/storyboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conceptId,
          targetDurationSec: duration,
          aspectRatio,
          fps: 30,
        }),
      });
      const sbData = await sbRes.json();
      if (!sbRes.ok) {
        setError(sbData.error || "Failed to create storyboard");
        return;
      }

      router.push(`/projects/${params.id}/storyboard`);
    } finally {
      setBuildingStoryboard(null);
    }
  }

  return (
    <StudioShell
      title="Creative Direction Generator"
      subtitle="Compare three distinct advertising angles and generate your editable storyboard."
      actions={
        <div className="flex items-center gap-2.5">
          <Select
            value={String(duration)}
            onChange={(e) => setDuration(Number(e.target.value) as 15 | 20 | 30)}
            className="w-36"
          >
            <option value="15">15s Ad Spot</option>
            <option value="20">20s Ad Spot</option>
            <option value="30">30s Ad Spot</option>
          </Select>
          <Select
            value={aspectRatio}
            onChange={(e) =>
              setAspectRatio(e.target.value as "16:9" | "9:16" | "1:1")
            }
            className="w-40"
          >
            <option value="16:9">16:9 Landscape</option>
            <option value="9:16">9:16 Reels/Shorts</option>
            <option value="1:1">1:1 Square</option>
          </Select>
          <Button onClick={handleGenerateConcepts} loading={generating}>
            <RefreshCw className="h-4 w-4" />
            {concepts.length ? "Regenerate Concepts" : "Generate Concepts"}
          </Button>
        </div>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        {concepts.length === 0 ? (
          <Card className="p-12 text-center space-y-4">
            <Sparkles className="h-10 w-10 text-[#7C5CFF] mx-auto" />
            <h2 className="text-lg font-semibold text-white">
              Generate Three Distinct Ad Concepts
            </h2>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              LaunchForge will produce Concept A (Cinematic Launch), Concept B
              (Problem → Solution), and Concept C (Fast-Paced SaaS Showcase) from
              your Product Intelligence Report.
            </p>
            <Button size="lg" onClick={handleGenerateConcepts} loading={generating}>
              Generate Creative Directions
            </Button>
          </Card>
        ) : (
          <div className="grid lg:grid-cols-3 gap-5">
            {concepts.map((c, idx) => (
              <Card
                key={c.id}
                className={`p-6 flex flex-col justify-between gap-5 ${
                  c.is_selected ? "border-[#7C5CFF] bg-[#131826]" : ""
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge tone={idx === 0 ? "violet" : idx === 1 ? "blue" : "emerald"}>
                      Concept {String.fromCharCode(65 + idx)} • {c.estimated_duration_sec}s
                    </Badge>
                    {c.is_selected ? (
                      <Badge tone="emerald">
                        <Check className="h-3 w-3" /> Selected
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-white">{c.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">{c.rationale}</p>
                  </div>

                  <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 space-y-1">
                    <div className="text-[11px] font-semibold uppercase text-[#A78BFA]">
                      Opening Hook
                    </div>
                    <p className="text-sm font-medium text-white">
                      &ldquo;{c.hook}&rdquo;
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">
                      Timed Script
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {c.script}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">
                      Visual Direction
                    </div>
                    <p className="text-xs text-slate-400">{c.visual_direction}</p>
                  </div>

                  <div className="text-xs text-slate-300">
                    <span className="text-slate-500">CTA:</span>{" "}
                    <span className="font-semibold text-[#38BDF8]">{c.cta}</span>
                  </div>
                </div>

                <Button
                  loading={buildingStoryboard === c.id}
                  onClick={() => handleSelectAndCreateStoryboard(c.id)}
                  className="w-full"
                >
                  Select & Build {duration}s Storyboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudioShell>
  );
}
