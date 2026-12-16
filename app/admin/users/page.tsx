"use client";

import { useEffect, useState } from "react";
import { ChevronRight, UsersRound } from "lucide-react";
import { AdminBadge, AdminHeading, adminButton, adminPanel } from "../admin-ui";

type Customer = { id: number; name: string; email: string; emailVerified: boolean };
type CustomerPage = { customers: Customer[]; nextCursor: number | null };

export default function CustomersPage() {
  const [cursor, setCursor] = useState(0);
  const [result, setResult] = useState<{ cursor: number; page?: CustomerPage; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/customers?after=${cursor}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load customers.");
        const page: CustomerPage = await response.json();
        if (!controller.signal.aborted) setResult({ cursor, page });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ cursor, error: "Unable to load customers." });
      });
    return () => controller.abort();
  }, [cursor]);
  const current = result?.cursor === cursor ? result : undefined;
  const customers = current?.page?.customers ?? [];
  const nextCursor = current?.page?.nextCursor;

  return (
    <>
      <AdminHeading title="Customers" description="Review registered accounts and email verification." />
      <section className={adminPanel} aria-labelledby="customer-directory">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <UsersRound size={20} className="text-yellow-300" />
          <h2 id="customer-directory" className="text-lg font-semibold">Customer directory</h2>
        </div>
        {!current ? <p role="status" className="p-5 text-sm text-zinc-400">Loading customers…</p> : current.error ? <p role="alert" className="p-5 text-sm text-red-300">{current.error}</p> : (
          <>
            {customers.length ? <ul className="divide-y divide-white/8">
              {customers.map((customer) => (
                <li key={customer.id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/7 text-sm font-semibold text-zinc-200">{customer.name.trim().charAt(0).toUpperCase() || "?"}</span>
                  <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{customer.name}</p><p className="break-all text-sm text-zinc-400">{customer.email}</p></div>
                  <AdminBadge tone={customer.emailVerified ? "success" : "neutral"}>{customer.emailVerified ? "Verified" : "Unverified"}</AdminBadge>
                </li>
              ))}
            </ul> : <p className="p-5 text-sm text-zinc-400">No customers on this page.</p>}
            {(cursor > 0 || nextCursor != null) && <div className="flex flex-wrap gap-2 border-t border-white/10 px-4 py-3 sm:px-5">
              {cursor > 0 && <button type="button" className={adminButton} onClick={() => setCursor(0)}>First page</button>}
              {nextCursor != null && <button type="button" className={adminButton} onClick={() => setCursor(nextCursor)}>Next page <ChevronRight size={16} /></button>}
            </div>}
          </>
        )}
      </section>
    </>
  );
}
