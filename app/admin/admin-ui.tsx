import type { ReactNode } from "react";
import { orderStatusLabels, type OrderStatus } from "@/lib/order-types";

export const adminPanel = "rounded-2xl border border-white/10 bg-[#1a1a1e]";
export const adminField = "min-w-0 w-full rounded-lg border border-white/12 bg-[#131316] px-3 py-2.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-yellow-400/70 focus:ring-2 focus:ring-yellow-400/10";
export const adminButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/12 px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 disabled:opacity-50";
export const adminPrimary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2 text-sm font-bold text-zinc-950 transition hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 disabled:opacity-50";

export function AdminLabel({ children, label }: { children: ReactNode; label: string }) {
  return <label className="grid min-w-0 gap-1.5 text-xs font-medium text-zinc-300">{label}{children}</label>;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const formatInr = (value: number) => inr.format(value);

export function AdminHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function AdminBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }) {
  const color = {
    neutral: "bg-white/7 text-zinc-300 ring-white/10",
    success: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
    warning: "bg-yellow-400/10 text-yellow-300 ring-yellow-400/20",
    danger: "bg-red-400/10 text-red-300 ring-red-400/20",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>{children}</span>;
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const tone = status === "cancelled" ? "danger" : status === "delivered" ? "success" : status === "shipped" || status === "out_for_delivery" ? "neutral" : "warning";
  return <AdminBadge tone={tone}>{orderStatusLabels[status] ?? status}</AdminBadge>;
}
