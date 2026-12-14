// Cloudflare Worker: bind DB (D1), threeditron-product-images (R2), and
// CATALOG_WORKER_SECRET before deploying.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const categories = ["designs", "filaments", "microcontrollers", "sensors", "motors", "power"];
const projectCategories = ["iot", "robotics", "pcb", "integrated"];
const projectStatuses = ["Completed", "Open Source", "In Development", "Prototype Development"];
const projectDifficulties = ["Beginner", "Intermediate", "Advanced"];
const orderStatuses = ["confirmed", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];
const productImagesBinding = "threeditron-product-images";
const json = (data, status = 200) => Response.json(data, { status, headers: corsHeaders });
const isAdmin = (request, env) => Boolean(env.CATALOG_WORKER_SECRET) && request.headers.get("Authorization") === `Bearer ${env.CATALOG_WORKER_SECRET}`;

function imageUrl(origin, key) {
  if (key.startsWith("https://")) return key;
  return `${origin}/images/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function groupProducts(rows, origin) {
  const products = new Map();
  for (const row of rows) {
    if (!products.has(row.id)) {
      let specs = [];
      try { specs = JSON.parse(row.specs || "[]"); } catch { /* Invalid legacy data. */ }
      const product = { id: row.id, slug: row.slug, name: row.name, category: row.category, price: row.price, stock: row.stock, description: row.description, specs, images: [] };
      if (row.is_published !== undefined) product.isPublished = Boolean(row.is_published);
      products.set(row.id, product);
    }
    if (row.r2_key) products.get(row.id).images.push({ key: row.r2_key, altText: row.alt_text || row.name, url: imageUrl(origin, row.r2_key), position: row.position });
  }
  return [...products.values()];
}

function parseProduct(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !categories.includes(category) || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0 || (body.images !== undefined && (!Array.isArray(body.images) || body.images.some((image) => typeof image !== "string" || !image.startsWith("https://"))))) return null;
  return { name, slug, category, price: Math.round(price), stock, description: typeof body.description === "string" ? body.description.trim() : null, specs: Array.isArray(body.specs) ? body.specs.filter((spec) => typeof spec === "string" && spec.trim()) : [], isPublished: Boolean(body.isPublished), images: body.images };
}

function imageStatements(env, id, product, origin) {
  return product.images.map((url, position) => {
    // Keep existing R2 keys in their original form; Backblaze uploads use URLs.
    const prefix = `${origin}/images/`;
    const key = url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : url;
    return env.DB.prepare("INSERT INTO product_images (product_id, r2_key, alt_text, position) VALUES (?, ?, ?, ?)").bind(id, key, product.name, position);
  });
}

function parseProject(body) {
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const list = (value) => Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim()) : null;
  const title = text(body.title);
  const slug = text(body.slug);
  const category = text(body.category);
  const status = text(body.status);
  const difficulty = text(body.difficulty);
  const tech = list(body.tech);
  const features = list(body.features);
  const images = list(body.images);
  const bom = Array.isArray(body.bom) ? body.bom.filter((item) => item && typeof item.item === "string" && item.item.trim() && Number.isInteger(Number(item.qty)) && Number(item.qty) > 0).map((item) => ({ item: item.item.trim(), qty: Number(item.qty), ...(typeof item.link === "string" && item.link.trim() ? { link: item.link.trim() } : {}) })) : null;
  if (!title || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !projectCategories.includes(category) || !projectStatuses.includes(status) || !projectDifficulties.includes(difficulty) || !text(body.description) || !text(body.details) || !tech || !features || !images || !bom) return null;
  return { title, slug, category, description: text(body.description), details: text(body.details), tech, features, status, difficulty, images, video: text(body.video), schematics: text(body.schematics), codeSnippet: text(body.codeSnippet), bom, isPublished: Boolean(body.isPublished) };
}

function mapProject(row) {
  const parse = (value, fallback) => { try { return JSON.parse(value || fallback); } catch { return JSON.parse(fallback); } };
  return { id: row.id, slug: row.slug, title: row.title, category: row.category, description: row.description, details: row.details, tech: parse(row.tech, "[]"), features: parse(row.features, "[]"), status: row.status, difficulty: row.difficulty, images: parse(row.images, "[]"), video: row.video, schematics: row.schematics, codeSnippet: row.code_snippet, bom: parse(row.bom, "[]"), isPublished: Boolean(row.is_published) };
}

function mapOrder(row) {
  let items = [];
  try { items = JSON.parse(row.items || "[]"); } catch { /* Invalid legacy data. */ }
  return { id: row.id, orderNumber: row.order_number, customerName: row.customer_name, customerEmail: row.customer_email, customerPhone: row.customer_phone, shippingAddress: row.shipping_address, items, totalAmount: row.total_amount, paymentId: row.payment_id, status: row.status, courierName: row.courier_name, trackingNumber: row.tracking_number, trackingUrl: row.tracking_url, estimatedDelivery: row.estimated_delivery, trackingToken: row.tracking_token, createdAt: row.created_at, updatedAt: row.updated_at };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    const create = url.pathname === "/admin/products" && request.method === "POST";
    const update = url.pathname.startsWith("/admin/products/") && request.method === "PUT";
    const remove = url.pathname.startsWith("/admin/products/") && request.method === "DELETE";
    const upload = url.pathname === "/admin/uploads" && request.method === "POST";
    const createProject = url.pathname === "/admin/projects" && request.method === "POST";
    const updateProject = url.pathname.startsWith("/admin/projects/") && request.method === "PUT";
    const removeProject = url.pathname.startsWith("/admin/projects/") && request.method === "DELETE";
    const createOrder = url.pathname === "/orders" && request.method === "POST";
    const updateOrder = url.pathname.startsWith("/admin/orders/") && request.method === "PUT";
    if (request.method !== "GET" && !create && !update && !remove && !upload && !createProject && !updateProject && !removeProject && !createOrder && !updateOrder) return json({ error: "Method not allowed" }, 405);

    if (url.pathname === "/orders" && request.method === "POST") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const body = await request.json();
      const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
      const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim().toLowerCase() : "";
      const customerPhone = typeof body.customerPhone === "string" ? body.customerPhone.trim() : "";
      const shippingAddress = typeof body.shippingAddress === "string" ? body.shippingAddress.trim() : "";
      const items = Array.isArray(body.items) ? body.items : [];
      const totalAmount = Number(body.totalAmount);
      if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !items.length || !Number.isFinite(totalAmount) || totalAmount <= 0 || typeof body.paymentId !== "string" || !body.paymentId || typeof body.trackingToken !== "string" || body.trackingToken.length < 20) return json({ error: "Invalid order details." }, 400);
      const existing = await env.DB.prepare("SELECT * FROM orders WHERE payment_id = ?").bind(body.paymentId).first();
      if (existing) return json(mapOrder(existing));
      const id = crypto.randomUUID();
      const orderNumber = `TRD-${Date.now().toString(36).toUpperCase()}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(-4)}`;
      await env.DB.prepare("INSERT INTO orders (id, order_number, user_id, customer_name, customer_email, customer_phone, shipping_address, items, total_amount, payment_id, razorpay_order_id, tracking_token) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, orderNumber, typeof body.userId === "string" ? body.userId : null, customerName, customerEmail, customerPhone, shippingAddress, JSON.stringify(items), Math.round(totalAmount), body.paymentId, typeof body.razorpayOrderId === "string" ? body.razorpayOrderId : null, body.trackingToken).run();
      const order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
      return json(mapOrder(order), 201);
    }
    if (url.pathname === "/orders/mine" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const email = url.searchParams.get("email")?.trim().toLowerCase();
      if (!email) return json({ error: "Email is required." }, 400);
      const { results } = await env.DB.prepare("SELECT * FROM orders WHERE customer_email = ? ORDER BY created_at DESC").bind(email).all();
      return json(results.map(mapOrder));
    }
    if (url.pathname === "/orders/track" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const orderNumber = url.searchParams.get("orderNumber")?.trim();
      const token = url.searchParams.get("token")?.trim();
      if (!orderNumber || !token) return json({ error: "Order details are required." }, 400);
      const order = await env.DB.prepare("SELECT order_number, status, courier_name, tracking_number, tracking_url, estimated_delivery FROM orders WHERE order_number = ? AND tracking_token = ?").bind(orderNumber, token).first();
      if (!order) return json({ error: "Order not found." }, 404);
      return json({
        orderNumber: order.order_number,
        status: order.status,
        courierName: order.courier_name,
        trackingNumber: order.tracking_number,
        trackingUrl: typeof order.tracking_url === "string" && /^https:\/\//i.test(order.tracking_url) ? order.tracking_url : null,
        estimatedDelivery: order.estimated_delivery,
      });
    }
    if (url.pathname === "/admin/orders" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const { results } = await env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
      return json(results.map(mapOrder));
    }
    if (updateOrder) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const id = decodeURIComponent(url.pathname.slice("/admin/orders/".length));
      const body = await request.json();
      const status = typeof body.status === "string" ? body.status : "";
      if (!orderStatuses.includes(status)) return json({ error: "Invalid order status." }, 400);
      const clean = (value) => typeof value === "string" ? value.trim() || null : null;
      await env.DB.prepare("UPDATE orders SET status = ?, courier_name = ?, tracking_number = ?, tracking_url = ?, estimated_delivery = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(status, clean(body.courierName), clean(body.trackingNumber), clean(body.trackingUrl), clean(body.estimatedDelivery), id).run();
      const order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
      return order ? json(mapOrder(order)) : json({ error: "Order not found." }, 404);
    }

    if (url.pathname === "/projects" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM projects WHERE is_published = 1 ORDER BY created_at DESC").all();
      return json(results.map(mapProject));
    }
    if (url.pathname.startsWith("/projects/") && request.method === "GET") {
      const slug = decodeURIComponent(url.pathname.slice("/projects/".length));
      const project = await env.DB.prepare("SELECT * FROM projects WHERE slug = ? AND is_published = 1").bind(slug).first();
      return project ? json(mapProject(project)) : json({ error: "Project not found" }, 404);
    }
    if (url.pathname === "/admin/projects" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const { results } = await env.DB.prepare("SELECT * FROM projects ORDER BY created_at DESC").all();
      return json(results.map(mapProject));
    }
    if (createProject || updateProject) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const project = parseProject(await request.json());
      if (!project) return json({ error: "Please provide valid project details." }, 400);
      const id = createProject ? crypto.randomUUID() : decodeURIComponent(url.pathname.slice("/admin/projects/".length));
      if (!id) return json({ error: "Project ID is required" }, 400);
      if (updateProject && !(await env.DB.prepare("SELECT id FROM projects WHERE id = ?").bind(id).first())) return json({ error: "Project not found" }, 404);
      const values = [project.slug, project.title, project.category, project.description, project.details, JSON.stringify(project.tech), JSON.stringify(project.features), project.status, project.difficulty, JSON.stringify(project.images), project.video, project.schematics, project.codeSnippet, JSON.stringify(project.bom), project.isPublished ? 1 : 0];
      const statement = createProject
        ? env.DB.prepare("INSERT INTO projects (id, slug, title, category, description, details, tech, features, status, difficulty, images, video, schematics, code_snippet, bom, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, ...values)
        : env.DB.prepare("UPDATE projects SET slug = ?, title = ?, category = ?, description = ?, details = ?, tech = ?, features = ?, status = ?, difficulty = ?, images = ?, video = ?, schematics = ?, code_snippet = ?, bom = ?, is_published = ? WHERE id = ?").bind(...values, id);
      await statement.run();
      return createProject ? json({ id, ...project }, 201) : json({ success: true });
    }
    if (removeProject) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const id = decodeURIComponent(url.pathname.slice("/admin/projects/".length));
      const result = await env.DB.prepare("DELETE FROM projects WHERE id = ?").bind(id).run();
      return result.meta.changes ? json({ success: true }) : json({ error: "Project not found" }, 404);
    }

    if (url.pathname === "/products" && request.method === "GET") {
      const { results } = await env.DB.prepare(`SELECT p.id, p.slug, p.name, p.category, p.price, p.stock, p.description, p.specs, pi.r2_key, pi.alt_text, pi.position FROM products p LEFT JOIN product_images pi ON pi.product_id = p.id WHERE p.is_published = 1 ORDER BY p.created_at DESC, pi.position ASC`).all();
      return json(groupProducts(results, url.origin));
    }
    if (url.pathname.startsWith("/products/") && request.method === "GET") {
      const slug = decodeURIComponent(url.pathname.slice("/products/".length));
      const { results } = await env.DB.prepare(`SELECT p.id, p.slug, p.name, p.category, p.price, p.stock, p.description, p.specs, pi.r2_key, pi.alt_text, pi.position FROM products p LEFT JOIN product_images pi ON pi.product_id = p.id WHERE p.slug = ? AND p.is_published = 1 ORDER BY pi.position ASC`).bind(slug).all();
      const products = groupProducts(results, url.origin);
      return products.length ? json(products[0]) : json({ error: "Product not found" }, 404);
    }
    if (url.pathname.startsWith("/images/") && request.method === "GET") {
      const key = decodeURIComponent(url.pathname.slice("/images/".length));
      const object = await env[productImagesBinding]?.get(key);
      if (!object) return json({ error: "Image not found" }, 404);
      const headers = new Headers(corsHeaders);
      object.writeHttpMetadata(headers);
      headers.set("etag", object.httpEtag);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(object.body, { headers });
    }
    if (upload) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const formData = await request.formData();
      const file = formData.get("file");
      if (!file || typeof file !== "object" || !("arrayBuffer" in file) || typeof file.type !== "string" || !file.type.startsWith("image/")) {
        return json({ error: "Please select an image file." }, 400);
      }
      const productImages = env[productImagesBinding];
      if (!productImages) {
        return json({ error: `R2 binding ${productImagesBinding} is not configured on this Worker.` }, 500);
      }
      try {
        const safeName = (file.name || "image").replace(/[^a-zA-Z0-9._-]/g, "-");
        const key = `products/${Date.now()}-${safeName}`;
        await productImages.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type },
        });
        return json({ success: true, key, url: imageUrl(url.origin, key) }, 201);
      } catch (error) {
        console.error("R2 image upload failed:", error);
        return json({ error: `Unable to write the image to R2. Check the ${productImagesBinding} binding and R2 bucket permissions.` }, 500);
      }
    }
    if (url.pathname === "/admin/products" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const { results } = await env.DB.prepare(`SELECT p.id, p.slug, p.name, p.category, p.price, p.stock, p.description, p.specs, p.is_published, pi.r2_key, pi.alt_text, pi.position FROM products p LEFT JOIN product_images pi ON pi.product_id = p.id ORDER BY p.created_at DESC, pi.position ASC`).all();
      return json(groupProducts(results, url.origin));
    }
    if (create || update) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const product = parseProduct(await request.json());
      if (!product) return json({ error: "Please provide valid product details and image URLs." }, 400);
      const id = create ? crypto.randomUUID() : decodeURIComponent(url.pathname.slice("/admin/products/".length));
      if (!id) return json({ error: "Product ID is required" }, 400);
      if (update && !(await env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first())) return json({ error: "Product not found" }, 404);
      const statement = create
        ? env.DB.prepare("INSERT INTO products (id, slug, name, category, price, stock, description, specs, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, product.slug, product.name, product.category, product.price, product.stock, product.description, JSON.stringify(product.specs), product.isPublished ? 1 : 0)
        : env.DB.prepare("UPDATE products SET slug = ?, name = ?, category = ?, price = ?, stock = ?, description = ?, specs = ?, is_published = ? WHERE id = ?").bind(product.slug, product.name, product.category, product.price, product.stock, product.description, JSON.stringify(product.specs), product.isPublished ? 1 : 0, id);
      const statements = [statement];
      if (product.images !== undefined) {
        if (update) statements.push(env.DB.prepare("DELETE FROM product_images WHERE product_id = ?").bind(id));
        statements.push(...imageStatements(env, id, product, url.origin));
      }
      await env.DB.batch(statements);
      return create ? json({ id, ...product }, 201) : json({ success: true });
    }
    if (remove) {
      if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
      const id = decodeURIComponent(url.pathname.slice("/admin/products/".length));
      if (!(await env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first())) return json({ error: "Product not found" }, 404);
      await env.DB.batch([env.DB.prepare("DELETE FROM product_images WHERE product_id = ?").bind(id), env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id)]);
      return json({ success: true });
    }
    return json({ error: "Not found" }, 404);
  },
};
