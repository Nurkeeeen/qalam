FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
# Обновляем системные пакеты (исправления Trivy, ЛЗ 7) и ставим зависимости
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir -r requirements.txt
COPY qalam ./qalam
RUN useradd -m qalam && mkdir -p /data && chown qalam /data
USER qalam
ENV QALAM_DB_URL=sqlite:////data/qalam.db QALAM_UPLOAD_DIR=/data/uploads
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request;urllib.request.urlopen('http://localhost:8000/api/health')"
CMD ["sh", "-c", "[ -f /data/qalam.db ] || python -m qalam.seed; python -c \"from qalam.db import init_db; init_db()\" && uvicorn qalam.main:app --host 0.0.0.0 --port 8000 --workers ${QALAM_WORKERS:-4}"]
