"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { apiFetch } from "@/lib/api-client";

export default function ProjectIndexRedirectPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  useEffect(() => {
    apiFetch(`/api/projects/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        const status = data?.project?.status;
        if (status === "completed") {
          router.replace(`/projects/${params.id}/export`);
        } else if (status === "rendering") {
          router.replace(`/projects/${params.id}/render`);
        } else if (status === "assets_ready") {
          router.replace(`/projects/${params.id}/preview`);
        } else if (
          status === "storyboard_ready" ||
          status === "concept_selected"
        ) {
          router.replace(`/projects/${params.id}/storyboard`);
        } else {
          router.replace(`/projects/${params.id}/intelligence`);
        }
      })
      .catch(() => router.replace(`/projects/${params.id}/intelligence`));
  }, [params.id, router]);

  return (
    <StudioShell title="Opening Advertisement...">
      <div className="text-sm text-slate-400">Loading your project workspace...</div>
    </StudioShell>
  );
}
