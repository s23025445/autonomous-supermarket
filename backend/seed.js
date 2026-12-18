import { one, db, dbPath } from "./database/db.js";
import { createRun } from "./services/simulationService.js";

const existing = one(
  "SELECT id FROM runs WHERE submitted=1 AND status=?",
  "complete",
);
if (existing) console.log(`Submitted Run already present: ${existing.id}`);
else
  console.log(
    `Created Submitted Run: ${createRun({ seed: 20261218, submitted: true })}`,
  );
console.log(`SQLite database: ${dbPath}`);
db.close();
