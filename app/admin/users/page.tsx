"use client";

import { useEffect, useState } from "react";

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
  return <section className="min-h-[50vh] bg-black p-6 text-white">
    <h1 className="mb-4 text-2xl font-bold text-yellow-500">Customers</h1>
    {!current ? <p role="status">Loading customers…</p> : current.error ? <p role="alert">{current.error}</p> : (
      <>
        <ul className="divide-y divide-zinc-800">
          {current.page?.customers.map((customer) => <li key={customer.id} className="py-3">
            <p className="font-semibold">{customer.name}</p>
            <p className="break-words text-sm text-zinc-400">{customer.email} · {customer.emailVerified ? "Verified" : "Unverified"}</p>
          </li>)}
        </ul>
        {current.page?.customers.length === 0 && <p>No customers on this page.</p>}
        {cursor > 0 && <button className="mt-3 mr-4 text-yellow-500 underline" onClick={() => setCursor(0)}>First page</button>}
        {current.page?.nextCursor != null && <button className="mt-3 text-yellow-500 underline" onClick={() => setCursor(current.page!.nextCursor!)}>Next page</button>}
      </>
    )}
  </section>;
}
