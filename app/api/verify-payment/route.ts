import { getAuthenticatedUser } from "@/lib/admin-auth";
import {
  checkoutResponse, checkoutStorage, gatewayRequest, isCapturedPayment, persistCapture,
  readRequestText, sameOrigin, testGateway, validSignature, type CheckoutIntent, type GatewayPayment,
} from "@/lib/checkout-server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return checkoutResponse({ error: "Request origin is not allowed." }, 403);
  const gateway = testGateway();
  if (!gateway) return checkoutResponse({ error: "Payment verification is unavailable." }, 503);
  const user = await getAuthenticatedUser(request.headers.get("cookie"));
  if (!user) return checkoutResponse({ error: "Please sign in to verify payment." }, 401);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await readRequestText(request, 4000)).toString("utf8"));
    if (!body || typeof body !== "object") throw new SyntaxError("Expected payment details");
  } catch (error) {
    return checkoutResponse({ error: "Invalid payment details." }, error instanceof RangeError ? 413 : 400);
  }
  const { intentId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
  if (typeof intentId !== "string" || !/^[a-f\d]{32}$/.test(intentId) ||
      typeof orderId !== "string" || !/^order_[A-Za-z0-9]{1,64}$/.test(orderId) ||
      typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]{1,64}$/.test(paymentId)) {
    return checkoutResponse({ error: "Invalid payment details." }, 400);
  }

  try {
    const lookup = await checkoutStorage("lookup", { intentId, userId: String(user.id), email: user.email });
    if (lookup.status === 404) return checkoutResponse({ error: "Checkout not found." }, 404);
    if (!lookup.ok) throw new Error("Checkout storage error");
    const intent: CheckoutIntent = await lookup.json();
    if (intent.gatewayOrderId !== orderId || !validSignature(gateway.secret, `${intent.gatewayOrderId}|${paymentId}`, signature)) {
      return checkoutResponse({ error: "Payment signature is invalid." }, 400);
    }
    const payment = await gatewayRequest<GatewayPayment>(gateway, `payments/${paymentId}`);
    if (!isCapturedPayment(payment, paymentId, intent.gatewayOrderId)) {
      return checkoutResponse({ status: "pending" }, 202);
    }
    const recorded = await persistCapture(payment);
    if (!recorded.ok) throw new Error("Capture persistence unavailable");
    return checkoutResponse(await recorded.json(), recorded.status);
  } catch {
    return checkoutResponse({ error: "We couldn’t verify payment yet. Check your orders before retrying." }, 503);
  }
}
