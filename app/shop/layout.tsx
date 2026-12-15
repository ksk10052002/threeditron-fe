import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Product catalogue" };

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="bg-black p-8 text-white">Loading shop…</p>}>
      {children}
    </Suspense>
  );
}
