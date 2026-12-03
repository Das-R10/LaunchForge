import React from "react";
import { cn } from "@/lib/utils";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] text-white shadow-lg shadow-[#7C5CFF]/20 hover:brightness-110 border border-white/15",
    secondary:
      "bg-[#161C2B] text-slate-100 border border-white/10 hover:bg-[#1E263A] hover:border-white/20",
    outline:
      "bg-transparent text-slate-200 border border-white/15 hover:bg-white/5 hover:border-white/25",
    ghost: "bg-transparent text-slate-300 hover:bg-white/5 hover:text-white",
    danger:
      "bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-12 px-6 text-sm font-semibold rounded-xl gap-2.5",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/[0.08] bg-[#0E121B]/90 backdrop-blur-md",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "violet" | "blue" | "emerald" | "amber" | "rose";
  className?: string;
}) {
  const tones = {
    neutral: "bg-white/[0.06] text-slate-300 border-white/10",
    violet: "bg-[#7C5CFF]/15 text-[#C4B5FD] border-[#7C5CFF]/30",
    blue: "bg-[#3B82F6]/15 text-[#93C5FD] border-[#3B82F6]/30",
    emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-white/10 bg-[#090B10]/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25 transition",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-white/10 bg-[#090B10]/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25 transition",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-slate-100 focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25 transition",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] via-[#6366F1] to-[#3B82F6] transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function AlertBanner({
  tone = "info",
  title,
  description,
  action,
}: {
  tone?: "info" | "warning" | "error" | "success";
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const styles = {
    info: "border-[#3B82F6]/30 bg-[#3B82F6]/10 text-slate-200",
    warning: "border-amber-500/30 bg-amber-500/10 text-amber-100",
    error: "border-rose-500/30 bg-rose-500/10 text-rose-100",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-100",
  };
  const Icon =
    tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
        styles[tone]
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="h-4 w-4 mt-0.5 shrink-0" />
        <div>
          <p className="font-medium">{title}</p>
          {description ? (
            <p className="text-xs opacity-80 mt-0.5">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
