# Build the frontend from the inspected feature/frontend revision. Keeping the
# source revision pinned makes the backend-only branch reproducible without
# checking out or changing the frontend working tree.
FROM node:22-alpine AS frontend-build
ARG FRONTEND_GIT_URL=https://github.com/Aj041/ASHA-SAATHI.git
ARG FRONTEND_GIT_REF=84a053dd3d76f855dbb8372769e806986886aa75
WORKDIR /src
RUN apk add --no-cache git \
    && git init \
    && git remote add origin "${FRONTEND_GIT_URL}" \
    && git fetch --depth=1 origin "${FRONTEND_GIT_REF}" \
    && git checkout --detach FETCH_HEAD
WORKDIR /src/frontend
ENV VITE_API_BASE_URL=/ \
    VITE_USE_MOCKS=false
RUN npm ci && npm run build

FROM python:3.12-slim AS runtime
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
COPY backend/ /app/backend/
COPY --from=frontend-build /src/frontend/dist/ /app/backend/frontend/
USER appuser
EXPOSE 3000
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3000"]
