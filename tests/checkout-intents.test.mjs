import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { expireCheckoutReservations, handleCheckout } from "../lib/worker-checkout.mjs";

const requireBackend = createRequire(new URL("../../ecommerce-3d-print-be/package.json", import.meta.url));
const Database = requireBackend("better-sqlite3");
const migrations = await Promise.all(["0001_catalog.sql", "0003_orders.sql", "0004_checkout_intents.sql", "0005_order_paise.sql"]
  .map((name) => readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8")));

function fixture(t, policy = {}) {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  t.after(() => sqlite.close());
  for (const sql of migrations) sqlite.exec(sql);
  sqlite.exec(`INSERT INTO products (id, slug, name, category, price, stock, is_published)
    VALUES ('printed','display-piece','Test piece','designs',500,2,1)`);
  function prepare(sql) {
    return { bind: (...parameters) => ({
      first: async () => sqlite.prepare(sql).get(...parameters) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...parameters) }),
      run: async () => ({ meta: sqlite.prepare(sql).run(...parameters) }),
      execute: () => sqlite.prepare(sql).run(...parameters),
    }) };
  }
  const env = {
    DB: { prepare, batch: async (statements) => sqlite.transaction(() => statements.map((s) => s.execute()))() },
    FEATURE_CHECKOUT: "true", FEATURE_PAYMENTS: "true",
    CHECKOUT_PRICING_POLICY: JSON.stringify({
      taxMode: "exclusive", supplierStateCode: "20",
      shipping: {
        standard: { pricePaise: 7900, freeAtPaise: 99900, gstBps: 1800, taxMode: "inclusive" },
        express: { pricePaise: 14900, gstBps: 1800, taxMode: "inclusive" },
      },
      gstByCategory: { designs: 1800 }, productTaxes: {}, discounts: { DEMO: 1000 }, ...policy,
    }),
  };
  const order = (overrides = {}) => ({
    requestKey: "checkout-1", userId: "user-a", email: "test@example.test", name: "Sample Buyer",
    address: "Test Street, Test City", postalCode: "831001", phone: "1234567890", stateCode: "20", shippingMethod: "standard",
    items: [{ id: "printed", quantity: 1 }], ...overrides,
  });
  const post = (action, body, overrides = {}) => {
    const url = new URL(`https://fixture.example.test/internal/checkout/${action}`);
    return handleCheckout(new Request(url, { method: "POST", body: JSON.stringify(body) }), { ...env, ...overrides }, url);
  };
  async function attach(gatewayOrderId = "order_Test1") {
    const response = await post("reserve", order());
    assert.equal(response.status, 201);
    const intent = await response.json();
    const linked = await post("attach", { intentId: intent.id, userId: "user-a", gatewayOrderId });
    assert.equal(linked.status, 200);
    return intent;
  }
  return {
    sqlite, env, order, post, attach,
    stock: () => sqlite.prepare("SELECT stock FROM products WHERE id = 'printed'").get().stock,
    count: (table) => sqlite.prepare({
      orders: "SELECT COUNT(*) AS count FROM orders", events: "SELECT COUNT(*) AS count FROM checkout_webhook_events",
      notifications: "SELECT COUNT(*) AS count FROM order_email_outbox",
    }[table]).get().count,
  };
}

test("canonical prices, configured discount, GST and shipping determine payment", async (t) => {
  const f = fixture(t);
  const response = await f.post("reserve", f.order({ discountCode: "DEMO" }));
  assert.equal(response.status, 201);
  const { totals } = await response.json();
  assert.equal(totals.subtotalPaise, 50000);
  assert.equal(totals.discountPaise, 5000);
  assert.equal(totals.shippingPaise, 7900);
  assert.equal(totals.gstPaise, 9305);
  assert.equal(totals.totalPaise, 61000);
  assert.equal(totals.cgstPaise + totals.sgstPaise, 9305);
  assert.equal(totals.igstPaise, 0);
  assert.equal(f.stock(), 1);
});

test("inclusive GST is itemized without changing the payable total", async (t) => {
  const f = fixture(t, { taxMode: "inclusive" });
  const response = await f.post("reserve", f.order({ items: [{ id: "printed", quantity: 2 }] }));
  const { totals } = await response.json();
  assert.equal(totals.totalPaise, 100000);
  assert.equal(totals.shippingPaise, 0);
  assert.equal(totals.gstPaise, 15254);
});

test("interstate and express use IGST and never receive the free standard rate", async (t) => {
  const f = fixture(t, { taxMode: "inclusive" });
  const response = await f.post("reserve", f.order({ shippingMethod: "express", stateCode: "19", items: [{ id: "printed", quantity: 2 }] }));
  const { totals } = await response.json();
  assert.equal(totals.shippingPaise, 14900);
  assert.equal(totals.totalPaise, 114900);
  assert.equal(totals.igstPaise, totals.gstPaise);
  assert.equal(totals.cgstPaise + totals.sgstPaise, 0);
});

test("the free standard shipping threshold includes exactly 999 rupees", async (t) => {
  const f = fixture(t, { taxMode: "inclusive" });
  f.sqlite.exec("UPDATE products SET price = 999 WHERE id = 'printed'");
  const response = await f.post("reserve", f.order());
  const { totals } = await response.json();
  assert.equal(totals.shippingPaise, 0);
  assert.equal(totals.totalPaise, 99900);
});

test("invalid cart quantities and disabled checkout do not reserve stock", async (t) => {
  const f = fixture(t);
  for (const quantity of [0, -1, 0.5, 21]) {
    assert.equal((await f.post("reserve", f.order({ items: [{ id: "printed", quantity }] }))).status, 400);
  }
  assert.equal((await f.post("reserve", f.order(), { FEATURE_PAYMENTS: "false" })).status, 503);
  assert.equal(f.stock(), 2);
});

test("competing requests cannot oversell and an exact retry reserves once", async (t) => {
  const f = fixture(t);
  const line = { items: [{ id: "printed", quantity: 2 }] };
  const [a, b] = await Promise.all([
    f.post("reserve", f.order(line)),
    f.post("reserve", f.order({ ...line, userId: "user-b", email: "other@example.test" })),
  ]);
  assert.deepEqual([a.status, b.status], [201, 409]);
  assert.equal((await f.post("reserve", f.order(line))).status, 200);
  assert.equal(f.stock(), 0);
});

test("intent lookup requires both owner identifiers", async (t) => {
  const f = fixture(t);
  const intent = await f.attach();
  assert.equal((await f.post("lookup", { intentId: intent.id, userId: "user-b", email: "test@example.test" })).status, 404);
  assert.equal((await f.post("lookup", { intentId: intent.id, userId: "user-a", email: "other@example.test" })).status, 404);
  assert.equal((await f.post("lookup", { intentId: intent.id, userId: "user-a", email: "test@example.test" })).status, 200);
});

test("callback and duplicate webhook create exactly one order and email job", async (t) => {
  const f = fixture(t);
  const intent = await f.attach();
  const payload = { paymentId: "pay_Test1", gatewayOrderId: "order_Test1", amount: intent.totals.totalPaise, currency: "INR" };
  for (const input of [payload, { ...payload, eventId: "evt_1" }, { ...payload, eventId: "evt_1" }]) {
    const response = await f.post("capture", input);
    assert.equal((await response.json()).status, "confirmed");
  }
  assert.equal(f.count("orders"), 1);
  assert.equal(f.count("events"), 1);
  assert.equal(f.count("notifications"), 1);
  assert.equal(f.stock(), 1);
});

test("mismatched captures and late captures are recorded for review without fulfillment", async (t) => {
  const f = fixture(t);
  const intent = await f.attach();
  const changed = await f.post("capture", { paymentId: "pay_Mismatch", gatewayOrderId: "order_Test1", amount: 100, currency: "USD" });
  assert.equal((await changed.json()).status, "review");
  f.sqlite.prepare("UPDATE checkout_intents SET expires_at = 0 WHERE id = ?").run(intent.id);
  await expireCheckoutReservations(f.env.DB);
  await expireCheckoutReservations(f.env.DB);
  assert.equal(f.stock(), 2);
  const late = await f.post("capture", { paymentId: "pay_Late", gatewayOrderId: "order_Test1", amount: intent.totals.totalPaise, currency: "INR" });
  assert.equal((await late.json()).status, "review");
  assert.equal(f.count("orders"), 0);
});

test("mail claims are lease-bound and recorded from a confirmed order", async (t) => {
  const f = fixture(t);
  const intent = await f.attach();
  await f.post("capture", { paymentId: "pay_Claim", gatewayOrderId: "order_Test1", amount: intent.totals.totalPaise, currency: "INR" });
  const { job } = await (await f.post("email-claim", {})).json();
  assert.equal(job.id, intent.id);
  assert.equal((await (await f.post("email-claim", {})).json()).job, null);
  assert.equal((await f.post("email-finish", { orderId: job.id, claim: "wrong", sent: true })).status, 409);
  assert.equal((await f.post("email-finish", { orderId: job.id, claim: job.claim, sent: true })).status, 200);
  assert.equal((await (await f.post("email-claim", {})).json()).job, null);
});
