import { Loader2 } from 'lucide-react';
import type { LoadingStage } from '../../types/documind';

interface LoadingStateProps {
  stage: LoadingStage;
  uploadProgress: number;
}

export function LoadingState({ stage, uploadProgress }: LoadingStateProps) {
  if (stage === 'idle') return null;

  const config = {
    uploading: {
      title: `Uploading document (${uploadProgress}%)...`,
      subtitle: 'Transferring file bytes securely to DocuMind API.',
    },
    ocr: {
      title: 'Running Azure Document Intelligence OCR...',
      subtitle:
        'Extracting words and bounding boxes once per document. Subsequent questions reuse cached OCR.',
    },
    inference: {
      title: 'Running LayoutLMv3-Phase4 inference...',
      subtitle:
        'Encoding visual layout and token spans to locate the answer.',
    },
  }[stage];

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={`loading-state-${stage}`}
      className="rounded-2xl border border-dm-border bg-dm-surface p-4"
    >
      <div className="flex items-start gap-3">
        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-dm-text" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-dm-text">{config.title}</p>
          <p className="mt-0.5 text-xs text-dm-subtext">{config.subtitle}</p>
          {stage === 'uploading' && (
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-dm-muted">
              <div
                className="h-full rounded-full bg-dm-accent transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
