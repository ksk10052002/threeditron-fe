import type { MetadataRoute } from "next";
import { catalogRequest } from "@/lib/catalog";
import { siteFeatures } from "@/lib/site-features";

export const dynamic = "force-dynamic";
const base = "https://www.threeditron.com";

async function publishedSlugs(path: "products" | "projects") {
  try {
    const response = await catalogRequest(`/${path}`);
    if (!response.ok) return [];
    const items: unknown = await response.json();
    return Array.isArray(items)
      ? items.flatMap((item) => typeof item?.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) ? [item.slug] : [])
      : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, projects] = await Promise.all([publishedSlugs("products"), publishedSlugs("projects")]);
  const { quotes, stlUploads } = siteFeatures();
  return [
    "/", "/Services", "/Contact_Us", "/shop", "/projects",
    ...(quotes && stlUploads ? ["/Stl"] : []),
    ...products.map((slug) => `/shop/${slug}`),
    ...projects.map((slug) => `/projects/${slug}`),
  ].map((path) => ({ url: new URL(path, base).href }));
}
