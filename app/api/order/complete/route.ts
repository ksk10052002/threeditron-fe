import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { officialContactEmail } from "@/lib/contact";

export const runtime = "nodejs";

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export async function POST(request: Request) {
  try {
    const { email, paymentId, amount, shippingDetails, items, orderNumber, trackingUrl } =
      await request.json();
    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ success: false, error: "A valid customer email address is required." }, { status: 400 });
    }
    if (typeof paymentId !== "string" || !paymentId.trim()) {
      return NextResponse.json({ success: false, error: "A payment ID is required." }, { status: 400 });
    }
    const deliveryAddress = shippingDetails
      ? [
          shippingDetails.address,
          shippingDetails.city,
          shippingDetails.state,
          shippingDetails.pincode,
        ]
          .filter(Boolean)
          .join(", ")
      : "Not provided";
    const estimatedDelivery = new Date();
    estimatedDelivery.setDate(estimatedDelivery.getDate() + 7);
    const estimatedDeliveryDate = new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(estimatedDelivery);
    const orderItems = Array.isArray(items) ? items : [];
    const productSubtotal = orderItems.reduce((total, item) => {
      const price = Number(item?.product?.price) || 0;
      const quantity = Number(item?.quantity) || 0;
      return total + price * quantity;
    }, 0);
    const shippingCharge = Math.max((Number(amount) || 0) - productSubtotal, 0);
    const itemRows = orderItems.length
      ? orderItems
          .map((item) => {
            const price = Number(item?.product?.price) || 0;
            const quantity = Number(item?.quantity) || 0;
            return `<tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;">${escapeHtml(item?.product?.name)}</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;text-align:center;">${quantity}</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;text-align:right;">₹${price * quantity}</td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="3" style="padding:8px 0;">Order items unavailable</td></tr>`;

    const host = process.env.SMTP_HOST || "smtp.hostinger.com";
    const port = Number(process.env.SMTP_PORT || 465);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || `"Threeditron" <${user}>`;

    if (!user || !pass) {
      console.error("Order confirmation email skipped: SMTP_USER or SMTP_PASS is not configured.");
      return NextResponse.json(
        { success: false, error: "Order email is not configured on this server." },
        { status: 503 },
      );
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

      const clientMailOptions = {
        from,
        to: email,
        replyTo: officialContactEmail,
        subject: `Payment received — Order ${orderNumber || paymentId}`,
        text: `Hello ${shippingDetails?.name || "there"},

We received your payment of ₹${amount} for order ${orderNumber || paymentId}.

Payment ID: ${paymentId}
Estimated delivery: ${estimatedDeliveryDate}
Delivery address: ${deliveryAddress}

Thank you for choosing Threeditron.
Need help? Reply to this email.`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#111;border:1px solid #eab308;border-radius:12px;overflow:hidden;">
            <div style="background:#000;padding:20px;text-align:center;border-bottom:2px solid #eab308;">
              <h1 style="color:#eab308;margin:0;font-size:24px;letter-spacing:1px;">THREEDITRON</h1>
              <p style="color:#888;margin:5px 0 0;font-size:12px;">Your 3D Print Order is Confirmed</p>
            </div>
            <div style="padding:24px;background:#fafafa;">
              <h2 style="margin-top:0;color:#111;">Hello,</h2>
              <p style="line-height:1.6;color:#444;">Thank you for your purchase! Below are your order details.</p>
              <div style="background:#fff;border:1px solid #e2e8f0;padding:16px;border-radius:8px;margin:20px 0;">
                <h3 style="margin-top:0;color:#eab308;border-bottom:1px solid #f1f5f9;padding-bottom:8px;">Order Summary</h3>
                <table style="width:100%;font-size:13px;line-height:1.8;">
                  <tr><td style="color:#666;font-weight:bold;">Payment ID:</td><td>${escapeHtml(paymentId)}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;">Order number:</td><td>${escapeHtml(orderNumber || "Being generated")}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;">Amount Paid:</td><td>₹${escapeHtml(amount)}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;">Estimated delivery:</td><td>${estimatedDeliveryDate}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;">Delivery to:</td><td>${escapeHtml(shippingDetails?.name || "Customer")}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;">Phone:</td><td>${escapeHtml(shippingDetails?.phone || "Not provided")}</td></tr>
                  <tr><td style="color:#666;font-weight:bold;vertical-align:top;">Address:</td><td>${escapeHtml(deliveryAddress)}</td></tr>
                </table>
              </div>
              ${trackingUrl ? `<p style="text-align:center;margin:24px 0;"><a href="${escapeHtml(trackingUrl)}" style="display:inline-block;background:#eab308;color:#000;padding:12px 18px;border-radius:8px;font-weight:bold;text-decoration:none;">Track your order</a></p>` : ""}
              <div style="background:#fff;border:1px solid #e2e8f0;padding:16px;border-radius:8px;margin:20px 0;">
                <h3 style="margin-top:0;color:#eab308;border-bottom:1px solid #f1f5f9;padding-bottom:8px;">Items Purchased</h3>
                <table style="width:100%;border-collapse:collapse;font-size:13px;">
                  <thead><tr style="text-align:left;color:#666;"><th style="padding-bottom:8px;">Product</th><th style="padding-bottom:8px;text-align:center;">Qty</th><th style="padding-bottom:8px;text-align:right;">Price</th></tr></thead>
                  <tbody>${itemRows}</tbody>
                  <tfoot>
                    <tr><td colspan="2" style="padding-top:12px;">Product subtotal</td><td style="padding-top:12px;text-align:right;">₹${productSubtotal}</td></tr>
                    <tr><td colspan="2" style="padding-top:6px;">Shipping charges</td><td style="padding-top:6px;text-align:right;">${shippingCharge === 0 ? "FREE" : `₹${shippingCharge}`}</td></tr>
                    <tr><td colspan="2" style="padding-top:12px;font-weight:bold;border-top:1px solid #e2e8f0;">Total paid</td><td style="padding-top:12px;text-align:right;font-weight:bold;border-top:1px solid #e2e8f0;">₹${escapeHtml(amount)}</td></tr>
                  </tfoot>
                </table>
              </div>
              <p style="font-size:11px;color:#888;line-height:1.4;">If you have any questions, feel free to reply to this email.</p>
            </div>
            <div style="background:#000;color:#fff;padding:15px;text-align:center;font-size:11px;">
              <p style="margin:0;">© 2026 THREEDITRON. Sidhgora, Jamshedpur, JH, India.</p>
              <p style="margin:5px 0 0;color:#eab308;">Phone: +91 7209827299 | Email: ${officialContactEmail}</p>
            </div>
          </div>
        `,
      };

    await transporter.sendMail(clientMailOptions);

    return NextResponse.json({ success: true, emailStatus: "Email Sent Successfully" });
  } catch (error) {
    console.error("Order completion email error:", error);
    return NextResponse.json({ success: false, error: "Failed to send order confirmation email" }, { status: 500 });
  }
}
