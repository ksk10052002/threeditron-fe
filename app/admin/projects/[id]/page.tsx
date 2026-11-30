"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ProjectForm, { type AdminProject } from "../ProjectForm";

export default function EditProjectPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<AdminProject | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { const load = async () => { try { const response = await fetch("/api/admin/projects", { cache: "no-store" }); const data: AdminProject[] | { error?: string } = await response.json(); if (!response.ok || !Array.isArray(data)) throw new Error(!Array.isArray(data) ? data.error : "Unable to load project."); const found = data.find((item) => item.id === id); if (!found) throw new Error("Project not found."); setProject(found); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load project."); } }; void load(); }, [id]);
  if (!project) return <section className="min-h-screen bg-black px-4 py-12 text-white"><p className="text-yellow-500">{message || "Loading project…"}</p><Link href="/admin/projects" className="mt-4 inline-block text-sm underline">Back to projects</Link></section>;
  return <section className="min-h-screen bg-black px-4 py-12 text-white sm:px-6"><div className="mx-auto max-w-3xl"><Link href="/admin/projects" className="text-sm font-semibold text-yellow-500 hover:underline">← Back to projects</Link><p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-yellow-500">Admin portfolio</p><h1 className="mt-2 text-3xl font-black">Edit project</h1><div className="mt-8"><ProjectForm project={project} onSaved={() => undefined} /></div></div></section>;
}
