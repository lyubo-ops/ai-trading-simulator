export type AssetClass = "CRYPTO" | "STOCK";

export interface Asset {
  ticker: string;
  name: string;
  asset_type: AssetClass;
  calendar_days: number;
}

export interface SimulationRequest {
  ticker: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  t_buy: number;
  t_sell: number;
  max_position_pct: number;
  max_drawdown_limit: number;
  random_state?: number;
}

export interface ModelMetrics {
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1_score: number | null;
}

export interface StrategyMetrics {
  final_equity: number | null;
  net_return_pct: number | null;
  max_drawdown_pct: number | null;
  sharpe_ratio: number | null;
}

export interface AiStrategyMetrics extends StrategyMetrics {
  win_rate_pct: number | null;
  total_trades: number | null;
  circuit_breaker_triggered: boolean | null;
}

export interface PortfolioMetrics {
  ai_strategy: AiStrategyMetrics;
  buy_and_hold: StrategyMetrics;
}

export interface EquityPoint {
  date: string;
  close_price: number;
  ai_equity_close: number;
  bnh_equity_close: number;
  drawdown_close_pct: number;
}

export type AuditAction = "BUY" | "SELL" | "FORCE_SELL" | "FORCE_SELL_AT_OPEN";
export type AuditStatus = "EXECUTED" | "REJECTED_BY_RISK";

export interface AuditLogEntry {
  signal_date: string;
  execution_date: string | null;
  prob_up: number | null;
  action: AuditAction;
  status: AuditStatus;
  execution_price: number | null;
  units: number;
  fee_paid: number;
  reason: string;
}

export interface EngineInfo {
  ai_engine: "ai_engine" | "fallback";
  backtester: "backtester" | "fallback";
}

export interface SimulationReport {
  simulation_id?: string;
  created_at?: string | null;
  execution_time_ms?: number | null;
  random_state?: number;
  commission?: number;
  engines?: EngineInfo | null;
  request_params: Omit<SimulationRequest, "random_state">;
  ml_metrics: ModelMetrics;
  portfolio_metrics: PortfolioMetrics;
  equity_curve: EquityPoint[];
  audit_logs: AuditLogEntry[];
}
