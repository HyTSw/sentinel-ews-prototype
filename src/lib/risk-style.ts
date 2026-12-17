import type { RiskRating, Severity } from "@/types/triage";

export const ratingStyle: Record<
  RiskRating,
  { badge: string; soft: string; arc: string; label: string }
> = {
  RED: {
    badge: "bg-[#9F1239] text-white",
    soft: "bg-rose-50 text-rose-900 ring-rose-200",
    arc: "#9F1239",
    label: "High distress",
  },
  AMBER: {
    badge: "bg-amber-500 text-amber-950",
    soft: "bg-amber-50 text-amber-950 ring-amber-200",
    arc: "#D97706",
    label: "Watch",
  },
  GREEN: {
    badge: "bg-emerald-600 text-white",
    soft: "bg-emerald-50 text-emerald-900 ring-emerald-200",
    arc: "#059669",
    label: "Healthy",
  },
};

export const severityStyle: Record<Severity, string> = {
  HIGH: "border-l-[#9F1239] bg-rose-50/80",
  MEDIUM: "border-l-amber-500 bg-amber-50/80",
  LOW: "border-l-emerald-600 bg-emerald-50/70",
};

export const severityBadge: Record<Severity, string> = {
  HIGH: "bg-[#9F1239] text-white",
  MEDIUM: "bg-amber-500 text-amber-950",
  LOW: "bg-emerald-600 text-white",
};
