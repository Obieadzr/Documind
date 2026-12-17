# DocuMind Web Application & Deployment Guide (`APP_README.md`)

DocuMind wraps the existing **LayoutLMv3** (`Models/layoutlmv3_phase4`) + **Azure Document Intelligence** inference pipeline (`Src/models/inference.py`) behind a FastAPI backend (`backend/`) and a React + TypeScript + Tailwind CSS frontend (`frontend/`).

> **Important:** All existing ML code, checkpoints, and datasets (`Src/`, `Models/`, `Data/`) remain completely unmodified.

---

## Live Public Deployment (Microsoft Azure — `Japan East`)

- **Frontend URL (Azure Storage Static Website):** `https://documindwebmoz26.z11.web.core.windows.net`
- **Backend API URL (Azure Container Apps):** `https://documind-api.agreeablesand-983c0f54.japaneast.azurecontainerapps.io`
- **Backend Health Check:** `https://documind-api.agreeablesand-983c0f54.japaneast.azurecontainerapps.io/api/v1/health`
- **Interactive Swagger Docs:** `https://documind-api.agreeablesand-983c0f54.japaneast.azurecontainerapps.io/docs`
- **Resource Group:** `DocuMind-RG` (`Azure for Students`)
- **Container Registry:** `documindacrmoz26.azurecr.io` (`Basic` SKU)

### Architecture & Cost Notes
- **Backend Container (`documind-api`)**: CPU-only PyTorch (`2.0` vCPU, `4.0 GiB` memory), `min-replicas: 0`, `max-replicas: 1`.
  - `max-replicas: 1` is enforced because uploaded documents and cached OCR outputs are stored in-memory on the single instance.
  - `min-replicas: 0` minimizes Azure credit spend (idle cost is `$0` on Consumption plan), meaning the **first request after idle incurs a ~15–25 second cold start** while the container boots and loads `Models/layoutlmv3_phase4` (~503 MB) and `Data/Processed/OCR/ocr_words.jsonl` (~463 MB).
- **Frontend Hosting (`documindwebmoz26`)**: Hosted via Azure Storage Static Website (`$web`, `Standard_LRS`) in `japaneast` instead of Azure Static Web Apps because the subscription's region policy (`indiasouthcentral`, `japaneast`, `polandcentral`, `indonesiacentral`, `koreacentral`) blocks all 5 Azure Static Web Apps regions (`centralus`, `eastus2`, `westus2`, `westeurope`, `eastasia`).

---

## Docker (Local Container Build & Run)

Build from the repository root (`c:\Users\pch37\Documents\Documind`):

```powershell
docker build -f backend/Dockerfile -t documind-backend:latest .
```

Run locally injecting runtime credentials (never baked into the image):

```powershell
docker run --rm -p 8000:8000 `
  -e PORT=8000 `
  -e CORS_ORIGINS='["http://localhost:5173"]' `
  -e JWT_SECRET_KEY="replace-with-random-secret" `
  -e DOCUMENTINTELLIGENCE_ENDPOINT="https://your-resource.cognitiveservices.azure.com/" `
  -e DOCUMENTINTELLIGENCE_API_KEY="your-api-key" `
  documind-backend:latest
```

---

## Local Development (Without Docker)

### 1. Backend (`backend/`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run backend tests from the repository root:

```powershell
backend\.venv\Scripts\python.exe -m pytest backend/tests -v
```

### 2. Frontend (`frontend/`)

```powershell
cd frontend
npm install
npm run dev
```

Run frontend tests and build:

```powershell
cd frontend
npm test
npm run build
```

---

## API Endpoints (`/api/v1`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | API status, model initialization status, device (`cuda`/`cpu`), Azure OCR config status |
| `POST` | `/api/v1/auth/register` | Register a local account and receive a JWT token |
| `POST` | `/api/v1/auth/login` | Sign in with email and password |
| `POST` | `/api/v1/auth/demo` | One-click sign-in as `demo@documind.ai` |
| `GET` | `/api/v1/auth/me` | Retrieve current authenticated user |
| `POST` | `/api/v1/documents/upload` | Validate image, run Azure OCR once, cache preprocessed image + OCR tokens |
| `GET` | `/api/v1/documents/{document_id}/image` | Stream uploaded image preview for `DocumentViewer` |
| `DELETE` | `/api/v1/documents/{document_id}` | Delete temporary document and cached OCR |
| `POST` | `/api/v1/questions/ask` | Run LayoutLMv3 QA using cached OCR tokens (no duplicate Azure calls) |
