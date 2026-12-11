import { createContext, useContext, useState } from 'react';

const UI_STRINGS = {
  en: {
    appName: 'CivicFix',
    reportIssue: 'Report Public Issues',
    trackComplaint: 'Track Complaint',
    logout: 'Sign Out',
    login: 'Sign In',
    register: 'Register',
    searchPlaceholder: 'Search by Complaint ID, title, or location...',
  },
  ta: {
    appName: 'CivicFix',
    reportIssue: 'புகார் பதிவு செய்க',
    trackComplaint: 'புகார் நிலை அறிக',
    logout: 'வெளியேறு',
    login: 'உள்நுழைக',
    register: 'பதிவு செய்க',
    searchPlaceholder: 'புகார் எண், தலைப்பு அல்லது இடத்தைத் தேடுங்கள்...',
  },
};

const LanguageContext = createContext(undefined);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('civicfix-language');
    return saved === 'ta' ? 'ta' : 'en';
  });

  const setLanguage = (lang) => {
    setLanguageState(lang);
    localStorage.setItem('civicfix-language', lang);
  };

  const t = (key) => UI_STRINGS[language]?.[key] ?? UI_STRINGS.en[key] ?? key;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
