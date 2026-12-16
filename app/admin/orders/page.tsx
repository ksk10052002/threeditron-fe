"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Package, Search } from "lucide-react";
import { orderStatusLabels, type OrderStatus, type StoreOrder } from "@/lib/order-types";
import { AdminHeading, OrderBadge, adminField, adminPanel, adminPrimary, formatInr } from "../admin-ui";

const statuses: OrderStatus[] = ["confirmed", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];
type Fulfilment = Pick<StoreOrder, "status" | "courierName" | "trackingNumber" | "trackingUrl" | "estimatedDelivery">;

function fulfilmentOf({ status, courierName, trackingNumber, trackingUrl, estimatedDelivery }: StoreOrder): Fulfilment {
  return { status, courierName, trackingNumber, trackingUrl, estimatedDelivery };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<StoreOrder[]>();
  const [drafts, setDrafts] = useState<Record<string, Fulfilment>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<OrderStatus | "">("");
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState<{ id: string; text: string }>();
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/orders", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Unable to load orders.");
        if (!controller.signal.aborted) setOrders(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Unable to load orders.");
      });
    return () => controller.abort();
  }, []);

  function edit<K extends keyof Fulfilment>(order: StoreOrder, key: K, value: Fulfilment[K]) {
    setDrafts((all) => ({ ...all, [order.id]: { ...(all[order.id] ?? fulfilmentOf(order)), [key]: value } }));
  }

  async function update(order: StoreOrder) {
    setSaving(order.id);
    setFeedback(undefined);
    try {
      const response = await fetch("/api/admin/orders/" + encodeURIComponent(order.id), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(drafts[order.id] ?? fulfilmentOf(order)),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save order.");
      setOrders((all) => all?.map((item) => item.id === order.id ? data : item));
      setDrafts((current) => {
        const remaining = { ...current };
        delete remaining[order.id];
        return remaining;
      });
      setFeedback({ id: order.id, text: data.emailSent ? "Saved and sent an update email to " + data.customerEmail + "." : "Saved. No customer email was sent." });
    } catch (error) {
      setFeedback({ id: order.id, text: error instanceof Error ? error.message : "Unable to save order." });
    } finally {
      setSaving(null);
    }
  }

  const keyword = query.trim().toLowerCase();
  const visible = orders?.filter((order) => (!filter || order.status === filter) &&
    [order.orderNumber, order.customerName, order.customerEmail].some((text) => text?.toLowerCase().includes(keyword)));

  return (
    <>
      <AdminHeading title="Orders" description="Review orders, update fulfilment, and send tracking updates." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:max-w-80">
          <span className="sr-only">Search orders</span>
          <Search size={16} className="pointer-events-none absolute top-3 left-3 text-zinc-500" />
          <input className={adminField + " pl-9"} placeholder="Search order, customer, or email" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="w-full sm:w-44">
          <span className="sr-only">Filter by order status</span>
          <select className={adminField} value={filter} onChange={(event) => setFilter(event.target.value as OrderStatus | "")}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}
          </select>
        </label>
      </div>
      {feedback && !visible?.some(({ id }) => id === feedback.id) && <p role="status" className="mb-4 break-words text-sm text-zinc-300">{feedback.text}</p>}

      {loadError ? <p role="alert" className={adminPanel + " p-5 text-sm text-red-300"}>{loadError}</p> :
        !visible?.length ? <div role="status" className={adminPanel + " flex items-center gap-3 p-6 text-sm text-zinc-400"}><Package size={20} />{!orders ? "Loading orders…" : orders.length ? "No orders match your filters." : "No orders yet."}</div> :
        <div className="space-y-3">
          {visible.map((order) => {
            const draft = drafts[order.id] ?? fulfilmentOf(order);
            return (
              <details key={order.id} className={adminPanel + " group open:border-yellow-400/20"}>
                <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-4 focus-visible:outline-2 focus-visible:outline-yellow-400 sm:grid-cols-[minmax(0,1fr)_auto_100px_18px] sm:px-5 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-zinc-100">{order.orderNumber}</h2>
                    <p className="mt-1 truncate text-xs text-zinc-400">{order.customerName} · {order.customerEmail}</p>
                  </div>
                  <div className="justify-self-end"><OrderBadge status={order.status} /></div>
                  <p className="text-sm font-semibold tabular-nums sm:text-right">{formatInr(order.totalAmount)}</p>
                  <ChevronDown aria-hidden="true" size={17} className="justify-self-end text-zinc-400 transition group-open:rotate-180" />
                </summary>
                <div className="border-t border-white/10 px-4 py-5 sm:px-5">
                  <div className="mb-5 grid gap-3 text-sm sm:grid-cols-2">
                    <div><p className="font-semibold">Shipping address</p><p className="mt-1 break-words text-zinc-400">{order.shippingAddress}</p><p className="text-zinc-400">{order.customerPhone}</p></div>
                    <div><p className="font-semibold">Items</p><p className="mt-1 break-words text-zinc-400">{order.items.map((item) => item.product.name + " × " + item.quantity).join(", ")}</p></div>
                  </div>
                  <form onSubmit={(event) => { event.preventDefault(); void update(order); }}>
                    <fieldset disabled={saving === order.id} className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <label className="grid gap-1.5 text-xs font-medium text-zinc-300">Order status
                        <select aria-label="Order status" value={draft.status} onChange={(event) => edit(order, "status", event.target.value as OrderStatus)} className={adminField}>{statuses.map((status) => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}</select>
                      </label>
                      <label className="grid gap-1.5 text-xs font-medium text-zinc-300">Courier
                        <input value={draft.courierName || ""} onChange={(event) => edit(order, "courierName", event.target.value)} className={adminField} />
                      </label>
                      <label className="grid gap-1.5 text-xs font-medium text-zinc-300">Tracking number
                        <input value={draft.trackingNumber || ""} onChange={(event) => edit(order, "trackingNumber", event.target.value)} className={adminField} />
                      </label>
                      <label className="grid gap-1.5 text-xs font-medium text-zinc-300">Tracking URL
                        <input type="url" value={draft.trackingUrl || ""} onChange={(event) => edit(order, "trackingUrl", event.target.value)} className={adminField} />
                      </label>
                      <label className="grid min-w-0 gap-1.5 text-xs font-medium text-zinc-300">Estimated delivery
                        <input type="date" value={draft.estimatedDelivery || ""} onChange={(event) => edit(order, "estimatedDelivery", event.target.value)} className={adminField} />
                      </label>
                    </fieldset>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button type="submit" disabled={saving !== null} className={adminPrimary}>{saving === order.id ? "Saving…" : "Save & notify customer"}</button>
                      {feedback?.id === order.id && <p role="status" className="break-words text-sm text-zinc-300">{feedback.text}</p>}
                    </div>
                  </form>
                </div>
              </details>
            );
          })}
        </div>
      }
    </>
  );
}
