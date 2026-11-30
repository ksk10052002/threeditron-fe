CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  user_id TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  items TEXT NOT NULL,
  total_amount INTEGER NOT NULL,
  payment_id TEXT NOT NULL UNIQUE,
  razorpay_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed',
  courier_name TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  estimated_delivery TEXT,
  tracking_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS orders_customer_email_created_at ON orders (customer_email, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_user_id_created_at ON orders (user_id, created_at DESC);
