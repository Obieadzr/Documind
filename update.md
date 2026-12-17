# DocuMind — Completed Work Log (`update.md`)

> Last updated: 2026-12-17
> Constraint: Existing ML pipeline files (`Src/`, `Models/`, `Data/`) remain strictly unmodified (`git status --short -- Src Models Data` empty).

## Initial Build & UI/UX Refinement (Verified)
- [x] **FastAPI Backend (`backend/`)**: Singleton `DocVQAPredictor` (`Models/layoutlmv3_phase4`), single-pass Azure OCR caching, `/api/v1` endpoints, JWT auth (`10/10` pytest passing).
- [x] **React + TypeScript Frontend (`frontend/`)**: AskKosmo-inspired landing page, Auth modal, Perplexity/Grok-inspired workspace, Light/System/Dark themes (`6/6` Vitest files / `18/18` tests passing, `tsc -b && vite build` 0 errors, headless Chrome visual QA verified).

## Dockerization & Public Azure Deployment (Completed & Verified)

### 1. Docker & Configuration
- [x] Created root [.dockerignore](file:///c:/Users/pch37/Documents/Documind/.dockerignore) excluding `.git/`, `.env*`, caches, `.venv/`, `frontend/`, raw datasets (`Data/Raw/`, `Data/Processed/Images/`, `Data/Processed/Annotations/`), and extra checkpoints (`Models/checkpoints/`, `Models/layoutlmv3_docvqa/`, `Models/phase4_checkpoints/`) while preserving `Src/`, `Models/layoutlmv3_phase4/`, `Data/Processed/OCR/ocr_words.jsonl`, and `Data/Processed/preprocessing_metadata.csv`.
- [x] Created [backend/Dockerfile](file:///c:/Users/pch37/Documents/Documind/backend/Dockerfile) (`python:3.12-slim`, CPU-only `torch` + `torchvision` wheels, non-root `appuser`, `$PORT` binding on `0.0.0.0`, single worker, `/api/v1/health` `HEALTHCHECK`, empty placeholder `/app/.env` satisfying `Src/utils/azure_config.py` without baking secrets).
- [x] Updated [backend/requirements.txt](file:///c:/Users/pch37/Documents/Documind/backend/requirements.txt) with all ML/OCR runtime dependencies and [backend/app/core/config.py](file:///c:/Users/pch37/Documents/Documind/backend/app/core/config.py) using `NoDecode` so `CORS_ORIGINS` accepts both JSON arrays and comma-separated URLs.
- [x] Added [frontend/public/staticwebapp.config.json](file:///c:/Users/pch37/Documents/Documind/frontend/public/staticwebapp.config.json) and `frontend/.env.production` (gitignored via `.env.*`) pointing to the deployed Container App URL.

### 2. Local Container Verification
- [x] Built `documind-backend:latest` (~3.45 GB) with zero secrets inside `/app/.env`.
- [x] Measured container RAM: **2.569 GiB** after startup (`LayoutLMv3` CPU + 12,767 OCR records) and **2.674 GiB** after QA inference.
- [x] Verified local container endpoints: `GET /api/v1/health` (`200 OK`, `device: "cpu"`), `GET /docs` (`200 OK`), CORS preflight (`200`), live Azure OCR upload (`201 Created` on `ea486948ccc0.png`), and two LayoutLMv3 CPU QA queries (`200 OK`).

### 3. Live Azure Deployment (`DocuMind-RG`, `Japan East`)
- [x] Created Azure Container Registry `documindacrmoz26.azurecr.io` (`Basic`) and pushed `documind-backend:v2`.
- [x] Created Container Apps Environment `documind-aca-env` and deployed `documind-api`:
  - URL: `https://documind-api.agreeablesand-983c0f54.japaneast.azurecontainerapps.io`
  - Resources: `2.0` vCPU, `4.0Gi` memory, `min-replicas: 0`, `max-replicas: 1`.
  - Secrets (`di-endpoint`, `di-api-key`, `jwt-secret`) stored as Azure Container App secrets.
- [x] Created Azure Storage Static Website `documindwebmoz26` (`japaneast`, `Standard_LRS`) and uploaded built `frontend/dist`:
  - URL: `https://documindwebmoz26.z11.web.core.windows.net`
  - *(Note: Azure Static Web Apps `Microsoft.Web/staticSites` is blocked across all 5 SWA regions by the subscription's Azure region policy, which restricts deployments to `indiasouthcentral`, `japaneast`, `polandcentral`, `indonesiacentral`, `koreacentral`.)*

### 4. Public End-to-End Verification
- [x] Verified `GET https://documindwebmoz26.z11.web.core.windows.net/` (`200 OK`) and SPA fallback `/workspace`.
- [x] Verified `GET /api/v1/health` (`200 OK`, `model_initialized: true`, `device: "cpu"`, `ocr_configured: true`), `GET /docs` (`200 OK`), and CORS header for `https://documindwebmoz26.z11.web.core.windows.net`.
- [x] Verified `POST /api/v1/auth/demo` + `GET /api/v1/auth/me` (`demo@documind.ai`).
- [x] Verified `POST /api/v1/documents/upload` (`201 Created`, 30 Azure OCR words on `ea486948ccc0.png`), two `POST /api/v1/questions/ask` calls (`200 OK`, LayoutLMv3 CPU inference), and `DELETE /api/v1/documents/{id}` (`200 OK`).
- [x] Updated [APP_README.md](file:///c:/Users/pch37/Documents/Documind/APP_README.md) with public URLs, Docker commands, and cold-start / cost notes.
