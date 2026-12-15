import { NextResponse } from "next/server";
import { siteFeatures } from "@/lib/site-features";

export function POST() {
  if (!siteFeatures().quotes) return NextResponse.json({ error: "Automated quotations are unavailable." }, { status: 403 });
  return NextResponse.json({ error: "Submit quotes with a verified STL upload." }, { status: 410 });
}
