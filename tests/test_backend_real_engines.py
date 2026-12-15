"""
Интеграция с реалните модули на съотборниците: /ai_engine и /backtester.

* backend намира реалните `generate_ai_predictions` и `run_backtest` и ги вика с
  техните сигнатури (keyword аргументи за backtester-а);
* изходът на backtester-а се превежда към contracts/mock_backtest_response.json и се
  записва в базата, без да нарушава нито едно DB ограничение (вкл. FORCE_SELL,
  FORCE_SELL_AT_OPEN и REJECTED_BY_RISK);
* пълният цикъл през /api/v1/simulations/run е детерминиран и под 5 секунди;
* твърде кратък период за AI модула (ValueError) -> HTTP 422, без запис.
"""

from __future__ import annotations

import time
import uuid
from collections import Counter

import pandas as pd
import pytest
from sqlalchemy import func, select

from backend.models import AuditLog, SimulationRun
from backend.schemas import EngineInfo, SimulationRequest, SimulationResponse
from backend.services.data_ingestion import MarketDataService
from backend.services.simulation_service import (
    EngineAdapters,
    SimulationService,
    backtester_output_to_contract,
    resolve_engines,
)
from tests.conftest import API, FakeDownloader, random_walk, run_body

RESULT_KEYS = ("request_params", "ml_metrics", "portfolio_metrics", "equity_curve",
               "audit_logs")
ML_METRICS = {"accuracy": 0.5, "precision": 0.5, "recall": 0.5, "f1_score": 0.5}


def counts(session_factory) -> tuple[int, int]:
    with session_factory() as s:
        return (s.scalar(select(func.count()).select_from(SimulationRun)),
                s.scalar(select(func.count()).select_from(AuditLog)))


def signals(rows: list[tuple[float, float, float]], start: str = "2024-01-01") -> pd.DataFrame:
    """(open, close, prob_up) -> signals_df по Договор 2."""
    dates = pd.date_range(start, periods=len(rows), freq="D").strftime("%Y-%m-%d")
    o, c, p = zip(*rows)
    return pd.DataFrame({"date": dates, "open": o, "high": [max(a, b) for a, b in zip(o, c)],
                         "low": [min(a, b) for a, b in zip(o, c)], "close": c, "prob_up": p})


def test_resolve_engines_picks_the_real_modules():
    info = resolve_engines().info
    assert info == EngineInfo(ai_engine="ai_engine", backtester="backtester")


# ==============================================================================
# Превод: изход на backtester -> договора
# ==============================================================================


def test_backtester_output_is_translated_to_the_contract():
    sig = signals([(100, 101, 0.7), (100, 102, 0.5), (90, 91, 0.7), (91, 92, 0.5)])
    raw = {
        "portfolio_metrics": {
            "final_capital": 9800.0, "net_return_pct": -2.0, "max_drawdown_pct": 3.1,
            "sharpe_ratio": -0.3, "win_rate_pct": 0.0, "total_trades": 2,
            "closed_round_trips": 1, "total_fees_paid": 5.0, "circuit_breaker_triggered": True,
            "bnh_final_capital": 9100.0, "bnh_net_return_pct": -9.0,
            "bnh_max_drawdown_pct": 12.0, "bnh_sharpe_ratio": -1.1,
        },
        "equity_curve": [{"date": "2024-01-01", "ai_equity": 10000.0, "bnh_equity": 10090.0,
                          "ai_drawdown": 0.0}],
        "audit_logs": [
            {"signal_date": "2024-01-02", "execution_date": "2024-01-03", "prob_up": 0.5,
             "action": "SELL", "status": "FORCE_SELL", "execution_price": 90.0,
             "units": 1.0, "fee_paid": 0.09, "reason": "Max drawdown limit breached at market close"},
            {"signal_date": "2024-01-03", "execution_date": "2024-01-03", "prob_up": 0.7,
             "action": "SELL", "status": "FORCE_SELL_AT_OPEN", "execution_price": 90.0,
             "units": 1.0, "fee_paid": 0.09, "reason": "Max drawdown limit breached at market open"},
            {"signal_date": "2024-01-02", "execution_date": None, "prob_up": 0.7,
             "action": "BUY", "status": "REJECTED_BY_RISK", "execution_price": None,
             "units": 0.0, "fee_paid": 0.0,
             "reason": "Pending BUY canceled due to circuit breaker at market open"},
            {"signal_date": "2024-01-03", "execution_date": None, "prob_up": 0.7,
             "action": "BUY", "status": "REJECTED_BY_RISK", "execution_price": None,
             "units": 0.0, "fee_paid": 0.0, "reason": "Circuit breaker active: BUY signal rejected"},
        ],
    }
    out = backtester_output_to_contract(raw, sig)

    assert out["portfolio_metrics"] == {
        "ai_strategy": {"final_equity": 9800.0, "net_return_pct": -2.0, "max_drawdown_pct": 3.1,
                        "sharpe_ratio": -0.3, "win_rate_pct": 0.0, "total_trades": 2,
                        "circuit_breaker_triggered": True},
        "buy_and_hold": {"final_equity": 9100.0, "net_return_pct": -9.0,
                         "max_drawdown_pct": 12.0, "sharpe_ratio": -1.1},
    }
    assert out["equity_curve"] == [{"date": "2024-01-01", "close_price": 101.0,
                                    "ai_equity_close": 10000.0, "bnh_equity_close": 10090.0,
                                    "drawdown_close_pct": 0.0}]
    force, force_open, cancel_open, reject_close = out["audit_logs"]
    assert (force["action"], force["status"], force["prob_up"]) == ("FORCE_SELL", "EXECUTED", None)
    assert (force_open["action"], force_open["status"], force_open["prob_up"]) == \
        ("FORCE_SELL_AT_OPEN", "EXECUTED", None)
    assert cancel_open["phase"] == "OPEN" and cancel_open["execution_date"] == "2024-01-03"
    assert "phase" not in reject_close and reject_close["execution_date"] is None
    assert raw["audit_logs"][0]["status"] == "FORCE_SELL"  # входът не се променя


def test_contract_shaped_output_passes_through_unchanged(mock_backtest_response):
    sig = pd.DataFrame({"date": [p["date"] for p in mock_backtest_response["equity_curve"]],
                        "close": [p["close_price"] for p in mock_backtest_response["equity_curve"]]})
    out = backtester_output_to_contract(mock_backtest_response, sig)
    for key in ("portfolio_metrics", "equity_curve", "audit_logs"):
        assert out[key] == mock_backtest_response[key]


# ==============================================================================
# Реалният run_backtest -> превод -> запис (DB ограниченията се проверяват от SQLite)
# ==============================================================================


GAP_AT_OPEN = [(100, 100, 0.70), (100, 100, 0.50), (30, 30, 0.70), (30, 30, 0.50)]
BREACH_AT_CLOSE = [(100, 100, 0.70), (100, 30, 0.50), (30, 30, 0.50), (30, 30, 0.50)]


@pytest.mark.parametrize("rows,expected", [
    (GAP_AT_OPEN, {("BUY", "EXECUTED"), ("FORCE_SELL_AT_OPEN", "EXECUTED"),
                   ("BUY", "REJECTED_BY_RISK")}),
    (BREACH_AT_CLOSE, {("BUY", "EXECUTED"), ("FORCE_SELL", "EXECUTED")}),
])
def test_real_backtester_risk_events_are_persisted(session_factory, rows, expected):
    md = MarketDataService(session_factory, downloader=FakeDownloader(random_walk()))
    engines = EngineAdapters(
        ai=lambda df, seed: {"signals_df": signals(rows), "ml_metrics": ML_METRICS},
        backtest=resolve_engines().backtest,
        info=EngineInfo(ai_engine="fallback", backtester="backtester"))
    service = SimulationService(session_factory, md, engines)

    res = service.run(SimulationRequest(ticker="BTC-USD"))

    assert {(a.action, a.status) for a in res.audit_logs} == expected
    assert res.portfolio_metrics.ai_strategy.circuit_breaker_triggered is True
    assert counts(session_factory) == (1, len(res.audit_logs))
    assert service.get(res.simulation_id).audit_logs == res.audit_logs
    for log in res.audit_logs:
        if log.action.startswith("FORCE_SELL"):
            assert log.prob_up is None and log.execution_price == 30.0


# ==============================================================================
# Пълният цикъл през API с реалните двигатели
# ==============================================================================


@pytest.mark.parametrize("ticker,frame", [
    ("BTC-USD", lambda: random_walk()),
    ("AAPL", lambda: random_walk(start="2021-01-04", freq="B", seed=11)),
])
def test_real_pipeline_is_deterministic_persisted_and_under_5s(real_client, downloader,
                                                               session_factory, ticker, frame):
    downloader.frame = frame()
    results = []
    for _ in range(2):
        t0 = time.perf_counter()
        r = real_client.post(f"{API}/simulations/run", json=run_body(ticker=ticker))
        wall = time.perf_counter() - t0
        assert r.status_code == 201, r.text
        assert wall < 5.0, f"HTTP заявката отне {wall:.2f} s"
        results.append(SimulationResponse.model_validate(r.json()).model_dump(mode="json"))

    first, second = results
    assert first["engines"] == {"ai_engine": "ai_engine", "backtester": "backtester"}
    for key in RESULT_KEYS:
        assert first[key] == second[key], f"{key} се различава между двете извиквания"
    # walk-forward: 3 години обучение -> кривата започва след 2024-01-01
    assert first["equity_curve"][0]["date"] >= "2024-01-01"
    assert len(first["equity_curve"]) > 300 and first["audit_logs"]

    sim_id = uuid.UUID(first["simulation_id"])
    stored = real_client.get(f"{API}/simulations/{sim_id}").json()
    for key in RESULT_KEYS:
        assert stored[key] == first[key]
    with session_factory() as s:
        n_logs = s.scalar(select(func.count()).select_from(AuditLog)
                          .where(AuditLog.simulation_run_id == sim_id))
    assert n_logs == len(first["audit_logs"])


def test_tight_drawdown_limit_triggers_circuit_breaker_end_to_end(real_client, downloader):
    downloader.frame = random_walk(start="2021-01-04", freq="B", seed=11)
    r = real_client.post(f"{API}/simulations/run",
                         json=run_body(ticker="AAPL", max_drawdown_limit=0.05))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["portfolio_metrics"]["ai_strategy"]["circuit_breaker_triggered"] is True
    kinds = Counter((a["action"], a["status"]) for a in body["audit_logs"])
    assert kinds[("BUY", "REJECTED_BY_RISK")] > 0
    assert kinds[("FORCE_SELL", "EXECUTED")] + kinds[("FORCE_SELL_AT_OPEN", "EXECUTED")] > 0


def test_short_period_uses_the_ai_engines_fallback_split(real_client):
    # < 3 години: ai_engine минава на 60/20 % разделяне вместо 3г/6м walk-forward
    r = real_client.post(f"{API}/simulations/run",
                         json=run_body(start_date="2025-01-01", end_date="2025-12-31"))
    assert r.status_code == 201, r.text
    assert r.json()["equity_curve"][0]["date"] > "2025-01-01"


def test_period_too_short_for_the_ai_engine_is_422(real_client, session_factory):
    # ~90 дни -> под 60 реда след 50-дневния warm-up на индикаторите -> ValueError
    r = real_client.post(f"{API}/simulations/run",
                         json=run_body(start_date="2025-10-01", end_date="2025-12-31"))
    assert r.status_code == 422, r.text
    assert r.json()["error"] == "EngineInputError"
    assert counts(session_factory) == (0, 0)
