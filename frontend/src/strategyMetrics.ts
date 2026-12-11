import { decimal, money, percent, signedPercent } from './format';
import type { StrategyMetrics } from './types';

export const strategyMetrics: { key: keyof StrategyMetrics; label: string; format: (value: number | null) => string }[] = [
  { key: 'final_equity', label: 'Краен капитал', format: money },
  { key: 'net_return_pct', label: 'Нетна доходност', format: signedPercent },
  { key: 'max_drawdown_pct', label: 'Макс. спад при затваряне', format: percent },
  { key: 'sharpe_ratio', label: 'Коеф. на Шарп', format: decimal },
];
