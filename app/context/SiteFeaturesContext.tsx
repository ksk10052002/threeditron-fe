"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteFeatures } from "@/lib/site-features";

const SiteFeaturesContext = createContext<SiteFeatures>({
  registration: false, customerLogin: false, cart: false, checkout: false, payments: false,
  stlUploads: false, quotes: false, whatsapp: false,
});

export function SiteFeaturesProvider({ features, children }: { features: SiteFeatures; children: ReactNode }) {
  return <SiteFeaturesContext.Provider value={features}>{children}</SiteFeaturesContext.Provider>;
}

export function useSiteFeatures() {
  return useContext(SiteFeaturesContext);
}
