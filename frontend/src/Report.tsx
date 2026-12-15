import { useState } from 'react';
import { AuditLog } from './AuditLog';
import { EquityChart } from './EquityChart';
import { date, probability } from './format';
import { strategyMetrics } from './strategyMetrics';
import type { SimulationReport } from './types';
import './comparison.css';
import './portfolio-summary.css';

export function Report({ report, example }: { report: SimulationReport; example: boolean }) {
  const [showMetricsTable, setShowMetricsTable] = useState(false);
  const { request_params, ml_metrics, portfolio_metrics, equity_curve, audit_logs } = report;
  const { ai_strategy, buy_and_hold } = portfolio_metrics;
  const first = equity_curve[0];
  const last = equity_curve.at(-1);
  const period = first && last ? date(first.date) + ' – ' + date(last.date) : 'Няма отчетен тестов период';
  const fallback = report.engines?.ai_engine === 'fallback' || report.engines?.backtester === 'fallback';
  const status = fallback ? 'Резервен режим'
    : ai_strategy.circuit_breaker_triggered ? 'Задействан лимит за спад' : 'Завършена';

  return (
    <section className="report" aria-labelledby="report-title">
      <div className="report-heading">
        <div>
          <h1 id="report-title">Резултат от симулацията</h1>
          <p><b>{request_params.ticker}</b> · {period}</p>
        </div>
        {!example && <span className="status-chip report-status" data-tone={fallback || ai_strategy.circuit_breaker_triggered ? 'warning' : 'positive'}>{status}</span>}
      </div>

      <section className="portfolio-summary" aria-labelledby="portfolio-summary-title">
        <div className="panel-heading">
          <h2 id="portfolio-summary-title">Портфейлни показатели</h2>
          <div className="chart-toggle" role="group" aria-label="Изглед на портфейлните показатели">
            <button type="button" aria-pressed={!showMetricsTable} onClick={() => setShowMetricsTable(false)}>Карти</button>
            <button type="button" aria-pressed={showMetricsTable} onClick={() => setShowMetricsTable(true)}>Таблица</button>
          </div>
        </div>
        {showMetricsTable ? (
          <div className="panel comparison-panel">
            <table className="comparison-table" aria-label="Сравнение на стратегиите">
              <thead>
                <tr>
                  <th scope="col">Показател</th>
                  <th scope="col">AI стратегия</th>
                  <th scope="col">Купи и дръж</th>
                </tr>
              </thead>
              <tbody>
                {strategyMetrics.map(({ key, label, format }) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    <td>{format(ai_strategy[key])}</td>
                    <td>{format(buy_and_hold[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="metric-grid">
            {strategyMetrics.map(({ key, label, format }) => (
              <section className="panel metric-card" key={key}>
                <h3>{label}</h3>
                <strong data-tone={key === 'net_return_pct' && ai_strategy[key] !== null ? (ai_strategy[key] >= 0 ? 'positive' : 'warning') : undefined}>
                  {format(ai_strategy[key])}
                </strong>
                <p>Купи и дръж <span>{format(buy_and_hold[key])}</span></p>
              </section>
            ))}
          </div>
        )}
      </section>

      <EquityChart points={equity_curve} initialCapital={request_params.initial_capital} />

      <section className="panel diagnostics" aria-labelledby="model-title">
        <div>
          <h2 id="model-title">Оценка на модела</h2>
          <p>Посока на следващото затваряне</p>
        </div>
        <dl>
          <div><dt>Accuracy</dt><dd>{probability(ml_metrics.accuracy)}</dd></div>
          <div><dt>Precision</dt><dd>{probability(ml_metrics.precision)}</dd></div>
          <div><dt>Recall</dt><dd>{probability(ml_metrics.recall)}</dd></div>
          <div><dt>F1</dt><dd>{probability(ml_metrics.f1_score)}</dd></div>
        </dl>
      </section>

      <AuditLog key={report.simulation_id ?? 'example'} entries={audit_logs} winRate={ai_strategy.win_rate_pct} />
    </section>
  );
}
