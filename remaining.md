# DocuMind — Remaining Tasks (`remaining.md`)

> Last updated: 2026-12-17

All Dockerization, local container verification, public Azure deployment, and live end-to-end verification tasks are complete.

## Operational Notes & Optional Enhancements
- **Cold-start latency (`min-replicas: 0`)**: Keeping `min-replicas: 0` saves Azure for Students credit when idle, so the first request after scale-to-zero takes ~15–25s to wake the container and load `Models/layoutlmv3_phase4` + `ocr_words.jsonl`. To keep it warm during live demos, set `min-replicas: 1`:
  `az containerapp update --name documind-api --resource-group DocuMind-RG --min-replicas 1 --max-replicas 1`
- **Azure Static Web Apps alternative**: If you later move to a Pay-As-You-Go subscription without the 5-region policy restriction (`indiasouthcentral`, `japaneast`, `polandcentral`, `indonesiacentral`, `koreacentral`), you can deploy `frontend/dist` to Azure Static Web Apps in `eastasia` or `westus2` and add its domain to `CORS_ORIGINS`.
- **In-memory session persistence**: Uploaded documents, cached OCR, and local user accounts live in container memory/ephemeral filesystem (`max-replicas: 1`). For multi-replica scaling in the future, externalize document/OCR cache to Azure Blob Storage / Redis and users to PostgreSQL.
