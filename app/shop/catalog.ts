import { productsData, type Product, type ProductCategory } from "./data";

export type CatalogProduct = {
  id: string; slug: string; name: string; category: ProductCategory; price: number; stock: number;
  description?: string | null; specs?: string[]; images?: { url: string }[];
};

export function normalizeProduct(item: CatalogProduct): Product {
  const images = (item.images ?? []).map(({ url }) => url).filter((url) => url.startsWith("https://") || /^\/(?!\/)/.test(url));
  return {
    id: item.slug, catalogId: item.id, name: item.name, category: item.category,
    price: item.price, stock: item.stock, specs: item.specs ?? [],
    description: item.description ?? undefined,
    image: images.length ? images : productsData.find(({ id }) => id === item.slug)?.image ?? [],
    rating: 0,
  };
}

export function withBundledProducts(published: Product[], bundled: Product[]): Product[] {
  const publishedIds = new Set(published.map(({ id }) => id));
  return [...published, ...bundled.filter(({ id }) => !publishedIds.has(id))];
}

export async function loadCatalog(): Promise<Product[]> {
  const response = await fetch("/api/products", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load catalog");
  const items: CatalogProduct[] = await response.json();
  return items.map(normalizeProduct);
}

