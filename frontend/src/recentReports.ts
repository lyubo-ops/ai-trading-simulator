import type { SimulationReport } from './types';

const storageKey = 'trading-simulator.recent-reports';
const recentReportLimit = 5;
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface RecentReport {
  id: string;
  ticker: string;
  createdAt: string | null;
}

export function isSimulationId(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

function isRecentReport(value: unknown): value is RecentReport {
  return typeof value === 'object' && value !== null
    && 'id' in value && isSimulationId(value.id)
    && 'ticker' in value && typeof value.ticker === 'string' && value.ticker.trim().length > 0
    && 'createdAt' in value && (value.createdAt === null || typeof value.createdAt === 'string');
}

function readRecentReports(): RecentReport[] | null {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(stored)) return null;

    const recent: RecentReport[] = [];
    for (const entry of stored) {
      if (!isRecentReport(entry)) continue;
      const id = entry.id.toLowerCase();
      if (recent.some(report => report.id === id)) continue;
      recent.push({ id, ticker: entry.ticker, createdAt: entry.createdAt });
      if (recent.length === recentReportLimit) break;
    }
    return recent;
  } catch {
    return null;
  }
}

export function loadRecentReports(): RecentReport[] {
  return readRecentReports() ?? [];
}

export function rememberRecentReport(report: SimulationReport, current: RecentReport[]): RecentReport[] {
  if (!isSimulationId(report.simulation_id)) return current;
  const entry = {
    id: report.simulation_id.toLowerCase(),
    ticker: report.request_params.ticker,
    createdAt: report.created_at ?? null,
  };
  const prepend = (recent: RecentReport[]) =>
    [entry, ...recent.filter(item => item.id !== entry.id)].slice(0, recentReportLimit);
  const updated = prepend(readRecentReports() ?? current);

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(updated));
    return updated;
  } catch {
    return prepend(current);
  }
}
