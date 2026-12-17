"""Comprehensive FastAPI backend test suite using a lightweight fake predictor."""

from datetime import datetime, timedelta, timezone
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
from PIL import Image
import pytest
import torch

from app.core.config import Settings
from app.main import create_app
from app.services.inference_service import InferenceService


class FakeEncoding(dict):
    """Mimics HuggingFace BatchEncoding for fast unit tests without 1GB weights."""

    def __init__(self, word_count: int) -> None:
        super().__init__(
            input_ids=torch.ones((1, 8), dtype=torch.long),
            attention_mask=torch.ones((1, 8), dtype=torch.long),
        )
        self._sequence_ids = [None, 0, None, None, 1, 1, 1, None]
        self._word_ids = [None, 0, None, None, 0, 1, min(2, max(0, word_count - 1)), None]

    def to(self, _device) -> "FakeEncoding":
        return self

    def sequence_ids(self, _batch_index: int = 0):
        return self._sequence_ids

    def word_ids(self, _batch_index: int = 0):
        return self._word_ids


class FakePredictor:
    """Lightweight fake matching DocVQAPredictor's public interface."""

    def __init__(self) -> None:
        self.azure_ocr = object()
        self.load_azure_calls = 0
        self.model_calls = 0
        self.ocr_error: Exception | None = None

    def load_azure_document(self, image_path: Path):
        self.load_azure_calls += 1
        if self.ocr_error is not None:
            raise self.ocr_error

        with Image.open(image_path) as img:
            processed_image = img.convert("RGB").resize((1024, 1024))

        words = ["Invoice", "Total", "$1,250.00"]
        boxes = [[10, 10, 100, 40], [110, 10, 200, 40], [210, 10, 340, 40]]
        ocr_result = {
            "words": words,
            "boxes": boxes,
            "confidences": [0.99, 0.98, 0.97],
            "page_count": 1,
            "word_count": len(words),
        }
        return processed_image, words, boxes, ocr_result

    def processor(
        self,
        images,
        text,
        text_pair,
        boxes,
        truncation=True,
        padding="max_length",
        max_length=512,
        return_tensors="pt",
    ) -> FakeEncoding:
        return FakeEncoding(len(text_pair))

    def model(self, **encoding):
        self.model_calls += 1
        start_logits = torch.tensor([[0.0, 0.0, 0.0, 0.0, 0.1, 0.2, 8.0, 0.0]])
        end_logits = torch.tensor([[0.0, 0.0, 0.0, 0.0, 0.1, 0.2, 8.0, 0.0]])
        return SimpleNamespace(start_logits=start_logits, end_logits=end_logits)

    def decode_answer(self, encoding, start_logits, end_logits, words):
        start_idx = int(torch.argmax(start_logits).item())
        end_idx = int(torch.argmax(end_logits).item())
        word_ids = encoding.word_ids(0)
        start_word = word_ids[start_idx]
        end_word = word_ids[end_idx]
        answer = " ".join(words[start_word : end_word + 1])
        return {"answer": answer, "span_score": 0.945}


def _make_png_bytes(width: int = 120, height: int = 80, color=(240, 240, 240)) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color).save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture(autouse=True)
def reset_singleton():
    service = InferenceService()
    service.reset()
    yield
    service.reset()


@pytest.fixture
def fake_predictor() -> FakePredictor:
    return FakePredictor()


@pytest.fixture
def make_test_client(tmp_path: Path, fake_predictor: FakePredictor):
    def _factory(**setting_overrides):
        defaults = {
            "UPLOAD_TEMP_DIR": tmp_path / "tmp_uploads",
            "USERS_DB_PATH": tmp_path / "data" / "users.json",
            "SKIP_MODEL_LOAD": True,
            "JWT_SECRET_KEY": "test-jwt-secret-key-not-for-prod",
            "DOCUMENT_TTL_SECONDS": 3600,
            "MAX_UPLOAD_SIZE_BYTES": 15 * 1024 * 1024,
        }
        defaults.update(setting_overrides)
        settings = Settings(**defaults)
        app = create_app(custom_settings=settings)
        return app, settings

    return _factory


def test_health_endpoint(make_test_client, fake_predictor):
    app, settings = make_test_client()
    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)
        response = client.get(f"{settings.API_V1_PREFIX}/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["model_initialized"] is True
    assert isinstance(data["ocr_configured"], bool)
    assert data["model_name"] == settings.MODEL_NAME
    assert "JWT_SECRET_KEY" not in response.text
    assert "DOCUMENTINTELLIGENCE_API_KEY" not in response.text


def test_valid_document_upload_preview_and_delete(make_test_client, fake_predictor):
    app, settings = make_test_client()
    png_bytes = _make_png_bytes()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)
        upload_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        assert upload_res.status_code == 201
        payload = upload_res.json()
        assert payload["document_id"].startswith("doc_")
        assert payload["filename"] == "invoice.png"
        assert payload["status"] == "ready"
        assert payload["page_count"] == 1
        assert payload["ocr_word_count"] == 3
        assert payload["average_ocr_confidence"] == 0.98
        assert payload["file_size_bytes"] == len(png_bytes)
        assert payload["mime_type"] == "image/png"
        assert payload["ocr_preview_words"] == ["Invoice", "Total", "$1,250.00"]

        doc_id = payload["document_id"]
        image_res = client.get(f"{settings.API_V1_PREFIX}/documents/{doc_id}/image")
        assert image_res.status_code == 200
        assert image_res.headers["content-type"].startswith("image/png")
        assert image_res.content == png_bytes

        del_res = client.delete(f"{settings.API_V1_PREFIX}/documents/{doc_id}")
        assert del_res.status_code == 200

        after_del = client.get(f"{settings.API_V1_PREFIX}/documents/{doc_id}/image")
        assert after_del.status_code == 404
        assert after_del.json()["error_code"] == "document_not_found"


def test_invalid_file_type_and_corrupted_image_upload(make_test_client, fake_predictor):
    app, settings = make_test_client()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)

        bad_ext = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("notes.txt", b"hello world", "text/plain")},
        )
        assert bad_ext.status_code == 400
        assert bad_ext.json()["error_code"] == "unsupported_file_type"

        corrupted = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("corrupt.png", b"not-a-valid-png", "image/png")},
        )
        assert corrupted.status_code == 400
        assert corrupted.json()["error_code"] == "invalid_image"
        assert list(settings.UPLOAD_TEMP_DIR.iterdir()) == []


def test_oversized_upload_rejected(make_test_client, fake_predictor):
    app, settings = make_test_client(MAX_UPLOAD_SIZE_BYTES=512)
    large_png = _make_png_bytes(width=800, height=800)
    assert len(large_png) > 512

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)
        res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("big.png", large_png, "image/png")},
        )

    assert res.status_code == 413
    assert res.json()["error_code"] == "file_too_large"
    assert list(settings.UPLOAD_TEMP_DIR.iterdir()) == []


def test_azure_ocr_failure_returns_structured_error(make_test_client, fake_predictor):
    app, settings = make_test_client()
    png_bytes = _make_png_bytes()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)

        fake_predictor.ocr_error = RuntimeError("Azure Document Intelligence timeout")
        err_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        assert err_res.status_code == 502
        assert err_res.json()["error_code"] == "ocr_service_error"
        assert list(settings.UPLOAD_TEMP_DIR.iterdir()) == []

        fake_predictor.ocr_error = ValueError("Azure credentials missing.")
        cfg_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        assert cfg_res.status_code == 503
        assert cfg_res.json()["error_code"] == "ocr_not_configured"


def test_ask_question_and_ocr_cached_across_multiple_questions(make_test_client, fake_predictor):
    app, settings = make_test_client()
    png_bytes = _make_png_bytes()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)
        upload_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        assert upload_res.status_code == 201
        doc_id = upload_res.json()["document_id"]
        assert fake_predictor.load_azure_calls == 1

        questions = [
            "What is the total amount?",
            "What is listed on the invoice?",
            "How much is owed?",
        ]
        for idx, q in enumerate(questions, start=1):
            ask_res = client.post(
                f"{settings.API_V1_PREFIX}/questions/ask",
                json={"document_id": doc_id, "question": q},
            )
            assert ask_res.status_code == 200
            body = ask_res.json()
            assert body["document_id"] == doc_id
            assert body["question"] == q
            assert body["answer"] == "$1,250.00"
            assert body["span_score"] == 0.945
            assert body["document_type"] == "azure_document"
            assert body["ocr_word_count"] == 3
            assert body["ocr_page_count"] == 1
            assert body["average_ocr_confidence"] == 0.98
            assert body["model_name"] == settings.MODEL_NAME
            assert fake_predictor.model_calls == idx

        # Crucial guarantee: Azure OCR ran only ONCE at upload time.
        assert fake_predictor.load_azure_calls == 1


def test_expired_document_id_handling(make_test_client, fake_predictor):
    app, settings = make_test_client()
    png_bytes = _make_png_bytes()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)
        upload_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        doc_id = upload_res.json()["document_id"]

        # Force expiration on the cached record
        cached = app.state.document_service._documents[doc_id]
        cached.expires_at = datetime.now(timezone.utc) - timedelta(seconds=5)
        temp_file = cached.file_path

        ask_res = client.post(
            f"{settings.API_V1_PREFIX}/questions/ask",
            json={"document_id": doc_id, "question": "What is the total?"},
        )
        assert ask_res.status_code == 410
        assert ask_res.json()["error_code"] == "document_expired"
        assert not temp_file.exists()

        # Subsequent lookup after cleanup also reports document_expired
        img_res = client.get(f"{settings.API_V1_PREFIX}/documents/{doc_id}/image")
        assert img_res.status_code == 410
        assert img_res.json()["error_code"] == "document_expired"


def test_missing_document_id_and_empty_question_validation(make_test_client, fake_predictor):
    app, settings = make_test_client()
    png_bytes = _make_png_bytes()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)

        missing_res = client.post(
            f"{settings.API_V1_PREFIX}/questions/ask",
            json={"document_id": "doc_does_not_exist", "question": "What is the date?"},
        )
        assert missing_res.status_code == 404
        assert missing_res.json()["error_code"] == "document_not_found"

        upload_res = client.post(
            f"{settings.API_V1_PREFIX}/documents/upload",
            files={"file": ("invoice.png", png_bytes, "image/png")},
        )
        doc_id = upload_res.json()["document_id"]

        empty_q_res = client.post(
            f"{settings.API_V1_PREFIX}/questions/ask",
            json={"document_id": doc_id, "question": "   "},
        )
        assert empty_q_res.status_code == 422
        assert empty_q_res.json()["error_code"] == "invalid_question"


def test_singleton_model_initialization_runs_only_once(make_test_client):
    init_count = 0

    def fake_factory():
        nonlocal init_count
        init_count += 1
        return FakePredictor()

    s1 = InferenceService()
    s2 = InferenceService()
    assert s1 is s2

    s1.initialize(skip_model_load=False, predictor_factory=fake_factory)
    s1.initialize(skip_model_load=False, predictor_factory=fake_factory)
    s2.initialize(skip_model_load=False, predictor_factory=fake_factory)

    app, settings = make_test_client(SKIP_MODEL_LOAD=False)
    with TestClient(app) as client:
        client.get(f"{settings.API_V1_PREFIX}/health")
        client.get(f"{settings.API_V1_PREFIX}/health")

    assert init_count == 1


def test_auth_register_login_demo_and_me(make_test_client, fake_predictor):
    app, settings = make_test_client()

    with TestClient(app) as client:
        app.state.inference_service.set_predictor(fake_predictor)

        # Unauthorized /me
        unauth_res = client.get(f"{settings.API_V1_PREFIX}/auth/me")
        assert unauth_res.status_code == 401
        assert unauth_res.json()["error_code"] == "unauthorized"

        bad_token_res = client.get(
            f"{settings.API_V1_PREFIX}/auth/me",
            headers={"Authorization": "Bearer not-a-real-jwt"},
        )
        assert bad_token_res.status_code == 401
        assert bad_token_res.json()["error_code"] == "invalid_token"

        # Register new user
        reg_res = client.post(
            f"{settings.API_V1_PREFIX}/auth/register",
            json={
                "name": "Alice Analyst",
                "email": "alice@example.com",
                "password": "StrongPassword123!",
            },
        )
        assert reg_res.status_code == 201
        reg_data = reg_res.json()
        assert reg_data["token_type"] == "bearer"
        assert reg_data["user"]["email"] == "alice@example.com"
        assert "password_hash" not in reg_res.text

        # Duplicate registration rejected
        dup_res = client.post(
            f"{settings.API_V1_PREFIX}/auth/register",
            json={
                "name": "Alice Duplicate",
                "email": "alice@example.com",
                "password": "StrongPassword123!",
            },
        )
        assert dup_res.status_code == 409
        assert dup_res.json()["error_code"] == "user_already_exists"

        # Wrong password rejected
        bad_login = client.post(
            f"{settings.API_V1_PREFIX}/auth/login",
            json={"email": "alice@example.com", "password": "WrongPassword!"},
        )
        assert bad_login.status_code == 401
        assert bad_login.json()["error_code"] == "invalid_credentials"

        # Valid login succeeds
        login_res = client.post(
            f"{settings.API_V1_PREFIX}/auth/login",
            json={"email": "alice@example.com", "password": "StrongPassword123!"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]

        # /me with valid token
        me_res = client.get(
            f"{settings.API_V1_PREFIX}/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200
        assert me_res.json()["email"] == "alice@example.com"
        assert me_res.json()["name"] == "Alice Analyst"

        # Demo login works out of the box
        demo_res = client.post(f"{settings.API_V1_PREFIX}/auth/demo")
        assert demo_res.status_code == 200
        demo_data = demo_res.json()
        assert demo_data["user"]["email"] == "demo@documind.ai"
        demo_me = client.get(
            f"{settings.API_V1_PREFIX}/auth/me",
            headers={"Authorization": f"Bearer {demo_data['access_token']}"},
        )
        assert demo_me.status_code == 200
        assert demo_me.json()["role"] == "demo"
