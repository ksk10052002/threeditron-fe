import { getAuthenticatedUser } from "@/lib/admin-auth";
import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request.headers.get("cookie"));
  if (!user) return NextResponse.json({ error: "Please sign in to view orders." }, { status: 401, headers });
  try {
    const params = new URLSearchParams({ userId: String(user.id), email: user.email });
    const response = await catalogRequest(`/orders/mine?${params}`);
    if (!response.ok) throw new Error("Order history unavailable");
    const orders = await response.json();
    return NextResponse.json(orders.map(({ orderNumber, trackingToken, ...order }: {
      orderNumber: string; trackingToken: string; [key: string]: unknown;
    }) => ({
      ...order, orderNumber,
      trackingUrl: `/track-order?${new URLSearchParams({ orderNumber, token: trackingToken })}`,
    })), { headers });
  } catch {
    return NextResponse.json({ error: "Unable to load orders." }, { status: 503, headers });
  }
}
