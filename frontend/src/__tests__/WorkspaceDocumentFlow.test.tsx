import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { Workspace } from '../pages/Workspace';
import * as api from '../services/api';
import { ApiClientError } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    uploadDocument: vi.fn(),
    askQuestion: vi.fn(),
    deleteDocument: vi.fn().mockResolvedValue(undefined),
    getMe: vi.fn().mockRejectedValue(new Error('No token')),
  };
});

function renderWorkspace() {
  return render(
    <AuthProvider>
      <Workspace theme="dark" onThemeChange={vi.fn()} onGoHome={vi.fn()} />
    </AuthProvider>,
  );
}

describe('Workspace Document Flow & Errors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('supports document upload, zoom/fit controls, multiple questions, and clears history on replace', async () => {
    const mockedUpload = vi.mocked(api.uploadDocument);
    const mockedAsk = vi.mocked(api.askQuestion);

    mockedUpload.mockResolvedValueOnce({
      document_id: 'doc-first',
      filename: 'first_invoice.png',
      status: 'ready',
      page_count: 1,
      ocr_word_count: 180,
      average_ocr_confidence: 0.96,
      file_size_bytes: 51200,
      mime_type: 'image/png',
      expires_at: '2026-12-16T11:00:00Z',
      ocr_preview_words: ['Total', '$99.00'],
    });

    mockedAsk.mockResolvedValueOnce({
      document_id: 'doc-first',
      question: 'What is the total?',
      answer: '$99.00',
      span_score: 0.91,
      document_type: 'Invoice',
      ocr_word_count: 180,
      ocr_page_count: 1,
      average_ocr_confidence: 0.96,
      model_name: 'LayoutLMv3-Phase4',
    });

    renderWorkspace();

    const fileInput = screen.getByTestId('document-file-input');
    const firstFile = new File(['png'], 'first_invoice.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [firstFile] } });

    await waitFor(() => {
      expect(screen.getByTestId('document-preview-image')).toBeInTheDocument();
    });

    // Aspect ratio preservation class
    expect(screen.getByTestId('document-preview-image')).toHaveClass('object-contain');

    // Zoom & fit controls
    expect(screen.getByTestId('zoom-percentage')).toHaveTextContent('Fit');
    fireEvent.click(screen.getByLabelText('Zoom in'));
    expect(screen.getByTestId('zoom-percentage')).toHaveTextContent('125%');
    fireEvent.click(screen.getByLabelText('Zoom out'));
    expect(screen.getByTestId('zoom-percentage')).toHaveTextContent('100%');
    fireEvent.click(screen.getByLabelText('Fit to screen'));
    expect(screen.getByTestId('zoom-percentage')).toHaveTextContent('Fit');

    // Ask question
    const textarea = screen.getByLabelText('Ask a question about this document');
    fireEvent.change(textarea, { target: { value: 'What is the total?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByTestId('extracted-answer')).toHaveTextContent('$99.00');
    });
    expect(screen.getByTestId('question-history-list')).toHaveTextContent(
      '1. What is the total?',
    );

    // Clear conversation while keeping the uploaded document
    fireEvent.click(screen.getByRole('button', { name: 'Clear conversation' }));
    expect(screen.queryByTestId('extracted-answer')).not.toBeInTheDocument();
    expect(screen.getByTestId('document-preview-image')).toBeInTheDocument();

    // Replace document and confirm previous Q&A history is cleared
    mockedUpload.mockResolvedValueOnce({
      document_id: 'doc-second',
      filename: 'second_form.png',
      status: 'ready',
      page_count: 1,
      ocr_word_count: 95,
      average_ocr_confidence: 0.94,
      file_size_bytes: 32000,
      mime_type: 'image/png',
      expires_at: '2026-12-16T11:30:00Z',
      ocr_preview_words: ['Form', '1040'],
    });

    const replaceInput = screen.getByTestId('workspace-replace-input');
    const secondFile = new File(['png2'], 'second_form.png', { type: 'image/png' });
    fireEvent.change(replaceInput, { target: { files: [secondFile] } });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'second_form.png' })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('extracted-answer')).not.toBeInTheDocument();
    expect(screen.queryByTestId('question-history-list')).not.toBeInTheDocument();
  });

  it('displays OCR failure error banner cleanly', async () => {
    const mockedUpload = vi.mocked(api.uploadDocument);
    mockedUpload.mockRejectedValueOnce(
      new ApiClientError(
        502,
        'OCR_FAILED',
        'Azure Document Intelligence could not parse the uploaded scan.',
      ),
    );

    renderWorkspace();
    const fileInput = screen.getByTestId('document-file-input');
    const file = new File(['bad'], 'blurry.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('workspace-error-banner')).toHaveTextContent(
        'OCR Processing Failed',
      );
      expect(screen.getByTestId('workspace-error-banner')).toHaveTextContent(
        /Azure Document Intelligence could not parse/i,
      );
    });
  });

  it('displays expired document session banner with re-upload action', async () => {
    const mockedUpload = vi.mocked(api.uploadDocument);
    const mockedAsk = vi.mocked(api.askQuestion);

    mockedUpload.mockResolvedValueOnce({
      document_id: 'doc-expiring',
      filename: 'receipt.png',
      status: 'ready',
      page_count: 1,
      ocr_word_count: 75,
      average_ocr_confidence: 0.95,
      file_size_bytes: 20480,
      mime_type: 'image/png',
      expires_at: '2026-12-16T11:00:00Z',
      ocr_preview_words: [],
    });

    mockedAsk.mockRejectedValueOnce(
      new ApiClientError(
        404,
        'DOCUMENT_EXPIRED',
        'Document session expired. Please re-upload.',
      ),
    );

    renderWorkspace();
    const fileInput = screen.getByTestId('document-file-input');
    fireEvent.change(fileInput, {
      target: { files: [new File(['png'], 'receipt.png', { type: 'image/png' })] },
    });

    await waitFor(() => {
      expect(screen.getByTestId('document-preview-image')).toBeInTheDocument();
    });

    const textarea = screen.getByLabelText('Ask a question about this document');
    fireEvent.change(textarea, { target: { value: 'What is the date?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      const banners = screen.getAllByTestId('workspace-error-banner');
      expect(banners[0]).toHaveTextContent('Document Session Expired');
      expect(screen.getAllByRole('button', { name: /Re-upload Document/i }).length).toBeGreaterThan(0);
    });
  });
});
