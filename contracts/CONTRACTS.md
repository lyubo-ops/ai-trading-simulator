# Техническа спецификация и договори за данни (Data Contracts)

Този документ дефинира строгите интерфейси между модулите на системата. Всички разработчици и AI асистенти в редактора трябва да спазват тези формати и математически правила.

---

## 1. Обхват и фиксирани активи (20 тикера)
Период на данните: **01.01.2021 – 31.12.2025** (дневни свещи `1D` от Yahoo Finance).

* **Криптовалути (10):** `BTC-USD`, `ETH-USD`, `BNB-USD`, `XRP-USD`, `LTC-USD`, `ADA-USD`, `DOT-USD`, `LINK-USD`, `BCH-USD`, `XLM-USD`
* **Акции от S&P 500 (10):** `AAPL`, `MSFT`, `AMZN`, `GOOGL`, `META`, `TSLA`, `BRK-B`, `JPM`, `JNJ`, `V`

**Правило за липсващи данни в Data Ingestion модула:**
1. Липсващи дневни стойности (`NaN`) до **3 последователни търговски дни** се попълват чрез `ffill` (forward-fill) само от предходния ден `t-1` за цените (`open`, `high`, `low`, `close`) и с `0` за `volume`.
2. При повече от **3 последователни липсващи търговски дни** се хвърля `ValueError` и симулацията спира.

---

## 2. Договор 1: Data Module (`/backend`) -> AI & Backtester
Функцията за зареждане на исторически данни връща `pandas.DataFrame`, сортиран възходящо по дата, със следните задължителни колони (всички с малки букви):

| Колона | Тип | Описание |
| :--- | :--- | :--- |
| `date` | `str` (`YYYY-MM-DD`) или `DatetimeIndex` | Търговска дата |
| `open` | `float64` | Цена на отваряне `Open(t)` |
| `high` | `float64` | Най-висока цена `High(t)` |
| `low` | `float64` | Най-ниска цена `Low(t)` |
| `close` | `float64` | Цена на затваряне `Close(t)` |
| `volume` | `float64` | Изтъргуван обем `Volume(t)` |

---

## 3. Договор 2: AI Module (`/ai_engine`) -> Backtester (`/backtester`)

### Математическо правило на модела:
* **Индикатори `X(t)`:** Изчисляват се само с данни до `Close(t)` включително. Първите редове с `NaN` заради прозорците на индикаторите се изрязват чрез `dropna()`.
* **Целева променлива `Y(t)`:** Бинарна променлива. `Y(t) = 1`, ако `Close(t+1) - Close(t) > 0`, иначе `Y(t) = 0`.
* **Модел:** `RandomForestClassifier(random_state=42)` с Walk-Forward валидация (плъзгащи прозорци без застъпване на тестовите периоди и 1-дневен *purge* на границата между обучение и тест).

### Изходен формат на главната функция в `ai_engine/predictor.py`:
```python
def generate_ai_predictions(
    df_ohlcv: pd.DataFrame,
    train_years: int = 3,
    test_months: int = 6,
    random_state: int = 42,
    purge_days: int = 1,
) -> dict:
    return {
        "signals_df": df_signals,  # DataFrame с колони: ["date", "open", "high", "low", "close", "prob_up"]
        "ml_metrics": {
            "accuracy": 0.564,
            "precision": 0.581,
            "recall": 0.542,
            "f1_score": 0.561,
        },
    }
```
