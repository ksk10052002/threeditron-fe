import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const orderNumber = request.nextUrl.searchParams.get("orderNumber");
  const token = request.nextUrl.searchParams.get("token");
  if (!orderNumber || !token) return NextResponse.json({ error: "A valid tracking link is required." }, { status: 400 });
  try { const response = await catalogRequest(`/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`); return NextResponse.json(await response.json(), { status: response.status }); }
  catch { return NextResponse.json({ error: "Unable to load tracking details." }, { status: 503 }); }
}
