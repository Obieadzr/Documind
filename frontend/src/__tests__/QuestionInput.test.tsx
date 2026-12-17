import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuestionInput } from '../components/workspace/QuestionInput';
import type { DocumentUploadResponse } from '../types/documind';

const MOCK_DOC: DocumentUploadResponse = {
  document_id: 'doc-123',
  filename: 'invoice.png',
  status: 'ready',
  page_count: 1,
  ocr_word_count: 145,
  average_ocr_confidence: 0.96,
  file_size_bytes: 120400,
  mime_type: 'image/png',
  expires_at: '2026-12-16T10:00:00Z',
  ocr_preview_words: ['INVOICE', 'TOTAL', '$450.00'],
};

describe('QuestionInput', () => {
  it('submits question on Enter key and clears input', () => {
    const onSubmit = vi.fn();
    render(
      <QuestionInput
        document={MOCK_DOC}
        loadingStage="idle"
        hasMessages={false}
        onSubmitQuestion={onSubmit}
        onAttachClick={vi.fn()}
      />,
    );

    const textarea = screen.getByLabelText('Ask a question about this document');
    fireEvent.change(textarea, { target: { value: 'What is the total amount?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('What is the total amount?');
    expect((textarea as HTMLTextAreaElement).value).toBe('');
  });

  it('does not submit on Shift+Enter', () => {
    const onSubmit = vi.fn();
    render(
      <QuestionInput
        document={MOCK_DOC}
        loadingStage="idle"
        hasMessages={true}
        onSubmitQuestion={onSubmit}
        onAttachClick={vi.fn()}
      />,
    );

    const textarea = screen.getByLabelText('Ask a question about this document');
    fireEvent.change(textarea, { target: { value: 'Line 1' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prevents submitting empty or whitespace-only questions', () => {
    const onSubmit = vi.fn();
    render(
      <QuestionInput
        document={MOCK_DOC}
        loadingStage="idle"
        hasMessages={true}
        onSubmitQuestion={onSubmit}
        onAttachClick={vi.fn()}
      />,
    );

    const textarea = screen.getByLabelText('Ask a question about this document');
    const sendButton = screen.getByLabelText('Send question');

    fireEvent.change(textarea, { target: { value: '   ' } });
    expect(sendButton).toBeDisabled();

    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables textarea and submit button during inference loading', () => {
    render(
      <QuestionInput
        document={MOCK_DOC}
        loadingStage="inference"
        hasMessages={true}
        onSubmitQuestion={vi.fn()}
        onAttachClick={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Ask a question about this document')).toBeDisabled();
    expect(screen.getByLabelText('Send question')).toBeDisabled();
    expect(screen.getByLabelText('Attach or replace document')).toBeDisabled();
  });
});
