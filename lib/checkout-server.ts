import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { catalogRequest } from "@/lib/catalog";

export type CheckoutTotals = {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  gstPaise: number;
  totalPaise: number;
  taxMode: "inclusive" | "exclusive";
  taxablePaise: number;
  shippingMethod: "standard" | "express";
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
};

export type CheckoutIntent = {
  id: string;
  gatewayOrderId: string | null;
  state: "reserved" | "released" | "completed";
  currency: "INR";
  expiresAt: number;
  totals: CheckoutTotals;
  items: { product: { id: string; name: string; price: number }; quantity: number }[];
};

export type GatewayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
};

export function checkoutResponse(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readRequestText(request: Request, maxBytes: number) {
  if (!request.body) throw new SyntaxError("Missing request body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new RangeError("Request body too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const requestUrl = new URL(request.url);
  const host = request.headers.get("host") ?? requestUrl.host;
  return origin === `${requestUrl.protocol}//${host}`;
}

export function validSignature(secret: string, payload: Buffer | string, received: unknown) {
  if (!secret || typeof received !== "string" || !/^[a-f\d]{64}$/i.test(received)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(payload).digest(), Buffer.from(received, "hex"));
}

export function testGateway() {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (process.env.RAZORPAY_PAYMENT_MODE !== "test" || !key?.startsWith("rzp_test_") || !secret) return null;
  return { key, secret };
}

export async function gatewayRequest<T>(gateway: NonNullable<ReturnType<typeof testGateway>>, path: string, body?: object): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${gateway.key}:${gateway.secret}`).toString("base64")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Payment provider returned ${response.status}`);
  return response.json();
}

export async function checkoutStorage(action: string, payload: object) {
  return catalogRequest(`/internal/checkout/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function isCapturedPayment(payment: GatewayPayment, paymentId: string, orderId?: string) {
  return payment.id === paymentId && /^order_[A-Za-z0-9]{1,64}$/.test(payment.order_id) &&
    (!orderId || orderId === payment.order_id) && payment.status === "captured" && payment.captured === true &&
    Number.isSafeInteger(payment.amount) && payment.amount > 0 && /^[A-Z]{3}$/.test(payment.currency);
}

export function persistCapture(payment: GatewayPayment, eventId?: string) {
  return checkoutStorage("capture", {
    paymentId: payment.id, gatewayOrderId: payment.order_id,
    amount: payment.amount, currency: payment.currency, eventId,
  });
}
