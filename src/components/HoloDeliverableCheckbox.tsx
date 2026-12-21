/*
From Uiverse.io by reglobby - https://uiverse.io/reglobby/evil-snail-36
MIT License, Copyright (c) reglobby (murphyy)
*/

import { useState } from 'react';
import './HoloDeliverableCheckbox.css';

interface HoloDeliverableCheckboxProps {
  /** Unique stable ID for this deliverable instance across sorts and reloads. */
  id: string;
  /** Deliverable title linked directly to the checkbox input. */
  label: string;
  /** Real completion field from project storage. */
  checked: boolean;
  /** Called exactly once per user Space/click toggle. */
  onToggle: () => void;
  /** Print-only / read-only preview mode (still shows completion state clearly). */
  readOnly?: boolean;
}

export function HoloDeliverableCheckbox({
  id,
  label,
  checked,
  onToggle,
  readOnly = false,
}: HoloDeliverableCheckboxProps) {
  const [hasInteracted, setHasInteracted] = useState(false);

  const safeId = `br-holo-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  const handleChange = () => {
    if (readOnly) return;
    setHasInteracted(true);
    onToggle();
  };

  return (
    <div className="br-holo-row">
      {/* Compact isolated stage confining grid, stars, scan, cube, rings, glow & particles */}
      <div
        className="br-holo-stage"
        data-active={checked ? 'true' : 'false'}
        data-toggled={hasInteracted ? 'true' : 'false'}
      >
        <div className="br-holo-grid-plane" aria-hidden="true" />
        <div className="br-holo-stars-container" aria-hidden="true">
          <div className="br-holo-star-layer" />
          <div className="br-holo-star-layer" />
          <div className="br-holo-star-layer" />
        </div>

        <div className="br-holo-checkbox-container">
          <input
            className="br-holo-input"
            id={safeId}
            type="checkbox"
            checked={checked}
            disabled={readOnly}
            onChange={handleChange}
            aria-label={label}
          />
          <label className="br-holo-checkbox" htmlFor={safeId} aria-hidden="true">
            <div className="br-holo-box">
              <div className="br-holo-inner" />
              <div className="br-holo-scan-effect" />
              <div className="br-holo-particles">
                <div className="br-holo-particle" />
                <div className="br-holo-particle" />
                <div className="br-holo-particle" />
                <div className="br-holo-particle" />
                <div className="br-holo-particle" />
                <div className="br-holo-particle" />
              </div>

              <div className="br-holo-activation-rings">
                <div className="br-holo-activation-ring" />
                <div className="br-holo-activation-ring" />
                <div className="br-holo-activation-ring" />
              </div>

              <div className="br-holo-cube-transform">
                <div className="br-holo-cube-face" />
                <div className="br-holo-cube-face" />
                <div className="br-holo-cube-face" />
                <div className="br-holo-cube-face" />
                <div className="br-holo-cube-face" />
                <div className="br-holo-cube-face" />
              </div>
            </div>

            <div className="br-holo-corner-accent" />
            <div className="br-holo-corner-accent" />
            <div className="br-holo-corner-accent" />
            <div className="br-holo-corner-accent" />

            <div className="br-holo-glow" />
          </label>
        </div>
      </div>

      {/* Crisp static checkbox shown exclusively in print output */}
      <span className="br-holo-print-check" aria-hidden="true">
        {checked ? '✓' : ''}
      </span>

      <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={safeId}
          className={`text-sm leading-snug break-words flex-1 min-w-[140px] ${
            readOnly ? 'cursor-default' : 'cursor-pointer'
          } ${checked ? 'line-through text-on-surface-muted' : 'text-navy font-medium'}`}
        >
          {label}
        </label>

        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
            checked
              ? 'bg-confirmed-bg text-on-confirmed-bg'
              : 'bg-surface-subtle text-on-surface-muted'
          }`}
        >
          {checked ? 'Completed' : 'Pending'}
        </span>
      </div>
    </div>
  );
}
