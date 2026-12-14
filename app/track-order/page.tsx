"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { orderStatusLabels, type StoreOrder } from "@/lib/order-types";

type TrackingDetails = Pick<StoreOrder, "orderNumber" | "status" | "courierName" | "trackingNumber" | "trackingUrl">;
type TrackingResult = { key: string; order?: TrackingDetails; error?: string };

export default function TrackOrderPage() {
  return (
    <section className="min-h-screen bg-black px-4 py-12 text-white">
      <div className="mx-auto max-w-2xl rounded-2xl border border-yellow-500/20 bg-zinc-950 p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-yellow-500">THREEDITRON delivery</p>
        <h1 className="mt-2 text-3xl font-black">Track your order</h1>
        <Suspense fallback={<p role="status" className="mt-6 text-zinc-400">Loading tracking details…</p>}>
          <OrderTrackingDetails />
        </Suspense>
      </div>
    </section>
  );
}

function OrderTrackingDetails() {
  const search = useSearchParams();
  const orderNumber = search.get("orderNumber");
  const token = search.get("token");
  const key = JSON.stringify([orderNumber, token]);
  const [result, setResult] = useState<TrackingResult>();

  useEffect(() => {
    if (!orderNumber || !token) return;

    const controller = new AbortController();
    const params = new URLSearchParams({ orderNumber, token });
    fetch(`/api/orders/track?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load tracking details.");
        if (!controller.signal.aborted) setResult({ key, order: data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key, error: error instanceof Error ? error.message : "Unable to load tracking details." });
        }
      });
    return () => controller.abort();
  }, [key, orderNumber, token]);

  const current = result?.key === key ? result : undefined;
  const order = current?.order;
  if (!orderNumber || !token || !order) {
    return (
      <p role="status" className="mt-6 text-zinc-400">
        {!orderNumber || !token ? "This tracking link is incomplete." : current?.error || "Loading tracking details…"}
      </p>
    );
  }

  return (
    <div className="mt-7 space-y-5">
      <div className="rounded-xl border border-zinc-800 bg-black p-4">
        <p className="text-xs text-zinc-500">ORDER NUMBER</p>
        <p className="mt-1 font-bold">{order.orderNumber}</p>
        <p className="mt-4 text-xs text-zinc-500">CURRENT STATUS</p>
        <p className="mt-1 text-lg font-bold text-yellow-500">{orderStatusLabels[order.status]}</p>
      </div>
      {order.trackingNumber && (
        <div className="text-sm">
          <p><b>Courier:</b> {order.courierName || "Assigned"}</p>
          <p className="mt-1"><b>Tracking number:</b> {order.trackingNumber}</p>
          {order.trackingUrl && (
            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-lg bg-yellow-500 px-4 py-2 font-bold text-black">
              Open courier tracking
            </a>
          )}
        </div>
      )}
    </div>
  );
}
