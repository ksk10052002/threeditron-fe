import Link from "next/link";
import type { ReactNode } from "react";
import { checkoutIsAvailable, siteFeatures } from "@/lib/site-features";

export default function CheckoutLayout({ children }: { children: ReactNode }) {
  if (checkoutIsAvailable(siteFeatures())) return children;
  return (
    <section className="min-h-[40vh] bg-black px-6 py-16 text-white">
      <h1 className="text-2xl font-bold">Online checkout is unavailable</h1>
      <p className="my-4">You can browse products and contact us with a purchase enquiry.</p>
      <Link className="text-yellow-500 underline" href="/shop">Browse the catalogue</Link>
    </section>
  );
}
