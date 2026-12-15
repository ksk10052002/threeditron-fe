import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { siteFeatures } from "@/lib/site-features";

export default function CustomerDetailsLayout({ children }: { children: ReactNode }) {
  const features = siteFeatures();
  if (!features.stlUploads || !features.quotes) redirect("/Contact_Us");
  return children;
}
