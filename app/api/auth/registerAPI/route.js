import { NextResponse } from "next/server";
import { siteFeatures } from "@/lib/site-features";
import { authCookieForRequest } from "@/lib/auth-cookie";
import { readRequestText, sameOrigin } from "@/lib/checkout-server";

export async function POST(req) {
  if (!siteFeatures().registration) return NextResponse.json({ message: "Customer registration is unavailable." }, { status: 403 });
  if (!sameOrigin(req)) return NextResponse.json({ message: "Request origin is not allowed." }, { status: 403 });
  try {
    const { name, email, password } = JSON.parse((await readRequestText(req, 4000)).toString("utf8")) ?? {};
    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email and password are required" },
        { status: 400 },
      );
    }
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/auth/create-user`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({ name, email, password }),
      },
    );
    if (!response.ok) {
      const errorData = await response.json();

      return NextResponse.json(
        { message: errorData.message },
        { status: response.status },
      );
    }
    const data = await response.json();
    const cookies = response.headers.getSetCookie();
    const nextResponse = NextResponse.json({ data }, { status: 200 });
    for (const cookie of cookies) {
      if (siteFeatures().customerLogin) nextResponse.headers.append("Set-Cookie", authCookieForRequest(cookie, req.url));
    }
    return nextResponse;
  } catch (error) {
    return NextResponse.json(
      { message: "Unable to create an account." },
      { status: error instanceof RangeError ? 413 : error instanceof SyntaxError ? 400 : 503 },
    );
  }
}
