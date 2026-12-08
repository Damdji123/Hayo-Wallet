import React, { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import { SupportedLanguage, TranslationSchema, translations } from '@/constants/translations';
import { getAuthToken } from '@/services/api';
import { usersApi } from '@/services/backend';

export type { SupportedLanguage };

interface LanguageContextType {
  lang: SupportedLanguage;
  setLang: (lang: SupportedLanguage) => void;
  hydrateLang: (lang: SupportedLanguage) => void;
  toggleLang: () => void;
  t: TranslationSchema;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>('en');

  const hydrateLang = useCallback((nextLang: SupportedLanguage) => {
    setLangState(nextLang);
  }, []);

  const setLang = useCallback((nextLang: SupportedLanguage) => {
    setLangState(nextLang);
    void getAuthToken().then((token) => {
      if (token) {
        usersApi
          .updateMe({ language: nextLang === 'fr' ? 'FR' : 'EN' })
          .catch(() => {});
      }
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: SupportedLanguage = prev === 'en' ? 'fr' : 'en';
      void getAuthToken().then((token) => {
        if (token) {
          usersApi
            .updateMe({ language: next === 'fr' ? 'FR' : 'EN' })
            .catch(() => {});
        }
      });
      return next;
    });
  }, []);

  const t = translations[lang];

  return (
    <LanguageContext.Provider value={{ lang, setLang, hydrateLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
