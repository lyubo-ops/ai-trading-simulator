# Trading Simulator · Frontend

Едностраничен интерфейс на React и TypeScript за исторически симулации. При отваряне се вижда обозначен примерен отчет за BTC-USD. Бутонът „Стартирай симулация“ изпраща въведените параметри към FastAPI и показва върнатия отчет.

## Стартиране

Нужен е Node.js 20.19+ (20.x) или 22.12+.

```sh
cd frontend
npm ci
npm run dev
```

Отвори [http://localhost:5173](http://localhost:5173). В режим на разработка Vite препраща `/api/v1` към `http://127.0.0.1:8000`. За изпълнение на симулации стартирай бекенда с неговата база данни. FastAPI интеграцията е в [PR #3](https://github.com/lyubo-ops/ai-trading-simulator/pull/3) към момента на първата версия.

Интерфейсът използва `GET /api/v1/assets` и `POST /api/v1/simulations/run`. При публикуване сервирай `dist/` с препращане на `/api/v1` към FastAPI или задай например `VITE_API_BASE_URL=https://example.org/api/v1` преди компилация, като разрешиш адреса на фронтенда в CORS настройките на бекенда.

## Проверка и компилация

```sh
npm run typecheck
npm run build
npm run preview
```

Графиките използват [TradingView Lightweight Charts™](https://www.tradingview.com/). TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/
