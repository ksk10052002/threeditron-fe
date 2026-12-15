import { getAuthenticatedUser } from "@/lib/admin-auth";
import { checkoutIsAvailable, siteFeatures } from "@/lib/site-features";
import {
  checkoutResponse, checkoutStorage, gatewayRequest, readRequestText, sameOrigin, testGateway, type CheckoutIntent,
} from "@/lib/checkout-server";

export async function POST(request: Request) {
  const gateway = testGateway();
  if (!checkoutIsAvailable(siteFeatures()) || !gateway) return checkoutResponse({ error: "Online checkout is unavailable." }, 503);
  if (!sameOrigin(request)) return checkoutResponse({ error: "Request origin is not allowed." }, 403);
  const user = await getAuthenticatedUser(request.headers.get("cookie"));
  if (!user) return checkoutResponse({ error: "Please sign in to check out." }, 401);
  if (user.emailVerified !== true) return checkoutResponse({ error: "Verify your account email before checking out." }, 403);

  let requested: Record<string, unknown>;
  try {
    requested = JSON.parse((await readRequestText(request, 12_000)).toString("utf8"));
    if (!requested || typeof requested !== "object") throw new SyntaxError("Expected a cart");
  } catch (error) {
    return checkoutResponse({ error: "Invalid checkout request." }, error instanceof RangeError ? 413 : 400);
  }

  const userId = String(user.id);
  let reserved: CheckoutIntent | undefined;
  try {
    const response = await checkoutStorage("reserve", {
      userId, email: user.email, items: requested.items, requestKey: requested.requestKey,
      name: requested.name, phone: requested.phone, address: requested.address,
      postalCode: requested.postalCode, discountCode: requested.discountCode,
      stateCode: requested.stateCode, shippingMethod: requested.shippingMethod,
    });
    const state = await response.json();
    if (!response.ok) return checkoutResponse({ error: state.error || "Unable to reserve stock." }, response.status);
    const intent = state as CheckoutIntent;
    if (intent.gatewayOrderId) return checkoutResponse({ ...intent, keyId: gateway.key });
    if (response.status !== 201) return checkoutResponse({ error: "Your checkout is being prepared. Try again shortly." }, 409);
    reserved = intent;
    const providerOrder = await gatewayRequest<{ id: string; amount: number; currency: string; receipt: string }>(
      gateway, "orders", { amount: intent.totals.totalPaise, currency: intent.currency, receipt: intent.id },
    );
    if (!/^order_[A-Za-z0-9]{1,64}$/.test(providerOrder.id) || providerOrder.amount !== intent.totals.totalPaise ||
        providerOrder.currency !== intent.currency || providerOrder.receipt !== intent.id) {
      throw new Error("Provider order did not match reservation");
    }
    const attachment = await checkoutStorage("attach", { userId, intentId: intent.id, gatewayOrderId: providerOrder.id });
    if (!attachment.ok) throw new Error("Unable to attach provider order");
    return checkoutResponse({ ...intent, gatewayOrderId: providerOrder.id, keyId: gateway.key }, 201);
  } catch {
    if (reserved) {
      await checkoutStorage("release", { userId, intentId: reserved.id }).catch(() => undefined);
    }
    return checkoutResponse({ error: "Unable to start payment. Try again shortly." }, 503);
  }
}
