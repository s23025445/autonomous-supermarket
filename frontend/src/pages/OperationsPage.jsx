import { money, num } from "../utils/format.js";
import { labels } from "../utils/labels.js";
import { Stat, Panel, Table, Intro } from "../components/UI.jsx";
import ProductLink from "../components/ProductLink.jsx";

export default function OperationsPage({ r, go }) {
  const {
    totals: t,
    operations: o,
    products,
    categories,
    brainCounts,
    days,
  } = r;
  // Pull out the products that best show each Store Brain problem.
  const waste = [...products]
    .filter((p) => p.writeoff_units)
    .sort((a, b) => b.writeoff_cents - a.writeoff_cents)
    .slice(0, 8);
  const missed = [...products]
    .filter((p) => p.missed_units || p.stockout_alerts)
    .sort(
      (a, b) =>
        b.missed_units - a.missed_units ||
        b.stockout_alerts - a.stockout_alerts,
    )
    .slice(0, 8);
  const slow = [...products]
    .filter((p) => p.slow_alerts)
    .sort((a, b) => b.slow_alerts - a.slow_alerts)
    .slice(0, 8);
  const replenished = [...products]
    .filter((p) => p.received_qty)
    .sort((a, b) => b.received_qty - a.received_qty)
    .slice(0, 10);
  const peak = [...days].sort((a, b) => b.writeoff_cents - a.writeoff_cents)[0];
  return (
    <div className="content">
      <Intro
        eyebrow="PART 02 / 60-DAY COMMERCIAL REPORT"
        title="Inventory & autonomous operations"
        subtitle="Stock problems the Store Brain found and what it did about them."
      />
      <div className="stats">
        <Stat
          label="Sold-out warnings"
          value={num(o.stockouts)}
          note="Counted at the end of each day"
        />
        <Stat
          label="Low-stock warnings"
          value={num(o.lowStock)}
          note="Counted at the end of each day"
        />
        <Stat
          label="Expired items"
          value={num(t.writeoff_units)}
          note={money(t.writeoff_cents)}
        />
        <Stat
          label="Restocking cost"
          value={money(t.replenishment_cents)}
          note={`${num(t.replenishment_units)} items ordered`}
        />
      </div>
      <div className="grid two">
        <Panel
          title="Store Brain warnings and actions"
          subtitle="How many times each event happened."
        >
          <div className="event-list">
            {Object.keys(labels).map((key) => (
              <div key={key}>
                <span>{labels[key]}</span>
                <b>
                  {num(
                    brainCounts.find((x) => x.condition === key)?.count || 0,
                  )}
                </b>
              </div>
            ))}
          </div>
          <p className="fine">
            Zero means it did not happen in this run. Orders are paid for at the
            end of the day and arrive before customers shop the next day.
          </p>
        </Panel>
        <Panel
          title="Problem, action and result"
          subtitle="Two examples from the saved daily records."
        >
          <div className="case">
            <small>EXPIRED STOCK</small>
            <h3>{waste[0]?.name || "No expiry"}</h3>
            <p>
              {waste[0]
                ? `${num(waste[0].writeoff_units)} items expired, costing ${money(waste[0].writeoff_cents)}. The Store Brain removed them before customers could buy them.`
                : "No stock expired."}
            </p>
            <button
              className="link-btn"
              onClick={() => go(peak.day, waste[0]?.id)}
            >
              See the day with the most expired stock →
            </button>
          </div>
          <div className="case">
            <small>SOLD-OUT PRODUCTS</small>
            <h3>{missed[0]?.name || "No missed requests"}</h3>
            <p>
              {missed[0]
                ? `${num(missed[0].missed_units)} requests for this product could not be filled. At closing, the Brain checked whether it could afford to order more.`
                : "Customers could buy everything they requested."}
            </p>
            <button
              className="link-btn"
              onClick={() =>
                go(days.find((d) => d.missed_units)?.day || 1, missed[0]?.id)
              }
            >
              See the first day with a missed request →
            </button>
          </div>
        </Panel>
      </div>
      <div className="grid two">
        <Panel
          title="Expired stock by product"
          subtitle="Cost is what the store paid for these items."
        >
          <Table
            heads={["Product", "Items expired", "Cost", "Stock left"]}
            rows={waste.map((p) => (
              <tr key={p.id}>
                <td>
                  <ProductLink product={p} go={go} day={p.expiry_trace_day} />
                </td>
                <td>{num(p.writeoff_units)}</td>
                <td>{money(p.writeoff_cents)}</td>
                <td>{num(p.closing_qty)}</td>
              </tr>
            ))}
          />
        </Panel>
        <Panel
          title="Products customers could not buy"
          subtitle="A missed request means a customer wanted an item that was sold out."
        >
          <Table
            heads={[
              "Product",
              "Missed requests",
              "Sold-out warnings",
              "Low-stock warnings",
            ]}
            rows={missed.map((p) => (
              <tr key={p.id}>
                <td>
                  <ProductLink
                    product={p}
                    go={go}
                    day={p.missed_trace_day || p.stockout_trace_day}
                  />
                </td>
                <td>{num(p.missed_units)}</td>
                <td>{num(p.stockout_alerts)}</td>
                <td>{num(p.low_stock_alerts)}</td>
              </tr>
            ))}
          />
          {!missed.length && <p>No missed requests or sold-out warnings.</p>}
        </Panel>
      </div>
      <div className="grid two">
        <Panel
          title="Slow-moving products"
          subtitle="Products with a lot of stock left compared with recent sales."
        >
          <Table
            heads={["Product", "Warnings", "Stock left", "Stock value"]}
            rows={slow.map((p) => (
              <tr key={p.id}>
                <td>
                  <ProductLink product={p} go={go} day={p.slow_trace_day} />
                </td>
                <td>{num(p.slow_alerts)}</td>
                <td>{num(p.closing_qty)}</td>
                <td>{money(p.closing_value_cents)}</td>
              </tr>
            ))}
          />
          {!slow.length && <p>No slow-selling products were flagged.</p>}
        </Panel>
        <Panel
          title="Stock left by category"
          subtitle="The stock and expired items are valued at purchase cost."
        >
          <Table
            heads={["Category", "Stock value", "Expired stock cost"]}
            rows={categories.map((c) => (
              <tr key={c.category}>
                <td>{c.category}</td>
                <td>{money(c.closing_value_cents)}</td>
                <td>{money(c.writeoff_cents)}</td>
              </tr>
            ))}
          />
          <div className="callout">
            Times the Brain could not order everything because of low cash:{" "}
            <b>{num(o.cashConstraints)}</b>. This is a store problem, not a data
            error.
          </div>
        </Panel>
      </div>
      <Panel
        title="Restocking by product"
        subtitle="Items delivered and how much the store paid for them."
      >
        <Table
          heads={["Product", "Items delivered", "Cost"]}
          rows={replenished.map((p) => (
            <tr key={p.id}>
              <td>
                <ProductLink product={p} go={go} day={p.receipt_trace_day} />
              </td>
              <td>{num(p.received_qty)}</td>
              <td>{money(p.received_qty * p.cost_cents)}</td>
            </tr>
          ))}
        />
      </Panel>
    </div>
  );
}
