"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Clapperboard, Github, Lock, Mail, User } from "lucide-react";
import {
  apiFetch,
  apiUrl,
  setClientSessionToken,
} from "@/lib/api-client";
import { AlertBanner, Button, Card, Input } from "@/components/ui/primitives";

function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "login";
  const nextPath = searchParams.get("next") || "/dashboard";

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const payload =
        mode === "signup" ? { name, email, password } : { email, password };
      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      if (data.sessionToken) {
        setClientSessionToken(data.sessionToken);
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error communicating with LaunchForge auth.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090B10] studio-glow studio-grid flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-4">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#7C5CFF] to-[#3B82F6] flex items-center justify-center shadow-lg shadow-[#7C5CFF]/30">
              <Clapperboard className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-white">LaunchForge AI</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">
            {mode === "signup" ? "Create your studio account" : "Welcome back"}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {mode === "signup"
              ? "Turn your product into a polished video advertisement in minutes."
              : "Sign in to access your studio projects and rendered videos."}
          </p>
        </div>

        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-2 rounded-xl bg-[#090B10] p-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === "login"
                  ? "bg-[#7C5CFF]/25 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === "signup"
                  ? "bg-[#7C5CFF]/25 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          {error ? <AlertBanner tone="error" title={error} /> : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="pl-10"
                  />
                </div>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                Work Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {mode === "signup" ? "Create Studio Account" : "Sign In to Studio"}
            </Button>
          </form>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-[#0E121B] px-2 text-slate-500">
                Or connect via OAuth
              </span>
            </div>
          </div>

          <a href={apiUrl("/api/auth/github")} className="block">
            <Button type="button" variant="secondary" className="w-full">
              <Github className="h-4 w-4" />
              Continue with GitHub (Private Repos)
            </Button>
          </a>
        </Card>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B10]" />}>
      <AuthForm />
    </Suspense>
  );
}
