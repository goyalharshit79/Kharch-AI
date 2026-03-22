# ─────────────────────────────────────────────
# KharchAI Backend — Cloud Run Dockerfile
# ─────────────────────────────────────────────

FROM python:3.11-slim

# Prevent Python from writing .pyc and enable unbuffered stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first (leverages Docker layer caching)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Cloud Run injects PORT env var (default 8080)
ENV PORT=8080

# Non-root user for security
RUN adduser --disabled-password --no-create-home appuser
USER appuser

# Expose the port (informational)
EXPOSE ${PORT}

# Start the server — Cloud Run sends SIGTERM on scale-down
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT} --workers 2 --timeout-keep-alive 30"]
