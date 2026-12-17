import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Loader2, Plus, ScanText } from 'lucide-react';
import type { DocumentUploadResponse, LoadingStage } from '../../types/documind';

interface QuestionInputProps {
  document?: DocumentUploadResponse;
  loadingStage: LoadingStage;
  hasMessages: boolean;
  onSubmitQuestion: (question: string) => void;
  onAttachClick: () => void;
}

const SUGGESTED_QUESTIONS = [
  'What is the total amount due?',
  'What is the document date?',
  'Who is listed as the recipient or vendor?',
];

export function QuestionInput({
  document,
  loadingStage,
  hasMessages,
  onSubmitQuestion,
  onAttachClick,
}: QuestionInputProps) {
  const [question, setQuestion] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isBusy = loadingStage !== 'idle';
  const hasDocument = Boolean(document);
  const trimmed = question.trim();
  const canSubmit = hasDocument && !isBusy && trimmed.length > 0 && trimmed.length <= 1000;

  function submitCurrent() {
    if (!canSubmit) return;
    onSubmitQuestion(trimmed);
    setQuestion('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitCurrent();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitCurrent();
    }
  }

  function handleChange(value: string) {
    setQuestion(value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }

  return (
    <div className="w-full space-y-2.5">
      {hasDocument && !hasMessages && !isBusy && (
        <div className="flex flex-wrap items-center gap-1.5">
          {SUGGESTED_QUESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSubmitQuestion(suggestion)}
              className="rounded-full border border-dm-border bg-dm-surface px-3 py-1 text-[12px] text-dm-secondary transition-colors hover:border-dm-border-strong hover:text-dm-text"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {/* Perplexity-inspired rounded-2xl composer */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-dm-border-strong bg-dm-surface px-3.5 py-2.5 transition-colors focus-within:border-dm-brand"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={question}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!hasDocument || isBusy}
          maxLength={1000}
          aria-label="Ask a question about this document"
          placeholder={
            hasDocument
              ? `Ask anything about ${document?.filename}...`
              : 'Attach a document to ask anything...'
          }
          className={`max-h-36 min-h-[38px] w-full resize-none bg-transparent py-1.5 text-[14px] leading-[1.45] text-dm-text placeholder:text-dm-subtext focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
            question.length === 0 ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        />

        {/* Perplexity-style bottom rail */}
        <div className="mt-1.5 flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onAttachClick}
              disabled={isBusy}
              aria-label="Attach or replace document"
              title="Attach or replace document"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dm-border bg-dm-elevated text-dm-secondary transition-colors hover:border-dm-border-strong hover:bg-dm-hover hover:text-dm-text disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <div className="inline-flex items-center gap-1 rounded-full border border-dm-border bg-dm-elevated px-2.5 py-1 text-[11px] font-medium text-dm-secondary">
              <ScanText className="h-3 w-3 text-dm-brand" strokeWidth={1.75} />
              <span className="text-dm-text">Azure OCR</span>
              <span className="text-dm-subtext">·</span>
              <span>{document ? `${document.ocr_word_count} words` : 'Ready'}</span>
            </div>

            <span className="hidden rounded-full border border-dm-border bg-dm-elevated px-2.5 py-1 text-[11px] font-medium text-dm-secondary sm:inline-flex">
              LayoutLMv3-Phase4
            </span>
          </div>

          <div className="flex items-center gap-2">
            {question.length > 750 && (
              <span className="font-mono text-[11px] text-dm-subtext">
                {question.length}/1000
              </span>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Send question"
              title="Send question (Enter)"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-dm-accent text-dm-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {loadingStage === 'inference' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
