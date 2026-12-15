const reservationSeconds = 15 * 60;
const currency = "INR";
const maxAmountPaise = 10_000_000;
const idPattern = /^[A-Za-z0-9_-]{1,100}$/;
const json = (body, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "no-store" },
});
const now = () => Math.floor(Date.now() / 1000);
const bps = (value) => Number.isInteger(value) && value >= 0 && value <= 10_000;
const gstState = (code) => /^(0[1-9]|1[0-9]|2[0-4679]|3[0-8])$/.test(code ?? "");
const shippingMethods = ["standard", "express"];

function parsePricingPolicy(raw) {
  try {
    const policy = JSON.parse(raw);
    if (!["inclusive", "exclusive"].includes(policy.taxMode) || !gstState(policy.supplierStateCode) ||
        !policy.shipping || !policy.gstByCategory || !policy.productTaxes || !policy.discounts) return null;
    const validShipping = (method) => {
      const option = policy.shipping[method];
      return option && Number.isSafeInteger(option.pricePaise) && option.pricePaise >= 0 && option.pricePaise <= maxAmountPaise &&
        ["inclusive", "exclusive"].includes(option.taxMode) && bps(option.gstBps) &&
        (option.freeAtPaise === undefined || (Number.isSafeInteger(option.freeAtPaise) && option.freeAtPaise >= 0));
    };
    if (!shippingMethods.every(validShipping) ||
        Object.values(policy.gstByCategory).some((rate) => !bps(rate)) ||
        Object.values(policy.productTaxes).some((tax) => !tax || !bps(tax.gstBps) || !/^(\d{4}|\d{6}|\d{8})$/.test(tax.hsn)) ||
        Object.values(policy.discounts).some((rate) => !bps(rate))) return null;
    return policy;
  } catch {
    return null;
  }
}

export function priceCheckout(products, policy, discountCode, shippingMethod, stateCode) {
  const discountRate = discountCode ? Object.hasOwn(policy.discounts, discountCode) && policy.discounts[discountCode] : 0;
  if (discountRate === false) return null;
  let subtotalPaise = 0;
  let discountPaise = 0;
  let gstPaise = 0;
  const tax = (base, rate, mode) => Math.round(base * rate / (mode === "inclusive" ? 10_000 + rate : 10_000));
  const items = [];
  for (const row of products) {
    const productTax = Object.hasOwn(policy.productTaxes, row.id) ? policy.productTaxes[row.id] : undefined;
    const rate = productTax?.gstBps ?? (Object.hasOwn(policy.gstByCategory, row.category) ? policy.gstByCategory[row.category] : undefined);
    if (!bps(rate) || !Number.isSafeInteger(row.price) || row.price < 0) return null;
    const gross = row.price * 100 * row.quantity;
    if (!Number.isSafeInteger(gross) || gross > maxAmountPaise) return null;
    const saved = Math.round(gross * discountRate / 10_000);
    const lineGst = tax(gross - saved, rate, policy.taxMode);
    items.push({
      product: { id: row.id, name: row.name, price: row.price }, quantity: row.quantity,
      hsn: productTax?.hsn ?? null, gstBps: rate, discountPaise: saved, gstPaise: lineGst,
      taxablePaise: gross - saved - (policy.taxMode === "inclusive" ? lineGst : 0),
    });
    subtotalPaise += gross;
    discountPaise += saved;
    gstPaise += lineGst;
  }
  const option = policy.shipping[shippingMethod];
  const shippingCharge = option.freeAtPaise !== undefined && subtotalPaise - discountPaise >= option.freeAtPaise
    ? 0 : option.pricePaise;
  const shippingGstPaise = tax(shippingCharge, option.gstBps, option.taxMode);
  const shippingPaise = shippingCharge + (option.taxMode === "exclusive" ? shippingGstPaise : 0);
  const totalPaise = subtotalPaise - discountPaise + shippingPaise + (policy.taxMode === "exclusive" ? gstPaise : 0);
  gstPaise += shippingGstPaise;
  const igstPaise = stateCode === policy.supplierStateCode ? 0 : gstPaise;
  const cgstPaise = igstPaise ? 0 : Math.floor(gstPaise / 2);
  const sgstPaise = gstPaise - igstPaise - cgstPaise;
  if (totalPaise < 100 || totalPaise > maxAmountPaise) return null;
  return { items, totals: {
    subtotalPaise, discountPaise, shippingPaise, shippingMethod, shippingGstPaise, gstPaise, igstPaise, cgstPaise,
    sgstPaise, taxablePaise: totalPaise - gstPaise, recipientStateCode: stateCode, totalPaise, taxMode: policy.taxMode,
  } };
}

function parseIntent(body) {
  if (!body || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20 ||
      typeof body.userId !== "string" || !idPattern.test(body.userId) ||
      typeof body.email !== "string" || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) ||
      typeof body.requestKey !== "string" || !idPattern.test(body.requestKey)) return null;
  const quantities = new Map();
  for (const item of body.items) {
    if (typeof item?.id !== "string" || !idPattern.test(item.id) || quantities.has(item.id) ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return null;
    quantities.set(item.id, item.quantity);
  }
  const text = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : "";
  const name = text(body.name, 120);
  const phone = text(body.phone, 24);
  const address = text(body.address, 500);
  const postalCode = text(body.postalCode, 6);
  const stateCode = text(body.stateCode, 2);
  const shippingMethod = text(body.shippingMethod, 12);
  const discountCode = text(body.discountCode, 40).toUpperCase();
  if (!name || !address || !gstState(stateCode) || !shippingMethods.includes(shippingMethod) ||
      !/^[+\d\s()-]{7,24}$/.test(phone) || !/^[1-9]\d{5}$/.test(postalCode) ||
      (body.discountCode && !/^[A-Z0-9_-]{1,40}$/.test(discountCode))) return null;
  const sorted = [...quantities.entries()].sort(([a], [b]) => a.localeCompare(b));
  const email = body.email.toLowerCase();
  return {
    ...body, name, phone, email, address: `${address}, ${postalCode}`, quantities, discountCode, stateCode, shippingMethod,
    payload: JSON.stringify([email, name, phone, address, postalCode, sorted, discountCode, stateCode, shippingMethod]),
  };
}

export async function expireCheckoutReservations(db) {
  await db.prepare(
    "UPDATE checkout_intents SET state = 'released' WHERE id IN (SELECT id FROM checkout_intents WHERE state = 'reserved' AND expires_at <= ? LIMIT 100)",
  ).bind(now()).run();
}

function display(row) {
  return {
    id: row.id, gatewayOrderId: row.gateway_order_id, state: row.state, expiresAt: row.expires_at,
    currency: row.currency, totals: JSON.parse(row.totals), items: JSON.parse(row.items),
  };
}

const existingIntent = (db, userId, requestKey) => db.prepare(
  "SELECT * FROM checkout_intents WHERE user_id = ? AND request_key = ?",
).bind(userId, requestKey).first();

function replayIntent(row, payload) {
  if (row.request_payload !== payload) return json({ error: "This checkout ID is already in use." }, 409);
  if (row.state !== "reserved" || row.expires_at <= now()) return json({ error: "This checkout has ended. Start a new checkout." }, 409);
  return json(display(row));
}

async function reserve(db, request, env) {
  const intent = parseIntent(await request.json());
  if (!intent) return json({ error: "Check your cart quantities and delivery details." }, 400);
  const policy = parsePricingPolicy(env.CHECKOUT_PRICING_POLICY);
  if (!policy) return json({ error: "Online pricing is unavailable." }, 503);
  await expireCheckoutReservations(db);
  const current = await existingIntent(db, intent.userId, intent.requestKey);
  if (current) return replayIntent(current, intent.payload);
  const ids = [...intent.quantities.keys()];
  const { results } = await db.prepare(
    `SELECT id, name, category, price, stock FROM products WHERE is_published = 1 AND id IN (${ids.map(() => "?").join(",")})`,
  ).bind(...ids).all();
  const rows = results.map((row) => ({ ...row, quantity: intent.quantities.get(row.id) }));
  if (rows.length !== ids.length || rows.some((row) => row.quantity > row.stock)) {
    return json({ error: "Some products are no longer available in the requested quantities." }, 409);
  }
  const priced = priceCheckout(rows, policy, intent.discountCode, intent.shippingMethod, intent.stateCode);
  if (!priced) return json({ error: "The cart or discount cannot be priced online." }, 422);

  const id = crypto.randomUUID().replaceAll("-", "");
  const expires = now() + reservationSeconds;
  const record = db.prepare(
    "INSERT INTO checkout_intents (id, user_id, customer_email, customer_name, customer_phone, shipping_address, request_key, request_payload, items, totals, amount_paise, currency, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(id, intent.userId, intent.email, intent.name, intent.phone, intent.address, intent.requestKey, intent.payload,
    JSON.stringify(priced.items), JSON.stringify(priced.totals), priced.totals.totalPaise, currency, expires);
  try {
    await db.batch([record, ...rows.map((row) => db.prepare(
      "INSERT INTO checkout_reservations (intent_id, product_id, quantity, price_rupees) VALUES (?, ?, ?, ?)",
    ).bind(id, row.id, row.quantity, row.price))]);
  } catch (error) {
    const replay = await existingIntent(db, intent.userId, intent.requestKey);
    if (replay) return replayIntent(replay, intent.payload);
    if (/checkout_stock_or_price_changed|UNIQUE constraint failed: checkout_intents.user_id/.test(String(error))) {
      return json({ error: "An active reservation exists or the cart changed. Review your cart and try again." }, 409);
    }
    throw error;
  }
  return json({ id, state: "reserved", gatewayOrderId: null, expiresAt: expires, currency, ...priced }, 201);
}

async function capture(db, input) {
  if (typeof input?.paymentId !== "string" || !/^pay_[A-Za-z0-9]{1,64}$/.test(input.paymentId) ||
      typeof input.gatewayOrderId !== "string" || !/^order_[A-Za-z0-9]{1,64}$/.test(input.gatewayOrderId) ||
      !Number.isSafeInteger(input.amount) || input.amount <= 0 || !/^[A-Z]{3}$/.test(input.currency) ||
      (input.eventId !== undefined && (typeof input.eventId !== "string" || !idPattern.test(input.eventId)))) {
    return json({ error: "Invalid capture data." }, 400);
  }
  const intent = await db.prepare("SELECT id FROM checkout_intents WHERE gateway_order_id = ?").bind(input.gatewayOrderId).first();
  if (!intent) return json({ error: "Checkout not found." }, 404);
  const token = crypto.randomUUID().replaceAll("-", "");
  const statements = [
    db.prepare(`INSERT INTO checkout_captures (payment_id, intent_id, amount_paise, currency, disposition)
      SELECT ?, id, ?, ?, CASE WHEN state = 'reserved' AND expires_at > ? AND amount_paise = ? AND currency = ?
        THEN 'accepted' ELSE 'review' END FROM checkout_intents WHERE id = ?
      ON CONFLICT(payment_id) DO NOTHING`).bind(input.paymentId, input.amount, input.currency, now(), input.amount,
      input.currency, intent.id),
    db.prepare(`INSERT INTO orders (id, order_number, user_id, customer_name, customer_email, customer_phone, shipping_address, items, total_amount, total_paise, payment_id, razorpay_order_id, tracking_token)
      SELECT i.id, ?, i.user_id, i.customer_name, i.customer_email, i.customer_phone, i.shipping_address,
        i.items, i.amount_paise / 100, i.amount_paise, c.payment_id, i.gateway_order_id, ?
      FROM checkout_intents i JOIN checkout_captures c ON c.intent_id = i.id
      WHERE i.id = ? AND c.payment_id = ? AND c.disposition = 'accepted'
      ON CONFLICT(id) DO NOTHING`).bind(`TRD-${intent.id.toUpperCase()}`, token, intent.id, input.paymentId),
    db.prepare(`UPDATE checkout_intents SET state = 'completed' WHERE id = ? AND state = 'reserved'
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND payment_id = ?)`).bind(intent.id, intent.id, input.paymentId),
    db.prepare(`INSERT INTO order_email_outbox (order_id)
      SELECT id FROM orders WHERE id = ? AND payment_id = ? ON CONFLICT(order_id) DO NOTHING`).bind(intent.id, input.paymentId),
  ];
  if (input.eventId) {
    statements.push(db.prepare(`INSERT INTO checkout_webhook_events (event_id, payment_id)
      SELECT ?, payment_id FROM checkout_captures WHERE payment_id = ? AND intent_id = ?
      ON CONFLICT(event_id) DO NOTHING`).bind(input.eventId, input.paymentId, intent.id));
  }
  await db.batch(statements);
  const order = await db.prepare("SELECT order_number FROM orders WHERE id = ? AND payment_id = ?").bind(intent.id, input.paymentId).first();
  return order ? json({ status: "confirmed", orderNumber: order.order_number }) : json({ status: "review" }, 202);
}

async function emailOutbox(db, action, input) {
  if (action === "claim") {
    const timestamp = now();
    const claim = crypto.randomUUID();
    const row = await db.prepare(`UPDATE order_email_outbox SET lease_until = ?, claim_token = ?, attempts = attempts + 1
      WHERE order_id = (SELECT order_id FROM order_email_outbox WHERE sent_at IS NULL AND attempts < 8
        AND next_attempt_at <= ? AND lease_until <= ? ORDER BY next_attempt_at, order_id LIMIT 1)
      RETURNING order_id, attempts`).bind(timestamp + 120, claim, timestamp, timestamp).first();
    if (!row) return json({ job: null });
    const order = await db.prepare(`SELECT o.id, o.order_number, o.customer_email, o.customer_name, o.items, o.total_amount, o.tracking_token, i.totals
      FROM orders o JOIN checkout_intents i ON i.id = o.id WHERE o.id = ?`).bind(row.order_id).first();
    return json({ job: { ...order, claim, attempts: row.attempts } });
  }

  if (action === "finish" && typeof input?.orderId === "string" && typeof input.claim === "string" && typeof input.sent === "boolean") {
    const timestamp = now();
    const updated = await db.prepare(`UPDATE order_email_outbox
      SET sent_at = ?, next_attempt_at = ? + MIN(3600, (1 << attempts) * 30), lease_until = 0, claim_token = NULL
      WHERE order_id = ? AND claim_token = ? AND sent_at IS NULL`).bind(
      input.sent ? timestamp : null, timestamp, input.orderId, input.claim,
    ).run();
    return updated.meta.changes === 1 ? json({ ok: true }) : json({ error: "Email claim expired." }, 409);
  }
  return json({ error: "Invalid outbox action." }, 400);
}

export async function handleCheckout(request, env, url) {
  const db = env.DB;
  const action = url.pathname.slice("/internal/checkout/".length);
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  // Captures and notification retries remain available for outstanding orders after checkout closes.
  if (action === "reserve") {
    if (env.FEATURE_CHECKOUT !== "true" || env.FEATURE_PAYMENTS !== "true") return json({ error: "Checkout is disabled." }, 503);
    return reserve(db, request, env);
  }
  const input = await request.json();
  if (action === "capture") return capture(db, input);
  if (action === "email-claim" || action === "email-finish") return emailOutbox(db, action.slice(6), input);
  if (typeof input?.intentId !== "string" || typeof input.userId !== "string") return json({ error: "Invalid checkout." }, 400);
  if (action === "attach") {
    if (typeof input.gatewayOrderId !== "string" || !/^order_[A-Za-z0-9]{1,64}$/.test(input.gatewayOrderId)) {
      return json({ error: "Invalid provider order." }, 400);
    }
    const result = await db.prepare(`UPDATE checkout_intents SET gateway_order_id = ? WHERE id = ? AND user_id = ?
      AND gateway_order_id IS NULL AND state = 'reserved' AND expires_at > ?`).bind(input.gatewayOrderId, input.intentId, input.userId, now()).run();
    return result.meta.changes === 1 ? json({ ok: true }) : json({ error: "Reservation expired." }, 409);
  }
  if (action === "release") {
    await db.prepare(`UPDATE checkout_intents SET state = 'released' WHERE id = ? AND user_id = ?
      AND gateway_order_id IS NULL AND state = 'reserved'`).bind(input.intentId, input.userId).run();
    return json({ ok: true });
  }
  if (action === "lookup") {
    const row = await db.prepare("SELECT * FROM checkout_intents WHERE id = ? AND user_id = ? AND customer_email = ?")
      .bind(input.intentId, input.userId, typeof input.email === "string" ? input.email.toLowerCase() : "").first();
    return row ? json(display(row)) : json({ error: "Checkout not found." }, 404);
  }
  return json({ error: "Not found." }, 404);
}
