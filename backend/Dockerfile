# Backend контейнер: FastAPI (Uvicorn) + пакетите backend/, ai_engine/ и backtester/
# (архитектурен проект, т. 6.3). Build context = коренът на репото:
#   docker compose up -d --build backend
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Само runtime зависимостите (без jupyter/matplotlib/pytest) – по-малък образ
COPY requirements.txt .
RUN grep -viE '^(jupyter|matplotlib|pytest)([=<>~ ]|$)' requirements.txt > requirements.runtime.txt \
    && pip install -r requirements.runtime.txt

COPY backend/ backend/
COPY ai_engine/ ai_engine/
COPY backtester/ backtester/

RUN useradd --create-home --uid 10001 app
USER app

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4)"

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
