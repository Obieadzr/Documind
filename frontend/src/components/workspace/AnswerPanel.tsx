import { useState } from 'react';
import { Check, Copy, Cpu, Info } from 'lucide-react';
import type { QAMessage } from '../../types/documind';
import { ErrorMessage } from './ErrorMessage';
import { OCRDetails } from './OCRDetails';

interface AnswerPanelProps {
  message: QAMessage;
  ocrPreviewWords?: string[];
  isSelected?: boolean;
  onSelect?: () => void;
  onReuploadRequest?: () => void;
}

export function AnswerPanel({
  message,
  ocrPreviewWords = [],
  isSelected = false,
  onSelect,
  onReuploadRequest,
}: AnswerPanelProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  return (
    <article
      onClick={onSelect}
      className={`dm-fade-up group space-y-3.5 rounded-xl px-2 py-2 transition-colors ${
        isSelected ? 'bg-dm-surface/50 ring-1 ring-dm-border' : ''
      }`}
    >
      {/* User prompt pill */}
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl rounded-br-sm border border-dm-border bg-dm-surface px-4 py-2 text-[14px] font-medium leading-[1.5] text-dm-text">
          {message.question}
        </div>
      </div>

      {/* Error turn */}
      {message.error && (
        <ErrorMessage
          error={message.error}
          onReupload={
            message.error.kind === 'expired' ? onReuploadRequest : undefined
          }
        />
      )}

      {/* Assistant answer — direct on canvas without heavy outer card */}
      {message.response && (
        <div className="space-y-3 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[12px] text-dm-secondary">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-dm-border bg-dm-surface text-dm-brand">
                <Cpu className="h-3 w-3" strokeWidth={1.85} />
              </span>
              <span className="font-medium text-dm-text">
                {message.response.model_name}
              </span>
              <span className="text-dm-subtext">·</span>
              <span className="font-mono text-[11px] text-dm-subtext">
                {message.response.document_type}
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleCopy(message.response!.answer);
              }}
              aria-label="Copy answer"
              title="Copy answer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-dm-border bg-dm-surface px-2.5 py-1 text-[11px] font-medium text-dm-secondary transition-colors hover:border-dm-border-strong hover:text-dm-text"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-dm-success" strokeWidth={2} />
                  <span className="text-dm-success">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" strokeWidth={1.75} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <p
            data-testid="extracted-answer"
            className="text-[17px] font-semibold leading-[1.45] tracking-[-0.01em] text-dm-text sm:text-[19px]"
          >
            {message.response.answer || 'No answer span detected'}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-dm-border bg-dm-surface px-2.5 py-1 text-dm-secondary">
              <span>Model Span Score (not factual accuracy)</span>
              <span
                title="Softmax probability of the selected start/end token span from LayoutLMv3 logits. Does not measure factual truth."
                className="inline-flex cursor-help text-dm-subtext hover:text-dm-text"
              >
                <Info className="h-3 w-3" strokeWidth={1.75} />
              </span>
              <span
                data-testid="span-score-value"
                className="font-mono font-semibold text-dm-text"
              >
                {(message.response.span_score * 100).toFixed(1)}%
              </span>
            </div>

            <div className="inline-flex items-center gap-1 rounded-md border border-dm-border bg-dm-surface px-2.5 py-1 text-dm-secondary">
              <span>OCR Words:</span>
              <span className="font-mono font-semibold text-dm-text">
                {message.response.ocr_word_count}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 rounded-md border border-dm-border bg-dm-surface px-2.5 py-1 text-dm-secondary">
              <span>Avg OCR Conf:</span>
              <span className="font-mono font-semibold text-dm-text">
                {(message.response.average_ocr_confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <OCRDetails
            wordCount={message.response.ocr_word_count}
            pageCount={message.response.ocr_page_count}
            averageConfidence={message.response.average_ocr_confidence}
            previewWords={ocrPreviewWords}
          />
        </div>
      )}
    </article>
  );
}
