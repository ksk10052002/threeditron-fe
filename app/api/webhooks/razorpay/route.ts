import {
  checkoutResponse, gatewayRequest, isCapturedPayment, persistCapture, readRequestText,
  testGateway, validSignature, type GatewayPayment,
} from "@/lib/checkout-server";

export async function POST(request: Request) {
  const gateway = testGateway();
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!gateway || !webhookSecret || webhookSecret === gateway.secret) {
    return checkoutResponse({ error: "Payment reconciliation unavailable." }, 503);
  }
  let raw: Buffer;
  try {
    raw = await readRequestText(request, 48_000);
  } catch (error) {
    return checkoutResponse({ error: "Invalid webhook body." }, error instanceof RangeError ? 413 : 400);
  }
  if (!validSignature(webhookSecret, raw, request.headers.get("x-razorpay-signature"))) {
    return checkoutResponse({ error: "Invalid webhook signature." }, 401);
  }
  let event;
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    return checkoutResponse({ error: "Invalid JSON." }, 400);
  }
  if (event?.event !== "payment.captured") return checkoutResponse({ received: true });
  const eventId = request.headers.get("x-razorpay-event-id");
  const paymentId = event.payload?.payment?.entity?.id;
  if (!eventId || !/^[A-Za-z0-9_-]{1,100}$/.test(eventId) ||
      typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]{1,64}$/.test(paymentId)) {
    return checkoutResponse({ error: "Invalid webhook identifiers." }, 400);
  }
  try {
    const payment = await gatewayRequest<GatewayPayment>(gateway, `payments/${paymentId}`);
    if (!isCapturedPayment(payment, paymentId)) return checkoutResponse({ error: "Capture not available yet." }, 503);
    const recorded = await persistCapture(payment, eventId);
    if (recorded.status === 404) return checkoutResponse({ received: true });
    if (!recorded.ok) throw new Error("Capture persistence unavailable");
    return checkoutResponse({ received: true });
  } catch {
    return checkoutResponse({ error: "Unable to reconcile this payment yet." }, 503);
  }
}
