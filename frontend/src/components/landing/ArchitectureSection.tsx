import { ArrowRight, FileScan, Layers, ShieldCheck, Cpu } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';

interface ArchitectureSectionProps {
  onOpenWorkspace: () => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Upload & Validate',
    subtitle: 'Client + API Verification',
    description:
      'Images (PNG, JPG, TIFF, BMP up to 15 MB) are validated client-side and verified with PIL before entering temporary session storage.',
    icon: ShieldCheck,
  },
  {
    step: '02',
    title: 'Azure OCR Extraction & Caching',
    subtitle: 'Runs Once Per Document',
    description:
      'Azure Document Intelligence extracts word tokens, normalized 2D bounding boxes, and OCR confidence once—then caches them for your entire session.',
    icon: FileScan,
  },
  {
    step: '03',
    title: 'LayoutLMv3 Question Answering',
    subtitle: 'Repeated Queries Without Re-OCR',
    description:
      'A singleton LayoutLMv3-Phase4 model aligns each question against cached OCR words, boxes, and image patches to decode the best answer span.',
    icon: Cpu,
  },
];

export function ArchitectureSection({ onOpenWorkspace }: ArchitectureSectionProps) {
  const docsUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/docs`;

  return (
    <>
      <section
        id="architecture"
        className="border-t border-dm-border/70 bg-dm-bg py-20"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dm-subtext">
              Architecture
            </p>
            <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-dm-text sm:text-[32px]">
              Single-pass OCR, multi-question inference
            </h2>
            <p className="mt-3 text-[14px] leading-relaxed text-dm-secondary sm:text-[15px]">
              Separating Azure OCR extraction from LayoutLMv3 span decoding ensures
              follow-up questions reuse cached layout tokens instead of calling OCR again.
            </p>
          </div>

          <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-3">
            {STEPS.map(({ step, title, subtitle, description, icon: Icon }, index) => (
              <div
                key={step}
                className="flex flex-col rounded-2xl border border-dm-border bg-dm-surface p-6 transition-colors hover:border-dm-border-strong"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dm-border bg-dm-bg text-dm-text">
                    <Icon className="h-4 w-4" strokeWidth={1.6} />
                  </span>
                  <span className="font-mono text-[12px] font-medium text-dm-subtext">
                    {step}
                  </span>
                </div>

                <p className="text-[11px] font-medium uppercase tracking-wider text-dm-brand">
                  {subtitle}
                </p>
                <h3 className="mt-1 text-[15px] font-semibold text-dm-text">
                  {step} — {title}
                </h3>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-dm-secondary">
                  {description}
                </p>

                {index < STEPS.length - 1 && (
                  <div className="mt-4 flex items-center gap-1.5 border-t border-dm-border pt-3 text-[11px] font-medium text-dm-subtext">
                    <ArrowRight className="h-3 w-3 text-dm-brand" strokeWidth={1.75} />
                    <span>
                      {index === 0
                        ? 'Passes validated image to Azure OCR'
                        : 'Feeds cached words & boxes into LayoutLMv3'}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AskKosmo-style centered closing CTA + API Docs strip */}
      <section id="api-docs" className="border-t border-dm-border/70 bg-dm-bg py-20">
        <div className="mx-auto max-w-2xl px-5 text-center sm:px-8">
          <div className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-dm-subtext">
            <Layers className="h-3.5 w-3.5 text-dm-brand" strokeWidth={1.75} />
            REST API &amp; Interactive OpenAPI
          </div>
          <h3 className="text-[26px] font-semibold tracking-[-0.02em] text-dm-text sm:text-[32px]">
            Ready to ask your documents?
          </h3>
          <p className="mt-2.5 text-[14px] text-dm-secondary">
            Open the QA workspace or inspect the versioned endpoints under{' '}
            <code className="font-mono text-[12px]">/api/v1</code>.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-1.5 rounded-xl bg-dm-accent px-6 py-2.5 text-[13px] font-medium text-dm-accent-fg transition-opacity hover:opacity-90"
            >
              Try DocuMind
            </button>
            <a
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-dm-border bg-dm-surface px-5 py-2.5 text-[13px] font-medium text-dm-text transition-colors hover:border-dm-border-strong hover:bg-dm-elevated"
            >
              OpenAPI Docs
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
