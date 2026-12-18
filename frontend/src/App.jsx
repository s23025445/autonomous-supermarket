import { useEffect, useState } from "react";
import "./styles/Dashboard.css";
import { api } from "./api/client.js";
import { Sidebar, Topbar, RunHeader } from "./components/AppShell.jsx";
import PerformancePage from "./pages/PerformancePage.jsx";
import OperationsPage from "./pages/OperationsPage.jsx";
import DiagnosisPage from "./pages/DiagnosisPage.jsx";
import AssurancePage from "./pages/AssurancePage.jsx";
import DailyPage from "./pages/DailyPage.jsx";
import ModelPage from "./pages/ModelPage.jsx";
import { readRoute, routeUrl } from "./utils/routes.js";

export default function App() {
  const [runs, setRuns] = useState([]),
    [runId, setRunId] = useState(null),
    [submittedId, setSubmittedId] = useState(null),
    [route, setRoute] = useState(readRoute),
    [loadedRun, setLoadedRun] = useState(null),
    [loadedDay, setLoadedDay] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { tab, day, focus } = route;

  // Push a URL when the user changes pages, including the selected day/product.
  const navigate = (next, selectedRun = runId) => {
    const nextRoute = {
      tab: next.tab,
      day: next.day || 1,
      focus: next.focus || null,
      run: selectedRun && selectedRun !== submittedId ? selectedRun : null,
    };
    const url = routeUrl(nextRoute);
    if (window.location.pathname + window.location.search !== url) {
      window.history.pushState(null, "", url);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Back/forward and a pasted URL should open the same dashboard page.
  useEffect(() => {
    const initial = readRoute();
    if (!initial.valid)
      window.history.replaceState(null, "", routeUrl(initial));
    const onPopState = () => {
      const next = readRoute();
      setRoute(next);
      if (runs.length) {
        const requested = runs.find((r) => r.id === next.run)?.id;
        setRunId(requested || submittedId || runs[0].id);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [runs, submittedId]);

  // Pick the stored Submitted Run when the page first opens.
  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/runs"), api("/submitted")])
      .then(([list, s]) => {
        if (cancelled) return;
        setRuns(list);
        setSubmittedId(s.id || null);
        const requested = list.find((r) => r.id === readRoute().run)?.id;
        setRunId(requested || s.id || list[0]?.id || null);
        if (readRoute().run && !requested) {
          const next = { ...readRoute(), run: null };
          window.history.replaceState(null, "", routeUrl(next));
          setRoute(next);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    Promise.all([
      api(`/runs/${runId}/overview`),
      api(`/runs/${runId}/assurance`),
    ])
      .then(([report, assurance]) => {
        if (!cancelled) setLoadedRun({ runId, report, assurance });
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [runId]);
  useEffect(() => {
    if (!runId || tab !== "daily") return;
    let cancelled = false;
    api(`/runs/${runId}/days/${day}`)
      .then((data) => {
        if (!cancelled) setLoadedDay({ runId, day, data });
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [runId, tab, day]);
  const go = (d, p) => {
    navigate({ tab: "daily", day: d || 1, focus: p });
  };
  const newRun = async () => {
    setBusy(true);
    setError("");
    try {
      const { id } = await api("/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      setRuns(await api("/runs"));
      setRunId(id);
      navigate({ tab: "performance" }, id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const active = runs.find((x) => x.id === runId);
  // A previous run's response should never appear while another run loads.
  const report = loadedRun?.runId === runId ? loadedRun.report : null;
  const assurance = loadedRun?.runId === runId ? loadedRun.assurance : null;
  const daily =
    loadedDay?.runId === runId && loadedDay.day === day ? loadedDay.data : null;
  return (
    <div className="app">
      <Topbar
        tab={tab}
        runs={runs}
        runId={runId}
        onRunChange={(id) => {
          setRunId(id);
          navigate({ tab, day: 1 }, id);
        }}
        onNewRun={newRun}
        busy={busy}
      />
      <Sidebar
        tab={tab}
        run={runId && runId !== submittedId ? runId : null}
        onTabChange={(nextTab) => {
          navigate({ tab: nextTab });
        }}
      />
      <main>
        {error && (
          <div className="error">
            {error}
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
        {!runId ? (
          <div className="loading">
            <h1>No saved run yet</h1>
            <p>Create a run to see 60 days of store results.</p>
            <button className="primary" onClick={newRun} disabled={busy}>
              Create run
            </button>
          </div>
        ) : !report ? (
          <div className="loading">Loading the saved run…</div>
        ) : (
          <>
            <RunHeader active={active} report={report} assurance={assurance} />
            {tab === "performance" && <PerformancePage r={report} go={go} />}
            {tab === "operations" && <OperationsPage r={report} go={go} />}
            {tab === "diagnosis" && <DiagnosisPage r={report} go={go} />}
            {tab === "assurance" && <AssurancePage a={assurance} go={go} />}
            {tab === "daily" && (
              <DailyPage
                report={report}
                data={daily}
                day={day}
                setDay={(d) => {
                  navigate({ tab: "daily", day: d });
                }}
                focus={focus}
              />
            )}
            {tab === "model" && <ModelPage r={report} go={go} />}
            <footer>
              Autonomous Supermarket · Student simulation · Results from{" "}
              {report.run.id}
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
