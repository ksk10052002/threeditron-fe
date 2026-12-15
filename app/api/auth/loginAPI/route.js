import { NextResponse } from "next/server";
import { siteFeatures } from "@/lib/site-features";
import { authCookieForRequest } from "@/lib/auth-cookie";
import { readRequestText, sameOrigin } from "@/lib/checkout-server";

export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Request origin is not allowed." }, { status: 403 });
  try {
    const { email, password } = JSON.parse((await readRequestText(req, 4000)).toString("utf8")) ?? {};
    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 },
      );
    }
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          email,
          password,
        }),
      },
    );
    if (!response.ok) {
      const errorData = await response.json();

      return NextResponse.json(
        { message: errorData.message },
        { status: response.status },
      );
    }
    const cookies = response.headers.getSetCookie();
    const data = await response.json();
    if (!siteFeatures().customerLogin && data.user?.role?.toLowerCase() !== "admin") {
      return NextResponse.json({ message: "Customer login is unavailable." }, { status: 403 });
    }
    const nextResponse = NextResponse.json({ data }, { status: 200 });
    for (const cookie of cookies) {
      nextResponse.headers.append(
        "Set-Cookie",
        authCookieForRequest(cookie, req.url),
      );
    }
    return nextResponse;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ message: "Login request is too large." }, { status: 413 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "Unable to read the login request or response." }, { status: 400 });
    }
    return NextResponse.json({ message: "The sign-in service is unavailable. Please try again shortly." }, { status: 503 });
  }
}
