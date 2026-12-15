import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";
import { NextRequest } from "next/server.js";

const require = createRequire(import.meta.url);
const fixtureOrder = {
  order_number: "QA-ORDER",
  status: "shipped",
  courier_name: "Demo courier",
  tracking_number: "QA-PARCEL",
  tracking_url: "https://example.test/parcel",
  estimated_delivery: "2026-12-20",
  customer_email: "customer@example.test",
  shipping_address: "Test address",
  tracking_token: "fixture-only",
};

async function loadRoute(file, overrides) {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const testModule = { exports: {} };
  const load = (name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name);
  new Function("require", "module", "exports", outputText)(load, testModule, testModule.exports);
  return testModule.exports;
}

const workerSource = (await readFile(new URL("../catalog-worker.js", import.meta.url), "utf8"))
  .replace("./lib/worker-checkout.mjs", new URL("../lib/worker-checkout.mjs", import.meta.url).href);
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(workerSource).toString("base64"));

function workerEnv(row) {
  return {
    CATALOG_WORKER_SECRET: "test-fixture",
    DB: {
      prepare(sql) {
        assert.match(sql, /^SELECT order_number, status, courier_name,/);
        assert.match(sql, /WHERE order_number = \? AND tracking_token = \?/);
        return { bind: () => ({ first: async () => row }) };
      },
    },
  };
}

const workerUrl = "http://worker.test/orders/track?orderNumber=QA-ORDER&token=fixture-only";
const workerRequest = () => new Request(workerUrl, { headers: { Authorization: "Bearer test-fixture" } });
const nextUrl = "http://localhost:3000/api/orders/track";

test("tracking Worker returns only delivery fields", async () => {
  const response = await worker.fetch(workerRequest(), workerEnv(fixtureOrder));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    orderNumber: "QA-ORDER",
    status: "shipped",
    courierName: "Demo courier",
    trackingNumber: "QA-PARCEL",
    trackingUrl: "https://example.test/parcel",
    estimatedDelivery: "2026-12-20",
  });
});

test("tracking Worker requires service authorization", async () => {
  const response = await worker.fetch(new Request(workerUrl), workerEnv(fixtureOrder));
  assert.equal(response.status, 401);
});

test("tracking Worker returns 404 for an absent tracking record", async () => {
  const response = await worker.fetch(workerRequest(), workerEnv(null));
  assert.equal(response.status, 404);
});

test("tracking API removes private fields and disables caching", async () => {
  const legacyResponse = {
    orderNumber: "QA-ORDER",
    status: "shipped",
    courierName: "Demo courier",
    trackingNumber: "QA-PARCEL",
    trackingUrl: "http://unsecured.example.test/",
    estimatedDelivery: "2026-12-20",
    customerEmail: "customer@example.test",
    shippingAddress: "Test address",
  };
  const { GET } = await loadRoute("../app/api/orders/track/route.ts", {
    "@/lib/catalog": { catalogRequest: async () => Response.json(legacyResponse) },
  });
  const response = await GET(new NextRequest(nextUrl + "?orderNumber=QA-ORDER&token=fixture-only"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const data = await response.json();
  assert.equal(data.orderNumber, "QA-ORDER");
  assert.equal(data.trackingUrl, null);
  assert.equal(Object.hasOwn(data, "customerEmail"), false);
  assert.equal(Object.hasOwn(data, "shippingAddress"), false);
});

test("tracking API rejects incomplete links before contacting the catalog", async () => {
  const { GET } = await loadRoute("../app/api/orders/track/route.ts", {
    "@/lib/catalog": { catalogRequest: () => assert.fail("Catalog should not be called") },
  });
  const response = await GET(new NextRequest(nextUrl));
  assert.equal(response.status, 400);
});

test("tracking API handles an unavailable catalog", async () => {
  const { GET } = await loadRoute("../app/api/orders/track/route.ts", {
    "@/lib/catalog": { catalogRequest: async () => { throw new Error("Service unavailable"); } },
  });
  const response = await GET(new NextRequest(nextUrl + "?orderNumber=QA-ORDER&token=fixture-only"));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Unable to load tracking details." });
});

test("order history does not call the catalog for anonymous requests", async () => {
  const { GET } = await loadRoute("../app/api/orders/route.ts", {
    "@/lib/admin-auth": { getAuthenticatedUser: async () => null },
    "@/lib/catalog": { catalogRequest: () => assert.fail("Catalog should not be called") },
  });
  const response = await GET(new NextRequest("http://localhost:3000/api/orders"));
  assert.equal(response.status, 401);
});

test("private route headers discourage indexing and suppress referrers", async () => {
  const { default: config } = await loadRoute("../next.config.ts", {});
  const rules = await config.headers();
  for (const source of ["/admin/:path*", "/checkout/:path*", "/my-orders", "/track-order", "/api/orders/track"]) {
    const rule = rules.find((entry) => entry.source === source);
    assert.ok(rule, source);
    assert.deepEqual(rule.headers.find((header) => header.key === "X-Robots-Tag"), { key: "X-Robots-Tag", value: "noindex, nofollow" });
    assert.deepEqual(rule.headers.find((header) => header.key === "Referrer-Policy"), { key: "Referrer-Policy", value: "no-referrer" });
  }
});

test("checkout runtime accepts only explicitly configured test-mode credentials", async () => {
  const { testGateway } = await loadRoute("../lib/checkout-server.ts", { "@/lib/catalog": {} });
  const names = ["RAZORPAY_PAYMENT_MODE", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    process.env.RAZORPAY_PAYMENT_MODE = "test";
    process.env.RAZORPAY_KEY_SECRET = "synthetic-secret";
    process.env.RAZORPAY_KEY_ID = "rzp_live_fixture";
    assert.equal(testGateway(), null);
    process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
    assert.equal(testGateway()?.key, "rzp_test_fixture");
    process.env.RAZORPAY_PAYMENT_MODE = "live";
    assert.equal(testGateway(), null);
  } finally {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name]; else process.env[name] = original[name];
    }
  }
});

test("Razorpay webhook requires the original signed body and reconciles captured payment", async () => {
  const helpers = await loadRoute("../lib/checkout-server.ts", { "@/lib/catalog": {} });
  const secret = "synthetic-webhook-secret";
  const previous = process.env.RAZORPAY_WEBHOOK_SECRET;
  const payment = { id: "pay_QA", order_id: "order_QA", amount: 99900, currency: "INR", status: "captured", captured: true };
  let providerQueries = 0;
  process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  try {
    const { POST } = await loadRoute("../app/api/webhooks/razorpay/route.ts", {
      "@/lib/checkout-server": {
        ...helpers, testGateway: () => ({ key: "rzp_test_fixture", secret: "synthetic-api-secret" }),
        gatewayRequest: async () => { providerQueries++; return payment; },
        persistCapture: async (record, id) => {
          assert.deepEqual(record, payment);
          assert.equal(id, "evt_fixture");
          return Response.json({ status: "confirmed" });
        },
      },
    });
    const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: payment.id } } } });
    const sign = (payload) => createHmac("sha256", secret).update(payload).digest("hex");
    const request = (body) => new Request("http://localhost/api/webhooks/razorpay", {
      method: "POST", body,
      headers: { "x-razorpay-event-id": "evt_fixture", "x-razorpay-signature": sign(raw) },
    });
    assert.equal((await POST(request(raw + " "))).status, 401);
    assert.equal(providerQueries, 0);
    assert.equal((await POST(request(raw))).status, 200);
    assert.equal(providerQueries, 1);
  } finally {
    if (previous === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = previous;
  }
});
