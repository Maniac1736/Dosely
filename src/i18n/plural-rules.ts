/**
 * i18next picks plural forms ("1 dose" / "2 doses") with Intl.PluralRules. Some JavaScript
 * engines on phones don't have it, so this adds a small stand-in for the app's languages.
 * It is only used when the phone's engine has no Intl.PluralRules of its own.
 */

type Category = 'one' | 'other';

/** Which counts are "one" in each language (CLDR cardinal rules, whole numbers). */
function categoryFor(language: string, n: number): Category {
  const whole = Number.isInteger(n);
  switch (language) {
    // 0 and 1 are both "one".
    case 'fr':
    case 'pt':
    case 'hi':
    case 'bn':
      return whole && (n === 0 || n === 1) ? 'one' : 'other';
    // No plural forms.
    case 'id':
      return 'other';
    default:
      return whole && n === 1 ? 'one' : 'other';
  }
}

class SimplePluralRules {
  private readonly language: string;
  private readonly type: string;

  constructor(locale?: string | string[], options?: { type?: string }) {
    const tag = Array.isArray(locale) ? locale[0] : locale;
    this.language = (tag ?? 'en').split(/[-_]/)[0].toLowerCase();
    this.type = options?.type ?? 'cardinal';
  }

  select(n: number): Category {
    // Ordinals ("1st", "2nd") are not used in Dosely.
    if (this.type === 'ordinal') return 'other';
    return categoryFor(this.language, n);
  }

  resolvedOptions() {
    const pluralCategories: Category[] = this.language === 'id' ? ['other'] : ['one', 'other'];
    return { locale: this.language, type: this.type, pluralCategories };
  }
}

export function installPluralRules(): void {
  if (typeof Intl === 'undefined') return;
  if (typeof Intl.PluralRules === 'function') return;
  (Intl as unknown as { PluralRules: unknown }).PluralRules = SimplePluralRules;
}
