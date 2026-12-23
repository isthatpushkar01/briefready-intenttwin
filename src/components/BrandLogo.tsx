interface BrandLogoProps {
  compact?: boolean;
  showTwin?: boolean;
  dark?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, showTwin = false, dark = false, className = '' }: BrandLogoProps) {
  return (
    <div className={`group inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-navy via-primary-dark to-primary-bright flex items-center justify-center shadow-sm shrink-0 transition-transform duration-300 group-hover:scale-[1.05] group-hover:shadow-[var(--shadow-glow-teal)]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <g className="transition-transform duration-300 ease-out group-hover:-translate-x-[0.8px] group-hover:-translate-y-[0.6px]">
            <rect x="3.5" y="3.5" width="11" height="14.5" rx="2.5" stroke="#FFFFFF" strokeWidth="1.9" />
            <path d="M7.5 8.5H11M7.5 12.2H10" stroke="#5EEAD4" strokeWidth="1.9" strokeLinecap="round" />
          </g>
          <g className="transition-transform duration-300 ease-out group-hover:translate-x-[0.8px] group-hover:translate-y-[0.6px]">
            <rect x="9.5" y="6.5" width="11" height="14" rx="2.5" fill="#0D9488" stroke="#ECFDF5" strokeWidth="1.75" />
            <path
              d="M12.8 13.5L14.5 15.2L17.6 11.8"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>
      {!compact && (
        <span
          className={`font-display font-bold text-[17px] tracking-tight whitespace-nowrap ${
            dark ? 'text-white' : 'text-navy'
          }`}
        >
          BriefReady
          {showTwin && (
            <span className={`font-semibold ${dark ? 'text-mint-accent' : 'text-primary'}`}> – IntentTwin</span>
          )}
        </span>
      )}
    </div>
  );
}
