# Trading Simulator · Frontend

Едностраничен интерфейс на React и TypeScript за исторически симулации.

## Локално стартиране

Нужни са Node.js 20.19+ (20.x) или 22.12+, npm и локално копие на репото. Ако го клонираш за първи път, можеш да вземеш директно клона за фронтенда.

```sh
git clone --branch feature/frontend https://github.com/lyubo-ops/ai-trading-simulator.git
cd ai-trading-simulator
```

Инсталирай зависимостите и пусни Vite от корена на репото.

```sh
cd frontend
npm ci
npm run dev
```

Отвори [http://localhost:5173](http://localhost:5173) или адреса, който Vite изписва в терминала. При отваряне ще видиш примерен отчет за BTC-USD. За разглеждане на примерния отчет е достатъчен само Vite. Бутонът „Стартирай симулация“ използва FastAPI, затова за нов отчет стартирай и бекенда.

На Windows можеш да използваш `npm.cmd ci` и `npm.cmd run dev`, ако PowerShell блокира `npm.ps1`. За да спреш Vite, натисни `Ctrl+C` в неговия терминал.

## Локално стартиране с FastAPI и PostgreSQL

FastAPI и Compose конфигурацията са в клона `feature/backend`. Можеш да ги стартираш от отделна работна папка и да оставиш Vite да работи в клона за фронтенда. [Backend PR #3](https://github.com/lyubo-ops/ai-trading-simulator/pull/3)

Отвори втори терминал в корена на репото. Подготви отделната работна папка и пусни контейнерите.

```sh
git fetch origin
git worktree add --detach ../ai-trading-simulator-backend origin/feature/backend
cd ../ai-trading-simulator-backend
docker compose up -d --build
```

При следващо стартиране използвай същата backend папка. Ако работиш с Podman Desktop, стартирай Podman машината и използвай `podman compose up -d --build` при наличен Compose provider. [Podman Compose](https://docs.podman.io/en/latest/markdown/podman-compose.1.html)

1. Отвори [Swagger на порт 8000](http://localhost:8000/docs) и провери [състоянието на API](http://localhost:8000/api/v1/health). При готова база отговорът съдържа `"status": "ok"` и `"database": true`.
2. В страницата на Vite избери актив и натисни „Стартирай симулация“. Vite препраща `/api/v1` към `http://127.0.0.1:8000`. При празен кеш бекендът зарежда историческите цени от Yahoo Finance при първата заявка за избрания актив.
3. За спиране изпълни `docker compose down` или `podman compose down` от backend папката. Данните се запазват в PostgreSQL volume-а.

Стандартните портове са `8000` за API и `5432` за PostgreSQL. Ако `5432` вече е зает, копирай `.env.example` като `.env` в backend папката, задай `POSTGRES_PORT=5434` и стартирай Compose отново. При проблем със старта виж логовете с `docker compose logs backend db`.

## Проверка и компилация

От `frontend/` можеш да провериш типовете, да компилираш приложението и да прегледаш компилацията локално.

```sh
npm run typecheck
npm run build
npm run preview
```

Интерфейсът използва `GET /api/v1/assets` и `POST /api/v1/simulations/run`. При публикуване сервирай `dist/` с препращане на `/api/v1` към FastAPI или задай например `VITE_API_BASE_URL=https://example.org/api/v1` преди компилация, като разрешиш адреса на фронтенда в CORS настройките на бекенда.

Графиките използват [TradingView Lightweight Charts™](https://www.tradingview.com/). TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/
