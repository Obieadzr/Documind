import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, FileUp, Loader2, Upload, X } from 'lucide-react';
import {
  formatFileSize,
  SUPPORTED_EXTENSIONS,
  validateDocumentFile,
} from '../../services/api';
import type { LoadingStage } from '../../types/documind';

interface DocumentUploaderProps {
  loadingStage: LoadingStage;
  uploadProgress: number;
  selectedFile: { name: string; size: number } | null;
  onFileSelect: (file: File) => void;
  onClearSelection?: () => void;
  compact?: boolean;
}

export function DocumentUploader({
  loadingStage,
  uploadProgress,
  selectedFile,
  onFileSelect,
  onClearSelection,
  compact = false,
}: DocumentUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isUploadingOrOcr = loadingStage === 'uploading' || loadingStage === 'ocr';

  function handleFile(file: File | undefined) {
    if (!file) return;
    const error = validateDocumentFile(file);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    onFileSelect(file);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    handleFile(file);
    e.target.value = '';
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isUploadingOrOcr) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (isUploadingOrOcr) return;
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  }

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={SUPPORTED_EXTENSIONS.join(',')}
        onChange={handleInputChange}
        className="hidden"
        data-testid="document-file-input"
        aria-label="Upload document image"
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-xl border border-dashed transition-all duration-150 ${
          compact ? 'px-4 py-3.5' : 'px-5 py-4'
        } ${
          isDragging
            ? 'border-dm-brand bg-dm-brand/10 ring-1 ring-dm-brand/30'
            : 'border-dm-border-strong bg-dm-surface hover:border-dm-subtext'
        }`}
      >
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                isDragging
                  ? 'border-dm-brand/40 bg-dm-brand/15 text-dm-brand'
                  : 'border-dm-border bg-dm-elevated text-dm-secondary'
              }`}
            >
              {isUploadingOrOcr ? (
                <Loader2 className="h-4 w-4 animate-spin text-dm-brand" strokeWidth={1.75} />
              ) : (
                <Upload className="h-4 w-4" strokeWidth={1.6} />
              )}
            </span>

            <div className="min-w-0">
              <h3 className="text-[13px] font-medium text-dm-text">
                {loadingStage === 'uploading'
                  ? 'Uploading document...'
                  : loadingStage === 'ocr'
                    ? 'Running Azure Document Intelligence OCR...'
                    : 'Drop a document image here'}
              </h3>
              <p className="text-[11px] text-dm-subtext">
                PNG, JPG, JPEG, TIF, TIFF, or BMP up to 15 MB
              </p>
            </div>
          </div>

          {!isUploadingOrOcr && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-dm-accent px-3.5 py-1.5 text-[12px] font-medium text-dm-accent-fg transition-opacity hover:opacity-90"
            >
              Choose File
            </button>
          )}
        </div>

        {selectedFile && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dm-border pt-2.5 text-[11px] text-dm-text">
            <FileUp className="h-3.5 w-3.5 text-dm-subtext" strokeWidth={1.6} />
            <span className="max-w-[220px] truncate font-medium">
              {selectedFile.name}
            </span>
            <span className="font-mono text-dm-subtext">
              ({formatFileSize(selectedFile.size)})
            </span>
            {onClearSelection && !isUploadingOrOcr && (
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Clear selected file"
                title="Clear selected file"
                className="ml-auto rounded-full p-0.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {loadingStage === 'uploading' && (
          <div className="mt-3 w-full">
            <div className="mb-1 flex justify-between font-mono text-[11px] text-dm-subtext">
              <span>Uploading bytes</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-dm-muted">
              <div
                className="h-full rounded-full bg-dm-brand transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        )}

        {loadingStage === 'ocr' && (
          <div className="mt-3 w-full">
            <div className="dm-shimmer-bar h-1.5 w-full rounded-full bg-dm-muted" />
            <p className="mt-1.5 text-[11px] text-dm-subtext">
              Extracting words and bounding boxes once for this session...
            </p>
          </div>
        )}
      </div>

      {validationError && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-xl border border-dm-danger/30 bg-dm-danger/10 px-3.5 py-2 text-[12px] text-dm-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
}
