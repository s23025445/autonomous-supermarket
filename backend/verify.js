import assert from "node:assert/strict";
import { one, db } from "./database/db.js";
import { dailyReport, overview } from "./services/reportService.js";
import { assurance } from "./services/assuranceService.js";

const submitted = one(
  "SELECT id FROM runs WHERE submitted=1 AND status='complete'",
);
assert(submitted, "A completed Submitted Run must exist. Run npm run seed.");
assert.equal(
  one("PRAGMA integrity_check").integrity_check,
  "ok",
  "SQLite integrity check failed",
);
const report = overview(submitted.id);
const audit = assurance(submitted.id);
assert.equal(report.days.length, 60, "Submitted Run must retain 60 days");
assert.equal(
  report.products.length,
  50,
  "Submitted catalogue should retain 50 products",
);
assert(
  report.run.opening_stock_cents <=
    report.run.config.model.openingInventoryBudgetCents,
  "Opening budget exceeded",
);
assert.equal(
  report.run.opening_cash_cents,
  1500000,
  "Opening cash differs from client condition",
);
assert(
  audit.overall_pass,
  `Assurance exceptions: ${JSON.stringify(audit.exceptions.slice(0, 5))}`,
);
for (let day = 1; day <= 60; day++) {
  const daily = dailyReport(submitted.id, day);
  assert.equal(
    daily.transactions.reduce((n, tx) => n + tx.total_cents, 0),
    daily.record.revenue_cents,
    `Day ${day} revenue`,
  );
  assert.equal(
    daily.products.length,
    report.products.length,
    `Day ${day} stock snapshots`,
  );
}
console.log(
  `PASS ${submitted.id}: 60 daily reports, ${report.products.length} products, all assurance checks.`,
);
db.close();
