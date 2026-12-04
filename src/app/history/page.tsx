"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Film, Plus, Trash2 } from "lucide-react";
import { StudioShell } from "@/components/layout/StudioShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { apiFetch, resolveMediaUrl } from "@/lib/api-client";
import { formatRelativeDate, statusLabel } from "@/lib/utils";

interface HistoryProject {
  id: string;
  name: string;
  tagline: string | null;
  status: string;
  github_url: string | null;
  website_url: string | null;
  output_count: number;
  latest_download_url: string | null;
  preview_thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export default function MyProjectsPage() {
  const [projects, setProjects] = useState<HistoryProject[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await apiFetch("/api/projects");
    const data = await res.json();
    setProjects(data.projects || []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleDelete(id: string) {
    await apiFetch(`/api/projects/${id}`, { method: "DELETE" });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.tagline || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <StudioShell
      title="My Projects"
      subtitle="All product advertisements, storyboards, and rendered MP4s."
      actions={
        <Link href="/projects/new">
          <Button>
            <Plus className="h-4 w-4" /> New Advertisement
          </Button>
        </Link>
      }
    >
      <div className="space-y-5">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects by name or tagline..."
          className="max-w-md"
        />

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-400">
              Loading your projects...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No projects found. Create your first advertisement to get started.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filtered.map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-14 w-24 rounded-lg bg-[#090B10] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {p.preview_thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(p.preview_thumbnail_url)}
                          alt={p.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <Film className="h-5 w-5 text-slate-600" />
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-semibold text-white truncate">
                          {p.name}
                        </span>
                        <Badge
                          tone={p.status === "completed" ? "emerald" : "violet"}
                        >
                          {statusLabel(p.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-400 truncate">
                        {p.tagline || p.github_url || p.website_url || "Product advertisement"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Created {formatRelativeDate(p.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/projects/${p.id}`}>
                      <Button size="sm" variant="secondary">
                        Continue Editing <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    {p.latest_download_url ? (
                      <a href={`${resolveMediaUrl(p.latest_download_url)}?download=1`} download>
                        <Button size="sm">
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                      </a>
                    ) : null}
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDelete(p.id)}
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </StudioShell>
  );
}
