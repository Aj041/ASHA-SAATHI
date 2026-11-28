# Build the frontend from the repository's local frontend source. The final
# merged checkout must include frontend/ at the revision recorded below.
FROM node:22-alpine AS frontend-build
ARG VITE_API_BASE_URL=/
ARG VITE_USE_MOCKS=false
ARG VITE_USE_MOCK_API=false
WORKDIR /app/frontend
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_USE_MOCKS=${VITE_USE_MOCKS} \
    VITE_USE_MOCK_API=${VITE_USE_MOCK_API}
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim AS runtime
ARG FRONTEND_REVISION=0bdb7ea50bb82e89dc3cb132cbb5f1aa5cd716f1
LABEL org.opencontainers.image.source="https://github.com/Aj041/ASHA-SAATHI" \
      org.opencontainers.image.frontend-revision="${FRONTEND_REVISION}"
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATA_DIR=/data \
    FRONTEND_DIST_DIR=/app/backend/frontend
WORKDIR /app/backend
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home --uid 10001 appuser \
    && mkdir -p /data /app/backend/frontend \
    && chown -R appuser:appuser /data /app/backend
COPY --chown=appuser:appuser backend/ /app/backend/
COPY --chown=appuser:appuser --from=frontend-build /app/frontend/dist/ /app/backend/frontend/
USER appuser
EXPOSE 3000
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3000"]
