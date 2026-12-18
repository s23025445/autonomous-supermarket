import { Router } from "express";
import * as runController from "../controllers/runController.js";

const router = Router();

// Routes say which URL does what. The controller handles the actual request.
router.get("/health", (_req, res) => res.json({ ok: true }));
router.get("/runs", runController.list);
router.get("/submitted", runController.submitted);
router.post("/runs", runController.create);
router.get("/runs/:id", runController.details);
router.get("/runs/:id/overview", runController.overview);
router.get("/runs/:id/assurance", runController.assurance);
router.get("/runs/:id/days/:day", runController.day);

export default router;
