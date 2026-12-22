import { OptionCard, OptionCardGroup } from './option-card';

export type Option<T extends string> = {
  value: T;
  label: string;
  /** A second, smaller line, e.g. what the option does. */
  detail?: string;
  /** The option's own language (e.g. "hi" for हिन्दी), so screen readers say it right. */
  language?: string;
};

/**
 * A list of option cards with a filled tick on the chosen one, for choosing one of a few,
 * e.g. the language. Each card is at least 72 tall and its text wraps, so long words and
 * large text never get cut off.
 */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Read out for the whole group, e.g. "Language". */
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <OptionCardGroup label={label}>
      {options.map((option) => (
        <OptionCard
          key={option.value}
          title={option.label}
          detail={option.detail}
          language={option.language}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </OptionCardGroup>
  );
}
