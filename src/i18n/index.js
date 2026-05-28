import { create } from 'zustand';
import fr from './fr';
import ar from './ar';

const translations = { fr, ar };

export const useI18nStore = create((set, get) => ({
  locale: 'fr',
  translations: fr,

  setLocale: (locale) => {
    const t = translations[locale] || fr;
    // Update document direction for RTL
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
    set({ locale, translations: t });
  },

  t: (key, params = {}) => {
    const { translations: t } = get();
    let text = t[key] || key;
    // Replace {param} placeholders
    Object.entries(params).forEach(([k, v]) => {
      text = text.replace(`{${k}}`, v);
    });
    return text;
  },
}));

// Shortcut hook
export const useTranslation = () => {
  const t = useI18nStore((s) => s.t);
  const locale = useI18nStore((s) => s.locale);
  const setLocale = useI18nStore((s) => s.setLocale);
  return { t, locale, setLocale };
};

export default useI18nStore;
