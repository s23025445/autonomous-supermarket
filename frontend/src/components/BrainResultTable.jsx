import { Table } from "./UI.jsx";

// Each saved Brain event has a short detail and result. Turn its numbers into
// table rows so they are easier to check than a long sentence.
function rowsFor(event) {
  const detail = event.detail || "";
  const outcome = event.outcome || "";
  const match = (text, pattern) => text.match(pattern)?.slice(1);

  if (event.condition === "expiry") {
    const found = match(
      detail,
      /^(\d+) units from batch (\d+) reached shelf life\.$/,
    );
    const cost = match(
      outcome,
      /^\d+ units written off at (A\$[\d.]+) cost\.$/,
    );
    if (found && cost)
      return [
        ["Delivery batch", `#${found[1]}`],
        ["Items expired and removed", found[0]],
        ["Cost written off", cost[0]],
      ];
  }
  if (event.condition === "expiry_warning") {
    const found = match(detail, /^(\d+) units expire within (\d+) days\.$/);
    if (found)
      return [
        ["Items expiring soon", found[0]],
        ["Warning period", `${found[1]} days`],
        ["Result", "Oldest stock sold first"],
      ];
  }
  if (event.condition === "sold_out") {
    const found = match(
      detail,
      /^No units available at close; (\d+) sold in the recent (\d+) days\.$/,
    );
    if (found)
      return [
        ["Stock left", "0"],
        ["Recently sold", found[0]],
        ["Days checked", found[1]],
        [
          "Next step",
          event.day === 60 ? "No order after Day 60" : "Restock review",
        ],
      ];
  }
  if (event.condition === "low_stock") {
    const found = match(
      detail,
      /^(\d+) units remain versus (\d+) unit alert level\.$/,
    );
    if (found)
      return [
        ["Stock left", found[0]],
        ["Low-stock level", found[1]],
        [
          "Next step",
          event.day === 60 ? "No order after Day 60" : "Restock review",
        ],
      ];
  }
  if (event.condition === "slow_moving") {
    const found = match(
      detail,
      /^(\d+) units remain; (\d+) sold in 7 days, at least (\d+) days of cover\.$/,
    );
    if (found)
      return [
        ["Stock left", found[0]],
        ["Sold in 7 days", found[1]],
        ["Stock cover", `At least ${found[2]} days`],
        ["Result", "No more ordered"],
      ];
  }
  if (
    event.condition === "replenishment" ||
    event.condition === "cash_constraint"
  ) {
    const found = match(
      detail,
      /^Requested (\d+) units; (\d+) affordable and ordered at (A\$[\d.]+) unit cost\.$/,
    );
    if (found) {
      const due = match(
        outcome,
        /^\d+ units due before Day (\d+) customers\.$/,
      );
      return [
        ["Items needed", found[0]],
        ["Items ordered", found[1]],
        ["Buy cost per item", found[2]],
        [
          "Result",
          due
            ? `Arrives before Day ${due[0]} customers`
            : "No order: cash too low",
        ],
      ];
    }
  }
  // Keep older or unexpected saved events readable too.
  return [
    ["Saved detail", detail],
    ["Result", outcome],
  ];
}

export default function BrainResultTable({ event }) {
  return (
    <div className="brain-result">
      <Table
        heads={["Saved number", "Value"]}
        rows={rowsFor(event).map(([label, value]) => (
          <tr key={label}>
            <td>{label}</td>
            <td>{value}</td>
          </tr>
        ))}
      />
    </div>
  );
}
