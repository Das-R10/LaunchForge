"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clapperboard,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  absorbOAuthTokenFromHash,
  apiFetch,
  clearClientSessionToken,
} from "@/lib/api-client";
import { Button } from "@/components/ui/primitives";
import type { UserRecord } from "@/lib/types";

interface StudioShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function StudioShell({
  children,
  title,
  subtitle,
  actions,
}: StudioShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    absorbOAuthTokenFromHash();
    apiFetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (!data.user) {
          router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
          return;
        }
        setUser(data.user);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    clearClientSessionToken();
    router.push("/auth");
  }

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/projects/new", label: "New Advertisement", icon: Plus },
    { href: "/history", label: "My Projects", icon: FolderKanban },
  ];

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#090B10] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400 text-sm">
          <Sparkles className="h-5 w-5 text-[#7C5CFF] animate-pulse" />
          Loading LaunchForge Studio...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090B10] studio-glow flex flex-col lg:flex-row">
      {/* Left Studio Sidebar */}
      <aside className="lg:w-64 lg:shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0B0E16]/95 backdrop-blur-xl flex flex-col justify-between">
        <div>
          <div className="p-5 flex items-center justify-between lg:justify-start gap-3 border-b border-white/[0.06]">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#7C5CFF] to-[#3B82F6] flex items-center justify-center shadow-lg shadow-[#7C5CFF]/25">
                <Clapperboard className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">
                  LaunchForge AI
                </div>
                <div className="text-[11px] text-slate-400">Ad Studio</div>
              </div>
            </Link>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all",
                    active
                      ? "bg-gradient-to-r from-[#7C5CFF]/20 to-[#3B82F6]/15 text-white border border-[#7C5CFF]/30"
                      : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {user ? (
          <div className="p-4 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-200 truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {user.email}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 flex flex-col">
        {title || actions ? (
          <header className="border-b border-white/[0.07] bg-[#090B10]/80 backdrop-blur-md px-6 lg:px-10 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              {title ? (
                <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-white">
                  {title}
                </h1>
              ) : null}
              {subtitle ? (
                <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
              ) : null}
            </div>
            {actions ? <div className="flex items-center gap-2.5">{actions}</div> : null}
          </header>
        ) : null}

        <div className="flex-1 px-6 lg:px-10 py-8 max-w-[1380px] w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
