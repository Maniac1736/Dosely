import { LANGUAGES, type LanguageCode } from '@/i18n';

import { OptionList } from './option-list';

/** Every language Dosely has, each written in its own language (English, हिन्दी, Español…). */
export function LanguageList({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LanguageCode | null;
  onChange: (language: LanguageCode) => void;
}) {
  return (
    <OptionList
      label={label}
      value={value}
      onChange={onChange}
      options={LANGUAGES.map((l) => ({ value: l.code, label: l.name, language: l.code }))}
    />
  );
}
