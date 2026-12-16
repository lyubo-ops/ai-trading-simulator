import { decimal, money } from './format';
import type { StrategyMetrics } from './types';

const percent = new Intl.NumberFormat('bg-BG', { style: 'percent', maximumFractionDigits: 2 });
const signedPercent = new Intl.NumberFormat('bg-BG', {
  style: 'percent',
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const signedDifference = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const signedMoneyDifference = new Intl.NumberFormat('bg-BG', {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'code',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

export const strategyMetrics: { key: keyof StrategyMetrics; label: string; format: (value: number | null) => string }[] = [
  { key: 'final_equity', label: 'Краен капитал', format: money },
  { key: 'net_return_pct', label: 'Нетна доходност', format: value => value === null ? '—' : signedPercent.format(value / 100) },
  { key: 'max_drawdown_pct', label: 'Макс. спад при затваряне', format: value => value === null ? '—' : percent.format(value / 100) },
  { key: 'sharpe_ratio', label: 'Коеф. на Шарп', format: decimal },
];

export function strategyDifference(key: keyof StrategyMetrics, ai: number | null, benchmark: number | null) {
  if (ai === null || benchmark === null) return null;
  const value = ai - benchmark;
  if (!Number.isFinite(value)) return null;

  const favorable = key === 'max_drawdown_pct' ? -value : value;
  const tone = Math.abs(value) < 0.005 ? undefined : favorable > 0 ? 'positive' : 'warning';
  if (key === 'final_equity') return { label: signedMoneyDifference.format(value), tone };
  const unit = key === 'sharpe_ratio' ? '' : ' п.п.';
  return { label: signedDifference.format(value) + unit, tone };
}
