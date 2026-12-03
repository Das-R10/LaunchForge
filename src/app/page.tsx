"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Clapperboard,
  Code2,
  Film,
  Globe,
  Layers,
  Mic,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Understand Your Product",
    desc: "Submit a GitHub repository, live product URL, or brief. LaunchForge extracts verified capabilities without fabricating features.",
    icon: Code2,
  },
  {
    step: "02",
    title: "Tailored Concept & Storyboard",
    desc: "Automatically generates a high-converting creative direction, visual style, and editable scene-by-scene storyboard.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Voice, Music & Screenshots",
    desc: "Captures real website screenshots and synthesizes synchronized narration and background underscore automatically.",
    icon: Layers,
  },
  {
    step: "04",
    title: "1080p MP4 & Launch Copy",
    desc: "Preview live in-browser, render broadcast-grade 1080p MP4 ads with Remotion, and export social launch copy.",
    icon: Film,
  },
];

const OUTPUT_FORMATS = [
  "15s / 20s / 30s Launch Ads",
  "16:9 Landscape 1080p",
  "9:16 Reels, Shorts & TikTok",
  "1:1 LinkedIn & Product Hunt",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 studio-glow">
      {/* Top Navbar */}
      <header className="border-b border-white/[0.07] bg-[#090B10]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#7C5CFF] to-[#3B82F6] flex items-center justify-center shadow-lg shadow-[#7C5CFF]/25">
              <Clapperboard className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold tracking-tight text-white">
              LaunchForge AI
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/auth"
              className="text-sm text-slate-300 hover:text-white px-3 py-1.5 transition"
            >
              Sign in
            </Link>
            <Link href="/auth?mode=signup">
              <Button size="sm">
                Start Creating <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-24 px-6 studio-grid">
        <div className="max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#7C5CFF]/35 bg-[#7C5CFF]/10 text-xs font-medium text-[#C4B5FD] mb-6"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Code-Grounded SaaS Video & Campaign Studio
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.06] text-white max-w-4xl mx-auto"
          >
            Turn any repository into a{" "}
            <span className="bg-gradient-to-r from-[#A78BFA] via-[#7C5CFF] to-[#38BDF8] bg-clip-text text-transparent">
              launch-ready film
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mt-6 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed"
          >
            LaunchForge AI inspects your GitHub codebase, live website, and product
            screenshots to generate evidence-backed creative concepts, an editable
            motion storyboard, voiceover, music, and 1080p Remotion MP4 ads.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-4"
          >
            <Link href="/auth?mode=signup">
              <Button size="lg">
                Start Creating <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="secondary" size="lg">
                Open Dashboard
              </Button>
            </Link>
          </motion.div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {OUTPUT_FORMATS.map((fmt) => (
              <Badge key={fmt} tone="neutral">
                <Check className="h-3 w-3 text-[#38BDF8]" />
                {fmt}
              </Badge>
            ))}
          </div>

          {/* Studio Preview Mockup Frame */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-16 rounded-3xl border border-white/[0.12] bg-[#0E121B]/95 p-4 sm:p-6 shadow-2xl shadow-[#7C5CFF]/10 text-left"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 mb-5">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-rose-500/80" />
                <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 text-xs font-mono text-slate-400">
                  storyboard-editor • 20s • 16:9 @ 30fps
                </span>
              </div>
              <Badge tone="violet">Remotion H.264 Ready</Badge>
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#090B10] p-6 flex flex-col justify-between min-h-[240px]">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <BrainCircuit className="h-4 w-4 text-[#7C5CFF]" />
                    Scene 3 — DashboardShowcase (7.0s – 13.0s)
                  </span>
                  <span className="font-mono text-[#38BDF8]">kinetic-zoom</span>
                </div>
                <div className="my-6">
                  <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Automate. Analyse. Accelerate.
                  </div>
                  <p className="text-sm text-slate-400 mt-2">
                    Narration: &ldquo;Built directly on your verified repository
                    endpoints and live product screenshots.&rdquo;
                  </p>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {["0-3s Hook", "3-7s Reveal", "7-13s UI", "13-17s Stack", "17-20s CTA"].map(
                    (s, i) => (
                      <div
                        key={s}
                        className={`rounded-lg px-2.5 py-2 text-[11px] font-mono border ${
                          i === 2
                            ? "border-[#7C5CFF] bg-[#7C5CFF]/20 text-white"
                            : "border-white/10 bg-white/[0.03] text-slate-400"
                        }`}
                      >
                        {s}
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#121724] p-5 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Unified Inputs & Assets
                </div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center gap-2.5 text-slate-200">
                    <Code2 className="h-4 w-4 text-[#7C5CFF]" />
                    GitHub Repo AST & README
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-200">
                    <Globe className="h-4 w-4 text-[#3B82F6]" />
                    SSRF-Safe Brand Crawler
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-200">
                    <Mic className="h-4 w-4 text-[#22D3EE]" />
                    Neural Voiceover + Ducking
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-200">
                    <Film className="h-4 w-4 text-emerald-400" />
                    MP4 Export + Launch Copy
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Workflow Grid */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white tracking-tight">
            From commit history to campaign launch
          </h2>
          <p className="text-slate-400 mt-2 text-sm sm:text-base">
            Every step produces persistent, editable studio artifacts.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#7C5CFF]/25 to-[#3B82F6]/20 border border-[#7C5CFF]/30 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-[#A78BFA]" />
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] py-8 px-6 text-center text-xs text-slate-500">
        LaunchForge AI — Built with Next.js, Remotion, FFmpeg & PostgreSQL.
      </footer>
    </div>
  );
}
