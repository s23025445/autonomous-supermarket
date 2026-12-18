import { tabs } from "../utils/labels.js";
import { routeUrl } from "../utils/routes.js";
import { Badge } from "./UI.jsx";

const icons = {
  performance: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9M9 20v-7h6v7" />
    </>
  ),
  operations: (
    <>
      <rect x="3" y="4" width="18" height="6" rx="1" />
      <rect x="3" y="14" width="18" height="6" rx="1" />
      <path d="M7 7h.01M7 17h.01" />
    </>
  ),
  diagnosis: (
    <>
      <path d="M4 20V4M4 20h16M8 16l4-5 3 2 5-7" />
    </>
  ),
  assurance: (
    <>
      <path d="M12 2 4 5v6c0 5 3 9 8 11 5-2 8-6 8-11V5z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  daily: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="1" />
      <path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 18h3" />
    </>
  ),
  model: (
    <>
      <path d="M5 4h14M5 9h14M5 14h14M5 19h14" />
      <path d="M3 4h.01M3 9h.01M3 14h.01M3 19h.01" />
    </>
  ),
};

function NavIcon({ name }) {
  return (
    <svg
      className="nav-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

// These are the parts shown around every report page.
export function Sidebar({ tab, run, onTabChange }) {
  return (
    <aside className="sidebar">
      <p className="nav-label">Store reports</p>
      <nav>
        {tabs.map(([key, , label]) => (
          <a
            key={key}
            href={routeUrl({ tab: key, run })}
            className={tab === key ? "active" : ""}
            aria-current={tab === key ? "page" : undefined}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              onTabChange(key);
            }}
          >
            <NavIcon name={key} />
            {label}
          </a>
        ))}
      </nav>
      <div className="side-foot">
        <span className="dot" /> 60-day simulation
        <small>Melbourne CBD</small>
      </div>
    </aside>
  );
}

export function Topbar({ tab, runs, runId, onRunChange, onNewRun, busy }) {
  return (
    <div className="topbar">
      <div className="topbar-brand">
        Autonomous Supermarket{" "}
        <span>/ {tabs.find((item) => item[0] === tab)?.[2]}</span>
      </div>
      <div className="top-actions">
        <select
          aria-label="Select simulation run"
          value={runId || ""}
          onChange={(event) => onRunChange(event.target.value)}
        >
          {runs.map((run) => (
            <option key={run.id} value={run.id}>
              {run.submitted ? "Submitted · " : "Extra run · "}
              {run.id}
            </option>
          ))}
        </select>
        <button className="primary" onClick={onNewRun} disabled={busy}>
          {busy ? "Running 60 days…" : "New run"}
        </button>
      </div>
    </div>
  );
}

export function RunHeader({ active, report, assurance }) {
  return (
    <div className="runbar">
      <span className={`run-type ${active?.submitted ? "submitted" : ""}`}>
        {active?.submitted ? "Submitted run" : "Extra run"}
      </span>
      <span>{report.run.id}</span>
      <span>Seed {report.run.seed}</span>
      <span>{report.days.length}/60 days</span>
      <span className="assurance-label">
        <Badge pass={assurance?.overall_pass || false} /> Assurance
      </span>
    </div>
  );
}
