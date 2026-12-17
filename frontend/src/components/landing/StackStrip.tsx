const STACK_ITEMS = [
  'LayoutLMv3',
  'Azure Document Intelligence',
  'PyTorch',
  'FastAPI',
  'React',
  'TypeScript',
];

export function StackStrip() {
  return (
    <section
      aria-label="Technology stack"
      className="border-y border-dm-border/70 bg-dm-bg"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-10 text-center sm:px-8 lg:px-12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dm-secondary">
          Grounded answers from the document stack you trust.
        </p>
        <p className="mx-auto mt-1.5 max-w-lg text-[12px] italic text-dm-subtext">
          OCR runs once per uploaded document and caches layout coordinates for every follow-up query.
        </p>

        <div className="dm-marquee-fade mx-auto mt-7 flex max-w-5xl flex-wrap items-center justify-center gap-x-10 gap-y-4 sm:gap-x-14">
          {STACK_ITEMS.map((name) => (
            <span
              key={name}
              className="text-[17px] font-semibold tracking-[-0.02em] text-dm-subtext/75 transition-colors hover:text-dm-text sm:text-[19px]"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
