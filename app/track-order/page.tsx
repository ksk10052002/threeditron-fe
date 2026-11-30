"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { orderStatusLabels, type StoreOrder } from "@/lib/order-types";

export default function TrackOrderPage() {
  const search = useSearchParams(); const number = search.get("orderNumber"), token = search.get("token"); const invalidLink = !number || !token; const [order, setOrder] = useState<StoreOrder | null>(null); const [message, setMessage] = useState(() => invalidLink ? "This tracking link is incomplete." : "Loading tracking details…");
  useEffect(() => { if (invalidLink) return; fetch(`/api/orders/track?orderNumber=${encodeURIComponent(number!)}&token=${encodeURIComponent(token!)}`).then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error); setOrder(data); setMessage(""); }).catch((e) => setMessage(e.message || "Unable to find this order.")); }, [invalidLink, number, token]);
  return <main className="min-h-screen bg-black px-4 py-12 text-white"><div className="mx-auto max-w-2xl rounded-2xl border border-yellow-500/20 bg-zinc-950 p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[.2em] text-yellow-500">THREEDITRON delivery</p><h1 className="mt-2 text-3xl font-black">Track your order</h1>{message && <p className="mt-6 text-zinc-400">{message}</p>}{order && <div className="mt-7 space-y-5"><div className="rounded-xl border border-zinc-800 bg-black p-4"><p className="text-xs text-zinc-500">ORDER NUMBER</p><p className="mt-1 font-bold">{order.orderNumber}</p><p className="mt-4 text-xs text-zinc-500">CURRENT STATUS</p><p className="mt-1 text-lg font-bold text-yellow-500">{orderStatusLabels[order.status]}</p></div>{order.trackingNumber && <div className="text-sm"><p><b>Courier:</b> {order.courierName || "Assigned"}</p><p className="mt-1"><b>Tracking number:</b> {order.trackingNumber}</p>{order.trackingUrl && <a href={order.trackingUrl} target="_blank" className="mt-4 inline-block rounded-lg bg-yellow-500 px-4 py-2 font-bold text-black">Open courier tracking</a>}</div>}</div>}</div></main>;
}
