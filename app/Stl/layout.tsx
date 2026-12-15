import Link from "next/link";
import type { ReactNode } from "react";
import { siteFeatures } from "@/lib/site-features";

export default function StlLayout({ children }: { children: ReactNode }) {
  const features = siteFeatures();
  if (features.stlUploads && features.quotes) return children;
  return <section className="bg-black px-6 py-16 text-white">
    <h1 className="text-2xl font-bold">Custom 3D printing enquiries</h1>
    <p className="my-4">Tell us about your project and we’ll discuss materials, pricing, and delivery.</p>
    <Link className="text-yellow-500 underline" href="/Contact_Us">Contact us</Link>
  </section>;
}
