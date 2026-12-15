import { productsData } from "./data";

export function bundledCatalogue() {
  const enabled = process.env.FEATURE_BUNDLED_CATALOGUE ?? String(process.env.NODE_ENV === "development");
  return enabled === "true" ? productsData : [];
}
