"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ProjectForm, { type AdminProject } from "../ProjectForm";
import { AdminHeading, adminButton, adminPanel } from "../../admin-ui";

export default function EditProjectPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<AdminProject | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { const load = async () => { try { const response = await fetch("/api/admin/projects", { cache: "no-store" }); const data: AdminProject[] | { error?: string } = await response.json(); if (!response.ok || !Array.isArray(data)) throw new Error(!Array.isArray(data) ? data.error : "Unable to load project."); const found = data.find((item) => item.id === id); if (!found) throw new Error("Project not found."); setProject(found); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load project."); } }; void load(); }, [id]);
  return (
    <section className="max-w-3xl">
      <AdminHeading title="Edit project" description={project?.title} action={<Link href="/admin/projects" className={adminButton}>Back to projects</Link>} />
      {project ? <ProjectForm project={project} onSaved={() => undefined} /> : <p role="status" className={`${adminPanel} p-5 text-sm text-zinc-400`}>{message || "Loading project…"}</p>}
    </section>
  );
}
