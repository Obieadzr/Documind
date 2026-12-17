import { CheckCircle2, ScanText } from 'lucide-react';
import type { HealthStatus } from '../../types/documind';

interface HeroSectionProps {
  health: HealthStatus | null;
  onOpenWorkspace: () => void;
}

export function HeroSection({ health, onOpenWorkspace }: HeroSectionProps) {
  const isApiOnline =
    health?.status === 'ok' || health?.status === 'healthy';

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-dm-bg"
    >
      {/* Subtle localized corner tile grid matching AskKosmo */}
      <div
        aria-hidden="true"
        className="dm-kosmo-grid dm-kosmo-mask-left pointer-events-none absolute inset-0"
      />

      <div className="relative mx-auto max-w-[1440px] px-5 pb-20 pt-20 sm:px-8 sm:pb-28 sm:pt-28 lg:px-12">
        <div className="dm-fade-up mx-auto max-w-3xl text-center">
          <h1 className="text-[36px] font-semibold leading-[1.06] tracking-[-0.03em] text-dm-text sm:text-[54px]">
            Stop reading pages manually.
            <span className="block text-dm-subtext">Ask your documents.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-[15px] leading-[1.65] text-dm-secondary sm:text-[17px]">
            Upload invoices, clinical forms, receipts, or contracts once. DocuMind
            extracts document text and layout information, then uses LayoutLMv3 to
            answer natural-language questions about your documents.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center justify-center rounded-xl bg-dm-accent px-6 py-3 text-[14px] font-medium text-dm-accent-fg transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
            >
              Try DocuMind
            </button>
            <a
              href="#see-it-work"
              className="inline-flex items-center justify-center rounded-xl border border-dm-border bg-dm-surface px-6 py-3 text-[14px] font-medium text-dm-text transition-colors hover:border-dm-border-strong hover:bg-dm-elevated"
            >
              See How It Works
            </a>
          </div>

          {/* Understated AskKosmo-style stacked pills below CTAs */}
          <div className="mt-8 flex flex-col items-center gap-2.5 text-[12px] text-dm-subtext">
            <span className="inline-flex items-center gap-2 rounded-full border border-dm-border bg-dm-surface/70 px-3.5 py-1">
              <span>Built on LayoutLMv3-Phase4 &amp; PyTorch</span>
              {isApiOnline && (
                <span className="inline-flex items-center gap-1 border-l border-dm-border pl-2 text-dm-success">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                  API Online{health?.device ? ` (${health.device.toUpperCase()})` : ''}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dm-border bg-dm-surface/70 px-3.5 py-1">
              <ScanText className="h-3.5 w-3.5 text-dm-secondary" strokeWidth={1.6} />
              Azure Document Intelligence OCR · Single-pass session caching
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
