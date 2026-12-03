"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BrainCircuit,
  Clapperboard,
  Download,
  Image as ImageIcon,
  LayoutList,
  Play,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STAGES = [
  { slug: "intelligence", label: "1. Product Summary", icon: BrainCircuit },
  { slug: "storyboard", label: "2. Storyboard", icon: LayoutList },
  { slug: "assets", label: "3. Voice & Media", icon: ImageIcon },
  { slug: "preview", label: "4. Preview & Render", icon: Play, altSlug: "render" },
  { slug: "export", label: "5. Download & Copy", icon: Download },
];

export function ProjectStageNav({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName?: string;
}) {
  const pathname = usePathname();

  return (
    <div className="mb-6 rounded-2xl border border-white/[0.08] bg-[#0E121B]/90 p-3 flex flex-col gap-3">
      {projectName ? (
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clapperboard className="h-3.5 w-3.5 text-[#7C5CFF]" />
            <span>Advertisement:</span>
            <span className="text-slate-100 font-semibold">{projectName}</span>
          </div>
          <Link
            href="/dashboard"
            className="text-xs text-slate-400 hover:text-white transition"
          >
            Back to Dashboard
          </Link>
        </div>
      ) : null}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STAGES.map((stage) => {
          const href = `/projects/${projectId}/${stage.slug}`;
          const active =
            pathname === href ||
            (stage.altSlug && pathname === `/projects/${projectId}/${stage.altSlug}`);
          const Icon = stage.icon;
          return (
            <Link
              key={stage.slug}
              href={href}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border",
                active
                  ? "bg-gradient-to-r from-[#7C5CFF]/25 to-[#3B82F6]/20 text-white border-[#7C5CFF]/40 shadow-sm"
                  : "bg-white/[0.02] text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/[0.05]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {stage.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
