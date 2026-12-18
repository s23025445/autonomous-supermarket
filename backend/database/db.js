import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

// DB_PATH lets us test a fresh database without touching the Submitted Run.
export const dbPath = resolve(process.env.DB_PATH || "data/supermarket.sqlite");
mkdirSync(dirname(dbPath), { recursive: true });
export const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS runs (
 id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, submitted INTEGER NOT NULL DEFAULT 0,
 seed INTEGER NOT NULL, config_json TEXT NOT NULL, opening_stock_cents INTEGER NOT NULL,
 opening_cash_cents INTEGER NOT NULL, closing_cash_cents INTEGER
);
CREATE TABLE IF NOT EXISTS products (
 run_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
 cost_cents INTEGER NOT NULL, price_cents INTEGER NOT NULL, initial_qty INTEGER NOT NULL,
 perishable INTEGER NOT NULL, shelf_life_days INTEGER, weight REAL NOT NULL,
 PRIMARY KEY(run_id,id), FOREIGN KEY(run_id) REFERENCES runs(id)
);
CREATE TABLE IF NOT EXISTS batches (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, product_id TEXT NOT NULL,
 received_day INTEGER NOT NULL, expiry_day INTEGER, quantity INTEGER NOT NULL, source TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, day INTEGER NOT NULL,
 product_id TEXT NOT NULL, batch_id INTEGER NOT NULL, kind TEXT NOT NULL,
 qty INTEGER NOT NULL, unit_cost_cents INTEGER NOT NULL, ref_id TEXT
);
CREATE TABLE IF NOT EXISTS customers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, day INTEGER NOT NULL,
 mission TEXT NOT NULL, period TEXT NOT NULL, requested_units INTEGER NOT NULL,
 missed_units INTEGER NOT NULL, purchased_units INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS missed_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, day INTEGER NOT NULL,
 customer_id INTEGER NOT NULL, product_id TEXT NOT NULL, qty INTEGER NOT NULL,
 reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, day INTEGER NOT NULL,
 customer_id INTEGER NOT NULL, mission TEXT NOT NULL, period TEXT NOT NULL,
 units INTEGER NOT NULL, total_cents INTEGER NOT NULL, cogs_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS transaction_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, transaction_id INTEGER NOT NULL, run_id TEXT NOT NULL,
 day INTEGER NOT NULL, product_id TEXT NOT NULL, batch_id INTEGER NOT NULL,
 qty INTEGER NOT NULL, unit_price_cents INTEGER NOT NULL, unit_cost_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, placed_day INTEGER NOT NULL,
 arrival_day INTEGER NOT NULL, cost_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, run_id TEXT NOT NULL,
 product_id TEXT NOT NULL, qty INTEGER NOT NULL, unit_cost_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS brain_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, day INTEGER NOT NULL,
 product_id TEXT, condition TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL,
 outcome TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS days (
 run_id TEXT NOT NULL, day INTEGER NOT NULL, day_type TEXT NOT NULL,
 customers INTEGER NOT NULL, transactions INTEGER NOT NULL, units_sold INTEGER NOT NULL,
 missed_units INTEGER NOT NULL, revenue_cents INTEGER NOT NULL, cogs_cents INTEGER NOT NULL,
 writeoff_units INTEGER NOT NULL, writeoff_cents INTEGER NOT NULL,
 replenishment_cents INTEGER NOT NULL, cash_open_cents INTEGER NOT NULL,
 cash_close_cents INTEGER NOT NULL, inventory_close_cents INTEGER NOT NULL,
 PRIMARY KEY(run_id,day)
);
CREATE TABLE IF NOT EXISTS daily_stock (
 run_id TEXT NOT NULL, day INTEGER NOT NULL, product_id TEXT NOT NULL, closing_qty INTEGER NOT NULL,
 PRIMARY KEY(run_id,day,product_id)
);
CREATE INDEX IF NOT EXISTS ix_events_run_day ON inventory_events(run_id,day);
CREATE INDEX IF NOT EXISTS ix_items_run_day ON transaction_items(run_id,day);
CREATE INDEX IF NOT EXISTS ix_brain_run_day ON brain_events(run_id,day);
CREATE INDEX IF NOT EXISTS ix_customers_run_day ON customers(run_id,day);
`);

export const one = (sql, ...params) => db.prepare(sql).get(...params);
export const all = (sql, ...params) => db.prepare(sql).all(...params);
