"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import type { Project } from "@/app/projects/data";

export type AdminProject = Project & { slug: string; isPublished?: boolean };
type Draft = Omit<AdminProject, "tech" | "features" | "images" | "bom"> & { tech: string; features: string; images: string[]; bom: string };

const categories = ["iot", "robotics", "pcb", "integrated"];
const statuses = ["Completed", "Open Source", "In Development", "Prototype Development"];
const difficulties = ["Beginner", "Intermediate", "Advanced"];

export const emptyProject: Draft = { id: "", slug: "", title: "", category: "iot", description: "", details: "", tech: "", features: "", status: "Completed", difficulty: "Beginner", images: [], video: "", schematics: "", codeSnippet: "", bom: "", isPublished: true };

function toDraft(project: AdminProject): Draft {
  return { ...project, tech: project.tech.join("\n"), features: project.features.join("\n"), images: project.images ?? [], bom: project.bom.map((item) => [item.item, item.qty, item.link].filter(Boolean).join(" | ")).join("\n") };
}

function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

export default function ProjectForm({ project, onSaved }: { project?: AdminProject; onSaved: (created?: AdminProject) => void }) {
  const [form, setForm] = useState<Draft>(() => project ? toDraft(project) : emptyProject);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setMessage("");
    const payload = { ...form, slug: form.slug || slugify(form.title), tech: form.tech.split("\n").map((x) => x.trim()).filter(Boolean), features: form.features.split("\n").map((x) => x.trim()).filter(Boolean), bom: form.bom.split("\n").map((line) => line.split("|").map((x) => x.trim())).filter(([item, qty]) => item && Number(qty) > 0).map(([item, qty, link]) => ({ item, qty: Number(qty), ...(link ? { link } : {}) })) };
    try {
      const response = await fetch(project ? `/api/admin/projects/${encodeURIComponent(project.id)}` : "/api/admin/projects", { method: project ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save project.");
      setMessage(project ? "Project updated." : "Project created.");
      if (!project) setForm(emptyProject);
      onSaved(project ? undefined : data);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save project."); }
    finally { setSaving(false); }
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return; setUploading(true); setMessage("");
    try {
      const urls = await Promise.all(Array.from(files).map(async (file) => { const data = new FormData(); data.append("file", file); const response = await fetch("/api/upload", { method: "POST", body: data }); const result = await response.json(); if (!response.ok) throw new Error(result.error || `Unable to upload ${file.name}.`); return result.url as string; }));
      update("images", [...form.images, ...urls]);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setUploading(false); }
  };

  const input = "w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-sm outline-none focus:border-yellow-500";
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-yellow-500/20 bg-zinc-950 p-5 sm:p-6">
    <div className="grid gap-4 sm:grid-cols-2"><input required placeholder="Project title" value={form.title} onChange={(e) => update("title", e.target.value)} className={input} /><input placeholder="URL slug (automatic if blank)" value={form.slug} onChange={(e) => update("slug", e.target.value)} className={input} /></div>
    <div className="grid gap-4 sm:grid-cols-3"><select value={form.category} onChange={(e) => update("category", e.target.value as Draft["category"])} className={input}>{categories.map((x) => <option key={x}>{x}</option>)}</select><select value={form.status} onChange={(e) => update("status", e.target.value as Draft["status"])} className={input}>{statuses.map((x) => <option key={x}>{x}</option>)}</select><select value={form.difficulty} onChange={(e) => update("difficulty", e.target.value as Draft["difficulty"])} className={input}>{difficulties.map((x) => <option key={x}>{x}</option>)}</select></div>
    <textarea required placeholder="Short description" value={form.description} onChange={(e) => update("description", e.target.value)} className={`${input} min-h-20`} /><textarea required placeholder="Full project overview" value={form.details} onChange={(e) => update("details", e.target.value)} className={`${input} min-h-28`} />
    <div className="grid gap-4 sm:grid-cols-2"><textarea placeholder="Technologies, one per line" value={form.tech} onChange={(e) => update("tech", e.target.value)} className={`${input} min-h-28`} /><textarea placeholder="Features, one per line" value={form.features} onChange={(e) => update("features", e.target.value)} className={`${input} min-h-28`} /></div>
    <textarea placeholder="BOM: item | quantity | optional link (one per line)" value={form.bom} onChange={(e) => update("bom", e.target.value)} className={`${input} min-h-28`} />
    <input type="url" placeholder="Video URL (optional)" value={form.video} onChange={(e) => update("video", e.target.value)} className={input} /><textarea placeholder="Schematics / implementation notes" value={form.schematics} onChange={(e) => update("schematics", e.target.value)} className={`${input} min-h-24`} /><textarea placeholder="Firmware / code snippet" value={form.codeSnippet} onChange={(e) => update("codeSnippet", e.target.value)} className={`${input} min-h-36 font-mono`} />
    <div><label className="mb-2 block text-sm font-medium text-zinc-300">Project images</label><input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => void upload(e.target.files)} className="block w-full text-sm text-zinc-400 file:mr-3 file:rounded-md file:border-0 file:bg-yellow-500 file:px-3 file:py-2 file:font-bold file:text-black" />{form.images.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{form.images.map((url) => <div key={url} className="relative"><Image width={640} height={480} unoptimized src={url} alt="Project preview" className="h-20 w-full rounded object-cover" /><button type="button" onClick={() => update("images", form.images.filter((image) => image !== url))} className="absolute right-1 top-1 rounded bg-black/80 px-1.5 py-0.5 text-xs">×</button></div>)}</div>}</div>
    <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={form.isPublished ?? true} onChange={(e) => update("isPublished", e.target.checked)} className="accent-yellow-500" />Publish on Projects page</label>
    <button disabled={saving || uploading} className="w-full rounded-lg bg-yellow-500 px-4 py-3 text-sm font-bold text-black disabled:opacity-60">{saving ? "Saving…" : project ? "Save changes" : "Create project"}</button>{message && <p className="text-sm text-yellow-500">{message}</p>}
  </form>;
}
