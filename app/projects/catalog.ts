import type { Project } from "./data";

export async function loadProjectCatalog(): Promise<Project[]> {
  const response = await fetch("/api/projects", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load projects.");
  return response.json();
}
