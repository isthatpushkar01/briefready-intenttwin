interface BrandLogoProps {
  compact?: boolean;
  showTwin?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, showTwin = false, className = '' }: BrandLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary to-primary-teal flex items-center justify-center shadow-xs shrink-0">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="11" height="14" rx="2.5" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M9 9H12M9 13H11" stroke="#CCFBF1" strokeWidth="2" strokeLinecap="round" />
          <rect x="10" y="7" width="10" height="13" rx="2.5" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.75" />
          <path
            d="M13 12L14.5 13.5L17.5 10.5"
            stroke="#FFFFFF"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display font-bold text-[17px] tracking-tight text-on-surface whitespace-nowrap">
          BriefReady{showTwin && <span className="font-semibold text-primary"> – IntentTwin</span>}
        </span>
      )}
    </div>
  );
}
