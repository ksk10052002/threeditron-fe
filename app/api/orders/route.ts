import { getAuthenticatedUser } from "@/lib/admin-auth";
import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request.headers.get("cookie"));
  if (!user) return NextResponse.json({ error: "Please sign in to view orders." }, { status: 401 });
  try { const response = await catalogRequest(`/orders/mine?email=${encodeURIComponent(user.email)}`); const data = await response.json(); const orders = response.ok ? data.map((order: { orderNumber: string; trackingToken: string }) => ({ ...order, trackingUrl: `${request.nextUrl.origin}/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}&token=${order.trackingToken}`, trackingToken: undefined })) : data; return NextResponse.json(orders, { status: response.status }); }
  catch { return NextResponse.json({ error: "Unable to load orders." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request.headers.get("cookie"));
  if (!user) return NextResponse.json({ error: "Please sign in before placing an order." }, { status: 401 });
  try {
    const body = await request.json();
    const trackingToken = crypto.randomUUID().replaceAll("-", "");
    const response = await catalogRequest("/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, userId: String(user.id), customerEmail: user.email, trackingToken }) });
    const data = await response.json();
    const trackingUrl = response.ok ? `${request.nextUrl.origin}/track-order?orderNumber=${encodeURIComponent(data.orderNumber)}&token=${trackingToken}` : undefined;
    return NextResponse.json(response.ok ? { ...data, trackingUrl } : data, { status: response.status });
  } catch { return NextResponse.json({ error: "Unable to create order." }, { status: 503 }); }
}
