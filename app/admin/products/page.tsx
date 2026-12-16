"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Box, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { productsData } from "@/app/shop/data";
import { AdminBadge, AdminHeading, AdminLabel, adminButton, adminField, adminPanel, adminPrimary, formatInr } from "../admin-ui";

type Product = {
  id: string;
  name: string;
  slug: string;
  category: string;
  price: number;
  stock: number;
  description: string | null;
  specs: string[];
  isPublished?: boolean;
};

const categories = [
  "designs",
  "filaments",
  "microcontrollers",
  "sensors",
  "motors",
  "power",
];

const emptyForm = {
  name: "",
  slug: "",
  category: "designs",
  price: "",
  stock: "0",
  description: "",
  specs: "",
  images: [] as string[],
  isPublished: true,
};

type ProductInput = Omit<Product, "id" | "description"> & { description?: string; images?: string[] };

async function createProduct(product: ProductInput) {
  const response = await fetch("/api/admin/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "Unable to create the product.");
  }
}

function missingBundledProducts(products: Product[]) {
  const slugs = new Set(products.map(({ slug }) => slug));
  const names = new Set(products.map(({ name }) => name.trim().toLowerCase()));
  return productsData.filter(({ id, name }) => !slugs.has(id) && !names.has(name.trim().toLowerCase()));
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState("");
  const [message, setMessage] = useState("");
  const [publishMessage, setPublishMessage] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/admin/products", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Unable to load products.");
      setProducts(data);
      return data as Product[];
    } catch (error) {
      setListMessage(error instanceof Error ? error.message : "Unable to load products.");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadProducts();
    }, 0);

    return () => window.clearTimeout(loadTimer);
  }, [loadProducts]);

  const createSlug = (name: string) =>
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    setDeletingId(product.id);
    setListMessage("");
    try {
      const response = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete the product.");
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setListMessage(`Deleted ${product.name}.`);
    } catch (error) {
      setListMessage(error instanceof Error ? error.message : "Unable to delete the product.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");

    try {
      await createProduct({
        ...form,
        slug: form.slug || createSlug(form.name),
        price: Number(form.price),
        stock: Number(form.stock),
        specs: form.specs.split("\n").map((spec) => spec.trim()).filter(Boolean),
      });
      setForm(emptyForm);
      setMessage("Product created.");
      await loadProducts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create the product.");
    } finally {
      setIsSaving(false);
    }
  };

  const publishBundledProducts = async () => {
    setIsPublishing(true);
    setPublishMessage("");
    let published = 0;
    let currentName = "";
    try {
      const inventory = await loadProducts();
      if (!inventory) throw new Error("Refresh the inventory and try again.");
      for (const { id, name, category, price, stock, description, specs } of missingBundledProducts(inventory)) {
        currentName = name;
        await createProduct({ slug: id, name, category, price, stock, description, specs, isPublished: true });
        published++;
      }
      setPublishMessage(published ? `Published ${published} ${published === 1 ? "product" : "products"} in the shop.` : "All bundled products are already in the inventory.");
    } catch (error) {
      const progress = published ? `Published ${published}. ` : "";
      const failure = currentName ? `Could not publish ${currentName}. ` : "";
      setPublishMessage(progress + failure + (error instanceof Error ? error.message : "Try again."));
    } finally {
      await loadProducts();
      setIsPublishing(false);
    }
  };

  const uploadImages = async (files: FileList | null) => {
    if (!files?.length) return;
    setIsUploading(true);
    setMessage("");
    try {
      const urls = await Promise.all(Array.from(files).map(async (file) => {
        const data = new FormData();
        data.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body: data });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || `Unable to upload ${file.name}.`);
        return payload.url as string;
      }));
      setForm((current) => ({ ...current, images: [...current.images, ...urls] }));
      setMessage("Images uploaded. Save the product to attach them.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const keyword = query.trim().toLowerCase();
  const missingCount = missingBundledProducts(products).length;
  const visible = products.filter((product) => (!category || product.category === category) &&
    [product.name, product.slug].some((text) => text.toLowerCase().includes(keyword)));

  return (
    <>
        <AdminHeading title="Products" description="Manage listings, prices, and stock in your shop." action={<a href="#add-product" className={adminPrimary}><Plus size={17} /> Add product</a>} />
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${adminPanel} min-w-0 p-4 sm:p-5`}>
            <h2 className="text-lg font-semibold">Inventory <span className="ml-1 text-sm font-normal text-zinc-400">{isLoading ? "" : products.length}</span></h2>
            {(isPublishing || (!isLoading && missingCount > 0)) && <button type="button" onClick={() => void publishBundledProducts()}
              disabled={isPublishing || isSaving || deletingId !== null} className={`${adminButton} mt-3`}>
              {isPublishing ? "Publishing products…" : `Publish ${missingCount} bundled ${missingCount === 1 ? "product" : "products"}`}
            </button>}
            {publishMessage && <p role="status" className="mt-3 text-sm text-yellow-300">{publishMessage}</p>}
            <div className="mt-4 grid gap-2 min-[430px]:grid-cols-[minmax(0,1fr)_155px]">
              <label className="relative"><span className="sr-only">Search products</span><Search size={16} className="pointer-events-none absolute top-3 left-3 text-zinc-500" />
                <input className={`${adminField} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" />
              </label>
              <label><span className="sr-only">Filter by category</span>
                <select className={`${adminField} capitalize`} value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select>
              </label>
            </div>
            {listMessage && <p role="status" className="mt-3 text-sm text-yellow-500">{listMessage}</p>}
            {isLoading ? (
              <p className="mt-4 text-sm text-zinc-500">Loading products…</p>
            ) : visible.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-400">{products.length ? "No products match your filters." : "No products added yet."}</p>
            ) : (
              <div className="mt-4 divide-y divide-zinc-800">
                {visible.map((product) => (
                  <div key={product.id} className="flex flex-wrap items-center gap-3 py-4">
                    <div className="flex min-w-0 grow items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/5 text-zinc-400"><Box size={18} /></span>
                      <div className="min-w-0"><p className="break-words text-sm font-semibold">{product.name}</p><p className="mt-1 text-xs capitalize text-zinc-400">{product.category} · {product.stock} in stock</p></div>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      <AdminBadge tone={product.isPublished === false ? "neutral" : "success"}>{product.isPublished === false ? "Draft" : "Published"}</AdminBadge>
                      <span className="text-sm font-semibold tabular-nums">{formatInr(product.price)}</span>
                      <Link
                        href={`/admin/products/${product.id}`}
                        aria-label={`Edit ${product.name}`}
                        className={adminButton}
                      >
                        <Pencil size={14} />
                      </Link>
                      <button type="button" disabled={isPublishing || deletingId !== null} onClick={() => void deleteProduct(product)} aria-label={`Delete ${product.name}`} className={`${adminButton} text-red-300 hover:bg-red-400/10`}>
                        {deletingId === product.id ? "…" : <Trash2 size={14} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form id="add-product" onSubmit={handleSubmit} className={`${adminPanel} scroll-mt-4 p-4 sm:p-5`}>
            <h2 className="text-lg font-bold">Add product</h2>
            <div className="mt-5 space-y-4">
              <AdminLabel label="Product name"><input required placeholder="Product name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={adminField} /></AdminLabel>
              <AdminLabel label="URL slug"><input placeholder="URL slug (auto-created if blank)" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} className={adminField} /></AdminLabel>
              <AdminLabel label="Category"><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={adminField}>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select></AdminLabel>
              <div className="grid grid-cols-2 gap-3">
                <AdminLabel label="Price (₹)"><input required min="0" type="number" placeholder="Price" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className={adminField} /></AdminLabel>
                <AdminLabel label="Stock quantity"><input required min="0" type="number" placeholder="Stock" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} className={adminField} /></AdminLabel>
              </div>
              <AdminLabel label="Description"><textarea placeholder="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={adminField + " min-h-20"} /></AdminLabel>
              <AdminLabel label="Specifications"><textarea placeholder="Specifications, one per line" value={form.specs} onChange={(event) => setForm({ ...form, specs: event.target.value })} className={adminField + " min-h-24"} /></AdminLabel>
              <div>
                <label htmlFor="product-images" className="mb-2 block text-xs font-medium text-zinc-300">Product images</label>
                <input id="product-images" type="file" accept="image/*" multiple disabled={isUploading} onChange={(event) => void uploadImages(event.target.files)} className="block w-full text-sm text-zinc-400 file:mr-3 file:rounded-md file:border-0 file:bg-yellow-500 file:px-3 file:py-2 file:font-bold file:text-black disabled:opacity-60" />
                {isUploading && <p className="mt-2 text-xs text-zinc-400">Uploading images…</p>}
                {form.images.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{form.images.map((url) => <div key={url} className="relative"><Image width={640} height={480} unoptimized src={url} alt="Product preview" className="h-20 w-full rounded object-cover" /><button type="button" onClick={() => setForm((current) => ({ ...current, images: current.images.filter((image) => image !== url) }))} className="absolute right-1 top-1 rounded bg-black/80 px-1.5 py-0.5 text-xs text-white">×</button></div>)}</div>}
              </div>
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" checked={form.isPublished} onChange={(event) => setForm({ ...form, isPublished: event.target.checked })} className="accent-yellow-500" />
                Publish in Shop after saving
              </label>
              <button disabled={isPublishing || isSaving || isUploading} className={`${adminPrimary} w-full`}>
                {isSaving ? "Saving…" : "Create product"}
              </button>
              {message && <p role="status" className="text-sm text-yellow-300">{message}</p>}
            </div>
          </form>
        </div>
    </>
  );
}
