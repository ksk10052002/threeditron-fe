ALTER TABLE orders ADD COLUMN total_paise INTEGER CHECK (total_paise >= 0);
