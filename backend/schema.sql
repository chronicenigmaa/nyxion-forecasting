-- ============================================================
-- Nyxion Labs — Demand Forecasting Schema
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- ============================================================

-- Stores reference table
CREATE TABLE IF NOT EXISTS stores (
  id          TEXT PRIMARY KEY,   -- e.g. "1", "2", ... "54"
  city        TEXT,
  state       TEXT,
  store_type  TEXT,
  cluster     INT
);

-- Product families
CREATE TABLE IF NOT EXISTS product_families (
  id    SERIAL PRIMARY KEY,
  name  TEXT UNIQUE NOT NULL       -- e.g. "BEVERAGES", "PRODUCE"
);

-- Historical sales (loaded from Kaggle CSV via seed script)
CREATE TABLE IF NOT EXISTS sales_history (
  id            BIGSERIAL PRIMARY KEY,
  store_id      TEXT NOT NULL,
  family        TEXT NOT NULL,
  date          DATE NOT NULL,
  sales         NUMERIC(12, 4) NOT NULL DEFAULT 0,
  onpromotion   INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sales_store_family ON sales_history (store_id, family);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales_history (date);

-- Forecast runs persisted by the API
CREATE TABLE IF NOT EXISTS forecast_runs (
  id            BIGSERIAL PRIMARY KEY,
  user_id       TEXT NOT NULL,         -- Clerk user_id (sub)
  store_id      TEXT NOT NULL,
  family        TEXT NOT NULL,
  horizon_days  INT NOT NULL DEFAULT 30,
  model_used    TEXT,
  mae           NUMERIC(10, 6),
  mape          NUMERIC(10, 6),
  forecast_json TEXT,                  -- JSON array of forecast points
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_runs_user ON forecast_runs (user_id);

-- Row-level security: users can only read their own forecast runs
ALTER TABLE forecast_runs ENABLE ROW LEVEL SECURITY;

-- Note: the backend uses the SERVICE ROLE key which bypasses RLS.
-- This policy is a safety net if you ever use the anon key.
CREATE POLICY "users_own_runs" ON forecast_runs
  FOR ALL
  USING (user_id = auth.uid()::TEXT);
