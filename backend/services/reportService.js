import { all, one } from "../database/db.js";

// Reports are calculated from saved events, sales, and daily records.
const sum = (rows, key) => rows.reduce((n, row) => n + row[key], 0);
const by = (rows, key) => new Map(rows.map((row) => [row[key], row]));
const dollars = (cents) =>
  (cents / 100).toLocaleString("en-AU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function getRun(id) {
  const run = one("SELECT * FROM runs WHERE id=?", id);
  if (!run) {
    const error = new Error("Run not found");
    error.status = 404;
    throw error;
  }
  return { ...run, config: JSON.parse(run.config_json) };
}

export function listRuns() {
  return all(`SELECT id,created_at,status,submitted,seed,opening_stock_cents,opening_cash_cents,closing_cash_cents
    FROM runs ORDER BY created_at DESC`);
}

function productStats(id) {
  const products = all(
    "SELECT * FROM products WHERE run_id=? ORDER BY category,name",
    id,
  );
  const sold = by(
    all(
      `SELECT product_id,SUM(qty) units_sold,SUM(qty*unit_price_cents) revenue_cents,
    SUM(qty*unit_cost_cents) cogs_cents FROM transaction_items WHERE run_id=? GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const expired = by(
    all(
      `SELECT product_id,SUM(qty) writeoff_units,SUM(qty*unit_cost_cents) writeoff_cents
    FROM inventory_events WHERE run_id=? AND kind='expiry' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const received = by(
    all(
      `SELECT product_id,SUM(qty) received_qty FROM inventory_events
    WHERE run_id=? AND kind='receipt' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const stock = by(
    all(
      "SELECT product_id,closing_qty FROM daily_stock WHERE run_id=? AND day=60",
      id,
    ),
    "product_id",
  );
  const missed = by(
    all(
      `SELECT product_id,SUM(qty) missed_units FROM missed_requests WHERE run_id=? GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const alerts = all(
    `SELECT product_id,condition,COUNT(*) count FROM brain_events WHERE run_id=?
    AND condition IN ('slow_moving','sold_out','low_stock') GROUP BY product_id,condition`,
    id,
  );
  const saleDays = all(
    `SELECT product_id,day,SUM(qty) units FROM transaction_items WHERE run_id=?
    GROUP BY product_id,day ORDER BY product_id,units DESC,day`,
    id,
  );
  const traceDays = new Map();
  for (const row of saleDays)
    if (!traceDays.has(row.product_id)) traceDays.set(row.product_id, row.day);
  const expiryDays = by(
    all(
      `SELECT product_id,MIN(day) day FROM inventory_events WHERE run_id=? AND kind='expiry' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const missedDays = by(
    all(
      `SELECT product_id,MIN(day) day FROM missed_requests WHERE run_id=? GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const stockoutDays = by(
    all(
      `SELECT product_id,MIN(day) day FROM brain_events WHERE run_id=? AND condition='sold_out' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const slowDays = by(
    all(
      `SELECT product_id,MIN(day) day FROM brain_events WHERE run_id=? AND condition='slow_moving' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const receiptDays = by(
    all(
      `SELECT product_id,MIN(day) day FROM inventory_events WHERE run_id=? AND kind='receipt' GROUP BY product_id`,
      id,
    ),
    "product_id",
  );
  const alertCount = (productId, condition) =>
    alerts.find((a) => a.product_id === productId && a.condition === condition)
      ?.count || 0;
  return products.map((p) => ({
    ...p,
    units_sold: sold.get(p.id)?.units_sold || 0,
    revenue_cents: sold.get(p.id)?.revenue_cents || 0,
    cogs_cents: sold.get(p.id)?.cogs_cents || 0,
    gross_profit_cents:
      (sold.get(p.id)?.revenue_cents || 0) - (sold.get(p.id)?.cogs_cents || 0),
    writeoff_units: expired.get(p.id)?.writeoff_units || 0,
    writeoff_cents: expired.get(p.id)?.writeoff_cents || 0,
    received_qty: received.get(p.id)?.received_qty || 0,
    closing_qty: stock.get(p.id)?.closing_qty || 0,
    closing_value_cents: (stock.get(p.id)?.closing_qty || 0) * p.cost_cents,
    missed_units: missed.get(p.id)?.missed_units || 0,
    trace_day: traceDays.get(p.id) || 1,
    expiry_trace_day: expiryDays.get(p.id)?.day || null,
    missed_trace_day: missedDays.get(p.id)?.day || null,
    stockout_trace_day: stockoutDays.get(p.id)?.day || null,
    slow_trace_day: slowDays.get(p.id)?.day || null,
    receipt_trace_day: receiptDays.get(p.id)?.day || null,
    slow_alerts: alertCount(p.id, "slow_moving"),
    stockout_alerts: alertCount(p.id, "sold_out"),
    low_stock_alerts: alertCount(p.id, "low_stock"),
  }));
}

export function overview(id) {
  const run = getRun(id);
  const days = all("SELECT * FROM days WHERE run_id=? ORDER BY day", id);
  const products = productStats(id);
  const groups = new Map();
  for (const p of products) {
    if (!groups.has(p.category))
      groups.set(p.category, {
        category: p.category,
        units_sold: 0,
        revenue_cents: 0,
        cogs_cents: 0,
        gross_profit_cents: 0,
        writeoff_units: 0,
        writeoff_cents: 0,
        closing_value_cents: 0,
        missed_units: 0,
      });
    const g = groups.get(p.category);
    for (const key of [
      "units_sold",
      "revenue_cents",
      "cogs_cents",
      "gross_profit_cents",
      "writeoff_units",
      "writeoff_cents",
      "closing_value_cents",
      "missed_units",
    ])
      g[key] += p[key];
  }
  const categories = [...groups.values()].sort(
    (a, b) => b.revenue_cents - a.revenue_cents,
  );
  const brainCounts = all(
    `SELECT condition,COUNT(*) count FROM brain_events WHERE run_id=? GROUP BY condition`,
    id,
  );
  const order = one(
    `SELECT COALESCE(SUM(cost_cents),0) spend_cents,COUNT(*) orders FROM orders WHERE run_id=?`,
    id,
  );
  const orderItems = one(
    `SELECT COALESCE(SUM(qty),0) units FROM order_items WHERE run_id=?`,
    id,
  );
  const missions = all(
    `SELECT mission,COUNT(*) customers,SUM(purchased_units) purchased_units,SUM(missed_units) missed_units
    FROM customers WHERE run_id=? GROUP BY mission ORDER BY customers DESC`,
    id,
  );
  const periods = all(
    `SELECT period,COUNT(*) customers FROM customers WHERE run_id=? GROUP BY period ORDER BY customers DESC`,
    id,
  );
  const dayTypes = all(
    `SELECT day_type,COUNT(*) days,SUM(customers) customers,SUM(transactions) transactions,
    SUM(units_sold) units_sold,SUM(revenue_cents) revenue_cents FROM days WHERE run_id=? GROUP BY day_type`,
    id,
  );
  const totals = {
    customers: sum(days, "customers"),
    transactions: sum(days, "transactions"),
    units_sold: sum(days, "units_sold"),
    missed_units: sum(days, "missed_units"),
    revenue_cents: sum(days, "revenue_cents"),
    cogs_cents: sum(days, "cogs_cents"),
    gross_profit_cents: sum(days, "revenue_cents") - sum(days, "cogs_cents"),
    writeoff_units: sum(days, "writeoff_units"),
    writeoff_cents: sum(days, "writeoff_cents"),
    replenishment_cents: sum(days, "replenishment_cents"),
    replenishment_units: orderItems.units,
    closing_cash_cents: days.at(-1)?.cash_close_cents ?? run.opening_cash_cents,
    closing_inventory_cents:
      days.at(-1)?.inventory_close_cents ?? run.opening_stock_cents,
    avg_customers_per_day: days.length
      ? sum(days, "customers") / days.length
      : 0,
    avg_basket_size: sum(days, "transactions")
      ? sum(days, "units_sold") / sum(days, "transactions")
      : 0,
    avg_transaction_cents: sum(days, "transactions")
      ? sum(days, "revenue_cents") / sum(days, "transactions")
      : 0,
    gross_margin_pct: sum(days, "revenue_cents")
      ? (100 * (sum(days, "revenue_cents") - sum(days, "cogs_cents"))) /
        sum(days, "revenue_cents")
      : 0,
  };
  const stockouts =
    brainCounts.find((x) => x.condition === "sold_out")?.count || 0;
  const lowStock =
    brainCounts.find((x) => x.condition === "low_stock")?.count || 0;
  const slow =
    brainCounts.find((x) => x.condition === "slow_moving")?.count || 0;
  const cashConstraints =
    brainCounts.find((x) => x.condition === "cash_constraint")?.count || 0;
  const peakWriteoff = [...products].sort(
    (a, b) => b.writeoff_cents - a.writeoff_cents,
  )[0];
  const peakMiss = [...products].sort(
    (a, b) => b.missed_units - a.missed_units,
  )[0];
  const firstProblemDay = (condition, productId) =>
    one(
      `SELECT day FROM brain_events WHERE run_id=? AND condition=? AND product_id=? ORDER BY day LIMIT 1`,
      id,
      condition,
      productId,
    )?.day;
  const findings = [
    {
      title: "Sales and profit",
      observation: `Customers bought ${totals.units_sold.toLocaleString()} items in ${totals.transactions.toLocaleString()} sales.`,
      evidence: `Sales totalled A$${dollars(totals.revenue_cents)}. After the cost of those items, gross profit was A$${dollars(totals.gross_profit_cents)} (${totals.gross_margin_pct.toFixed(1)}% of sales).`,
      diagnosis:
        "In this simulation, the store sold enough at these prices to make a profit on the products it sold.",
      implication:
        "The store could still lose money after rent, electricity, equipment and other running costs. Those costs are not in this model.",
      recommendation:
        "Test the store on a small scale. Check real customer numbers, what people buy and the full running costs before deciding whether to open it.",
      day:
        [...days].sort((a, b) => b.revenue_cents - a.revenue_cents)[0]?.day ||
        1,
    },
    {
      title: "Expired stock",
      observation: `${totals.writeoff_units.toLocaleString()} items expired before they could be sold.`,
      evidence: totals.writeoff_units
        ? `Expired stock cost A$${dollars(totals.writeoff_cents)}. ${peakWriteoff.name} had the most waste, costing A$${dollars(peakWriteoff.writeoff_cents)}.`
        : "No stock expired in this run.",
      diagnosis: totals.writeoff_units
        ? "Some fresh products stayed on the shelf longer than their shelf life. The store may have started with or ordered too many."
        : "The store sold its fresh products before they expired in this run.",
      implication: totals.writeoff_units
        ? "The store paid for these items but could not sell them, which reduces its overall result."
        : "A real store could still have waste, even though this run did not.",
      recommendation: totals.writeoff_units
        ? "Start with fewer units of the products that expire most often, or order smaller amounts. Check their shelf lives and waste in a small real-world test."
        : "Keep tracking expiry in a real-world test before deciding how much fresh stock to buy.",
      day: firstProblemDay("expiry", peakWriteoff?.id) || 1,
      product_id: peakWriteoff?.id,
    },
    {
      title: "Products running out",
      observation: `The Store Brain recorded ${stockouts} sold-out warnings and ${lowStock} low-stock warnings.`,
      evidence: `${totals.missed_units.toLocaleString()} items customers wanted were unavailable. ${peakMiss?.name || "No product"} had ${peakMiss?.missed_units || 0} missed requests. The Brain placed ${order.orders} orders costing A$${dollars(order.spend_cents)}.`,
      diagnosis: stockouts
        ? "The store did not always have enough stock to last until the next delivery arrived."
        : "The store had enough stock to avoid sold-out warnings in this run.",
      implication: stockouts
        ? "Customers may leave without buying what they wanted. These missed items are not counted as sales."
        : "One good simulation does not guarantee products will always be available in a real store.",
      recommendation: stockouts
        ? "Order often-requested products a little earlier, then check whether the extra stock causes more waste or uses too much cash."
        : "Keep checking the most requested products in a real-world test, and change orders if they start running out.",
      day:
        firstProblemDay("sold_out", peakMiss?.id) ||
        firstProblemDay("low_stock", peakMiss?.id) ||
        1,
      product_id: peakMiss?.id,
    },
  ];
  return {
    run,
    days,
    totals,
    categories,
    products,
    brainCounts,
    orders: order,
    missions,
    periods,
    dayTypes,
    findings,
    operations: { stockouts, lowStock, slow, cashConstraints },
  };
}

export function dailyReport(id, day) {
  const run = getRun(id);
  const record = one("SELECT * FROM days WHERE run_id=? AND day=?", id, day);
  if (!record) {
    const error = new Error("Day not found");
    error.status = 404;
    throw error;
  }
  const transactions = all(
    "SELECT * FROM transactions WHERE run_id=? AND day=? ORDER BY id",
    id,
    day,
  );
  const items = all(
    `SELECT ti.*,p.name,p.category,b.received_day,b.expiry_day FROM transaction_items ti
    JOIN products p ON p.run_id=ti.run_id AND p.id=ti.product_id JOIN batches b ON b.id=ti.batch_id
    WHERE ti.run_id=? AND ti.day=? ORDER BY ti.transaction_id,ti.id`,
    id,
    day,
  );
  const itemMap = new Map();
  for (const item of items) {
    if (!itemMap.has(item.transaction_id)) itemMap.set(item.transaction_id, []);
    itemMap.get(item.transaction_id).push(item);
  }
  const products = all(
    `SELECT ds.product_id,p.name,p.category,p.cost_cents,p.price_cents,ds.closing_qty,
    COALESCE(s.sold,0) sold,COALESCE(m.missed,0) missed,COALESCE(e.expired,0) expired,
    COALESCE(r.received,0) received
    FROM daily_stock ds JOIN products p ON p.run_id=ds.run_id AND p.id=ds.product_id
    LEFT JOIN (SELECT product_id,SUM(qty) sold FROM inventory_events WHERE run_id=? AND day=? AND kind='sale' GROUP BY product_id) s ON s.product_id=ds.product_id
    LEFT JOIN (SELECT product_id,SUM(qty) missed FROM missed_requests WHERE run_id=? AND day=? GROUP BY product_id) m ON m.product_id=ds.product_id
    LEFT JOIN (SELECT product_id,SUM(qty) expired FROM inventory_events WHERE run_id=? AND day=? AND kind='expiry' GROUP BY product_id) e ON e.product_id=ds.product_id
    LEFT JOIN (SELECT product_id,SUM(qty) received FROM inventory_events WHERE run_id=? AND day=? AND kind='receipt' GROUP BY product_id) r ON r.product_id=ds.product_id
    WHERE ds.run_id=? AND ds.day=? ORDER BY p.category,p.name`,
    id,
    day,
    id,
    day,
    id,
    day,
    id,
    day,
    id,
    day,
  );
  const brain = all(
    `SELECT be.*,p.name FROM brain_events be LEFT JOIN products p ON p.run_id=be.run_id AND p.id=be.product_id
    WHERE be.run_id=? AND be.day=? ORDER BY be.id`,
    id,
    day,
  );
  const orders = all(
    "SELECT * FROM orders WHERE run_id=? AND placed_day=? ORDER BY id",
    id,
    day,
  );
  const orderItems = all(
    `SELECT oi.*,p.name FROM order_items oi JOIN products p ON p.run_id=oi.run_id AND p.id=oi.product_id
    WHERE oi.run_id=? AND oi.order_id IN (SELECT id FROM orders WHERE run_id=? AND placed_day=?)`,
    id,
    id,
    day,
  );
  const movements = all(
    `SELECT ie.*,p.name,b.received_day,b.expiry_day FROM inventory_events ie
    JOIN products p ON p.run_id=ie.run_id AND p.id=ie.product_id JOIN batches b ON b.id=ie.batch_id
    WHERE ie.run_id=? AND ie.day=? ORDER BY ie.id`,
    id,
    day,
  );
  const missions = all(
    `SELECT mission,COUNT(*) customers,SUM(purchased_units) purchased_units,SUM(missed_units) missed_units
    FROM customers WHERE run_id=? AND day=? GROUP BY mission`,
    id,
    day,
  );
  return {
    run: { id: run.id, submitted: run.submitted },
    record,
    transactions: transactions.map((tx) => ({
      ...tx,
      items: itemMap.get(tx.id) || [],
    })),
    products,
    brain,
    orders: orders.map((o) => ({
      ...o,
      items: orderItems.filter((i) => i.order_id === o.id),
    })),
    movements,
    missions,
  };
}
