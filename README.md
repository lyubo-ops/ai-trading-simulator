# AI-Powered Investment Platform for Simulated Algorithmic Trading

Университетски проект за анализ и симулирана алгоритмична търговия върху исторически данни (01.01.2021 – 31.12.2025) за 20 фиксирани актива (10 крипто и 10 акции от S&P 500).

## Стартиране на цялата система с Docker

```sh
docker compose up -d --build
```

* Уеб интерфейс: [http://localhost:8080](http://localhost:8080)
* REST API документация (Swagger): [http://localhost:8000/docs](http://localhost:8000/docs)
* Спиране на контейнерите (данните в PostgreSQL се запазват): `docker compose down`

## Локално стартиране на тестовете

```sh
python -m pip install -r requirements.txt
python -m pytest tests/ -v
```

## Локално стартиране на фронтенда (само UI)

С инсталиран Node.js 20.19+ (20.x) или 22.12+ можеш да стартираш интерфейса локално:

```sh
cd frontend
npm ci
npm run dev
```

Отвори [http://localhost:5173](http://localhost:5173). За допълнителни инструкции виж [frontend/README.md](frontend/README.md).

## Структура на проекта и разпределение
* `/backend` – FastAPI сървър, PostgreSQL база данни и извличане на данни от Yahoo Finance (**Исмаил**)
* `/ai_engine` – Стационарни технически индикатори, Random Forest класификатор и Walk-Forward оценка (**Любомир**)
* `/backtester` – Двуфазен симулационен двигател (Open/Close) и Risk Management модул (**Любомир**)
* `/frontend` – React + TypeScript потребителски интерфейс, графики и документация (**Калоян**)
* `/contracts` – Договори за форматите на данните и примерни (mock) файлове
* `/docs` – Официална проектна документация
* `/tests` – Автоматизирани Pytest сценарии (266 теста)

## Фиксиран списък с 20 тикера (Yahoo Finance)
* **Крипто (10):** `BTC-USD`, `ETH-USD`, `BNB-USD`, `XRP-USD`, `LTC-USD`, `ADA-USD`, `DOT-USD`, `LINK-USD`, `BCH-USD`, `XLM-USD`
* **Акции S&P 500 (10):** `AAPL`, `MSFT`, `AMZN`, `GOOGL`, `META`, `TSLA`, `BRK-B`, `JPM`, `JNJ`, `V`

## Правила за работа с Git
1. Никой не качва директно в клона `main`.
2. Всеки работи в собствен клон: `git checkout -b feature/име-на-модула`.
3. Преди промяна на входни/изходни данни между модулите, актуализираме файла `contracts/CONTRACTS.md`.
