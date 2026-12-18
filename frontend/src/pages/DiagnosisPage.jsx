import { Panel, Intro } from "../components/UI.jsx";

export default function DiagnosisPage({ r, go }) {
  return (
    <div className="content">
      <Intro
        eyebrow="PART 03 / 60-DAY COMMERCIAL REPORT"
        title="Commercial diagnosis"
        subtitle="Three things we learned from this run and what the store could do next."
      />
      {r.findings.map((f, i) => (
        <Panel
          key={f.title}
          title={`${String(i + 1).padStart(2, "0")} / ${f.title}`}
          action={
            <button
              className="outline-btn"
              onClick={() => go(f.day, f.product_id)}
            >
              See daily record →
            </button>
          }
        >
          <div className="reasoning">
            {[
              ["Observation", f.observation],
              ["Evidence", f.evidence],
              ["Diagnosis", f.diagnosis],
              ["Business implication", f.implication],
              ["Recommendation", f.recommendation],
            ].map(([label, value]) => (
              <div
                key={label}
                className={label === "Recommendation" ? "recommendation" : ""}
              >
                <small>{label}</small>
                <p>{value}</p>
              </div>
            ))}
          </div>
        </Panel>
      ))}
      <div className="callout large">
        <b>What this result does not include</b>
        <p>
          This is a simulated store, not a real one. Rent, electricity,
          equipment, insurance and other running costs are not included. We need
          real sales and cost data to check whether the same results would
          happen.
        </p>
      </div>
    </div>
  );
}
