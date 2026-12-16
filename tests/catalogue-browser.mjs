import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const browserRequire = createRequire(new URL("../coverage/qa-browser-tools/package.json", import.meta.url));
const { chromium } = browserRequire("playwright-core");
const address = "127.0.0.1";
const app = `http://${address}:3427`;
const upstream = `http://${address}:3426`;
const chrome = process.env.QA_CHROME_PATH;
const storefront = process.env.QA_STOREFRONT === "true";
const cart = process.env.QA_CART === "true";
const product = {
  id: "fixture-id", slug: "staging-figurine", name: "Staging figurine", category: "designs",
  description: "Catalogue fixture", price: 999, stock: 2, specs: ["PLA"], images: [],
};
const responses = {
  "/products": [product],
  "/products/staging-figurine": product,
  "/projects": [],
};
const fixture = createServer((request, response) => {
  if (storefront && request.method === "POST" && request.url === "/api/auth/login") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ user: { id: "fixture-user", name: "Fixture Buyer", email: "fixture@example.test", role: "user" } }));
    return;
  }
  const result = responses[request.url];
  response.writeHead(result ? 200 : 404, { "content-type": "application/json", "access-control-allow-origin": app });
  response.end(JSON.stringify(result || { error: "Not found" }));
});
await new Promise((resolve, reject) => { fixture.once("error", reject); fixture.listen(3426, address, resolve); });
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", address, "--port", "3427"], {
  stdio: "inherit",
  env: {
    ...process.env, CATALOG_WORKER_URL: upstream, CATALOG_WORKER_SECRET: "isolated-fixture",
    NEXT_PUBLIC_API_URL: upstream,
    FEATURE_REGISTRATION: String(storefront), FEATURE_CUSTOMER_LOGIN: String(storefront),
    FEATURE_CART: String(cart),
    FEATURE_BUNDLED_CATALOGUE: String(storefront || cart), FEATURE_CHECKOUT: "false",
    FEATURE_PAYMENTS: "false", FEATURE_STL_UPLOADS: "false", FEATURE_QUOTES: "false",
    FEATURE_WHATSAPP_ENQUIRIES: "false",
  },
});

let browser;
let lhChrome;
try {
  let ready = false;
  for (let i = 0; i < 40 && !ready; i++) {
    ready = await fetch(app + "/robots.txt").then((response) => response.ok).catch(() => false);
    if (!ready) await delay(250);
  }
  assert.ok(ready, "Local production server did not start");
  browser = await chromium.launch({ executablePath: chrome || undefined, headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const exceptions = [];
  page.on("pageerror", (error) => exceptions.push(error.message));

  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    for (const route of ["/", "/shop", "/shop/staging-figurine", "/Contact_Us"]) {
      const response = await page.goto(app + route, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, `${route} overflows by ${overflow}px at ${width}px`);
    }
    console.log(`PASS catalogue layout at ${width}px`);
  }

  await page.goto(app + "/shop?search=figurine");
  await page.getByText("Staging figurine", { exact: true }).waitFor();
  if (cart) {
    const openCart = page.getByRole("button", { name: "Open shopping cart" });
    const closeCart = page.getByRole("button", { name: "Close shopping cart" });
    const savedItems = () => page.evaluate(() => JSON.parse(localStorage.getItem("cartItems") || "[]"));
    await page.getByRole("button", { name: "Add to Cart" }).click();
    await page.getByRole("heading", { name: "Your Shopping Cart" }).waitFor();
    await page.getByRole("button", { name: "Increase quantity of Staging figurine" }).click();
    await page.getByRole("button", { name: "Increase quantity of Staging figurine" }).click();
    assert.equal((await savedItems())[0].quantity, 2);
    await page.getByRole("button", { name: "Decrease quantity of Staging figurine" }).click();
    await closeCart.click();
    await page.reload();
    await openCart.click();
    assert.equal((await savedItems())[0].quantity, 1);
    await page.getByText("Online checkout is currently unavailable.").waitFor();

    await page.goto(app + "/shop/staging-figurine");
    await page.getByRole("link", { name: "Add to Cart" }).click();
    await page.getByRole("heading", { name: "Your Shopping Cart" }).waitFor();
    await page.waitForURL(app + "/shop");
    assert.equal((await savedItems())[0].quantity, 2);
    await page.goto(app + "/shop/custom-keychains");
    await page.getByRole("link", { name: "Add to Cart" }).click();
    await page.getByRole("heading", { name: "Your Shopping Cart" }).waitFor();
    assert.equal((await savedItems()).find(({ product }) => product.id === "custom-keychains").preview, true);
    await page.getByRole("button", { name: "Remove Custom Keychains" }).click();
    await page.getByRole("button", { name: "Remove Staging figurine" }).click();
    await page.getByText("Your cart is empty.").waitFor();
    console.log("PASS cart from listing and detail, quantity limits, persistence and removal");
  } else {
    assert.equal(await page.getByRole("button", { name: "Open shopping cart" }).count(), 0);
    await page.getByRole("link", { name: "Enquire about this product" }).first().click();
    await page.getByRole("textbox", { name: "Your message" }).waitFor();
    assert.match(await page.getByRole("textbox", { name: "Your message" }).inputValue(), /Staging figurine/);
    assert.equal(await page.getByRole("link", { name: /WhatsApp/ }).count(), 0);
    console.log("PASS searchable catalogue and enquiry-only navigation");
  }

  for (const [route, expected] of [["/api/create-order", 503], ["/api/orders", 405],
    ["/api/uploads", 403], ["/api/order/complete", 401]]) {
    const result = await page.request.post(app + route, { data: {} });
    assert.equal(result.status(), expected, route);
  }
  assert.equal((await page.request.get(app + "/api/admin/customers")).status(), 401);
  const checkout = await page.goto(app + "/checkout");
  assert.equal(checkout?.status(), 200);
  await page.getByRole("heading", { name: "Online checkout is unavailable" }).waitFor();
  assert.equal((await page.request.get(app + "/api/orders")).status(), 401);

  if (storefront) {
    await page.setViewportSize({ width: 1440, height: 850 });
    await page.goto(app);
    const productImage = page.getByRole("img", { name: "Lithophane Lamps", exact: true }).first();
    await productImage.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => Array.from(document.images).some((image) => image.alt === "Lithophane Lamps" && image.complete && image.naturalWidth > 0));
    await page.goto(app + "/shop?search=Custom+Keychains");
    await page.getByRole("img", { name: "Custom Keychains", exact: true }).click();
    await page.waitForFunction(() => Array.from(document.images).some((image) => image.alt === "Custom Keychains image 1" && image.complete && image.naturalWidth > 0));
    await page.getByRole("link", { name: "Sign up", exact: true }).waitFor();
    await page.getByRole("link", { name: "Log in", exact: true }).click();
    await page.locator('input[type="email"]').fill("fixture@example.test");
    await page.locator('input[type="password"]').fill("fixture-only-password");
    const login = page.waitForResponse((response) => response.url() === app + "/api/auth/loginAPI");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    const response = await login;
    assert.equal(response.status(), 200, await response.text());
    await page.waitForURL(app + "/");
    console.log("PASS bundled product images and customer login");
  } else {
    assert.equal((await page.request.post(app + "/api/auth/registerAPI", { data: {} })).status(), 403);
  }
  assert.deepEqual(exceptions, []);
  console.log("PASS transactional endpoint denial and no uncaught browser errors");
  await browser.close();
  browser = undefined;

  if (process.env.QA_LIGHTHOUSE === "true") {
    const { default: lighthouse } = await import(pathToFileURL(browserRequire.resolve("lighthouse")).href);
    const lighthouseRequire = createRequire(browserRequire.resolve("lighthouse"));
    const { launch } = await import(pathToFileURL(lighthouseRequire.resolve("chrome-launcher")).href);
    lhChrome = await launch({ chromePath: chrome, chromeFlags: ["--headless=new", "--disable-gpu"] });
    for (const route of ["/", "/shop"]) {
      const result = await lighthouse(app + route, {
        port: lhChrome.port, output: "json", logLevel: "error",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      });
      const { categories, audits, lighthouseVersion, runtimeError } = result.lhr;
      assert.ok(!runtimeError, runtimeError?.message);
      console.log("LIGHTHOUSE", JSON.stringify({
        route, version: lighthouseVersion,
        scores: Object.fromEntries(Object.values(categories).map(({ id, score }) => [id, Math.round(score * 100)])),
        lcpMs: Math.round(audits["largest-contentful-paint"].numericValue),
        cls: audits["cumulative-layout-shift"].numericValue,
        tbtMs: Math.round(audits["total-blocking-time"].numericValue),
      }));
    }
  }
} finally {
  await browser?.close();
  await lhChrome?.kill();
  server.kill();
  fixture.close();
}
