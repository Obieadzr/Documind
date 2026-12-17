import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AnswerPanel } from '../components/workspace/AnswerPanel';
import { LoadingState } from '../components/workspace/LoadingState';
import type { QAMessage } from '../types/documind';

const MOCK_MESSAGE: QAMessage = {
  id: 'qa-1',
  question: 'What is the invoice total?',
  createdAt: '2026-12-16T08:00:00Z',
  response: {
    document_id: 'doc-123',
    question: 'What is the invoice total?',
    answer: '$1,240.50',
    span_score: 0.942,
    document_type: 'Invoice / Receipt',
    ocr_word_count: 214,
    ocr_page_count: 1,
    average_ocr_confidence: 0.973,
    model_name: 'LayoutLMv3-Phase4',
  },
};

describe('LoadingState and AnswerPanel', () => {
  it('renders distinct loading states for uploading, ocr, and inference', () => {
    const { rerender } = render(<LoadingState stage="uploading" uploadProgress={42} />);
    expect(screen.getByTestId('loading-state-uploading')).toHaveTextContent(
      /Uploading document \(42%\)/i,
    );

    rerender(<LoadingState stage="ocr" uploadProgress={100} />);
    expect(screen.getByTestId('loading-state-ocr')).toHaveTextContent(
      /Running Azure Document Intelligence OCR/i,
    );

    rerender(<LoadingState stage="inference" uploadProgress={100} />);
    expect(screen.getByTestId('loading-state-inference')).toHaveTextContent(
      /Running LayoutLMv3-Phase4 inference/i,
    );
  });

  it('displays answer, metadata, explicit Model Span Score label, OCRDetails, and copy action', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    render(
      <AnswerPanel
        message={MOCK_MESSAGE}
        ocrPreviewWords={['INVOICE', 'TOTAL', '$1,240.50']}
      />,
    );

    expect(screen.getByText('What is the invoice total?')).toBeInTheDocument();
    expect(screen.getByTestId('extracted-answer')).toHaveTextContent('$1,240.50');
    expect(screen.getByText('LayoutLMv3-Phase4')).toBeInTheDocument();
    expect(screen.getByText('Invoice / Receipt')).toBeInTheDocument();
    expect(screen.getByText('214')).toBeInTheDocument();
    expect(screen.getByText('97.3%')).toBeInTheDocument();

    // Verify explicit non-factual-accuracy disclaimer on Model Span Score
    expect(
      screen.getByText('Model Span Score (not factual accuracy)'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('span-score-value')).toHaveTextContent('94.2%');

    // Copy answer
    fireEvent.click(screen.getByLabelText('Copy answer'));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('$1,240.50');
      expect(screen.getByText('Copied')).toBeInTheDocument();
    });

    // Expand OCRDetails
    const ocrToggle = screen.getByRole('button', { name: /OCR Extraction Details/i });
    fireEvent.click(ocrToggle);
    expect(screen.getByText('Sample Recognized Tokens')).toBeInTheDocument();
    expect(screen.getByText('INVOICE TOTAL $1,240.50')).toBeInTheDocument();
  });
});
