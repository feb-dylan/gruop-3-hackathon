# --- Stage 1: build the React frontend -------------------------------------
FROM node:22 AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: Python API serving the built site -----------------------------
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /app/frontend/dist frontend/dist
WORKDIR /app/backend
EXPOSE 8000
# Single worker: SQLite + in-process rate limiters. Voice models are NOT
# installed here (free hosts have ~512 MB); text/chat/case features work fully.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
