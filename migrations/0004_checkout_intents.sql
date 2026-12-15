CREATE TABLE checkout_intents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  request_key TEXT NOT NULL,
  request_payload TEXT NOT NULL,
  items TEXT NOT NULL,
  totals TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL CHECK (currency = 'INR'),
  state TEXT NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'released', 'completed')),
  gateway_order_id TEXT UNIQUE,
  expires_at INTEGER NOT NULL,
  UNIQUE(user_id, request_key)
);

CREATE UNIQUE INDEX checkout_one_reservation_per_user
  ON checkout_intents(user_id) WHERE state = 'reserved';
CREATE INDEX checkout_expiring ON checkout_intents(expires_at) WHERE state = 'reserved';

CREATE TABLE checkout_reservations (
  intent_id TEXT NOT NULL REFERENCES checkout_intents(id),
  product_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  price_rupees INTEGER NOT NULL CHECK (price_rupees >= 0),
  PRIMARY KEY (intent_id, product_id)
);

CREATE TRIGGER checkout_reserve_stock BEFORE INSERT ON checkout_reservations
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM checkout_intents WHERE id = NEW.intent_id AND state = 'reserved'
  ) OR NOT EXISTS (
    SELECT 1 FROM products WHERE id = NEW.product_id AND is_published = 1
      AND stock >= NEW.quantity AND price = NEW.price_rupees
  ) THEN RAISE(ABORT, 'checkout_stock_or_price_changed') END;
  UPDATE products SET stock = stock - NEW.quantity WHERE id = NEW.product_id;
END;

CREATE TRIGGER checkout_release_stock AFTER UPDATE OF state ON checkout_intents
WHEN OLD.state = 'reserved' AND NEW.state = 'released'
BEGIN
  UPDATE products
  SET stock = stock + (
    SELECT quantity FROM checkout_reservations WHERE intent_id = OLD.id AND product_id = products.id
  )
  WHERE id IN (SELECT product_id FROM checkout_reservations WHERE intent_id = OLD.id);
END;

CREATE TRIGGER checkout_protect_reserved_product BEFORE DELETE ON products
WHEN EXISTS (
  SELECT 1 FROM checkout_reservations r JOIN checkout_intents i ON i.id = r.intent_id
  WHERE r.product_id = OLD.id AND i.state = 'reserved'
)
BEGIN
  SELECT RAISE(ABORT, 'checkout_product_reserved');
END;

CREATE TABLE checkout_captures (
  payment_id TEXT PRIMARY KEY,
  intent_id TEXT NOT NULL REFERENCES checkout_intents(id),
  amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL,
  disposition TEXT NOT NULL CHECK (disposition IN ('accepted', 'review')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX checkout_one_accepted_capture
  ON checkout_captures(intent_id) WHERE disposition = 'accepted';

CREATE TABLE checkout_webhook_events (
  event_id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES checkout_captures(payment_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_email_outbox (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  lease_until INTEGER NOT NULL DEFAULT 0,
  claim_token TEXT,
  sent_at INTEGER
);

CREATE INDEX order_email_due ON order_email_outbox(next_attempt_at) WHERE sent_at IS NULL;
