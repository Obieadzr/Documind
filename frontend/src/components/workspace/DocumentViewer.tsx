import { useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFileSize } from '../../services/api';
import type { DocumentUploadResponse, LoadingStage } from '../../types/documind';

interface DocumentViewerProps {
  document: DocumentUploadResponse;
  previewUrl: string;
  loadingStage: LoadingStage;
  onReplaceClick: () => void;
  onClearDocument: () => void;
}

const MIN_ZOOM = 50;
const MAX_ZOOM = 250;
const ZOOM_STEP = 25;

export function DocumentViewer({
  document,
  previewUrl,
  loadingStage,
  onReplaceClick,
  onClearDocument,
}: DocumentViewerProps) {
  const [zoom, setZoom] = useState(100);
  const [fitMode, setFitMode] = useState<'fit' | 'actual'>('fit');

  const isOcrLoading = loadingStage === 'ocr' || loadingStage === 'uploading';
  const confidencePct = (document.average_ocr_confidence * 100).toFixed(1);

  function handleZoomIn() {
    setFitMode('actual');
    setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  }

  function handleZoomOut() {
    setFitMode('actual');
    setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  }

  function handleResetZoom() {
    setFitMode('actual');
    setZoom(100);
  }

  function handleFitToScreen() {
    setFitMode('fit');
    setZoom(100);
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-dm-border bg-dm-elevated">
      {/* Document metadata header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dm-border bg-dm-surface px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dm-border bg-dm-elevated text-dm-secondary">
            <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p
              className="truncate text-[12px] font-semibold text-dm-text"
              title={document.filename}
            >
              {document.filename}
            </p>
            <p className="font-mono text-[11px] text-dm-subtext">
              {formatFileSize(document.file_size_bytes)} · {document.page_count}{' '}
              {document.page_count === 1 ? 'page' : 'pages'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-dm-success/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-dm-success">
          <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
          OCR: {document.ocr_word_count} words ({confidencePct}%)
        </span>
      </div>

      {/* Inspection toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dm-border bg-dm-elevated px-3 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM && fitMode === 'actual'}
            aria-label="Zoom out"
            title="Zoom out"
            className="rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span
            data-testid="zoom-percentage"
            className="min-w-[3rem] text-center font-mono text-[11px] font-medium text-dm-text"
          >
            {fitMode === 'fit' ? 'Fit' : `${zoom}%`}
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM && fitMode === 'actual'}
            aria-label="Zoom in"
            title="Zoom in"
            className="rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <div className="mx-1 h-3.5 w-px bg-dm-border" aria-hidden="true" />

          <button
            type="button"
            onClick={handleFitToScreen}
            aria-label="Fit to screen"
            title="Fit to screen"
            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
              fitMode === 'fit'
                ? 'bg-dm-surface text-dm-text ring-1 ring-dm-border'
                : 'text-dm-subtext hover:bg-dm-hover hover:text-dm-text'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Maximize2 className="h-3 w-3" strokeWidth={1.75} />
              Fit
            </span>
          </button>

          <button
            type="button"
            onClick={handleResetZoom}
            aria-label="Reset zoom to 100%"
            title="Reset zoom (100%)"
            className="rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReplaceClick}
            title="Replace document"
            className="inline-flex items-center gap-1 rounded-lg border border-dm-border bg-dm-surface px-2.5 py-1 text-[11px] font-medium text-dm-text transition-colors hover:border-dm-border-strong hover:bg-dm-hover"
          >
            <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
            Replace
          </button>
          <button
            type="button"
            onClick={onClearDocument}
            aria-label="Clear document"
            title="Remove document"
            className="inline-flex items-center gap-1 rounded-lg border border-dm-border bg-dm-surface px-2.5 py-1 text-[11px] font-medium text-dm-secondary transition-colors hover:border-dm-danger/40 hover:bg-dm-danger/10 hover:text-dm-danger"
          >
            <Trash2 className="h-3 w-3" strokeWidth={1.75} />
            Clear
          </button>
        </div>
      </div>

      {/* Inspection Canvas */}
      <div className="relative flex-1 overflow-auto bg-dm-canvas p-4">
        {isOcrLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-dm-bg/95">
            <div className="dm-shimmer-bar h-1.5 w-44 rounded-full bg-dm-muted" />
            <p className="mt-3 text-[12px] font-medium text-dm-text">
              {loadingStage === 'uploading'
                ? 'Uploading document...'
                : 'Running Azure Document Intelligence OCR...'}
            </p>
          </div>
        )}

        <div
          className={`flex min-h-full items-center justify-center ${
            fitMode === 'fit' ? 'h-full' : ''
          }`}
        >
          <img
            src={previewUrl}
            alt={`Preview of ${document.filename}`}
            data-testid="document-preview-image"
            style={
              fitMode === 'fit'
                ? undefined
                : { width: `${zoom}%`, maxWidth: 'none' }
            }
            className={`rounded-md border border-dm-border bg-white object-contain transition-[width] duration-150 ${
              fitMode === 'fit' ? 'max-h-full max-w-full' : 'h-auto'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
