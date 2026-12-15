import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { siteFeatures } from "@/lib/site-features";

export default function SignupLayout({ children }: { children: ReactNode }) {
  if (!siteFeatures().registration) redirect("/shop");
  return children;
}
