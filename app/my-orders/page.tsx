"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { orderStatusLabels, type StoreOrder } from "@/lib/order-types";

export default function MyOrdersPage() {
  const { authChecked, isAuthenticated } = useAuth(); const [orders, setOrders] = useState<StoreOrder[]>([]); const [message, setMessage] = useState("");
  useEffect(() => { if (!isAuthenticated) return; fetch("/api/orders", { cache: "no-store" }).then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error); setOrders(data); }).catch((e) => setMessage(e.message || "Unable to load orders.")); }, [isAuthenticated]);
  if (!authChecked) return <main className="min-h-screen bg-black p-8 text-white">Loading your orders…</main>;
  if (!isAuthenticated) return <main className="min-h-screen bg-black p-8 text-white">Please <Link href="/login" className="text-yellow-500 underline">log in</Link> to view your orders.</main>;
  return <main className="min-h-screen bg-black px-4 py-12 text-white sm:px-6"><div className="mx-auto max-w-4xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-yellow-500">Your account</p><h1 className="mt-2 text-3xl font-black">My Orders</h1><p className="mt-2 text-zinc-400">Track every purchase and shipment in one place.</p>{message && <p className="mt-5 text-red-400">{message}</p>}<div className="mt-8 space-y-4">{orders.length === 0 ? <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-400">You have not placed any orders yet.</div> : orders.map((order) => <article key={order.id} className="rounded-2xl border border-yellow-500/15 bg-zinc-950 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{order.orderNumber}</p><p className="mt-1 text-xs text-zinc-500">Placed {new Date(order.createdAt).toLocaleDateString("en-IN")}</p></div><span className="rounded-full border border-yellow-500/25 bg-yellow-500/10 px-3 py-1 text-xs font-bold text-yellow-500">{orderStatusLabels[order.status]}</span></div><div className="mt-4 border-t border-zinc-800 pt-4 text-sm text-zinc-300">{order.items.map((item, index) => <p key={index}>{item.product.name} × {item.quantity}</p>)}</div>{order.trackingUrl && <a href={order.trackingUrl} className="mt-4 inline-block rounded-lg bg-yellow-500 px-4 py-2 text-sm font-bold text-black">Track package</a>}</article>)}</div></div></main>;
}
