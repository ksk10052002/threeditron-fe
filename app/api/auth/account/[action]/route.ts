import { checkoutResponse, readRequestText, sameOrigin } from "@/lib/checkout-server";
import { siteFeatures } from "@/lib/site-features";

const actions = new Set(["request-password-reset", "reset-password", "request-email-verification", "verify-email", "verify-email-code"]);

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request)) return checkoutResponse({ message: "Request origin is not allowed." }, 403);
  if (!siteFeatures().customerLogin) return checkoutResponse({ message: "Customer login is unavailable." }, 403);
  const { action } = await context.params;
  if (!actions.has(action)) return checkoutResponse({ message: "Not found." }, 404);
  try {
    const body = (await readRequestText(request, 4000)).toString("utf8");
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/${action}`, {
      method: "POST", body, cache: "no-store",
      headers: { "Content-Type": "application/json", Cookie: request.headers.get("cookie") || "" },
      signal: AbortSignal.timeout(action === "request-email-verification" ? 30_000 : 12_000),
    });
    const { message } = await response.json();
    return checkoutResponse({ message }, response.status);
  } catch (error) {
    if (error instanceof RangeError) return checkoutResponse({ message: "Request is too large." }, 413);
    return checkoutResponse({ message: "Unable to complete this request right now." }, 503);
  }
}
