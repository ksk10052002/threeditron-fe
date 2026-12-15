import { catalogRequest } from "@/lib/catalog";
import ShopClient from "./ShopClient";
import { normalizeProduct, withBundledProducts, type CatalogProduct } from "./catalog";
import { bundledCatalogue } from "./bundled-catalogue";

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  let products;
  try {
    const response = await catalogRequest("/products");
    if (!response.ok) throw new Error("Catalogue unavailable");
    const published: CatalogProduct[] = await response.json();
    products = published.map(normalizeProduct);
  } catch {
    products = null;
  }
  const displayedProducts = withBundledProducts(products ?? [], bundledCatalogue());
  return <ShopClient displayedProducts={displayedProducts} unavailable={products === null && displayedProducts.length === 0} />;
}
