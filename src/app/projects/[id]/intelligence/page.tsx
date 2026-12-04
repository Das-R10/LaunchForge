"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { ProjectStageNav } from "@/components/layout/ProjectStageNav";
import { apiFetch } from "@/lib/api-client";
import { AlertBanner, Badge, Button, Card } from "@/components/ui/primitives";
import type { ProductIntelligenceReport, ProjectRecord } from "@/lib/types";

interface AnalysisRecord {
  id: string;
  model_used: string;
  prompt_version: string;
  evidence_sources: string[];
  report_json: ProductIntelligenceReport;
}

function IntelligenceContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const autostart = searchParams.get("autostart") === "1";
  const ratioParam = searchParams.get("ratio") as "16:9" | "9:16" | "1:1" | null;

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisRecord | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingAd, setGeneratingAd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(
    async (force = false) => {
      setAnalyzing(true);
      setError(null);
      try {
        const res = await apiFetch(`/api/projects/${params.id}/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ force }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Analysis failed.");
          return;
        }
        setAnalysis(data.analysis);
        const refreshed = await apiFetch(`/api/projects/${params.id}`).then((r) =>
          r.json()
        );
        if (refreshed.project) setProject(refreshed.project);
      } catch {
        setError("Failed to analyze product.");
      } finally {
        setAnalyzing(false);
      }
    },
    [params.id]
  );

  useEffect(() => {
    apiFetch(`/api/projects/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setProject(data.project || null);
        if (data.analysis) {
          setAnalysis(data.analysis);
        } else if (autostart) {
          void runAnalysis(false);
        }
      });
  }, [params.id, autostart, runAnalysis]);

  async function handleGenerateStoryboard() {
    setGeneratingAd(true);
    setError(null);
    try {
      const aspectRatio =
        ratioParam ||
        (project?.brand_kit?.domain === "9:16" || project?.brand_kit?.domain === "1:1"
          ? project.brand_kit.domain
          : "16:9");

      const res = await apiFetch(`/api/projects/${params.id}/generate-ad`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate advertisement storyboard.");
        return;
      }
      router.push(`/projects/${params.id}/storyboard`);
    } finally {
      setGeneratingAd(false);
    }
  }

  const report = analysis?.report_json;

  return (
    <StudioShell
      title="Product Summary"
      subtitle="Concise evidence-grounded insights extracted from your product."
      actions={
        <>
          <Button
            variant="secondary"
            onClick={() => runAnalysis(true)}
            loading={analyzing}
          >
            <RefreshCw className="h-4 w-4" />
            {analysis ? "Re-Analyze" : "Analyze Product"}
          </Button>
          {report ? (
            <Button onClick={handleGenerateStoryboard} loading={generatingAd}>
              <Sparkles className="h-4 w-4" />
              Generate Storyboard <ArrowRight className="h-4 w-4" />
            </Button>
          ) : null}
        </>
      }
    >
      <ProjectStageNav projectId={params.id} projectName={project?.name} />

      <div className="space-y-6">
        {error ? (
          <AlertBanner
            tone="error"
            title="Product Analysis Issue"
            description={error}
          />
        ) : null}

        {analyzing && !report ? (
          <Card className="p-12 text-center space-y-4">
            <BrainCircuit className="h-10 w-10 text-[#7C5CFF] mx-auto animate-pulse" />
            <div className="text-base font-semibold text-white">
              Analyzing your product & capturing real visuals...
            </div>
            <p className="text-xs text-slate-400">
              Inspecting repository features, website positioning, and verified capabilities.
            </p>
          </Card>
        ) : !report ? (
          <Card className="p-10 text-center space-y-4">
            <p className="text-sm text-slate-300">
              Run product analysis to build your product intelligence summary.
            </p>
            <Button onClick={() => runAnalysis(false)} loading={analyzing}>
              Analyze Product
            </Button>
          </Card>
        ) : (
          <>
            {/* Concise Intelligence Summary */}
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {report.productName}
                  </h2>
                  <p className="text-sm text-[#A5B4FC] mt-1">{report.tagline}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis?.evidence_sources.map((src) => (
                    <Badge key={src} tone="blue">
                      <ShieldCheck className="h-3 w-3" /> {src}
                    </Badge>
                  ))}
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                {report.productOverview}
              </p>

              <div className="grid md:grid-cols-3 gap-4 pt-1">
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Problem Solved
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {report.problemStatement}
                  </p>
                </div>
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Key Differentiator
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {report.uniqueSellingProposition}
                  </p>
                </div>
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#7C5CFF]" />
                    Target Customer
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {report.primaryTargetCustomer || report.targetAudience}
                  </p>
                </div>
              </div>
            </Card>

            {/* Verified Implemented Features */}
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-semibold text-white">
                Verified Product Capabilities
              </h3>

              <div className="grid md:grid-cols-2 gap-3">
                {report.coreFunctionality
                  .filter((fn) => fn.status !== "roadmap")
                  .slice(0, 6)
                  .map((fn, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/[0.08] bg-[#090B10]/80 p-4 space-y-1.5"
                    >
                      <div className="font-semibold text-sm text-white flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        {fn.feature}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {fn.description}
                      </p>
                      <div className="text-[11px] font-mono text-slate-500">
                        Source: {fn.evidence}
                      </div>
                    </div>
                  ))}
              </div>
            </Card>

            <div className="flex justify-end">
              <Button
                size="lg"
                onClick={handleGenerateStoryboard}
                loading={generatingAd}
              >
                <Sparkles className="h-4 w-4" />
                Generate Advertisement & Storyboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}

export default function ProjectIntelligencePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B10]" />}>
      <IntelligenceContent />
    </Suspense>
  );
}
