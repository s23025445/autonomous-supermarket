import { money, num } from "../utils/format.js";
import { labels } from "../utils/labels.js";
import { Stat, Panel, Table, Intro } from "../components/UI.jsx";
import BrainResultTable from "../components/BrainResultTable.jsx";

const actionLabels = {
  "Remove expired stock": "Remove expired items",
  "Monitor ageing stock": "Watch items expiring soon",
  "Prioritise replenishment": "Give this product priority",
  "Review replenishment": "Check whether to order more",
  "Hold replenishment": "Do not order more yet",
  "Place next-day order": "Order for tomorrow",
  "Defer order": "Wait before ordering",
};
const movementLabels = {
  receipt: "Delivered",
  sale: "Sold",
  expiry: "Expired",
};
const brainSummaries = {
  expiry: "Expired items were removed before customers shopped.",
  expiry_warning: "Some items will expire soon. Older stock is sold first.",
  sold_out: "No items were left at the end of the day.",
  low_stock: "Only a small amount of this product was left.",
  slow_moving: "This product is selling slowly, so no more was ordered.",
  replenishment: "The Brain ordered more stock for tomorrow.",
  cash_constraint:
    "The Brain could not order everything because cash was limited.",
};

export default function DailyPage({ report, data, day, setDay, focus }) {
  if (!data) return <div className="loading">Loading Day {day}…</div>;
  // A report link can focus one product in today's saved stock and events.
  const d = data.record,
    selected = focus && data.products.find((p) => p.product_id === focus);
  return (
    <div className="content">
      <div className="daily-intro">
        <Intro
          eyebrow={`DAILY AUDIT VIEW / ${report.run.id}`}
          title={`Day ${day} report`}
          subtitle={`${d.day_type} · saved day ${day} of 60`}
        />
        <div className="day-picker">
          <button disabled={day === 1} onClick={() => setDay(day - 1)}>
            ←
          </button>
          <select
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
            aria-label="Select simulated day"
          >
            {Array.from({ length: 60 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Day {i + 1}
              </option>
            ))}
          </select>
          <button disabled={day === 60} onClick={() => setDay(day + 1)}>
            →
          </button>
        </div>
      </div>
      <div className="stats">
        <Stat
          label="Customers"
          value={num(d.customers)}
          note={`${num(d.transactions)} completed sales`}
        />
        <Stat
          label="Sales revenue"
          value={money(d.revenue_cents)}
          note={`${num(d.units_sold)} items sold`}
        />
        <Stat
          label="Expired stock cost"
          value={money(d.writeoff_cents)}
          note={`${num(d.writeoff_units)} items expired`}
        />
        <Stat
          label="Closing cash"
          value={money(d.cash_close_cents)}
          note={`${money(d.replenishment_cents)} spent on orders`}
        />
      </div>
      {selected && (
        <div className="focus">
          <b>{selected.name}</b>
          <span>
            Delivered {num(selected.received)} · Sold {num(selected.sold)} ·
            Expired {num(selected.expired)} · Missed requests{" "}
            {num(selected.missed)} · Stock left {num(selected.closing_qty)}
          </span>
        </div>
      )}
      <div className="grid two">
        <Panel
          title="Cash and stock for this day"
          subtitle="How the day's sales and orders changed the store."
        >
          {[
            ["Cash at start of day", money(d.cash_open_cents)],
            ["Sales revenue", `+ ${money(d.revenue_cents)}`],
            ["Restocking cost", `− ${money(d.replenishment_cents)}`],
            ["Cash at end of day", money(d.cash_close_cents)],
            ["Value of stock left", money(d.inventory_close_cents)],
            ["Items customers could not buy", num(d.missed_units)],
          ].map(([k, v]) => (
            <div className="metric" key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </Panel>
        <Panel
          title="Reasons for shopping"
          subtitle="Includes customers who did not buy everything they wanted."
        >
          {data.missions.map((m) => (
            <div className="metric" key={m.mission}>
              <span>{m.mission}</span>
              <b>
                {num(m.customers)} customers · {num(m.purchased_units)} items
                bought
              </b>
            </div>
          ))}
        </Panel>
      </div>
      <Panel
        title="Store Brain decisions"
        subtitle="What the Brain noticed, what it did, and the result."
      >
        <div className="brain-list">
          {data.brain.map((b) => (
            <div
              className={b.product_id === focus ? "highlight" : ""}
              key={b.id}
            >
              <small>{labels[b.condition] || b.condition}</small>
              <b>
                {b.name || "Whole store"} · {actionLabels[b.action] || b.action}
              </b>
              <p>
                {brainSummaries[b.condition] || "The Brain saved this action."}
              </p>
              <details defaultOpen={b.product_id === focus}>
                <summary>Show saved numbers and result</summary>
                <BrainResultTable event={b} />
              </details>
            </div>
          ))}
          {!data.brain.length && (
            <p>The Store Brain did not need to act today.</p>
          )}
        </div>
      </Panel>
      <Panel
        title="Orders placed at the end of the day"
        subtitle="Paid today and delivered before tomorrow's customers shop."
      >
        {data.orders.length ? (
          data.orders.map((o) => (
            <div className="order" key={o.id}>
              <b>
                Order #{o.id} · {money(o.cost_cents)}
              </b>
              <span>Arrives Day {o.arrival_day}</span>
              <div>
                {o.items.map((i) => (
                  <span key={i.id}>
                    {i.name} × {i.qty}
                  </span>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p>
            No order was placed on this day.
            {day === 60 && " The Brain does not order after Day 60."}
          </p>
        )}
      </Panel>
      <Panel
        title="Stock for each product"
        subtitle="Items delivered, sold, expired, requested while sold out, and left at the end of the day."
      >
        <Table
          heads={[
            "Product",
            "Delivered",
            "Sold",
            "Expired",
            "Missed requests",
            "Stock left",
          ]}
          rows={data.products.map((p) => (
            <tr
              key={p.product_id}
              className={p.product_id === focus ? "highlight" : ""}
            >
              <td>
                <b>{p.name}</b>
                <small>{p.category}</small>
              </td>
              <td>{num(p.received)}</td>
              <td>{num(p.sold)}</td>
              <td>{num(p.expired)}</td>
              <td>{num(p.missed)}</td>
              <td>{num(p.closing_qty)}</td>
            </tr>
          ))}
        />
      </Panel>
      <Panel
        title={`Completed sales (${data.transactions.length})`}
        subtitle="Click a sale to see its products, prices and delivery batches."
      >
        <div className="transactions">
          {data.transactions.map((tx) => (
            <details key={tx.id}>
              <summary>
                <span>
                  #{tx.id} · {tx.mission} / {tx.period}
                </span>
                <b>
                  {num(tx.units)} items · {money(tx.total_cents)}
                </b>
              </summary>
              <Table
                heads={["Product", "Delivery batch", "Expires on day", "Price"]}
                rows={tx.items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.name}</td>
                    <td>#{i.batch_id}</td>
                    <td>{i.expiry_day ?? "None"}</td>
                    <td>{money(i.unit_price_cents)}</td>
                  </tr>
                ))}
              />
            </details>
          ))}
        </div>
      </Panel>
      <Panel
        title="Stock changes"
        subtitle="Items delivered, sold or expired today. Starting stock is saved on Day 0."
      >
        <Table
          heads={[
            "Change",
            "Product",
            "Delivery batch",
            "Items",
            "Related record",
          ]}
          rows={data.movements.map((e) => (
            <tr key={e.id}>
              <td>{movementLabels[e.kind] || e.kind}</td>
              <td>{e.name}</td>
              <td>#{e.batch_id}</td>
              <td>{num(e.qty)}</td>
              <td>{e.ref_id || "—"}</td>
            </tr>
          ))}
        />
      </Panel>
    </div>
  );
}
