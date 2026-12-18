import { all, one } from "../database/db.js";
import { getRun } from "./reportService.js";

// Check the saved history independently so a nice-looking report cannot hide a mismatch.
const sum = (rows, key) => rows.reduce((n, row) => n + row[key], 0);

export function assurance(id) {
  const run = getRun(id);
  const days = all("SELECT * FROM days WHERE run_id=? ORDER BY day", id);
  const products = all("SELECT * FROM products WHERE run_id=?", id);
  const events = all(
    "SELECT * FROM inventory_events WHERE run_id=? ORDER BY day,id",
    id,
  );
  const stocks = all(
    "SELECT * FROM daily_stock WHERE run_id=? ORDER BY day",
    id,
  );
  const transactions = all(
    "SELECT day,COUNT(*) count,COALESCE(SUM(total_cents),0) revenue,COALESCE(SUM(cogs_cents),0) cogs,COALESCE(SUM(units),0) units FROM transactions WHERE run_id=? GROUP BY day",
    id,
  );
  const txItems = all(
    "SELECT ti.*,b.expiry_day,b.quantity batch_quantity FROM transaction_items ti JOIN batches b ON b.id=ti.batch_id WHERE ti.run_id=?",
    id,
  );
  const batches = all("SELECT * FROM batches WHERE run_id=?", id);
  const orders = all(
    "SELECT * FROM orders WHERE run_id=? ORDER BY placed_day",
    id,
  );
  const orderItems = all("SELECT * FROM order_items WHERE run_id=?", id);
  const brainCount = one(
    "SELECT COUNT(*) count FROM brain_events WHERE run_id=?",
    id,
  ).count;
  const customerCount = one(
    "SELECT COUNT(*) count FROM customers WHERE run_id=?",
    id,
  ).count;
  const errors = [];
  const add = (code, detail) => errors.push({ code, detail });
  if (days.length !== 60 || days.some((d, i) => d.day !== i + 1))
    add("history", "Expected 60 consecutive daily records.");
  const balances = new Map(products.map((p) => [p.id, 0]));
  const eventMap = new Map();
  for (const e of events) {
    if (!eventMap.has(e.day)) eventMap.set(e.day, []);
    eventMap.get(e.day).push(e);
  }
  for (const e of eventMap.get(0) || []) {
    if (e.kind === "opening")
      balances.set(e.product_id, balances.get(e.product_id) + e.qty);
  }
  const stockMap = new Map(
    stocks.map((s) => [`${s.day}:${s.product_id}`, s.closing_qty]),
  );
  for (const d of days) {
    for (const e of eventMap.get(d.day) || []) {
      const sign =
        e.kind === "receipt"
          ? 1
          : e.kind === "sale" || e.kind === "expiry"
            ? -1
            : 0;
      if (!sign)
        add("inventory", `Unexpected ${e.kind} movement on Day ${d.day}.`);
      balances.set(
        e.product_id,
        (balances.get(e.product_id) || 0) + sign * e.qty,
      );
      if (balances.get(e.product_id) < 0)
        add("negative_stock", `Day ${d.day}, ${e.product_id} fell below zero.`);
    }
    for (const p of products) {
      if (balances.get(p.id) !== stockMap.get(`${d.day}:${p.id}`))
        add(
          "inventory",
          `Day ${d.day}, ${p.id} stock snapshot does not reconcile.`,
        );
    }
    const tx = transactions.find((t) => t.day === d.day);
    if (
      d.revenue_cents !== (tx?.revenue || 0) ||
      d.cogs_cents !== (tx?.cogs || 0) ||
      d.units_sold !== (tx?.units || 0) ||
      d.transactions !== (tx?.count || 0)
    )
      add("revenue", `Day ${d.day} totals differ from recorded transactions.`);
    const spent = orders
      .filter((o) => o.placed_day === d.day)
      .reduce((n, o) => n + o.cost_cents, 0);
    if (
      spent !== d.replenishment_cents ||
      d.cash_close_cents !== d.cash_open_cents + d.revenue_cents - spent
    )
      add("cash", `Day ${d.day} cash does not reconcile.`);
    if (spent > d.cash_open_cents + d.revenue_cents)
      add("cash_constraint", `Day ${d.day} order exceeded available cash.`);
  }
  for (let i = 1; i < days.length; i++)
    if (days[i].cash_open_cents !== days[i - 1].cash_close_cents)
      add("cash", `Day ${days[i].day} cash opening differs from prior close.`);
  if (
    days[0]?.cash_open_cents !== run.opening_cash_cents ||
    days.at(-1)?.cash_close_cents !== run.closing_cash_cents
  )
    add("cash", "Opening or closing cash differs from the run record.");
  const itemSum = new Map();
  for (const item of txItems) {
    itemSum.set(item.batch_id, (itemSum.get(item.batch_id) || 0) + item.qty);
    if (item.expiry_day !== null && item.day >= item.expiry_day)
      add(
        "expired_sale",
        `Transaction item ${item.id} sold expired batch ${item.batch_id}.`,
      );
    if (itemSum.get(item.batch_id) > item.batch_quantity)
      add("oversell", `Batch ${item.batch_id} sold more than received.`);
  }
  const saleEventUnits = sum(
    events.filter((e) => e.kind === "sale"),
    "qty",
  );
  if (saleEventUnits !== sum(txItems, "qty"))
    add("inventory", "Sale movements differ from transaction items.");
  for (const batch of batches) {
    const debits = events.filter(
      (e) =>
        e.batch_id === batch.id && (e.kind === "sale" || e.kind === "expiry"),
    );
    if (sum(debits, "qty") > batch.quantity)
      add(
        "oversell",
        `Batch ${batch.id} was depleted beyond its received quantity.`,
      );
  }
  for (const o of orders) {
    const lines = orderItems.filter((x) => x.order_id === o.id);
    if (
      o.cost_cents !== lines.reduce((n, x) => n + x.qty * x.unit_cost_cents, 0)
    )
      add("cash", `Order ${o.id} cost differs from its lines.`);
    if (o.arrival_day !== o.placed_day + 1 || o.placed_day >= 60)
      add("orders", `Order ${o.id} violates lead time or horizon.`);
    for (const line of lines) {
      const received = events
        .filter(
          (e) =>
            e.kind === "receipt" &&
            e.ref_id === String(o.id) &&
            e.product_id === line.product_id &&
            e.day === o.arrival_day,
        )
        .reduce((n, e) => n + e.qty, 0);
      if (received !== line.qty)
        add(
          "orders",
          `Order ${o.id}, ${line.product_id} receipt does not reconcile.`,
        );
    }
  }
  if (sum(days, "revenue_cents") !== sum(transactions, "revenue"))
    add("revenue", "60-day revenue differs from transaction totals.");
  if (
    days.at(-1)?.cash_close_cents !==
    run.opening_cash_cents +
      sum(days, "revenue_cents") -
      sum(orders, "cost_cents")
  )
    add("cash", "60-day cash equation fails.");
  if (
    products.reduce((n, p) => n + balances.get(p.id) * p.cost_cents, 0) !==
    days.at(-1)?.inventory_close_cents
  )
    add("inventory", "Closing inventory value differs from stock quantities.");
  const check = (codes) => errors.every((e) => !codes.includes(e.code));
  return {
    run_id: id,
    days_retained: days.length,
    record_counts: {
      customers: customerCount,
      transactions: sum(transactions, "count"),
      transaction_items: txItems.length,
      inventory_events: events.length,
      daily_stock: stocks.length,
      orders: orders.length,
      order_items: orderItems.length,
      brain_events: brainCount,
    },
    checks: [
      {
        name: "History check",
        pass: check(["history"]),
        detail: `${days.length}/60 days were saved`,
      },
      {
        name: "Stock check",
        pass: check([
          "inventory",
          "negative_stock",
          "oversell",
          "expired_sale",
          "orders",
        ]),
        detail:
          "Starting stock + deliveries − sales − expired items = stock left",
      },
      {
        name: "Sales check",
        pass: check(["revenue"]),
        detail: "Completed sales match daily totals and the 60-day total",
      },
      {
        name: "Cash check",
        pass: check(["cash", "cash_constraint"]),
        detail:
          "Starting cash + sales − orders = cash left; orders stay within available cash",
      },
    ],
    equations: {
      opening_stock_units: sum(products, "initial_qty"),
      received_units: sum(
        events.filter((e) => e.kind === "receipt"),
        "qty",
      ),
      sold_units: sum(txItems, "qty"),
      expired_units: sum(
        events.filter((e) => e.kind === "expiry"),
        "qty",
      ),
      closing_stock_units: [...balances.values()].reduce((n, x) => n + x, 0),
      opening_cash_cents: run.opening_cash_cents,
      revenue_cents: sum(days, "revenue_cents"),
      transaction_revenue_cents: sum(transactions, "revenue"),
      daily_revenue_cents: sum(days, "revenue_cents"),
      replenishment_cents: sum(orders, "cost_cents"),
      closing_cash_cents: days.at(-1)?.cash_close_cents || 0,
    },
    integrity_counts: {
      negative_stock: errors.filter((e) => e.code === "negative_stock").length,
      overselling: errors.filter((e) => e.code === "oversell").length,
      expired_sales: errors.filter((e) => e.code === "expired_sale").length,
    },
    exceptions: errors.slice(0, 100),
    exception_count: errors.length,
    overall_pass: errors.length === 0,
  };
}
