import { useEffect, useRef, useState } from 'react';
import { getAssets, getSimulationReport, runSimulation } from './api';
import { demoAssets, demoReport } from './demo';
import { loadRecentReports, rememberRecentReport } from './recentReports';
import { Report } from './Report';
import { SavedReportForm } from './SavedReportForm';
import { SimulationForm } from './SimulationForm';
import type { SimulationReport, SimulationRequest } from './types';

type ReportAction = { kind: 'run'; request: SimulationRequest } | { kind: 'open'; id: string };

export function App() {
  const [assets, setAssets] = useState(demoAssets);
  const [completed, setCompleted] = useState<{ latest: SimulationReport; previous?: SimulationReport } | null>(null);
  const [recentReports, setRecentReports] = useState(loadRecentReports);
  const report = completed?.latest ?? demoReport;
  const [activity, setActivity] = useState<ReportAction['kind'] | null>(null);
  const [failure, setFailure] = useState<{ action: ReportAction; message: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const pendingReport = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getAssets(controller.signal).then(items => {
      if (!controller.signal.aborted && items.length) setAssets(items);
    }).catch(() => {
      // The published asset list is available locally while the API is offline.
    });
    return () => {
      controller.abort();
      pendingReport.current?.abort();
    };
  }, []);

  async function showReport(action: ReportAction) {
    if (pendingReport.current) return;
    const controller = new AbortController();
    pendingReport.current = controller;
    setFailure(null);
    setActivity(action.kind);
    setAnnouncement(action.kind === 'run' ? 'Симулацията се изпълнява.' : 'Отчетът се зарежда.');

    try {
      const result = action.kind === 'run'
        ? await runSimulation(action.request, controller.signal)
        : await getSimulationReport(action.id, controller.signal);
      if (!controller.signal.aborted) {
        const { ticker } = result.request_params;
        setCompleted(current => {
          if (current && result.simulation_id && result.simulation_id === current.latest.simulation_id) {
            return { ...current, latest: { ...result, engines: result.engines ?? current.latest.engines } };
          }
          return { latest: result, previous: current?.latest };
        });
        setRecentReports(rememberRecentReport(result, recentReports));
        setAnnouncement(action.kind === 'run'
          ? 'Симулацията за ' + ticker + ' е завършена.'
          : 'Отчетът за ' + ticker + ' е отворен.');
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        const fallback = action.kind === 'run' ? 'Симулацията не успя.' : 'Отчетът не можа да се зареди.';
        setFailure({ action, message: cause instanceof Error ? cause.message : fallback });
        setAnnouncement('');
      }
    } finally {
      if (pendingReport.current === controller) {
        pendingReport.current = null;
        setActivity(null);
      }
    }
  }

  return (
    <>
      <header className="app-header">
        <div className="header-content">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span>Trading Simulator</span>
          </div>
          <nav className="app-nav" aria-label="Основна навигация">
            <a href="#simulation-settings">Симулация</a>
            <a href="#saved-reports">Отчети</a>
            <a href="#strategy-comparison" onClick={() => {
              const comparison = document.getElementById('strategy-comparison');
              if (comparison instanceof HTMLDetailsElement) comparison.open = true;
            }}>Сравнение</a>
          </nav>
          {report === demoReport && <span className="demo-label">Примерни данни</span>}
        </div>
      </header>

      <main className="workspace">
        <Report
          report={report}
          example={report === demoReport}
          previousReport={completed?.previous}
          assetName={assets.find(asset => asset.ticker === report.request_params.ticker)?.name}
        />
        <aside className="report-controls" aria-label="Настройки и отчети">
          <SimulationForm
            assets={assets}
            defaults={demoReport.request_params}
            commission={report.commission ?? 0.001}
            running={activity === 'run'}
            busy={activity !== null}
            error={failure?.action.kind === 'run' ? failure.message : null}
            onRun={request => showReport({ kind: 'run', request })}
          />
          <SavedReportForm
            reportId={report.simulation_id}
            recentReports={recentReports}
            assets={assets}
            loading={activity === 'open'}
            busy={activity !== null}
            error={failure?.action.kind === 'open' ? { id: failure.action.id, message: failure.message } : null}
            onOpen={id => showReport({ kind: 'open', id })}
          />
        </aside>
      </main>
      <p className="sr-only" role="status">{announcement}</p>
    </>
  );
}
