import { AuditLog } from './AuditLog';
import { EquityChart } from './EquityChart';
import { RunComparison } from './RunComparison';
import { date, money, probability } from './format';
import { strategyDifference, strategyMetrics } from './strategyMetrics';
import type { SimulationReport } from './types';
import './comparison.css';
import './portfolio-summary.css';

interface ReportProps {
  report: SimulationReport;
  example: boolean;
  previousReport?: SimulationReport;
  assetName?: string;
}

export function Report({ report, example, previousReport, assetName }: ReportProps) {
  const { request_params, ml_metrics, portfolio_metrics, equity_curve, audit_logs } = report;
  const { ai_strategy, buy_and_hold } = portfolio_metrics;
  const { initial_capital, ticker } = request_params;
  const title = assetName?.trim() || ticker;
  const first = equity_curve[0];
  const last = equity_curve.at(-1);
  const period = first && last ? date(first.date) + ' – ' + date(last.date) : 'Няма отчетен тестов период';
  const fallback = report.engines?.ai_engine === 'fallback' || report.engines?.backtester === 'fallback';
  const status = fallback ? 'Резервен режим'
    : ai_strategy.circuit_breaker_triggered ? 'Задействан лимит за спад' : 'Завършена';

  return (
    <section className="report" id="simulation-report" aria-labelledby="report-title">
      <header className="report-heading">
        <div>
          <div className="report-title-line">
            <h1 id="report-title">{title}</h1>
            {title !== ticker && <span className="report-ticker">{ticker}</span>}
          </div>
          <ul className="report-metadata">
            <li>Тестов период <strong>{period}</strong></li>
            <li>Начален капитал <strong>{money(initial_capital)}</strong></li>
            {report.simulation_id && <li>Отчет <code title={report.simulation_id}>{report.simulation_id.slice(0, 8)}</code></li>}
          </ul>
        </div>
        {!example && <span className="status-chip report-status" data-tone={fallback || ai_strategy.circuit_breaker_triggered ? 'warning' : 'positive'}>{status}</span>}
      </header>

      <EquityChart points={equity_curve} initialCapital={initial_capital} />

      <section className="portfolio-summary" aria-labelledby="portfolio-summary-title">
        <h2 id="portfolio-summary-title" className="sr-only">Портфейлни показатели</h2>
        <div className="metric-grid">
          {strategyMetrics.map(({ key, label, format }) => {
            const ai = ai_strategy[key];
            const benchmark = buy_and_hold[key];
            const difference = strategyDifference(key, ai, benchmark);
            return (
              <section className="panel metric-card" key={key}>
                <h3>{label}</h3>
                <strong data-tone={key === 'net_return_pct' && ai !== null && ai !== 0 ? (ai > 0 ? 'positive' : 'warning') : undefined}>
                  {format(ai)}
                </strong>
                <p>
                  <span>Купи и дръж <b>{format(benchmark)}</b></span>
                  {difference && <span className="metric-difference" data-tone={difference.tone}>
                    <span className="sr-only">Разлика спрямо „Купи и дръж“ </span>{difference.label}
                  </span>}
                </p>
              </section>
            );
          })}
        </div>
      </section>

      <details id="strategy-comparison" className="panel report-disclosure">
        <summary className="report-disclosure-summary">Сравнение на стратегиите</summary>
        <div className="comparison-panel">
          <table className="comparison-table" aria-label="Сравнение на стратегиите">
            <thead>
              <tr>
                <th scope="col">Показател</th>
                <th scope="col">AI стратегия</th>
                <th scope="col">Купи и дръж</th>
                <th scope="col">Разлика</th>
              </tr>
            </thead>
            <tbody>
              {strategyMetrics.map(({ key, label, format }) => {
                const ai = ai_strategy[key];
                const benchmark = buy_and_hold[key];
                const difference = strategyDifference(key, ai, benchmark);
                return (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    <td>{format(ai)}</td>
                    <td>{format(benchmark)}</td>
                    <td className="comparison-difference" data-tone={difference?.tone}>{difference?.label ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

      {!example && <RunComparison latest={report} previous={previousReport} />}

      <AuditLog key={report.simulation_id ?? 'example'} entries={audit_logs} winRate={ai_strategy.win_rate_pct} />

      <details className="panel report-disclosure">
        <summary className="report-disclosure-summary">Оценка на модела</summary>
        <div className="diagnostics">
          <p>Посока на следващото затваряне</p>
          <dl>
            <div><dt>Accuracy</dt><dd>{probability(ml_metrics.accuracy)}</dd></div>
            <div><dt>Precision</dt><dd>{probability(ml_metrics.precision)}</dd></div>
            <div><dt>Recall</dt><dd>{probability(ml_metrics.recall)}</dd></div>
            <div><dt>F1</dt><dd>{probability(ml_metrics.f1_score)}</dd></div>
          </dl>
        </div>
      </details>
    </section>
  );
}
