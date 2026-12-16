"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Box, FolderKanban, Plus, ShoppingBag, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import type { StoreOrder } from "@/lib/order-types";
import { AdminHeading, OrderBadge, adminPanel, adminPrimary, formatInr } from "./admin-ui";

type Overview = {
  orders: StoreOrder[] | null;
  products: { stock: number; isPublished?: boolean }[] | null;
  projects: { isPublished?: boolean }[] | null;
};

async function loadList<T>(path: string, signal: AbortSignal): Promise<T[] | null> {
  try {
    const response = await fetch(path, { signal, cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export default function AdminOverview() {
  const [overview, setOverview] = useState<Overview>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.all([
      loadList<StoreOrder>("/api/admin/orders", signal),
      loadList<NonNullable<Overview["products"]>[number]>("/api/admin/products", signal),
      loadList<NonNullable<Overview["projects"]>[number]>("/api/admin/projects", signal),
    ]).then(([orders, products, projects]) => {
      if (!signal.aborted) setOverview({ orders, products, projects });
    });
    return () => controller.abort();
  }, []);

  const orders = overview?.orders;
  const products = overview?.products;
  const projects = overview?.projects;
  const cards = [
    { label: "Orders to fulfil", value: orders?.filter(({ status }) => status === "confirmed" || status === "processing").length, href: "/admin/orders", icon: ShoppingBag, detail: orders && `${orders.length} total orders` },
    { label: "Published products", value: products?.filter(({ isPublished }) => isPublished !== false).length, href: "/admin/products", icon: Box, detail: products && `${products.filter(({ stock }) => stock <= 0).length} out of stock` },
    { label: "Published projects", value: projects?.filter(({ isPublished }) => isPublished !== false).length, href: "/admin/projects", icon: FolderKanban, detail: projects && `${projects.filter(({ isPublished }) => isPublished === false).length} drafts` },
  ];
  const recent = orders ? [...orders].sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, 5) : [];

  return (
    <>
      <AdminHeading title="Overview" description="Orders, inventory, projects, and customers in one place." action={<Link href="/admin/products#add-product" className={adminPrimary}><Plus size={17} /> Add product</Link>} />

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {cards.map(({ label, value, href, icon: Icon, detail }) => (
          <Link key={href} href={href} className={`${adminPanel} grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 p-3.5 transition hover:border-yellow-400/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 sm:block sm:p-5`}>
            <div className="row-span-2 flex items-center justify-between text-zinc-400">
              <span className="grid size-10 place-items-center rounded-lg bg-yellow-400/10 text-yellow-300"><Icon size={19} /></span>
              <ArrowUpRight className="hidden sm:block" size={16} />
            </div>
            <p className="text-sm font-medium text-zinc-300 sm:mt-4 sm:text-zinc-400">{label}</p>
            <p className="row-span-2 text-2xl font-bold tabular-nums tracking-tight sm:mt-1 sm:text-3xl">{value ?? "—"}</p>
            <p className="col-start-2 text-xs text-zinc-400 sm:mt-1">{detail ?? (overview ? "Data unavailable" : "Loading…")}</p>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className={`${adminPanel} min-w-0`} aria-labelledby="recent-orders">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-4 sm:px-5">
            <h2 id="recent-orders" className="text-lg font-semibold">Recent orders</h2>
            <Link href="/admin/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-300 hover:text-yellow-200">View orders <ArrowRight size={15} /></Link>
          </div>
          {!orders || recent.length === 0 ? <p role="status" className="p-5 text-sm text-zinc-400">{!overview ? "Loading orders…" : orders ? "No orders yet." : "Orders are unavailable right now."}</p> : (
            <ul className="divide-y divide-white/8">
              {recent.map((order) => (
                <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_105px] sm:px-5">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{order.orderNumber}</p><p className="truncate text-xs text-zinc-400">{order.customerName}</p></div>
                  <p className="text-right text-sm font-semibold tabular-nums sm:order-last">{formatInr(order.totalAmount)}</p>
                  <div className="col-span-2 sm:col-span-1"><OrderBadge status={order.status} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${adminPanel} divide-y divide-white/8`} aria-label="Manage storefront">
          {[
            { href: "/admin/products#add-product", title: "Add a product", detail: "Pricing, stock, and images", icon: Box },
            { href: "/admin/projects#add-project", title: "Add a project", detail: "Publish to the portfolio", icon: FolderKanban },
            { href: "/admin/users", title: "Customer directory", detail: "Accounts and email verification", icon: UsersRound },
          ].map(({ href, title, detail, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-4 py-4 transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-yellow-400 sm:px-5">
              <Icon size={18} className="shrink-0 text-yellow-300" />
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{title}</p><p className="mt-0.5 text-xs text-zinc-400">{detail}</p></div>
              <ArrowRight size={16} className="shrink-0 text-zinc-400" />
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
