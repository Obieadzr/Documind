# DocuMind Production Backend Dockerfile (CPU-only PyTorch + LayoutLMv3 + Azure OCR)
# Build from repository root:
#   docker build -f backend/Dockerfile -t documind-backend:latest .

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app \
    PORT=8000 \
    HF_HUB_OFFLINE=1

WORKDIR /app

# Minimal OS dependency for PyTorch CPU OpenMP & clean image handling
RUN apt-get update && apt-get install -y --no-install-recommends \
        libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-only PyTorch & torchvision first to avoid downloading CUDA packages
# and leverage Docker layer caching when application code changes.
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu \
        torch torchvision && \
    pip install --no-cache-dir -r /app/backend/requirements.txt

# Copy existing unmodified ML inference & OCR source
COPY Src /app/Src

# Copy trained LayoutLMv3 checkpoint and required OCR index assets
COPY Models/layoutlmv3_phase4 /app/Models/layoutlmv3_phase4
COPY Data/Processed/preprocessing_metadata.csv /app/Data/Processed/preprocessing_metadata.csv
COPY Data/Processed/OCR/ocr_words.jsonl /app/Data/Processed/OCR/ocr_words.jsonl

# Copy FastAPI backend application
COPY backend/app /app/backend/app

# Satisfy Src/utils/azure_config.py ENV_PATH.is_file() check without baking any secrets.
# Real Azure credentials must be injected at runtime via environment variables.
RUN printf "# Runtime environment variables injected by container host\n" > /app/.env && \
    addgroup --system appgroup && \
    adduser --system --ingroup appgroup appuser && \
    mkdir -p /app/backend/tmp_uploads /app/backend/data && \
    chown -R appuser:appgroup /app/backend /app/.env

USER appuser
WORKDIR /app/backend

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=45s --retries=3 \
    CMD python -c "import os, urllib.request; port = os.environ.get('PORT', '8000'); r = urllib.request.urlopen(f'http://127.0.0.1:{port}/api/v1/health', timeout=5); assert r.status == 200"

# Single worker ensures singleton model load and consistent in-memory document cache
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
