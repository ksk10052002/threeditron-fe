"use client";

import Link from "next/link";
import { FolderKanban, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ProjectForm, { type AdminProject } from "./ProjectForm";
import { AdminBadge, AdminHeading, adminButton, adminField, adminPanel, adminPrimary } from "../admin-ui";

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback((signal?: AbortSignal) => fetch("/api/admin/projects", { cache: "no-store", signal })
    .then(async (response) => {
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Unable to load projects.");
      if (!signal?.aborted) setProjects(data);
    })
    .catch((error: unknown) => {
      if (!signal?.aborted) setMessage(error instanceof Error ? error.message : "Unable to load projects.");
    })
    .finally(() => {
      if (!signal?.aborted) setLoading(false);
    }), []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function remove(project: AdminProject) {
    if (!window.confirm('Delete "' + project.title + '"? This cannot be undone.')) return;
    setDeleting(project.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/projects/" + encodeURIComponent(project.id), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete project.");
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setMessage("Deleted " + project.title + ".");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete project.");
    } finally {
      setDeleting(null);
    }
  }

  const keyword = query.trim().toLowerCase();
  const visible = projects.filter((project) => [project.title, project.category].some((text) => text.toLowerCase().includes(keyword)));

  return (
    <>
      <AdminHeading title="Projects" description="Manage the projects published in your portfolio." action={<a href="#add-project" className={adminPrimary}><Plus size={17} /> Add project</a>} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
        <section className={adminPanel + " min-w-0 p-4 sm:p-5"} aria-labelledby="projects-list">
          <h2 id="projects-list" className="text-lg font-semibold">Portfolio <span className="ml-1 text-sm font-normal text-zinc-400">{loading ? "" : projects.length}</span></h2>
          <label className="relative mt-4 block">
            <span className="sr-only">Search projects</span>
            <Search size={16} className="pointer-events-none absolute top-3 left-3 text-zinc-500" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className={adminField + " pl-9"} placeholder="Search projects or categories" />
          </label>
          {message && <p role="status" className="mt-3 text-sm text-yellow-300">{message}</p>}
          {!visible.length ? <p className="mt-4 text-sm text-zinc-400">{loading ? "Loading projects…" : projects.length ? "No projects match your search." : "No projects added yet."}</p> : (
            <ul className="mt-3 divide-y divide-white/8">
              {visible.map((project) => (
                <li key={project.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="flex min-w-0 grow items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/5 text-zinc-400"><FolderKanban size={18} /></span>
                    <div className="min-w-0"><p className="break-words text-sm font-semibold">{project.title}</p><p className="mt-1 text-xs text-zinc-400"><span className="capitalize">{project.category}</span> · {project.status}</p></div>
                  </div>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    <AdminBadge tone={project.isPublished === false ? "neutral" : "success"}>{project.isPublished === false ? "Draft" : "Published"}</AdminBadge>
                    <Link href={"/admin/projects/" + encodeURIComponent(project.id)} aria-label={"Edit " + project.title} className={adminButton}><Pencil size={14} /></Link>
                    <button type="button" disabled={deleting !== null} onClick={() => void remove(project)} aria-label={"Delete " + project.title} className={adminButton + " text-red-300 hover:bg-red-400/10"}>{deleting === project.id ? "…" : <Trash2 size={14} />}</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section id="add-project" className="min-w-0 scroll-mt-4" aria-labelledby="project-form">
          <h2 id="project-form" className="mb-3 text-lg font-semibold">Add project</h2>
          <ProjectForm onSaved={() => void load()} />
        </section>
      </div>
    </>
  );
}
