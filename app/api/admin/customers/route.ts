import { getAuthenticatedUser, hasAdminRole } from "@/lib/admin-auth";
import { checkoutResponse } from "@/lib/checkout-server";

export async function GET(request: Request) {
  const cookie = request.headers.get("cookie");
  const user = await getAuthenticatedUser(cookie);
  if (!cookie || !hasAdminRole(user)) return checkoutResponse({ error: "Unauthorized." }, 401);
  const after = new URL(request.url).searchParams.get("after") ?? "0";
  if (!/^\d{1,12}$/.test(after)) return checkoutResponse({ error: "Invalid page cursor." }, 400);
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/customers?after=${after}`, {
      headers: { Cookie: cookie }, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return checkoutResponse({ error: "Unable to load customers." }, response.status);
    return checkoutResponse(await response.json());
  } catch {
    return checkoutResponse({ error: "Unable to load customers." }, 503);
  }
}
