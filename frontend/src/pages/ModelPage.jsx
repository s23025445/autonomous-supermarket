import { money, num, dec } from "../utils/format.js";
import { Stat, Panel, Table, Intro } from "../components/UI.jsx";

export default function ModelPage({ r, go }) {
  const m = r.run.config.model;
  return (
    <div className="content">
      <Intro
        eyebrow="MODEL DECLARATION / FROZEN CONFIGURATION"
        title="How this store works"
        subtitle={`These settings were saved with ${r.run.id}. To change them, start a new run.`}
      />
      <div className="stats">
        <Stat
          label="Opening stock budget"
          value={money(m.openingInventoryBudgetCents)}
          note="Maximum allowed"
        />
        <Stat
          label="Cost of starting stock"
          value={money(r.run.opening_stock_cents)}
        />
        <Stat
          label="Cash available on Day 1"
          value={money(r.run.opening_cash_cents)}
        />
        <Stat
          label="Products in the store"
          value={`${r.products.length} products`}
          note="In eight categories"
        />
      </div>
      <div className="grid two">
        <Panel
          title="Customers and shopping"
          subtitle="The numbers we chose for this simulation, not a prediction of real sales."
        >
          <p>
            The model starts near{" "}
            <b>{m.customers.weekdayMean} customers on weekdays</b> and{" "}
            <b>{m.customers.weekendMean} on weekends</b>. That number can change
            by up to {Math.round(m.customers.dailyVariation * 100)}% each day,
            with a small {dec(m.customers.dayGrowthPerDay * 100, 2)}% daily
            growth factor. Day 1 is Monday.
          </p>
          <p>
            Customers shop for four different reasons. Each reason affects how
            many items they want, which kinds of products they prefer and what
            time they visit. Popular products are requested more often. If an
            item is sold out, it is saved as something the customer could not
            buy instead of counted as a sale.
          </p>
          <div className="mission-grid">
            {m.customers.missions.map((x) => (
              <div key={x.name}>
                <b>{x.name}</b>
                <span>
                  {x.basketMin}–{x.basketMax} items wanted
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Stock and Store Brain"
          subtitle="Automatic rules for running the store without on-site staff."
        >
          <p>
            Stock is kept in groups based on delivery date. The oldest available
            group is sold first. Yesterday's order arrives, and expired items
            are removed, before customers shop.
          </p>
          <p>
            At closing, the Brain looks at sales from the last{" "}
            <b>{m.brain.demandWindowDays} days</b>. It warns when roughly{" "}
            <b>{m.brain.lowStockDays} days of stock</b> are left, or just two
            items if sales are very low. It usually orders enough for about{" "}
            <b>{m.brain.targetCoverDays} days</b>, but less for items that
            expire quickly. Sold-out products are handled first, and orders
            cannot cost more than the cash available.
          </p>
          <p>
            The Brain warns {m.brain.expiryWarningDays} days before an item
            expires. It flags a product as slow-selling if it has at least{" "}
            {m.brain.slowMovingCoverDays} days of stock left but sold no more
            than {m.brain.slowMovingMaxSales7d} items in the last seven days. It
            does not order more of that product. Orders arrive the next morning.
            No order is placed after Day 60.
          </p>
        </Panel>
      </div>
      <Panel
        title="Starting product list"
        subtitle="What each item costs, sells for, starts with and how long it lasts."
      >
        <Table
          heads={[
            "ID / product",
            "Category",
            "Buy price",
            "Sell price",
            "Starting items",
            "Lasts for",
          ]}
          rows={r.products.map((p) => (
            <tr key={p.id}>
              <td>
                <small>{p.id}</small>
                <b>{p.name}</b>
              </td>
              <td>{p.category}</td>
              <td>{money(p.cost_cents)}</td>
              <td>{money(p.price_cents)}</td>
              <td>{num(p.initial_qty)}</td>
              <td>
                {p.shelf_life_days
                  ? `${p.shelf_life_days} days`
                  : "Does not expire"}
              </td>
            </tr>
          ))}
        />
      </Panel>
      <div className="callout large">
        <b>What this model leaves out</b>
        <p>
          Starting stock has its own budget and does not use the Day 1 cash.
          Rent, store setup, electricity, insurance, equipment and other
          business costs are not included. Prices and shopping patterns are
          estimates for this assignment. A real test is needed to check them.
        </p>
        <button className="link-btn" onClick={() => go(1)}>
          See Day 1 records →
        </button>
      </div>
    </div>
  );
}
