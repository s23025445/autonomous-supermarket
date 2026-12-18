import { one } from "../database/db.js";
import { createRun } from "../services/simulationService.js";
import {
  dailyReport,
  getRun,
  listRuns,
  overview as getOverview,
} from "../services/reportService.js";
import { assurance as getAssurance } from "../services/assuranceService.js";

// Let Express send any thrown error to the error handler in index.js.
const respond = (handler) => (req, res, next) => {
  try {
    res.json(handler(req));
  } catch (error) {
    next(error);
  }
};

export const list = respond(() => listRuns());
export const submitted = respond(() => {
  const row = one(
    "SELECT id FROM runs WHERE submitted=1 AND status=?",
    "complete",
  );
  return { id: row?.id ?? null };
});
export const create = respond((req) => ({
  id: createRun({ seed: req.body?.seed }),
}));
export const details = respond((req) => getRun(req.params.id));
export const overview = respond((req) => getOverview(req.params.id));
export const assurance = respond((req) => getAssurance(req.params.id));
export const day = respond((req) =>
  dailyReport(req.params.id, Number(req.params.day)),
);
