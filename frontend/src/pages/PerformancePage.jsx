import { money, num, dec } from "../utils/format.js";
import { Stat, Panel, Table, Intro } from "../components/UI.jsx";
import DailyBars from "../components/DailyBars.jsx";
import ProductLink from "../components/ProductLink.jsx";

export default function PerformancePage({ r, go }) {
  const {
    totals: t,
    days,
    products,
    categories,
    dayTypes,
    missions,
    periods,
  } = r;
  // These lists are just rankings of the 50 products in the saved report.
  const top = [...products]
    .sort((a, b) => b.units_sold - a.units_sold)
    .slice(0, 8);
  const weak = [...products]
    .sort((a, b) => a.units_sold - b.units_sold)
    .slice(0, 8);
  return (
    <div className="content">
      <Intro
        eyebrow="PART 01 / 60-DAY COMMERCIAL REPORT"
        title="Business performance"
        subtitle="The store's sales, customers and stock over 60 days."
      />
      <div className="stats">
        <Stat
          label="Sales revenue"
          value={money(t.revenue_cents)}
          note="Money from completed sales"
        />
        <Stat
          label="Gross profit"
          value={money(t.gross_profit_cents)}
          note={`${dec(t.gross_margin_pct)}% of sales after product costs`}
        />
        <Stat
          label="Customers"
          value={num(t.customers)}
          note={`${dec(t.avg_customers_per_day)} per day`}
        />
        <Stat
          label="Completed sales"
          value={num(t.transactions)}
          note={`${num(t.units_sold)} items sold`}
        />
      </div>
      <div className="stats">
        <Stat
          label="Cost of goods sold (COGS)"
          value={money(t.cogs_cents)}
          note="What the sold items cost to buy"
        />
        <Stat
          label="Expired stock cost"
          value={money(t.writeoff_cents)}
          note={`${num(t.writeoff_units)} items expired`}
        />
        <Stat
          label="Cash left after 60 days"
          value={money(t.closing_cash_cents)}
        />
        <Stat
          label="Value of stock left"
          value={money(t.closing_inventory_cents)}
          note="Valued at purchase cost"
        />
      </div>
      <div className="grid two">
        <Panel
          title="Sales by day"
          subtitle="Select a bar to see that day's records."
        >
          <DailyBars days={days} field="revenue_cents" format={money} go={go} />
        </Panel>
        <Panel
          title="Customer baskets"
          subtitle="How much people bought and spent on each sale."
        >
          <div className="metric">
            <span>Average items per sale</span>
            <b>{dec(t.avg_basket_size, 2)} items</b>
          </div>
          <div className="metric">
            <span>Average spent per sale</span>
            <b>{money(t.avg_transaction_cents)}</b>
          </div>
          {dayTypes.map((x) => (
            <div className="metric" key={x.day_type}>
              <span>{x.day_type} customers / day</span>
              <b>{dec(x.customers / x.days)}</b>
            </div>
          ))}
          <h3 className="mini-title">Reasons for shopping</h3>
          {missions.map((m) => (
            <div className="bar-line" key={m.mission}>
              <span>{m.mission}</span>
              <div>
                <i style={{ width: `${(100 * m.customers) / t.customers}%` }} />
              </div>
              <b>{num(m.customers)}</b>
            </div>
          ))}
          <p className="fine">
            Time of day:{" "}
            {periods.map((p) => `${p.period} ${num(p.customers)}`).join(" · ")}
          </p>
        </Panel>
      </div>
      <div className="grid two">
        <Panel
          title="Customers by day"
          subtitle="How many people visited each day. Weekend bars are lighter."
        >
          <DailyBars days={days} field="customers" format={num} go={go} />
        </Panel>
        <Panel
          title="Weekdays and weekends"
          subtitle="Average results for each type of day in this run."
        >
          <Table
            heads={[
              "Day type",
              "Customers / day",
              "Revenue / day",
              "Items / sale",
            ]}
            rows={dayTypes.map((x) => (
              <tr key={x.day_type}>
                <td>
                  <b>{x.day_type}</b>
                  <small>{num(x.days)} days</small>
                </td>
                <td>{dec(x.customers / x.days)}</td>
                <td>{money(x.revenue_cents / x.days)}</td>
                <td>{dec(x.units_sold / x.transactions, 2)}</td>
              </tr>
            ))}
          />
        </Panel>
      </div>
      <Panel
        title="Sales by category"
        subtitle="Items sold, sales, product profit and expired stock for each category."
      >
        <Table
          heads={[
            "Category",
            "Items sold",
            "Sales",
            "Gross profit",
            "Expired stock cost",
          ]}
          rows={categories.map((c) => (
            <tr key={c.category}>
              <td>
                <b>{c.category}</b>
              </td>
              <td>{num(c.units_sold)}</td>
              <td>{money(c.revenue_cents)}</td>
              <td>{money(c.gross_profit_cents)}</td>
              <td>{money(c.writeoff_cents)}</td>
            </tr>
          ))}
        />
      </Panel>
      <div className="grid two">
        <Panel
          title="Best-selling products"
          subtitle="Products that sold the most. Select one to see a daily record."
        >
          <Table
            heads={["Product", "Items sold", "Sales"]}
            rows={top.map((p) => (
              <tr key={p.id}>
                <td>
                  <ProductLink product={p} go={go} />
                </td>
                <td>{num(p.units_sold)}</td>
                <td>{money(p.revenue_cents)}</td>
              </tr>
            ))}
          />
        </Panel>
        <Panel
          title="Least-sold products"
          subtitle="Products that sold the fewest items."
        >
          <Table
            heads={["Product", "Items sold", "Stock left"]}
            rows={weak.map((p) => (
              <tr key={p.id}>
                <td>
                  <ProductLink product={p} go={go} />
                </td>
                <td>{num(p.units_sold)}</td>
                <td>{num(p.closing_qty)}</td>
              </tr>
            ))}
          />
        </Panel>
      </div>
    </div>
  );
}
