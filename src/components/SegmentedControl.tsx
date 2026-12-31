import { memo } from 'react';
import type { ReactNode } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  glass?: boolean;
}

function SegmentedControlInner<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  glass = false,
}: SegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value)
  );
  const count = options.length;
  const thumbWidth = `calc((100% - 6px) / ${count})`;
  const thumbTransform = `translateX(${activeIndex * 100}%)`;

  return (
    <div className={`segmented ${glass ? 'is-glass' : ''}`} role="tablist" aria-label={ariaLabel}>
      <span
        className="segmented-thumb"
        style={{ width: thumbWidth, transform: thumbTransform }}
        aria-hidden="true"
      />
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            title={option.title}
            className={`segmented-option ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export const SegmentedControl = memo(SegmentedControlInner) as typeof SegmentedControlInner;
