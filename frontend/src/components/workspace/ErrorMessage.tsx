import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import type { WorkspaceError } from '../../types/documind';

interface ErrorMessageProps {
  error: WorkspaceError;
  onDismiss?: () => void;
  onReupload?: () => void;
}

const TITLES: Record<WorkspaceError['kind'], string> = {
  upload: 'Document Upload Error',
  ocr: 'OCR Processing Failed',
  inference: 'Question Answering Error',
  expired: 'Document Session Expired',
  network: 'Connection Error',
  auth: 'Authentication Required',
};

export function ErrorMessage({
  error,
  onDismiss,
  onReupload,
}: ErrorMessageProps) {
  return (
    <div
      role="alert"
      data-testid="workspace-error-banner"
      className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{TITLES[error.kind]}</p>
              {error.code && (
                <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px]">
                  {error.code}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed opacity-90">{error.message}</p>

            {onReupload && (
              <button
                type="button"
                onClick={onReupload}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
              >
                <RefreshCw className="h-3 w-3" />
                Re-upload Document
              </button>
            )}
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="rounded-lg p-1 opacity-70 hover:bg-red-500/15 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
