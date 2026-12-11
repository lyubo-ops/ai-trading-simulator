import { useEffect, useRef, useState } from 'react';
import { getAssets, runSimulation } from './api';
import { demoAssets, demoReport } from './demo';
import { Report } from './Report';
import { RunComparison } from './RunComparison';
import { SimulationForm } from './SimulationForm';
import type { SimulationReport, SimulationRequest } from './types';

export function App() {
  const [assets, setAssets] = useState(demoAssets);
  const [completed, setCompleted] = useState<{ latest: SimulationReport; previous?: SimulationReport } | null>(null);
  const report = completed?.latest ?? demoReport;
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const pendingRun = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getAssets(controller.signal).then(items => {
      if (!controller.signal.aborted && items.length) setAssets(items);
    }).catch(() => {
      // The published asset list is available locally while the API is offline.
    });
    return () => {
      controller.abort();
      pendingRun.current?.abort();
    };
  }, []);

  async function run(request: SimulationRequest) {
    if (pendingRun.current) return;
    const controller = new AbortController();
    pendingRun.current = controller;
    setError(null);
    setRunning(true);
    setAnnouncement('Симулацията се изпълнява.');

    try {
      const result = await runSimulation(request, controller.signal);
      if (!controller.signal.aborted) {
        setCompleted(current => ({ latest: result, previous: current?.latest }));
        setAnnouncement('Симулацията за ' + result.request_params.ticker + ' е завършена.');
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : 'Симулацията не успя.');
        setAnnouncement('');
      }
    } finally {
      if (pendingRun.current === controller) {
        pendingRun.current = null;
        setRunning(false);
      }
    }
  }

  return (
    <>
      <header className="app-header">
        <div className="header-content">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">TS</span>
            <span>Trading Simulator</span>
          </div>
          {report === demoReport && <span className="demo-label">Примерни данни</span>}
        </div>
      </header>

      <main className="workspace">
        <SimulationForm assets={assets} defaults={demoReport.request_params} commission={report.commission ?? 0.001} running={running} error={error} onRun={run} />
        <div className="report-stack">
          {completed && <RunComparison latest={completed.latest} previous={completed.previous} />}
          <Report report={report} example={report === demoReport} />
        </div>
      </main>
      <p className="sr-only" role="status">{announcement}</p>
    </>
  );
}
