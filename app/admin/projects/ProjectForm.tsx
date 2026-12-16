"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import type { Project } from "@/app/projects/data";
import { AdminLabel, adminField, adminPanel, adminPrimary } from "../admin-ui";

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

  const input = adminField;
  return <form onSubmit={submit} className={`${adminPanel} space-y-4 p-4 sm:p-5`}>
    <div className="grid gap-4 sm:grid-cols-2">
      <AdminLabel label="Project title"><input required value={form.title} onChange={(e) => update("title", e.target.value)} className={input} /></AdminLabel>
      <AdminLabel label="URL slug"><input placeholder="Automatic if blank" value={form.slug} onChange={(e) => update("slug", e.target.value)} className={input} /></AdminLabel>
    </div>
    <div className="grid gap-4 sm:grid-cols-3">
      <AdminLabel label="Category"><select value={form.category} onChange={(e) => update("category", e.target.value as Draft["category"])} className={`${input} capitalize`}>{categories.map((x) => <option key={x}>{x}</option>)}</select></AdminLabel>
      <AdminLabel label="Status"><select value={form.status} onChange={(e) => update("status", e.target.value as Draft["status"])} className={input}>{statuses.map((x) => <option key={x}>{x}</option>)}</select></AdminLabel>
      <AdminLabel label="Difficulty"><select value={form.difficulty} onChange={(e) => update("difficulty", e.target.value as Draft["difficulty"])} className={input}>{difficulties.map((x) => <option key={x}>{x}</option>)}</select></AdminLabel>
    </div>
    <AdminLabel label="Short description"><textarea required value={form.description} onChange={(e) => update("description", e.target.value)} className={`${input} min-h-20`} /></AdminLabel>
    <AdminLabel label="Full project overview"><textarea required value={form.details} onChange={(e) => update("details", e.target.value)} className={`${input} min-h-28`} /></AdminLabel>
    <details className="rounded-xl border border-white/10 px-3 py-2.5" onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
      <summary className="cursor-pointer text-sm font-semibold text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400">Technical details and video</summary>
      <div className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminLabel label="Technologies"><textarea placeholder="One per line" value={form.tech} onChange={(e) => update("tech", e.target.value)} className={`${input} min-h-24`} /></AdminLabel>
          <AdminLabel label="Features"><textarea placeholder="One per line" value={form.features} onChange={(e) => update("features", e.target.value)} className={`${input} min-h-24`} /></AdminLabel>
        </div>
        <AdminLabel label="Bill of materials"><textarea placeholder="Item | quantity | optional link (one item per line)" value={form.bom} onChange={(e) => update("bom", e.target.value)} className={`${input} min-h-24`} /></AdminLabel>
        <AdminLabel label="Video URL"><input type="url" value={form.video} onChange={(e) => update("video", e.target.value)} className={input} /></AdminLabel>
        <AdminLabel label="Schematics and notes"><textarea value={form.schematics} onChange={(e) => update("schematics", e.target.value)} className={`${input} min-h-24`} /></AdminLabel>
        <AdminLabel label="Firmware or code"><textarea value={form.codeSnippet} onChange={(e) => update("codeSnippet", e.target.value)} className={`${input} min-h-28 font-mono`} /></AdminLabel>
      </div>
    </details>
    <div><label className="mb-2 block text-sm font-medium text-zinc-300">Project images</label><input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => void upload(e.target.files)} className="block w-full text-sm text-zinc-400 file:mr-3 file:rounded-md file:border-0 file:bg-yellow-500 file:px-3 file:py-2 file:font-bold file:text-black" />{form.images.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{form.images.map((url) => <div key={url} className="relative"><Image width={640} height={480} unoptimized src={url} alt="Project preview" className="h-20 w-full rounded object-cover" /><button type="button" onClick={() => update("images", form.images.filter((image) => image !== url))} className="absolute right-1 top-1 rounded bg-black/80 px-1.5 py-0.5 text-xs">×</button></div>)}</div>}</div>
    <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={form.isPublished ?? true} onChange={(e) => update("isPublished", e.target.checked)} className="accent-yellow-500" />Publish on Projects page</label>
    <button disabled={saving || uploading} className={`${adminPrimary} w-full`}>{saving ? "Saving…" : project ? "Save changes" : "Create project"}</button>{message && <p role="status" className="text-sm text-yellow-300">{message}</p>}
  </form>;
}
