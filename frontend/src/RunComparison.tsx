import { date, decimal, money, percent, probability } from './format';
import { strategyMetrics } from './strategyMetrics';
import type { SimulationReport } from './types';
import './comparison.css';

type ReportColumn = {
  label: string;
  report: SimulationReport;
};

type ComparisonRow = {
  label: string;
  value: (report: SimulationReport) => string;
};

const parameters: ComparisonRow[] = [
  {
    label: 'Период на данните',
    value: ({ request_params }) => date(request_params.start_date) + ' – ' + date(request_params.end_date),
  },
  { label: 'Начален капитал', value: ({ request_params }) => money(request_params.initial_capital) },
  { label: 'Праг за покупка', value: ({ request_params }) => probability(request_params.t_buy) },
  { label: 'Праг за продажба', value: ({ request_params }) => probability(request_params.t_sell) },
  { label: 'Макс. позиция', value: ({ request_params }) => probability(request_params.max_position_pct) },
  { label: 'Лимит за спад', value: ({ request_params }) => probability(request_params.max_drawdown_limit) },
];


const aiRows: ComparisonRow[] = [
  ...strategyMetrics.map(({ key, label, format }) => ({
    label,
    value: ({ portfolio_metrics }: SimulationReport) => format(portfolio_metrics.ai_strategy[key]),
  })),
  { label: 'Общо сделки', value: ({ portfolio_metrics }) => decimal(portfolio_metrics.ai_strategy.total_trades) },
  { label: 'Печеливши сделки', value: ({ portfolio_metrics }) => percent(portfolio_metrics.ai_strategy.win_rate_pct) },
];

const buyAndHoldRows: ComparisonRow[] = strategyMetrics.map(({ key, label, format }) => ({
  label,
  value: ({ portfolio_metrics }) => format(portfolio_metrics.buy_and_hold[key]),
}));

function ComparisonRows({ rows, columns }: { rows: ComparisonRow[]; columns: ReportColumn[] }) {
  return rows.map(({ label, value }) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {columns.map(({ label: column, report }) => <td key={column}>{value(report)}</td>)}
    </tr>
  ));
}

export function RunComparison({ latest, previous }: { latest: SimulationReport; previous?: SimulationReport }) {
  const columns: ReportColumn[] = previous
    ? [{ label: 'Предишна', report: previous }, { label: 'Последна', report: latest }]
    : [{ label: 'Последна', report: latest }];

  return (
    <details id="run-comparison" className="panel report-disclosure">
      <summary className="report-disclosure-summary">
        {previous ? 'Сравнение на симулациите' : 'Параметри на симулацията'}
      </summary>
      <div className="comparison-panel">
        <table className="comparison-table">
          <thead>
            <tr>
              <th scope="col">Показател</th>
              {columns.map(({ label, report }) => (
                <th scope="col" key={label}>{label} · {report.request_params.ticker}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <ComparisonRows rows={parameters} columns={columns} />
          </tbody>
          {previous && (
            <>
              <tbody>
                <tr className="comparison-group"><th colSpan={3} scope="rowgroup">AI стратегия</th></tr>
                <ComparisonRows rows={aiRows} columns={columns} />
              </tbody>
              <tbody>
                <tr className="comparison-group"><th colSpan={3} scope="rowgroup">Купи и дръж</th></tr>
                <ComparisonRows rows={buyAndHoldRows} columns={columns} />
              </tbody>
            </>
          )}
        </table>
      </div>
    </details>
  );
}
