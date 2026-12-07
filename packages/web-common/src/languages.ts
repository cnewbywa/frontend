import en from './locales/en.json' with { type: 'json' };
import fi from './locales/fi.json' with { type: 'json' };
import sv from './locales/sv.json' with { type: 'json' };

export const languages = ['en', 'fi', 'sv'] as const;
export type Language = (typeof languages)[number];

/** Message bundles in ICU message format, one file per language. */
export const resources = {
  en: { translation: en },
  fi: { translation: fi },
  sv: { translation: sv },
} satisfies Record<Language, unknown>;

/** The first of the wanted languages the app has; "fi-FI" counts as "fi". English otherwise. */
export function pickLanguage(wanted: readonly (string | null | undefined)[]): Language {
  for (const tag of wanted) {
    // The whole language subtag: "fil" (Filipino) is not "fi".
    const code = tag?.split('-')[0]?.toLowerCase();
    const found = languages.find((language) => language === code);
    if (found) {
      return found;
    }
  }
  return 'en';
}
