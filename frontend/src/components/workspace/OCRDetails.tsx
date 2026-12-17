import { ChevronDown, ChevronUp, FileScan } from 'lucide-react';
import { useState } from 'react';

interface OCRDetailsProps {
  wordCount: number;
  pageCount: number;
  averageConfidence: number;
  previewWords?: string[];
}

export function OCRDetails({
  wordCount,
  pageCount,
  averageConfidence,
  previewWords = [],
}: OCRDetailsProps) {
  const [expanded, setExpanded] = useState(false);
  const confidencePct = Math.round(averageConfidence * 1000) / 10;

  return (
    <div className="mt-3 rounded-xl border border-dm-border bg-dm-surface/60">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-dm-text transition-colors hover:bg-dm-muted/50"
      >
        <span className="inline-flex items-center gap-2">
          <FileScan className="h-3.5 w-3.5 text-dm-subtext" />
          OCR Extraction Details
          <span className="font-normal text-dm-subtext">
            ({wordCount} words • {confidencePct.toFixed(1)}% avg confidence)
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 text-dm-subtext" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-dm-subtext" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-dm-border px-3.5 py-3 text-xs space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-dm-bg p-2.5">
              <span className="block text-[11px] text-dm-subtext">Words</span>
              <span className="font-mono font-semibold text-dm-text">{wordCount}</span>
            </div>
            <div className="rounded-lg bg-dm-bg p-2.5">
              <span className="block text-[11px] text-dm-subtext">Pages</span>
              <span className="font-mono font-semibold text-dm-text">{pageCount}</span>
            </div>
            <div className="rounded-lg bg-dm-bg p-2.5">
              <span className="block text-[11px] text-dm-subtext">Avg OCR Conf.</span>
              <span className="font-mono font-semibold text-dm-text">
                {confidencePct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-dm-subtext">
              <span>Azure Document Intelligence Confidence</span>
              <span className="font-mono">{confidencePct.toFixed(1)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-dm-muted">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
              />
            </div>
          </div>

          {previewWords.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-dm-subtext">
                Sample Recognized Tokens
              </p>
              <p className="rounded-lg border border-dm-border bg-dm-bg p-2.5 font-mono text-[11px] leading-relaxed text-dm-text">
                {previewWords.join(' ')}
              </p>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-dm-subtext">
            OCR extraction runs once on upload via Azure Document Intelligence and is cached
            for all follow-up questions in this session.
          </p>
        </div>
      )}
    </div>
  );
}
