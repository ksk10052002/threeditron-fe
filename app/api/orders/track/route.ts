import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

const privateHeaders = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const orderNumber = request.nextUrl.searchParams.get("orderNumber");
  const token = request.nextUrl.searchParams.get("token");
  if (!orderNumber || !token) {
    return NextResponse.json({ error: "A valid tracking link is required." }, { status: 400, headers: privateHeaders });
  }

  try {
    const params = new URLSearchParams({ orderNumber, token });
    const response = await catalogRequest(`/orders/track?${params}`);
    if (response.status === 404) {
      return NextResponse.json({ error: "Order not found." }, { status: 404, headers: privateHeaders });
    }
    if (!response.ok) throw new Error("Catalog tracking request failed.");

    const tracking = await response.json();
    const { status, courierName, trackingNumber, trackingUrl, estimatedDelivery } = tracking;
    return NextResponse.json(
      {
        orderNumber: tracking.orderNumber,
        status,
        courierName,
        trackingNumber,
        trackingUrl: typeof trackingUrl === "string" && /^https:\/\//i.test(trackingUrl) ? trackingUrl : null,
        estimatedDelivery,
      },
      { headers: privateHeaders },
    );
  } catch {
    return NextResponse.json({ error: "Unable to load tracking details." }, { status: 503, headers: privateHeaders });
  }
}
