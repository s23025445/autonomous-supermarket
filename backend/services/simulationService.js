import { randomUUID } from "node:crypto";
import { db } from "../database/db.js";
import { catalogue, model } from "../config/storeConfig.js";
import { rng, pickWeighted, scalar } from "./simulationHelpers.js";
import { prepareStatements } from "./simulationStatements.js";

export function createRun({
  seed = Math.floor(Math.random() * 2147483647),
  submitted = false,
} = {}) {
  seed = Number(seed);
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2147483647)
    throw new Error("Seed must be an integer from 1 to 2147483647");
  const random = rng(seed);
  const runId = `RUN-${new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(0, 14)}-${randomUUID().slice(0, 6).toUpperCase()}`;
  const openingStockCents = catalogue.reduce(
    (n, p) => n + p.costCents * p.initialQty,
    0,
  );
  if (openingStockCents > model.openingInventoryBudgetCents)
    throw new Error("Opening inventory exceeds A$40,000");

  const insert = prepareStatements();
  // Stock lives in batches so each delivery keeps its own expiry date.
  const batches = new Map(catalogue.map((p) => [p.id, []]));
  const salesHistory = new Map(catalogue.map((p) => [p.id, []]));
  const dueOrders = new Map();
  const stockOf = (p) => batches.get(p.id).reduce((n, b) => n + b.remaining, 0);
  const brain = (day, p, condition, action, detail, outcome) =>
    insert.brain.run(
      runId,
      day,
      p?.id ?? null,
      condition,
      action,
      detail,
      outcome,
    );
  let cash = model.openingCashCents;

  // Either the full 60-day run is saved, or none of it is.
  db.exec("BEGIN IMMEDIATE");
  try {
    if (submitted) insert.unsetSubmitted.run();
    insert.run.run(
      runId,
      new Date().toISOString(),
      "running",
      submitted ? 1 : 0,
      seed,
      JSON.stringify({ model, catalogue }),
      openingStockCents,
      cash,
      null,
    );
    for (const p of catalogue) {
      insert.product.run(
        runId,
        p.id,
        p.name,
        p.category,
        p.costCents,
        p.priceCents,
        p.initialQty,
        p.perishable ? 1 : 0,
        p.shelfLifeDays,
        p.weight,
      );
      const expiryDay = p.perishable ? 1 + p.shelfLifeDays : null;
      const batchId = Number(
        insert.batch.run(runId, p.id, 1, expiryDay, p.initialQty, "opening")
          .lastInsertRowid,
      );
      batches
        .get(p.id)
        .push({ id: batchId, remaining: p.initialQty, expiryDay });
      insert.event.run(
        runId,
        0,
        p.id,
        batchId,
        "opening",
        p.initialQty,
        p.costCents,
        null,
      );
    }

    // Repeat the same opening, shopping, and closing steps for each day.
    for (let day = 1; day <= model.days; day++) {
      const weekend = (day - 1) % 7 >= 5;
      const dayType = weekend ? "Weekend" : "Weekday";
      const cashOpen = cash;
      let writeoffUnits = 0,
        writeoffCents = 0,
        revenue = 0,
        cogs = 0,
        unitsSold = 0,
        missedUnits = 0,
        transactionCount = 0;

      // Yesterday's order arrives before anyone shops today.
      for (const order of dueOrders.get(day) || []) {
        for (const line of order.lines) {
          const p = catalogue.find((x) => x.id === line.productId);
          const expiryDay = p.perishable ? day + p.shelfLifeDays : null;
          const batchId = Number(
            insert.batch.run(
              runId,
              p.id,
              day,
              expiryDay,
              line.qty,
              `order:${order.id}`,
            ).lastInsertRowid,
          );
          batches
            .get(p.id)
            .push({ id: batchId, remaining: line.qty, expiryDay });
          insert.event.run(
            runId,
            day,
            p.id,
            batchId,
            "receipt",
            line.qty,
            p.costCents,
            String(order.id),
          );
        }
      }
      for (const p of catalogue) {
        for (const b of batches.get(p.id)) {
          if (b.remaining > 0 && b.expiryDay !== null && b.expiryDay <= day) {
            insert.event.run(
              runId,
              day,
              p.id,
              b.id,
              "expiry",
              b.remaining,
              p.costCents,
              null,
            );
            writeoffUnits += b.remaining;
            writeoffCents += b.remaining * p.costCents;
            brain(
              day,
              p,
              "expiry",
              "Remove expired stock",
              `${b.remaining} units from batch ${b.id} reached shelf life.`,
              `${b.remaining} units written off at A$${scalar((b.remaining * p.costCents) / 100).toFixed(2)} cost.`,
            );
            b.remaining = 0;
          }
        }
      }

      // Demand varies by day, mission, and product popularity.
      const base = weekend
        ? model.customers.weekendMean
        : model.customers.weekdayMean;
      const customerCount = Math.max(
        1,
        Math.round(
          base *
            (1 + (random() * 2 - 1) * model.customers.dailyVariation) *
            (1 + (day - 1) * model.customers.dayGrowthPerDay),
        ),
      );
      const todaySales = new Map(catalogue.map((p) => [p.id, 0]));
      for (let c = 0; c < customerCount; c++) {
        const mission = pickWeighted(
          model.customers.missions,
          (m) => (weekend ? m.weightWeekend : m.weightWeekday),
          random,
        );
        const period = pickWeighted(
          ["Morning", "Midday", "Evening"],
          (x) => {
            if (mission.name === "Commute")
              return x === "Morning" ? 5 : x === "Evening" ? 3 : 1;
            if (mission.name === "Lunch") return x === "Midday" ? 6 : 1;
            return x === "Evening" ? 3 : 2;
          },
          random,
        );
        const requested =
          mission.basketMin +
          Math.floor(random() * (mission.basketMax - mission.basketMin + 1));
        const allocations = [];
        const missed = [];
        for (let slot = 0; slot < requested; slot++) {
          const p = pickWeighted(
            catalogue,
            (x) => x.weight * (mission.categories[x.category] || 0.35),
            random,
          );
          const b = batches
            .get(p.id)
            .find(
              (x) =>
                x.remaining > 0 && (x.expiryDay === null || x.expiryDay > day),
            );
          if (!b) {
            missed.push(p);
            missedUnits++;
            continue;
          }
          b.remaining--;
          allocations.push({ p, b });
          todaySales.set(p.id, todaySales.get(p.id) + 1);
        }
        const customerId = Number(
          insert.customer.run(
            runId,
            day,
            mission.name,
            period,
            requested,
            missed.length,
            allocations.length,
          ).lastInsertRowid,
        );
        for (const p of missed)
          insert.missed.run(runId, day, customerId, p.id, 1, "sold out");
        if (allocations.length) {
          const total = allocations.reduce((n, a) => n + a.p.priceCents, 0);
          const cost = allocations.reduce((n, a) => n + a.p.costCents, 0);
          const txId = Number(
            insert.transaction.run(
              runId,
              day,
              customerId,
              mission.name,
              period,
              allocations.length,
              total,
              cost,
            ).lastInsertRowid,
          );
          for (const { p, b } of allocations) {
            insert.item.run(
              txId,
              runId,
              day,
              p.id,
              b.id,
              1,
              p.priceCents,
              p.costCents,
            );
            insert.event.run(
              runId,
              day,
              p.id,
              b.id,
              "sale",
              1,
              p.costCents,
              String(txId),
            );
          }
          transactionCount++;
          unitsSold += allocations.length;
          revenue += total;
          cogs += cost;
        }
      }
      // Only completed sales bring in cash. Missed requests stay in the history.
      cash += revenue;
      for (const p of catalogue)
        salesHistory.get(p.id).push(todaySales.get(p.id));

      // At close, the Store Brain checks each product and chooses order candidates.
      const candidates = [];
      for (const p of catalogue) {
        const qty = stockOf(p);
        const recent = salesHistory
          .get(p.id)
          .slice(-model.brain.demandWindowDays);
        const sold7 = recent.reduce((a, b) => a + b, 0);
        const dailyRate = Math.max(0.4, sold7 / recent.length);
        const lowLevel = Math.max(
          2,
          Math.ceil(dailyRate * model.brain.lowStockDays),
        );
        const coverDays = qty / dailyRate;
        const nearExpiry = batches
          .get(p.id)
          .reduce(
            (n, b) =>
              n +
              (b.remaining > 0 &&
              b.expiryDay !== null &&
              b.expiryDay - day <= model.brain.expiryWarningDays
                ? b.remaining
                : 0),
            0,
          );
        if (nearExpiry)
          brain(
            day,
            p,
            "expiry_warning",
            "Monitor ageing stock",
            `${nearExpiry} units expire within ${model.brain.expiryWarningDays} days.`,
            "Prioritised oldest batches for sale; no automatic discount in this model.",
          );
        if (qty === 0)
          brain(
            day,
            p,
            "sold_out",
            "Prioritise replenishment",
            `No units available at close; ${sold7} sold in the recent ${recent.length} days.`,
            day === 60
              ? "Closing alert; no Day 61 order."
              : "Included in the replenishment review.",
          );
        else if (qty <= lowLevel)
          brain(
            day,
            p,
            "low_stock",
            "Review replenishment",
            `${qty} units remain versus ${lowLevel} unit alert level.`,
            day === 60
              ? "Closing alert; no Day 61 order."
              : "Included in the replenishment review.",
          );
        const slow =
          qty > 0 &&
          coverDays >= model.brain.slowMovingCoverDays &&
          sold7 <= model.brain.slowMovingMaxSales7d &&
          recent.length >= 7;
        if (slow)
          brain(
            day,
            p,
            "slow_moving",
            "Hold replenishment",
            `${qty} units remain; ${sold7} sold in 7 days, at least ${Math.floor(coverDays)} days of cover.`,
            "No order placed for slow-moving stock.",
          );
        if (day === 60 || slow || qty > lowLevel) continue;
        const targetDays = p.perishable
          ? Math.min(
              model.brain.targetCoverDays,
              Math.max(1, p.shelfLifeDays - 1),
            )
          : model.brain.targetCoverDays;
        const target = Math.max(
          lowLevel + 1,
          Math.ceil(dailyRate * targetDays),
        );
        const orderQty = Math.max(0, target - qty);
        if (orderQty)
          candidates.push({
            p,
            qty: orderQty,
            severity: qty === 0 ? 0 : 1,
            dailyRate,
          });
      }

      // Order only what today's available cash can pay for.
      let orderSpend = 0;
      if (candidates.length && day < 60) {
        candidates.sort(
          (a, b) => a.severity - b.severity || b.dailyRate - a.dailyRate,
        );
        const lines = [];
        for (const candidate of candidates) {
          const { p, qty } = candidate;
          const affordable = Math.floor((cash - orderSpend) / p.costCents);
          const ordered = Math.max(0, Math.min(qty, affordable));
          if (ordered) {
            lines.push({ productId: p.id, qty: ordered });
            orderSpend += ordered * p.costCents;
          }
          brain(
            day,
            p,
            ordered < qty ? "cash_constraint" : "replenishment",
            ordered ? "Place next-day order" : "Defer order",
            `Requested ${qty} units; ${ordered} affordable and ordered at A$${scalar(p.costCents / 100).toFixed(2)} unit cost.`,
            ordered
              ? `${ordered} units due before Day ${day + 1} customers.`
              : "No units ordered; cash insufficient.",
          );
        }
        if (lines.length) {
          const orderId = Number(
            insert.order.run(runId, day, day + 1, orderSpend).lastInsertRowid,
          );
          for (const line of lines) {
            const p = catalogue.find((x) => x.id === line.productId);
            insert.orderItem.run(orderId, runId, p.id, line.qty, p.costCents);
          }
          dueOrders.set(day + 1, [{ id: orderId, lines }]);
          cash -= orderSpend;
        }
      }
      // Save the day's totals and a closing stock snapshot for every product.
      const inventoryValue = catalogue.reduce(
        (n, p) => n + stockOf(p) * p.costCents,
        0,
      );
      insert.day.run(
        runId,
        day,
        dayType,
        customerCount,
        transactionCount,
        unitsSold,
        missedUnits,
        revenue,
        cogs,
        writeoffUnits,
        writeoffCents,
        orderSpend,
        cashOpen,
        cash,
        inventoryValue,
      );
      for (const p of catalogue) insert.stock.run(runId, day, p.id, stockOf(p));
    }
    insert.finish.run("complete", cash, runId);
    db.exec("COMMIT");
    return runId;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
