"""
Общи fixtures и фабрики за тестовете на /backend.

Тестова база данни (`session_factory`):
  * по подразбиране – НОВА SQLite база в паметта за всеки тест (StaticPool, за да
    виждат една и съща база и нишките на FastAPI TestClient);
  * при зададен `TEST_DATABASE_URL` (напр.
    postgresql+psycopg2://trading:trading@localhost:5432/trading_platform_test) –
    реален PostgreSQL: всеки тест работи в една външна транзакция, а COMMIT-ите на
    приложението стават SAVEPOINT-и (join_transaction_mode="create_savepoint");
    след теста всичко се връща с ROLLBACK. Използвай ОТДЕЛНА тестова база –
    схемата се пресъздава в началото на сесията.

Без мрежа: yfinance се подменя с `FakeDownloader`.
"""

from __future__ import annotations

import json
import os
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from backend.database import Base, create_session_factory, init_db
from backend.models import AuditAction, AuditLog, AuditStatus, Phase, SimulationRun

REPO_ROOT = Path(__file__).resolve().parents[1]
MOCK_BACKTEST_RESPONSE = REPO_ROOT / "contracts" / "mock_backtest_response.json"
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")
API = "/api/v1"


def load_contract_json(path: Path) -> dict[str, Any]:
    """
    Чете JSON файл от contracts/ БЕЗ да го променя. Ако съдържанието е оградено
    с markdown блок (```json ... ```), оградата се игнорира.
    """
    lines = path.read_text(encoding="utf-8").strip().splitlines()
    if lines and lines[0].lstrip().startswith("```"):
        lines = lines[1:]
    if lines and lines[-1].strip() == "```":
        lines = lines[:-1]
    return json.loads("\n".join(lines))


# ==============================================================================
# Тестова база данни
# ==============================================================================


def _sqlite_engine() -> Engine:
    engine = create_engine("sqlite://", poolclass=StaticPool,
                           connect_args={"check_same_thread": False})
    event.listen(engine, "connect", lambda conn, _: conn.execute("PRAGMA foreign_keys=ON"))
    init_db(engine)
    return engine


@pytest.fixture(scope="session")
def pg_engine() -> Iterator[Engine | None]:
    if not TEST_DATABASE_URL:
        yield None
        return
    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True,
                           connect_args={"options": "-c timezone=UTC"})
    Base.metadata.drop_all(engine)  # чиста схема за всяка тестова сесия
    init_db(engine)
    yield engine
    engine.dispose()


@pytest.fixture()
def session_factory(pg_engine) -> Iterator[sessionmaker[Session]]:
    """Изолирана база за всеки тест (виж docstring-а на модула)."""
    if pg_engine is None:
        engine = _sqlite_engine()
        yield create_session_factory(engine)
        engine.dispose()
        return

    connection = pg_engine.connect()
    outer = connection.begin()
    yield sessionmaker(bind=connection, autoflush=False, expire_on_commit=False,
                       join_transaction_mode="create_savepoint")
    outer.rollback()
    connection.close()


# ==============================================================================
# Синтетични пазарни данни и подмяна на yfinance
# ==============================================================================


def random_walk(start: str = "2021-01-01", end: str = "2025-12-31", seed: int = 0,
                freq: str = "D") -> pd.DataFrame:
    """Детерминиран, OHLC-консистентен геометричен random walk (DatetimeIndex `date`)."""
    idx = pd.date_range(start, end, freq=freq)
    rng = np.random.default_rng(seed)
    close = 100.0 * np.exp(np.cumsum(rng.normal(0.0005, 0.03, len(idx))))
    open_ = np.concatenate([[100.0], close[:-1]]) * np.exp(rng.normal(0, 0.01, len(idx)))
    high = np.maximum(open_, close) * (1 + np.abs(rng.normal(0, 0.01, len(idx))))
    low = np.minimum(open_, close) * (1 - np.abs(rng.normal(0, 0.01, len(idx))))
    return pd.DataFrame({"open": open_, "high": high, "low": low, "close": close,
                         "volume": rng.uniform(1e6, 1e7, len(idx))},
                        index=pd.DatetimeIndex(idx, name="date"))


class FakeDownloader:
    """Заместител на yfinance: връща фиксиран DataFrame и брои извикванията."""

    def __init__(self, frame: pd.DataFrame) -> None:
        self.frame = frame
        self.calls: list[str] = []

    def __call__(self, ticker: str, start: date, end: date) -> pd.DataFrame:
        self.calls.append(ticker)
        return self.frame.copy()


# ==============================================================================
# FastAPI клиент
# ==============================================================================


@pytest.fixture()
def downloader() -> FakeDownloader:
    return FakeDownloader(random_walk())


def _make_client(session_factory, downloader, *, real_engines: bool) -> Iterator[TestClient]:
    from backend.main import (
        app,
        get_db_session_factory,
        get_engine_adapters,
        get_market_data_service,
    )
    from backend.services.data_ingestion import MarketDataService
    from backend.services.simulation_service import fallback_engines, resolve_engines

    engines = resolve_engines() if real_engines else fallback_engines()
    app.dependency_overrides[get_db_session_factory] = lambda: session_factory
    app.dependency_overrides[get_market_data_service] = \
        lambda: MarketDataService(session_factory, downloader=downloader)
    app.dependency_overrides[get_engine_adapters] = lambda: engines
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def client(session_factory, downloader) -> Iterator[TestClient]:
    """
    TestClient върху тестовата база и фалшивия downloader (без lifespan/init_db).
    Ползва детерминирания fallback двигател – тестовете на API слоя не зависят от
    /ai_engine и /backtester (те се покриват от `real_client`).
    """
    yield from _make_client(session_factory, downloader, real_engines=False)


@pytest.fixture()
def real_client(session_factory, downloader) -> Iterator[TestClient]:
    """Като `client`, но с реалните /ai_engine и /backtester (интеграционни тестове)."""
    yield from _make_client(session_factory, downloader, real_engines=True)


def run_body(**overrides: Any) -> dict[str, Any]:
    return {"ticker": "BTC-USD", "start_date": "2021-01-01", "end_date": "2025-12-31",
            "initial_capital": 10000.0, "t_buy": 0.60, "t_sell": 0.45,
            "max_position_pct": 0.25, "max_drawdown_limit": 0.15, **overrides}


@pytest.fixture(scope="session")
def mock_backtest_response() -> dict[str, Any]:
    return load_contract_json(MOCK_BACKTEST_RESPONSE)


def make_run(**overrides: Any) -> SimulationRun:
    data: dict[str, Any] = dict(
        ticker="BTC-USD",
        start_date=date(2021, 1, 1),
        end_date=date(2025, 12, 31),
        initial_capital=10_000.0,
        t_buy=0.60,
        t_sell=0.45,
        max_position_pct=0.25,
        max_drawdown_limit=0.15,
        commission=0.001,
        random_state=42,
        params_hash="0" * 64,
        equity_curve=[{"date": "2024-01-01", "close_price": 42200.0, "ai_equity_close": 10000.0,
                       "bnh_equity_close": 10000.0, "drawdown_close_pct": 0.0}],
    )
    data.update(overrides)
    return SimulationRun(**data)


T, T1 = date(2024, 1, 4), date(2024, 1, 5)  # Close(t) -> Open(t+1)

# Валидни шаблони за всяка допустима комбинация (виж AuditLog docstring)
LOG_TEMPLATES: dict[str, dict[str, Any]] = {
    "buy_executed": dict(action=AuditAction.BUY, status=AuditStatus.EXECUTED, phase=Phase.OPEN,
                         signal_date=T, execution_date=T1, prob_up=0.68,
                         execution_price=42300.0, units=0.05904, fee_paid=2.50),
    "sell_executed": dict(action=AuditAction.SELL, status=AuditStatus.EXECUTED, phase=Phase.OPEN,
                          signal_date=T, execution_date=T1, prob_up=0.41,
                          execution_price=44250.0, units=0.05904, fee_paid=2.61),
    "force_sell_executed": dict(action=AuditAction.FORCE_SELL, status=AuditStatus.EXECUTED,
                                phase=Phase.OPEN, signal_date=T, execution_date=T1, prob_up=None,
                                execution_price=36000.0, units=0.05904, fee_paid=2.13),
    "force_sell_at_open": dict(action=AuditAction.FORCE_SELL_AT_OPEN, status=AuditStatus.EXECUTED,
                               phase=Phase.OPEN, signal_date=T1, execution_date=T1, prob_up=None,
                               execution_price=30000.0, units=0.05904, fee_paid=1.77),
    "rejected_close": dict(action=AuditAction.BUY, status=AuditStatus.REJECTED_BY_RISK,
                           phase=Phase.CLOSE, signal_date=T, execution_date=T1, prob_up=0.72,
                           execution_price=None, units=0.0, fee_paid=0.0),
    "rejected_close_no_exec_date": dict(action=AuditAction.BUY,
                                        status=AuditStatus.REJECTED_BY_RISK, phase=Phase.CLOSE,
                                        signal_date=T, execution_date=None, prob_up=0.72,
                                        execution_price=None, units=0.0, fee_paid=0.0),
    "rejected_open": dict(action=AuditAction.BUY, status=AuditStatus.REJECTED_BY_RISK,
                          phase=Phase.OPEN, signal_date=T, execution_date=T1, prob_up=0.66,
                          execution_price=None, units=0.0, fee_paid=0.0),
}


def make_log(kind: str, sequence: int = 0, **overrides: Any) -> AuditLog:
    data = {**LOG_TEMPLATES[kind], "sequence": sequence, "reason": kind}
    data.update(overrides)
    return AuditLog(**data)
