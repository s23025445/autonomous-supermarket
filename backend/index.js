import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { db } from "./database/db.js";
import runRoutes from "./routes/runRoutes.js";

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use("/api", runRoutes);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API route not found" }),
);

// Express serves the built Vite site when the app runs with npm start.
const dist = resolve("frontend/dist");
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get("/{*path}", (_req, res) => res.sendFile(resolve(dist, "index.html")));
}
app.use((error, _req, res, _next) => {
  console.error(error);
  res
    .status(error.status || 500)
    .json({ error: error.status ? error.message : "Server error" });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, "127.0.0.1", () =>
  console.log(`Express backend ready at http://127.0.0.1:${port}`),
);
process.on("SIGINT", () => {
  db.close();
  process.exit(0);
});
