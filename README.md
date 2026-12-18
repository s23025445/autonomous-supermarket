# Autonomous Supermarket

A local, full-stack simulation of a small autonomous supermarket near Melbourne Town Hall. The React website presents one stored 60-day **Submitted Run**, daily audit views, commercial analysis, and independent inventory, revenue, and cash checks. The Express backend operates the store and stores its history in SQLite.

## Requirements and quick start

- Node.js **24 or newer** and npm 10 or newer. Node 24 provides the built-in `node:sqlite` module used here.
- From the project root, run:

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. Vite serves `frontend/` and proxies `/api` to the Express backend at **http://127.0.0.1:3001**. The root `npm run dev` starts both processes.

For a production-style local run:

```sh
npm run build
npm start
```

Open **http://127.0.0.1:3001**. Express serves the built React frontend. The root commands are important because the default database path is relative to the project root.

No environment variables or external services are required. Optional variables: `PORT` changes the Express port; `DB_PATH` points to another SQLite file. If `PORT` changes during development, also change the Vite proxy target in `frontend/vite.config.js`.

## Submitted Run and inspection

The submitted SQLite database is at **`data/supermarket.sqlite`**. It contains a completed 60-day Submitted Run, **`RUN-20261218040002-41E975`**, created with seed `20261218`. On startup, the website selects this run. The run selector at the top also allows inspection of later exploratory runs.

Website navigation (each page has its own URL, so it can be bookmarked or refreshed):

1. **Business performance** (`/performance`) — 60-day revenue, customers, baskets, categories, products and activity.
2. **Inventory & brain** (`/inventory`) — stockouts, low stock, expiry, slow movers, replenishment and recorded response cases.
3. **Diagnosis** (`/diagnosis`) — three written findings with observation, evidence, diagnosis, implication and recommendation.
4. **Assurance** (`/assurance`) — retained history and PASS/FAIL inventory, revenue and cash reconciliations.
5. **Daily evidence** (`/daily/1` through `/daily/60`) — inspect transactions, batches, stock movements, orders and Store Brain actions.
6. **Model declaration** (`/model`) — frozen assumptions and the opening product catalogue.

Select a daily bar or **Trace evidence** button to follow a report result to a day. The Daily evidence view exposes transaction items and batch IDs. It is the audit path from the commercial report to stored records.
Product links also put the selected product in the daily URL, for example `/daily/10?product=P009`. The browser Back and Forward buttons follow dashboard navigation. Opening `/` redirects to `/performance`.

The **New run** button creates a separate 60-day run with a fresh random seed. It does not change the Submitted Run. If starting from a database with no Submitted Run, run `npm run seed` once. It creates the fixed-seed submitted history; it leaves an existing submitted history intact. Run `npm run verify` to check the 60 daily reports and all assurance checks. A complete simulation normally finishes in a few seconds.

## Architecture and operating model

`backend/config/storeConfig.js` defines 50 products across eight categories and the model rules. The opening inventory purchase cost is below the A$40,000 cap. The separate A$15,000 operating cash is available on Day 1. `backend/services/simulationService.js` generates customer missions, product requests, sales, perishable batches, write-offs, Store Brain decisions, and cash-limited orders. Customer volume varies by weekday/weekend and day, and shopping missions change basket size and category preferences. Product popularity is non-uniform. Day 1 is treated as Monday.

The Submitted Run starts with **A$4,786.50 of opening stock**. This is a deliberately lean allocation under the maximum budget. It reduces opening stock exposure but depends heavily on next-day replenishment and can create availability problems. The unused portion of the A$40,000 inventory budget does not become operating cash.

At the start of a day, yesterday's order arrives and expired batches are removed. Customers shop using the oldest available batches first. At close, the brain evaluates recent sales, low stock, sold-out items, near-expiry batches and slow movers. It orders toward a target stock cover subject to cash and shelf life. Orders are paid when placed and arrive before the next day's customers. No order is placed after Day 60. Sold-out requests are recorded as missed demand and never counted as sales.

`backend/database/db.js` owns SQLite schema and storage. Every run stores its configuration snapshot. The website exposes **no edit or delete routes** for completed history. A model change requires a new run. Transactions, transaction items, dated stock batches, inventory events, customer attempts, missed requests, orders, brain decisions, daily totals and daily product stock are stored separately. `backend/services/reportService.js` derives 60-day and daily views, and `backend/services/assuranceService.js` checks the saved records independently. `backend/routes/` maps URLs to `backend/controllers/`, which call those services. In the frontend, `App.jsx` manages the selected run and page; `pages/` holds each report screen; `components/` holds reusable UI; `api/` contains the fetch helper; and `utils/` contains labels and number formatting.

The assurance view checks 60 consecutive days; opening + receipts − sales − expiry = closing stock by product and day; negative stock, batch overselling and expired sales; daily transaction totals and 60-day revenue; opening cash + sales − orders = closing cash; order cost and one-day receipt timing. Business outcomes such as write-offs and stockouts are not treated as integrity failures.

For code checks, run `npm run lint`, `npm run format:check`, `npm run build`, and `npm run verify`. Use `npm run format` after editing JavaScript, JSX, or CSS.

## AI collaboration and limitations

OpenAI Codex assisted with the initial catalogue, simulation design, implementation, interface, debugging and documentation. Generated output was checked against the assignment constraints and revised: the catalogue and opening quantities were checked against the A$40,000 limit; and independent batch, revenue and cash checks were added after inspecting the generated 60-day result. I reviewed the code, the config assumptions, figures and explanations and explain them in the handover video.

## Notes

This is an educational pre-operational model, not a prediction. Prices, demand weights, customer volume and replenishment thresholds are assumptions. The simulation excludes rent, fit-out, refrigeration, utilities, insurance, autonomous hardware, supplier labour and corporate overhead. Reported gross profit is merchandise gross profit, not net profit. Real store data would be needed to calibrate and validate the model.
