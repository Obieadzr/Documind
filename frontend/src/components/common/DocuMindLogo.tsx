interface DocuMindLogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md';
}

/**
 * Crisp geometric framed-monogram mark inspired by AskKosmo / Linear / Anthropic,
 * avoiding generic AI sparkle or magnifying-glass icons.
 */
export function DocuMindLogo({
  className = '',
  showWordmark = true,
  size = 'md',
}: DocuMindLogoProps) {
  const boxSize = size === 'sm' ? 'h-5 w-5 rounded-[5px]' : 'h-6 w-6 rounded-[6px]';
  const letterSize = size === 'sm' ? 'text-[10px]' : 'text-[11px]';
  const textSize = size === 'sm' ? 'text-[13px]' : 'text-[14px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${boxSize} relative inline-flex items-center justify-center border border-dm-border-strong bg-dm-surface font-mono ${letterSize} font-semibold leading-none text-dm-text`}
        aria-hidden="true"
      >
        D
        <span className="absolute -right-[1px] -top-[1px] h-1.5 w-1.5 rounded-bl-[2px] bg-dm-brand" />
      </span>
      {showWordmark && (
        <span className={`${textSize} font-semibold tracking-[-0.02em] text-dm-text`}>
          DocuMind
        </span>
      )}
    </span>
  );
}
