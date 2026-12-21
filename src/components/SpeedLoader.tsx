/*
From Uiverse.io by anand_4957 - https://uiverse.io/anand_4957/moody-ladybug-99
MIT License, Copyright (c) anand_4957 (Anand Kotadiya)
*/

import './SpeedLoader.css';

interface SpeedLoaderProps {
  statusText?: string;
}

export function SpeedLoader({ statusText = 'Analyzing your request…' }: SpeedLoaderProps) {
  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div
        className="br-speeder-stage br-light-stage"
        aria-hidden="true"
      >
        <div className="br-speeder-loader">
          <span>
            <span />
            <span />
            <span />
            <span />
          </span>
          <div className="br-speeder-base">
            <span />
            <div className="br-speeder-face" />
          </div>
        </div>
        <div className="br-speeder-longfazers">
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className="text-sm font-display font-semibold text-navy text-center"
      >
        {statusText}
      </p>
    </div>
  );
}
