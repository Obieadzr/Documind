# DocuMind

DocuMind is an extractive document question-answering web application built on LayoutLMv3 and Azure Document Intelligence for researchers, analysts, and developers querying scanned forms, tables, and reports.

Live application: [documindwebmoz26.z11.web.core.windows.net](https://documindwebmoz26.z11.web.core.windows.net/) (workspace at `/#/workspace`). Source repository: [github.com/Obieadzr/Documind](https://github.com/Obieadzr/Documind).

## Interface

![DocuMind landing page in dark mode](docs/screenshots/landing-dark.jpg)

![DocuMind document QA workspace in dark mode](docs/screenshots/workspace-dark.jpg)

## Architecture & Stack

An uploaded image is preprocessed onto a 1024x1024 RGB canvas (`Src/models/inference.py`), sent once to Azure Document Intelligence `prebuilt-read` (`Src/ocr/azure_ocr.py`), and cached in memory (`backend/app/services/document_service.py`) so follow-up questions run `LayoutLMv3ForQuestionAnswering` (`Models/layoutlmv3_phase4`) without repeating OCR.

| Layer | Component | Source / Configuration |
| :--- | :--- | :--- |
| Multimodal QA model | `LayoutLMv3ForQuestionAnswering` (`microsoft/layoutlmv3-base`, Phase 4) | `Models/layoutlmv3_phase4`, `Src/models/inference.py` |
| OCR engine | Azure AI Document Intelligence (`prebuilt-read`) | `Src/ocr/azure_ocr.py`, `Src/utils/azure_config.py` |
| Backend API | FastAPI + Uvicorn (single worker, `/api/v1`) | `backend/app/main.py`, `backend/app/api/routes/` |
| Frontend UI | React 18 + TypeScript + Vite + Tailwind CSS | `frontend/src/App.tsx`, `frontend/src/services/api.ts` |
| Container runtime | `python:3.12-slim` + CPU-only `torch` / `torchvision` | `backend/Dockerfile`, `.dockerignore` |
| Backend hosting | Azure Container Apps (`2.0` vCPU, `4.0 GiB`, `0..1` replicas, `japaneast`) | `documind-api.agreeablesand-983c0f54.japaneast.azurecontainerapps.io` |
| Frontend hosting | Azure Storage Static Website (`$web`, `japaneast`) | `https://documindwebmoz26.z11.web.core.windows.net/` |

## Evaluation Metrics & Runtime Latency

Validation metrics are measured on `4,585` SP-DocVQA examples (`Reports/phase4_validation_metrics.json`, `Reports/phase4_baseline_comparison.csv`).

| Metric | Baseline (`Models/layoutlmv3_docvqa`) | Phase 4 (`Models/layoutlmv3_phase4`) | Change |
| :--- | :--- | :--- | :--- |
| Exact Match | `0.5917` | `0.6059` | `+2.40%` |
| Token F1 | `0.6687` | `0.6789` | `+1.53%` |
| ANLS | `0.7243` | `0.7416` | `+2.39%` |

Performance varies across SP-DocVQA question categories (`Reports/phase4_analysis/question_type_performance.csv`).

| Question Type | Examples | Exact Match | Token F1 | ANLS |
| :--- | :--- | :--- | :--- | :--- |
| `form` | `814` | `0.7297` | `0.7803` | `0.8410` |
| `layout` | `1726` | `0.6437` | `0.7244` | `0.7457` |
| `free_text` | `667` | `0.4633` | `0.6422` | `0.7088` |
| `table/list` | `1544` | `0.5505` | `0.5938` | `0.6853` |
| `handwritten` | `185` | `0.5297` | `0.5824` | `0.6785` |
| `Yes/No` | `27` | `0.6667` | `0.6667` | `0.6667` |
| `others` | `190` | `0.4526` | `0.5717` | `0.6291` |
| `Image/Photo` | `71` | `0.3944` | `0.5528` | `0.5232` |
| `figure/diagram` | `241` | `0.3485` | `0.4051` | `0.4152` |

Live timed measurements against the deployed Azure Container App (`2.0` vCPU, `4.0 GiB`, CPU-only `torch`) using `Data/Processed/Images/ea486948ccc0.png` (`30` OCR words):

| Operation | Endpoint | Measured Time |
| :--- | :--- | :--- |
| Cold-start wakeup + model load | `GET /api/v1/health` | `37.18 s` |
| Upload + Azure OCR (`prebuilt-read`) | `POST /api/v1/documents/upload` | `3.90 s` |
| Question answering (first query, cached OCR) | `POST /api/v1/questions/ask` | `1.79 s` |
| Question answering (second query, cached OCR) | `POST /api/v1/questions/ask` | `1.05 s` |

## Quick Start

### 1. Clone and prepare required local assets

```bash
git clone https://github.com/Obieadzr/Documind.git
cd Documind
```

Hidden dependencies required before starting the backend:

- **Model weights and OCR index:** `DocVQAPredictor.__init__` in `Src/models/inference.py` loads `Models/layoutlmv3_phase4/model.safetensors` (`503 MB`), `Data/Processed/OCR/ocr_words.jsonl` (`463 MB`), and `Data/Processed/preprocessing_metadata.csv` at startup. Because `.gitignore` excludes `*.safetensors` and `Data/Processed/`, obtain and place those files in those exact paths after cloning.
- **Azure Document Intelligence credentials:** `Src/utils/azure_config.py` requires a `.env` file at the repository root containing `DOCUMENTINTELLIGENCE_ENDPOINT` and `DOCUMENTINTELLIGENCE_API_KEY`.

Create the root `.env` file:

```env
DOCUMENTINTELLIGENCE_ENDPOINT=https://<your-resource>.cognitiveservices.azure.com/
DOCUMENTINTELLIGENCE_API_KEY=<your-azure-api-key>
```

### 2. Run the FastAPI backend

Create a Python environment and install `backend/requirements.txt`:

```bash
python -m venv backend/.venv
```

Activate it (`backend\.venv\Scripts\activate` on Windows PowerShell, `source backend/.venv/bin/activate` on Linux/macOS), install dependencies, and optionally create `backend/.env` from `backend/.env.example` to override `CORS_ORIGINS`, `JWT_SECRET_KEY`, `DOCUMENT_TTL_SECONDS`, `MAX_UPLOAD_SIZE_BYTES`, or `SKIP_MODEL_LOAD`:

```bash
pip install -r backend/requirements.txt
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Swagger UI is served at `http://127.0.0.1:8000/docs`, and readiness status is at `http://127.0.0.1:8000/api/v1/health`.

Run backend unit tests from the repository root (`backend/pytest.ini`, `backend/tests/test_api.py`):

```bash
pytest backend/tests -v
```

### 3. Run the React frontend

From `frontend/` (`frontend/package.json`), copy `frontend/.env.example` (`VITE_API_BASE_URL=http://localhost:8000/api/v1`) to `frontend/.env` if needed, install packages, and start Vite on port `5173`:

```bash
cd frontend
npm install
npm run dev
```

Run frontend tests (`vitest run`) and production build (`tsc -b && vite build`):

```bash
npm test
npm run build
```

## Docker & Azure Deployment

Build the CPU-only backend image from the repository root using `backend/Dockerfile` and `.dockerignore` (excludes secrets, raw datasets, and unused checkpoints while keeping `Src/`, `Models/layoutlmv3_phase4/`, `Data/Processed/preprocessing_metadata.csv`, and `Data/Processed/OCR/ocr_words.jsonl`):

```bash
docker build -f backend/Dockerfile -t documind-backend:latest .
```

Run the container locally, passing runtime secrets and `CORS_ORIGINS` as environment variables (`backend/Dockerfile` creates a secret-free placeholder `/app/.env` so `Src/utils/azure_config.py` succeeds without baking keys into the image):

```bash
docker run --rm -p 8000:8000 \
  -e PORT=8000 \
  -e CORS_ORIGINS='["http://localhost:5173"]' \
  -e JWT_SECRET_KEY="<random-secret>" \
  -e DOCUMENTINTELLIGENCE_ENDPOINT="https://<your-resource>.cognitiveservices.azure.com/" \
  -e DOCUMENTINTELLIGENCE_API_KEY="<your-azure-api-key>" \
  documind-backend:latest
```

In production on Azure (`DocuMind-RG`, `japaneast`), the backend runs on Azure Container Apps (`max-replicas: 1`, `min-replicas: 0`, `2.0` vCPU, `4.0 GiB`) and the built `frontend/dist` bundle is served from Azure Storage Static Website (`documindwebmoz26`).

## Limitations

- **Overfitting after epoch 2:** Both training runs overfit after epoch 2. In `Reports/phase4_training_history.csv`, training loss falls from `0.6261` to `0.3516` across epochs 1–4, while validation loss reaches its minimum of `1.5229` at epoch 2 and rises to `1.7864` at epoch 3 and `1.7875` at epoch 4 (baseline `Reports/training_history.csv` shows the same pattern: `1.2772` at epoch 2 rising to `1.8394` at epoch 5).
- **CPU-only inference speed and cold start:** The deployed container runs CPU-only PyTorch (`~2.67 GiB` RAM active). Warm QA requests take `1.05 s`–`1.79 s`, and `min-replicas: 0` causes a `~37 s` cold start after idle scale-down while loading `model.safetensors` and `ocr_words.jsonl`.
- **DocVQA scope:** The model is fine-tuned exclusively on SP-DocVQA (English scanned business, administrative, and academic documents) with `MAX_LENGTH = 512` tokens and `MAX_ANSWER_TOKENS = 30` (`Src/models/inference.py`). Questions on long dense pages truncate beyond 512 tokens, and non-English or `figure/diagram` queries (`0.4152` ANLS) degrade sharply.
- **Ephemeral single-replica state:** Uploaded images, cached OCR tensors, and local user accounts (`backend/data/users.json`) live on a single instance (`DOCUMENT_TTL_SECONDS=3600`), preventing horizontal scaling without external storage.

## License

[TODO: Add a LICENSE file and state the license terms here]
