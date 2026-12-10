import { AuditLog } from './AuditLog';
import { EquityChart } from './EquityChart';
import { date, decimal, money, percent, probability, signedPercent } from './format';
import type { SimulationReport, StrategyMetrics } from './types';

const metrics: { key: keyof StrategyMetrics; label: string; format: (value: number | null) => string }[] = [
  { key: 'final_equity', label: 'Краен капитал', format: money },
  { key: 'net_return_pct', label: 'Нетна доходност', format: signedPercent },
  { key: 'max_drawdown_pct', label: 'Макс. спад', format: percent },
  { key: 'sharpe_ratio', label: 'Коеф. на Шарп', format: decimal },
];

export function Report({ report, example }: { report: SimulationReport; example: boolean }) {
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

      <div className="metric-grid" aria-label="Портфейлни показатели">
        {metrics.map(({ key, label, format }) => (
          <section className="panel metric-card" key={key}>
            <h2>{label}</h2>
            <strong data-tone={key === 'net_return_pct' && ai_strategy[key] !== null ? (ai_strategy[key] >= 0 ? 'positive' : 'warning') : undefined}>
              {format(ai_strategy[key])}
            </strong>
            <p>Купи и дръж <span>{format(buy_and_hold[key])}</span></p>
          </section>
        ))}
      </div>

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
