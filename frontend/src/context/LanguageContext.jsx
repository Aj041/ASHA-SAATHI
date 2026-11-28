import React, { createContext, useContext, useState, useEffect } from 'react';
import { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE, DEVICE_SPEECH_NOTE } from '../config/languages';
import { TRANSLATIONS } from '../config/translations';

const LanguageContext = createContext(null);

const SESSION_STORAGE_KEY = 'asha_saathi_lang';

/**
 * LanguageProvider
 * Persists language choice across the active browser session.
 * Exposes t(key) for full reactive UI localization across English, Hindi, and Kannada.
 */
export function LanguageProvider({ children }) {
  const [selectedLanguageId, setSelectedLanguageId] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && SUPPORTED_LANGUAGES.some((lang) => lang.id === saved)) {
        return saved;
      }
    } catch {
      // Session storage unavailable (e.g. strict privacy mode)
    }
    return DEFAULT_LANGUAGE.id;
  });

  const selectedLanguage =
    SUPPORTED_LANGUAGES.find((lang) => lang.id === selectedLanguageId) || DEFAULT_LANGUAGE;

  useEffect(() => {
    // Keep html lang attribute in sync with chosen language
    if (typeof document !== 'undefined') {
      document.documentElement.lang = selectedLanguage.recognitionCode || 'en-IN';
    }
  }, [selectedLanguage]);

  const setLanguageId = (newId) => {
    if (SUPPORTED_LANGUAGES.some((lang) => lang.id === newId)) {
      setSelectedLanguageId(newId);
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, newId);
      } catch {
        // Fallback safely if sessionStorage fails
      }
    }
  };

  /**
   * Translate helper for UI text
   */
  const t = (key, fallback = '') => {
    const langDictionary = TRANSLATIONS[selectedLanguageId] || TRANSLATIONS['en-IN'];
    if (langDictionary && langDictionary[key] !== undefined) {
      return langDictionary[key];
    }
    const defaultDictionary = TRANSLATIONS['en-IN'];
    if (defaultDictionary && defaultDictionary[key] !== undefined) {
      return defaultDictionary[key];
    }
    return fallback || key;
  };

  const deviceNote = t('device_speech_note', DEVICE_SPEECH_NOTE);

  return (
    <LanguageContext.Provider
      value={{
        selectedLanguage,
        selectedLanguageId,
        setLanguageId,
        supportedLanguages: SUPPORTED_LANGUAGES,
        deviceNote,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
