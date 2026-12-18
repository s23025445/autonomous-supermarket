import { money, num } from "../utils/format.js";
import { Panel, Badge, Intro } from "../components/UI.jsx";

const recordLabels = {
  customers: "Customer visits",
  transactions: "Completed sales",
  transaction_items: "Items in sales",
  inventory_events: "Stock changes",
  daily_stock: "Daily product stock",
  orders: "Orders",
  order_items: "Items in orders",
  brain_events: "Store Brain actions",
};

export default function AssurancePage({ a, go }) {
  if (!a) return <div className="loading">Loading data checks…</div>;
  const e = a.equations;
  return (
    <div className="content">
      <Intro
        eyebrow="PART 04 / 60-DAY COMMERCIAL REPORT"
        title="Commercial assurance"
        subtitle="Assurance means checking that the saved stock, sales and cash numbers add up."
      />
      <div className={`assurance-hero ${a.overall_pass ? "" : "bad"}`}>
        <div>
          <small>DATA CHECKS</small>
          <h2>
            {a.overall_pass
              ? "All checks passed"
              : "A data check found a problem"}
          </h2>
          <p>
            {a.run_id} · {a.days_retained}/60 days saved ·{" "}
            {num(a.exception_count)} data problems found
          </p>
        </div>
        <Badge pass={a.overall_pass} />
      </div>
      <div className="checks">
        {a.checks.map((c) => (
          <div key={c.name}>
            <Badge pass={c.pass} />
            <h3>{c.name}</h3>
            <p>{c.detail}</p>
          </div>
        ))}
      </div>
      <div className="grid two">
        <Panel
          title="Stock check"
          subtitle="Checked for every product on every day."
        >
          <div className="equation">
            {num(e.opening_stock_units)} at start + {num(e.received_units)}{" "}
            delivered − {num(e.sold_units)} sold − {num(e.expired_units)}{" "}
            expired = <b>{num(e.closing_stock_units)} items left</b>
          </div>
          <p className="fine">
            It also checks that stock never drops below zero and no expired item
            is sold.
          </p>
        </Panel>
        <Panel
          title="Cash check"
          subtitle="Order costs are taken from cash when the order is placed."
        >
          <div className="equation">
            {money(e.opening_cash_cents)} + {money(e.revenue_cents)} sales −{" "}
            {money(e.replenishment_cents)} orders ={" "}
            <b>{money(e.closing_cash_cents)}</b>
          </div>
          <p className="fine">
            The Brain cannot order more than the store can pay for.
          </p>
        </Panel>
      </div>
      <div className="grid two">
        <Panel
          title="Sales check"
          subtitle="The total for each day must match its completed sales."
        >
          <div className="equation">
            {money(e.transaction_revenue_cents)} from completed sales ={" "}
            <b>{money(e.daily_revenue_cents)} from daily totals</b>
          </div>
        </Panel>
        <Panel
          title="Stock and sales problems"
          subtitle="These numbers should all be zero."
        >
          <div className="metric">
            <span>Stock below zero</span>
            <b>{num(a.integrity_counts.negative_stock)}</b>
          </div>
          <div className="metric">
            <span>Sold more than available</span>
            <b>{num(a.integrity_counts.overselling)}</b>
          </div>
          <div className="metric">
            <span>Sold expired items</span>
            <b>{num(a.integrity_counts.expired_sales)}</b>
          </div>
        </Panel>
      </div>
      <Panel
        title="Saved records"
        subtitle="How many records were kept for this run."
      >
        <div className="records">
          {Object.entries(a.record_counts).map(([key, value]) => (
            <div key={key}>
              <b>{num(value)}</b>
              <span>{recordLabels[key] || key.replaceAll("_", " ")}</span>
            </div>
          ))}
        </div>
      </Panel>
      <Panel
        title="Data problems"
        subtitle="Stockouts or waste are store problems; they do not mean the saved data is wrong."
      >
        {a.exceptions.length ? (
          <div className="exceptions">
            {a.exceptions.map((x, i) => (
              <p key={i}>
                <b>{x.code}</b> {x.detail}
              </p>
            ))}
          </div>
        ) : (
          <p>No problems were found in the saved records.</p>
        )}
        <button className="link-btn" onClick={() => go(1)}>
          See Day 1 records →
        </button>
      </Panel>
    </div>
  );
}
