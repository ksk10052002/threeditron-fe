import { timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
import { checkoutResponse, checkoutStorage, type CheckoutTotals } from "@/lib/checkout-server";
import { officialContactEmail } from "@/lib/contact";

type EmailJob = {
  id: string; order_number: string; customer_name: string; items: string; totals: string;
  tracking_token: string; claim: string;
};

const escape = (value: string) => value.replace(/[&<>"']/g, (character) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

export async function POST(request: Request) {
  const secret = process.env.ORDER_EMAIL_JOB_SECRET;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || secret.length < 32 || header.length !== expected.length || !timingSafeEqual(header, expected)) {
    return checkoutResponse({ error: "Unauthorized." }, 401);
  }

  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, ORDER_EMAIL_TEST_RECIPIENT: to } = process.env;
  const port = Number(process.env.SMTP_PORT || "465");
  if (process.env.RAZORPAY_PAYMENT_MODE !== "test" || !host || !user || !pass || !to ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || ![465, 587].includes(port)) {
    return checkoutResponse({ error: "Controlled test email delivery is unavailable." }, 503);
  }

  let job: EmailJob | null = null;
  let sent = false;
  try {
    const claim = await checkoutStorage("email-claim", {});
    if (!claim.ok) throw new Error("Unable to claim email");
    job = (await claim.json()).job;
    if (!job) return checkoutResponse({ status: "empty" });

    const items: { product: { name: string }; quantity: number }[] = JSON.parse(job.items);
    const totals: CheckoutTotals = JSON.parse(job.totals);
    const lines = items.map(({ product, quantity }) => `${product.name} × ${quantity}`);
    const summary = [
      `Products: ${money(totals.subtotalPaise)}`,
      `Discount: ${money(totals.discountPaise)}`,
      `Shipping: ${money(totals.shippingPaise)}`,
      `GST${totals.taxMode === "inclusive" ? " included" : ""}: ${money(totals.gstPaise)}`,
      `Total paid: ${money(totals.totalPaise)}`,
    ];
    const tracking = new URL("/track-order", process.env.SITE_ORIGIN);
    if (tracking.protocol !== "https:" && tracking.hostname !== "localhost") throw new Error("Invalid tracking origin");
    tracking.search = new URLSearchParams({ orderNumber: job.order_number, token: job.tracking_token }).toString();

    const transport = nodemailer.createTransport({
      host, port, secure: port === 465, requireTLS: port === 587, auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15_000,
    });
    const message = await transport.sendMail({
      from: { name: "THREEDITRON", address: user },
      to, replyTo: officialContactEmail,
      subject: `[TEST] Payment received — Order ${job.order_number}`,
      messageId: `<order-${job.id}@threeditron.com>`,
      text: [`Hello ${job.customer_name},`, "", ...lines, "", ...summary, "", `Track your order: ${tracking}`].join("\n"),
      html: `<div style="font:16px Arial,sans-serif;max-width:560px;margin:auto"><h1 style="color:#955c00">THREEDITRON</h1>
      <h2>Order ${escape(job.order_number)} confirmed</h2><p>Hello ${escape(job.customer_name)},</p>
      <ul>${[...lines, ...summary].map((line) => `<li>${escape(line)}</li>`).join("")}</ul>
      <p><a href="${escape(tracking.href)}">Track your order</a></p></div>`,
    });
    sent = message.accepted.length > 0;
  } catch {
    if (!job) return checkoutResponse({ error: "Order email queue is unavailable." }, 503);
  }

  if (!job) return checkoutResponse({ status: "empty" });
  const persisted = await checkoutStorage("email-finish", {
    orderId: job.id, claim: job.claim, sent,
  }).catch(() => null);
  if (!persisted?.ok) return checkoutResponse({ error: "Unable to update email queue." }, 503);
  return checkoutResponse({ status: sent ? "sent" : "retry_scheduled" });
}
