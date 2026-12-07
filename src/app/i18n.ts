import { pickLanguage, resources } from '@cnewbywa/web-common';
import i18next from 'i18next';
import ICU from 'i18next-icu';
import { initReactI18next } from 'react-i18next';

const storageKey = 'language';

/** Remembered for signed-out visitors; storage may be unavailable, which is fine. */
export function rememberLanguage(language: string) {
  try {
    window.localStorage.setItem(storageKey, language);
  } catch {
    // not remembered
  }
}

function rememberedLanguage(): string | null {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function createI18n() {
  const i18n = i18next.createInstance();
  i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language;
  });
  void i18n
    .use(ICU)
    .use(initReactI18next)
    .init({
      resources,
      lng: pickLanguage([rememberedLanguage(), ...window.navigator.languages]),
      fallbackLng: 'en',
      initAsync: false,
      interpolation: { escapeValue: false },
    });
  return i18n;
}
