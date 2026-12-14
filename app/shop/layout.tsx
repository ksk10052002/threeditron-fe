import { Suspense, type ReactNode } from "react";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="bg-black p-8 text-white">Loading shop…</p>}>
      {children}
    </Suspense>
  );
}
