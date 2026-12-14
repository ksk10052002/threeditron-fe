import { isAdmin } from "@/lib/admin-auth";
import { catalogRequest } from "@/lib/catalog";
import { officialContactEmail } from "@/lib/contact";
import { orderStatusLabels, type StoreOrder } from "@/lib/order-types";
import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

type RouteContext = { params: Promise<{ id: string }> };

async function notifyCustomer(order: StoreOrder, origin: string) {
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass || user === "your_gmail_app_password") return false;
  const tracking = order.trackingUrl ? `<p><a href="${order.trackingUrl}" style="display:inline-block;background:#eab308;color:#000;padding:12px 18px;border-radius:8px;font-weight:bold;text-decoration:none">Track package</a></p>` : "";
  const shipment = order.trackingNumber ? `<p><b>${order.courierName || "Courier"}</b> tracking number: <b>${order.trackingNumber}</b></p>` : "";
  await nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT || 587) === 465, auth: { user, pass } }).sendMail({ from: process.env.SMTP_FROM || `"THREEDITRON" <${user}>`, to: order.customerEmail, replyTo: officialContactEmail, subject: `${orderStatusLabels[order.status]} — ${order.orderNumber}`, html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #eab308;border-radius:12px;overflow:hidden"><div style="background:#000;color:#eab308;padding:18px;text-align:center;font-weight:bold;font-size:22px">THREEDITRON</div><div style="padding:24px;color:#222"><h2 style="margin-top:0">Your order update</h2><p>Hi ${order.customerName}, your order <b>${order.orderNumber}</b> is now <b>${orderStatusLabels[order.status]}</b>.</p>${shipment}${order.estimatedDelivery ? `<p>Estimated delivery: <b>${order.estimatedDelivery}</b></p>` : ""}${tracking}<p>You can also review your order anytime from <a href="${origin}/my-orders">My Orders</a>.</p></div></div>` });
  return true;
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  if (!(await isAdmin(request.headers.get("cookie")))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const response = await catalogRequest(`/admin/orders/${encodeURIComponent(id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: await request.text() });
    const data = await response.json();
    if (!response.ok) return NextResponse.json(data, { status: response.status });
    let emailSent = false;
    try { emailSent = await notifyCustomer(data as StoreOrder, request.nextUrl.origin); } catch (error) { console.error("Order status email failed", error); }
    return NextResponse.json({ ...data, emailSent });
  } catch { return NextResponse.json({ error: "Unable to update order." }, { status: 503 }); }
}
