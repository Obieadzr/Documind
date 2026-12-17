import { ArrowUp, CheckCircle2, FileText, Info, RotateCcw } from 'lucide-react';
import { useState } from 'react';

interface DemoPrompt {
  question: string;
  answer: string;
  spanScore: number;
  highlightLabel: string;
}

interface DemoCase {
  id: string;
  label: string;
  filename: string;
  docTitle: string;
  docLines: Array<{ label: string; value: string }>;
  prompts: DemoPrompt[];
  ocrConfidence: number;
  wordCount: number;
  docType: string;
}

const DEMO_CASES: DemoCase[] = [
  {
    id: 'invoice',
    label: 'Invoice',
    filename: 'inv_2026_0482.png',
    docTitle: 'ACME CLOUD INFRASTRUCTURE — INVOICE #4820',
    docLines: [
      { label: 'Billed To', value: 'Northstar Logistics Inc.' },
      { label: 'Issue Date', value: 'November 14, 2026' },
      { label: 'GPU Compute Cluster (480 hrs)', value: '$2,880.00' },
      { label: 'Azure OCR Ingestion Tier', value: '$410.00' },
      { label: 'Total Amount Due', value: '$3,290.00' },
    ],
    prompts: [
      {
        question: 'What is the total amount due on this invoice?',
        answer: '$3,290.00',
        spanScore: 0.964,
        highlightLabel: 'Total Amount Due',
      },
      {
        question: 'Which company is billed on this invoice?',
        answer: 'Northstar Logistics Inc.',
        spanScore: 0.942,
        highlightLabel: 'Billed To',
      },
    ],
    ocrConfidence: 0.985,
    wordCount: 142,
    docType: 'Invoice / Billing Statement',
  },
  {
    id: 'healthcare',
    label: 'Healthcare Form',
    filename: 'patient_intake_p1.png',
    docTitle: 'OUTPATIENT DIAGNOSTIC REFERRAL FORM',
    docLines: [
      { label: 'Patient ID', value: 'MRN-88412-K' },
      { label: 'Referring Physician', value: 'Dr. Elena Rostova, MD' },
      { label: 'Scheduled Procedure', value: 'Thoracic CT w/ Contrast' },
      { label: 'Facility', value: 'Bayview Imaging Center' },
      { label: 'Authorization Code', value: 'PA-774190' },
    ],
    prompts: [
      {
        question: 'Which procedure is scheduled for the patient?',
        answer: 'Thoracic CT w/ Contrast',
        spanScore: 0.931,
        highlightLabel: 'Scheduled Procedure',
      },
      {
        question: 'Who is the referring physician?',
        answer: 'Dr. Elena Rostova, MD',
        spanScore: 0.918,
        highlightLabel: 'Referring Physician',
      },
    ],
    ocrConfidence: 0.962,
    wordCount: 198,
    docType: 'Medical Intake / Referral',
  },
  {
    id: 'legal',
    label: 'Legal Notice',
    filename: 'msa_amendment_03.tif',
    docTitle: 'MASTER SERVICES AGREEMENT — AMENDMENT NO. 3',
    docLines: [
      { label: 'Effective Date', value: 'January 1, 2027' },
      { label: 'Counterparty', value: 'Helios BioLabs Corp.' },
      { label: 'Governing Law', value: 'State of Delaware' },
      { label: 'Renewal Notice Window', value: '60 calendar days' },
      { label: 'Liability Cap', value: '12 months trailing fees' },
    ],
    prompts: [
      {
        question: 'Which jurisdiction governs this agreement?',
        answer: 'State of Delaware',
        spanScore: 0.948,
        highlightLabel: 'Governing Law',
      },
      {
        question: 'What is the renewal notice window?',
        answer: '60 calendar days',
        spanScore: 0.912,
        highlightLabel: 'Renewal Notice Window',
      },
    ],
    ocrConfidence: 0.974,
    wordCount: 318,
    docType: 'Contract / Legal Filing',
  },
  {
    id: 'tax',
    label: 'Tax Document',
    filename: 'form_w2_sample.png',
    docTitle: 'FORM W-2 WAGE AND TAX STATEMENT',
    docLines: [
      { label: 'Employer EIN', value: '94-3829104' },
      { label: 'Tax Year', value: '2025' },
      { label: 'Box 1 — Wages, tips, compensation', value: '$118,450.00' },
      { label: 'Box 2 — Federal income tax withheld', value: '$21,320.00' },
      { label: 'State', value: 'CA' },
    ],
    prompts: [
      {
        question: 'How much federal income tax was withheld in Box 2?',
        answer: '$21,320.00',
        spanScore: 0.952,
        highlightLabel: 'Box 2 — Federal income tax withheld',
      },
      {
        question: 'What is the employer EIN on the form?',
        answer: '94-3829104',
        spanScore: 0.968,
        highlightLabel: 'Employer EIN',
      },
    ],
    ocrConfidence: 0.979,
    wordCount: 116,
    docType: 'Tax Form',
  },
];

interface InteractiveDemoTabsProps {
  onOpenWorkspace: () => void;
}

export function InteractiveDemoTabs({ onOpenWorkspace }: InteractiveDemoTabsProps) {
  const [selectedId, setSelectedId] = useState<string>(DEMO_CASES[0].id);
  const [promptIndex, setPromptIndex] = useState<number>(0);

  const current = DEMO_CASES.find((d) => d.id === selectedId) ?? DEMO_CASES[0];
  const activePrompt = current.prompts[promptIndex] ?? current.prompts[0];

  function handleSelectCategory(id: string) {
    setSelectedId(id);
    setPromptIndex(0);
  }

  return (
    <section
      id="see-it-work"
      className="relative overflow-hidden bg-dm-bg py-20"
    >
      {/* Subtle AskKosmo right-side radial tile grid */}
      <div
        aria-hidden="true"
        className="dm-kosmo-grid dm-kosmo-mask-right pointer-events-none absolute inset-0"
      />

      <div className="relative mx-auto max-w-5xl px-5 sm:px-8">
        <div className="mb-10 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dm-subtext">
            Example
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-dm-text sm:text-[34px]">
            See it work.
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-[14px] leading-relaxed text-dm-secondary sm:text-[15px]">
            Explore synthetic document question-answering runs. Upload your own file
            in the workspace for live LayoutLMv3 inference.
          </p>
        </div>

        {/* Centered category pill tabs + reset icon like AskKosmo */}
        <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
          <div
            role="tablist"
            aria-label="Sample document types"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {DEMO_CASES.map((item) => {
              const active = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(item.id)}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-dm-accent text-dm-accent-fg'
                      : 'border border-dm-border bg-dm-surface text-dm-secondary hover:border-dm-border-strong hover:text-dm-text'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setPromptIndex(0)}
            aria-label="Reset sample preview"
            title="Reset sample preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-dm-border bg-dm-surface text-dm-subtext transition-colors hover:border-dm-border-strong hover:text-dm-text"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {/* AskKosmo-style preview container */}
        <div className="overflow-hidden rounded-2xl border border-dm-border bg-dm-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dm-border px-5 py-3 text-[12px]">
            <div className="flex items-center gap-2 text-dm-secondary">
              <FileText className="h-3.5 w-3.5 text-dm-subtext" strokeWidth={1.6} />
              <span className="font-medium text-dm-text">{current.label}</span>
              <span>·</span>
              <span className="font-mono text-dm-subtext">{current.filename}</span>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] text-dm-subtext">
              <Info className="h-3 w-3" strokeWidth={1.6} />
              Sample Run (Static Preview)
            </span>
          </div>

          <div className="grid divide-y divide-dm-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left: Synthetic document preview */}
            <div className="bg-dm-canvas p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between text-[11px] text-dm-subtext">
                <span>{current.docType}</span>
                <span className="inline-flex items-center gap-1 text-dm-success">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                  {current.wordCount} words
                </span>
              </div>

              <div className="rounded-xl border border-dm-border bg-dm-bg p-4 font-mono text-[11.5px]">
                <p className="mb-3 border-b border-dm-border pb-2 font-semibold tracking-wide text-dm-text">
                  {current.docTitle}
                </p>
                <div className="space-y-1.5">
                  {current.docLines.map((line) => {
                    const isHighlighted = line.label === activePrompt.highlightLabel;
                    return (
                      <div
                        key={line.label}
                        className={`flex items-center justify-between gap-3 rounded-md px-2 py-1.5 transition-colors ${
                          isHighlighted
                            ? 'bg-dm-brand/12 ring-1 ring-dm-brand/40'
                            : ''
                        }`}
                      >
                        <span className="text-dm-subtext">{line.label}</span>
                        <span className="font-medium text-dm-text">{line.value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Chat preview + bottom prompt pill */}
            <div className="flex flex-col justify-between gap-6 bg-dm-bg p-5 sm:p-6 lg:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {current.prompts.map((prompt, idx) => (
                    <button
                      key={prompt.question}
                      type="button"
                      onClick={() => setPromptIndex(idx)}
                      className={`rounded-full border px-3 py-1 text-[11px] transition-colors ${
                        promptIndex === idx
                          ? 'border-dm-brand/50 bg-dm-brand/10 font-medium text-dm-text'
                          : 'border-dm-border bg-dm-surface text-dm-secondary hover:text-dm-text'
                      }`}
                    >
                      Q{idx + 1}: {prompt.highlightLabel}
                    </button>
                  ))}
                </div>

                {/* User query */}
                <div className="flex justify-end">
                  <div className="max-w-sm rounded-2xl rounded-br-sm border border-dm-border bg-dm-surface px-4 py-2 text-[13px] font-medium text-dm-text">
                    {activePrompt.question}
                  </div>
                </div>

                {/* Assistant response */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-2 text-[12px] text-dm-secondary">
                    <span className="h-1.5 w-1.5 rounded-full bg-dm-brand" />
                    <span className="font-medium text-dm-text">DocuMind</span>
                    <span className="text-dm-subtext">· LayoutLMv3-Phase4</span>
                  </div>

                  <p className="text-[20px] font-semibold tracking-[-0.015em] text-dm-text">
                    {activePrompt.answer}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-dm-secondary">
                    <span className="rounded-md border border-dm-border bg-dm-surface px-2.5 py-1">
                      Model Span Score (not factual accuracy):{' '}
                      <strong className="font-mono text-dm-text">
                        {(activePrompt.spanScore * 100).toFixed(1)}%
                      </strong>
                    </span>
                    <span className="rounded-md border border-dm-border bg-dm-surface px-2.5 py-1">
                      Avg OCR Conf:{' '}
                      <strong className="font-mono text-dm-text">
                        {(current.ocrConfidence * 100).toFixed(1)}%
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Floating prompt bar matching AskKosmo screenshot 3 */}
              <div className="flex items-center justify-between gap-3 rounded-full border border-dm-border-strong bg-dm-surface py-1.5 pl-4 pr-1.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-dm-brand" />
                  <span className="truncate text-[13px] text-dm-subtext">
                    Upload your own document in the workspace...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  aria-label="Open Workspace"
                  title="Open Workspace"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-dm-accent text-dm-accent-fg transition-opacity hover:opacity-90"
                >
                  <ArrowUp className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
