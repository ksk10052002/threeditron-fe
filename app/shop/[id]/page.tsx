import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { catalogRequest } from "@/lib/catalog";
import { normalizeProduct, type CatalogProduct } from "../catalog";
import { bundledCatalogue } from "../bundled-catalogue";
import ProductDetail from "./ProductDetail";

const productBySlug = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const bundled = bundledCatalogue().find(({ id }) => id === slug);
  try {
    const response = await catalogRequest("/products/" + encodeURIComponent(slug));
    if (response.status === 404) return bundled ?? null;
    if (!response.ok) throw new Error("Product catalog unavailable");
    return normalizeProduct(await response.json() as CatalogProduct);
  } catch (error) {
    if (bundled) return bundled;
    throw error;
  }
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await productBySlug(id).catch(() => null);
  if (!product?.catalogId) return { title: product?.name ?? "Product catalogue", robots: { index: false } };
  const path = "/shop/" + product.id;
  return {
    title: product.name, description: product.description || product.specs.join(". "),
    alternates: { canonical: path },
    openGraph: { title: product.name, url: path, images: product.image.slice(0, 1) },
  };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const product = await productBySlug(id).catch(() => undefined);
  if (product === undefined) return <section className="bg-black p-8 text-white"><h1>Catalogue temporarily unavailable</h1><p>Try again shortly or contact us about this product.</p></section>;
  if (!product) notFound();
  const url = new URL("/shop/" + product.id, "https://www.threeditron.com").href;
  const data = {
    "@context": "https://schema.org", "@type": "Product", name: product.name,
    description: product.description || product.specs.join(". "),
    image: product.image.map((item) => new URL(item, url).href),
    sku: product.catalogId,
    offers: { "@type": "Offer", url, priceCurrency: "INR", price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };
  return <>
    {product.catalogId && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />}
    <ProductDetail product={product} />
  </>;
}
