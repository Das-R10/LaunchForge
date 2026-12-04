"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Github,
  Globe,
  Sparkles,
} from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { apiFetch } from "@/lib/api-client";
import {
  AlertBanner,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";

export default function NewAdvertisementPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [description, setDescription] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [targetAudience, setTargetAudience] = useState("");
  const [featuresText, setFeaturesText] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [primaryColor, setPrimaryColor] = useState("#7C5CFF");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const keyFeatures = featuresText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const hasManual =
        description.trim() || targetAudience.trim() || keyFeatures.length > 0;

      const res = await apiFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Untitled Advertisement",
          githubUrl: githubUrl.trim() || undefined,
          websiteUrl: websiteUrl.trim() || undefined,
          manualInput: hasManual
            ? {
                productName: name.trim() || undefined,
                problemSolved: description.trim() || undefined,
                targetAudience: targetAudience.trim() || undefined,
                keyFeatures: keyFeatures.length ? keyFeatures : undefined,
              }
            : undefined,
          brandKit: {
            primaryColor,
            secondaryColor: "#3B82F6",
            backgroundColor: "#090B10",
            accentColor: "#22D3EE",
            domain: aspectRatio,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create project.");
        return;
      }

      router.push(
        `/projects/${data.project.id}/intelligence?autostart=1&ratio=${encodeURIComponent(aspectRatio)}`
      );
    } catch {
      setError("Network error creating advertisement.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <StudioShell
      title="New Advertisement"
      subtitle="Provide a GitHub repository, live website URL, or short product description—LaunchForge handles the creative direction automatically."
    >
      <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
        {error ? <AlertBanner tone="error" title={error} /> : null}

        <Card className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-[#7C5CFF]" />
            Describe Your Product
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              Product Name *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. PulseStack, SWR, or your product name"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Github className="h-3.5 w-3.5 text-slate-400" />
                GitHub Repository URL
              </label>
              <Input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                Live Website URL
              </label>
              <Input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://yourproduct.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              Product Description (optional if URL provided)
            </label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does your product do, who is it for, and what key problem does it solve?"
            />
          </div>

          {/* Optional Advanced Preferences */}
          <div className="pt-2 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition cursor-pointer"
            >
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              Optional creative preferences (auto-selected by default)
            </button>

            {showAdvanced ? (
              <div className="mt-4 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      Intended Format
                    </label>
                    <Select
                      value={aspectRatio}
                      onChange={(e) =>
                        setAspectRatio(e.target.value as typeof aspectRatio)
                      }
                    >
                      <option value="16:9">16:9 Widescreen (Default)</option>
                      <option value="9:16">9:16 Vertical (Reels / Shorts)</option>
                      <option value="1:1">1:1 Square (LinkedIn / Feed)</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      Target Audience
                    </label>
                    <Input
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      placeholder="Developers, SaaS founders..."
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Key Highlights (one per line)
                  </label>
                  <Textarea
                    rows={2}
                    value={featuresText}
                    onChange={(e) => setFeaturesText(e.target.value)}
                    placeholder={"Instant deploy previews\nZero-config observability"}
                  />
                </div>

                <label className="flex items-center gap-3 text-xs text-slate-300">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-8 w-11 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                  />
                  Brand Accent ({primaryColor})
                </label>
              </div>
            ) : null}
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={loading}>
            Analyze Product
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </StudioShell>
  );
}
