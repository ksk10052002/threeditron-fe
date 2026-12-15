"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ProjectForm, { type AdminProject } from "./ProjectForm";

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const load = useCallback(() => fetch("/api/admin/projects", { cache: "no-store" })
    .then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load projects.");
      setProjects(data);
    })
    .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to load projects."))
    .finally(() => setLoading(false)), []);
  useEffect(() => { void load(); }, [load]);
  const remove = async (project: AdminProject) => { if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) return; setDeleting(project.id); try { const response = await fetch(`/api/admin/projects/${encodeURIComponent(project.id)}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to delete project."); setProjects((current) => current.filter((item) => item.id !== project.id)); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to delete project."); } finally { setDeleting(null); } };
  return <section className="min-h-screen bg-black px-4 py-12 text-white sm:px-6"><div className="mx-auto max-w-6xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-500">Admin portfolio</p><h1 className="mt-2 text-3xl font-black">Projects</h1><p className="mt-2 text-sm text-zinc-400">Create and maintain the projects shown in your portfolio.</p>{message && <p className="mt-4 text-sm text-yellow-500">{message}</p>}<div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]"><div className="rounded-2xl border border-yellow-500/15 bg-zinc-950 p-5 sm:p-6"><h2 className="text-lg font-bold">Current projects</h2>{loading ? <p className="mt-4 text-sm text-zinc-500">Loading projects…</p> : projects.length === 0 ? <p className="mt-4 text-sm text-zinc-500">No projects added yet.</p> : <div className="mt-4 divide-y divide-zinc-800">{projects.map((project) => <div key={project.id} className="flex items-center justify-between gap-4 py-4"><div><p className="font-semibold">{project.title}</p><p className="mt-1 text-xs capitalize text-zinc-500">{project.category} · {project.status} · {project.isPublished === false ? "Draft" : "Published"}</p></div><div className="flex gap-2"><Link href={`/admin/projects/${project.id}`} className="rounded-md border border-yellow-500/50 px-3 py-1.5 text-xs font-bold text-yellow-500 hover:bg-yellow-500 hover:text-black">Edit</Link><button disabled={deleting !== null} onClick={() => void remove(project)} className="rounded-md border border-red-500/50 px-3 py-1.5 text-xs font-bold text-red-400 disabled:opacity-50">{deleting === project.id ? "Deleting…" : "Delete"}</button></div></div>)}</div>}</div><div><h2 className="mb-4 text-lg font-bold">Add project</h2><ProjectForm onSaved={() => void load()} /></div></div></div></section>;
}
