import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_LOCALE, LOCALE_DICTIONARIES, SUPPORTED_LOCALES } from './locales';
import { LocaleCode, LocaleMeta, TranslationSchema } from './types';

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (code: LocaleCode) => void;
  t: TranslationSchema;
  availableLocales: LocaleMeta[];
}

const STORAGE_KEY = 'bitegrind_locale';

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LocaleCode | null;
      if (saved && LOCALE_DICTIONARIES[saved]) {
        return saved;
      }
      return DEFAULT_LOCALE;
    } catch {
      return DEFAULT_LOCALE;
    }
  });

  useEffect(() => {
    const dict = LOCALE_DICTIONARIES[locale] ?? LOCALE_DICTIONARIES[DEFAULT_LOCALE]!;
    document.documentElement.lang = locale;
    document.title = `${dict.app.title} — ${dict.app.subtitle}`;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage failures
    }
  }, [locale]);

  const setLocale = (next: LocaleCode) => {
    if (LOCALE_DICTIONARIES[next]) {
      setLocaleState(next);
    }
  };

  const value = useMemo<I18nContextValue>(() => {
    const dict = LOCALE_DICTIONARIES[locale] ?? LOCALE_DICTIONARIES[DEFAULT_LOCALE]!;
    return {
      locale,
      setLocale,
      t: dict,
      availableLocales: SUPPORTED_LOCALES.filter((l) => l.ready),
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
