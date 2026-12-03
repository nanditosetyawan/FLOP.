-- Reference Analytics DB Schema (flop_analytics_db, Tahap D)
-- Dipisahkan dari Ledger DB agar query agregat UMKM & laporan tidak membebani mutasi pembayaran.

CREATE TABLE IF NOT EXISTS umkm_monthly_metrics (
  id UUID PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  user_code VARCHAR(32) NOT NULL,
  month_period VARCHAR(7) NOT NULL, -- format YYYY-MM
  qris_volume BIGINT NOT NULL DEFAULT 0,
  va_volume BIGINT NOT NULL DEFAULT 0,
  transfer_volume BIGINT NOT NULL DEFAULT 0,
  tx_frequency INTEGER NOT NULL DEFAULT 0,
  stability_index NUMERIC(4,2) NOT NULL DEFAULT 0.00,
  seasonality_factor NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, month_period)
);

