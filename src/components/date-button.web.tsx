import type { PropsWithChildren } from 'react';

import { isValidIsoDate } from '@/data/schedule';

import type { DateFieldProps } from './date-field';

export function DateButton({
  label,
  value,
  minimum,
  onChange,
  children,
}: PropsWithChildren<DateFieldProps>) {
  return (
    <div className="date-button">
      {children}
      <input
        type="date"
        aria-label={label}
        value={value}
        min={minimum}
        max="9999-12-31"
        onClick={(event) => {
          if (typeof event.currentTarget.showPicker === 'function') {
            event.preventDefault();
            event.currentTarget.showPicker();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.currentTarget.showPicker?.();
          }
        }}
        onChange={(event) => {
          const input = event.currentTarget;
          if (input.validity.valid && isValidIsoDate(input.value)) onChange(input.value);
        }}
      />
    </div>
  );
}
