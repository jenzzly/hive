import { useLang } from '../contexts/LanguageContext';
import type { Language } from '../types';

export const LANGUAGES: { code: Language; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'rw', label: 'Kinyarwanda', native: 'Kinyarwanda' },
];

/**
 * One language selector for public header, app header and Settings.
 * Writes through LanguageContext (localStorage hive_lang); Settings
 * additionally persists the choice on the user profile.
 */
export default function LanguageSelect({ id = 'tv-language' }: { id?: string }) {
  const { language, setLanguage, t } = useLang();
  return (
    <span className="tv-lang">
      <label className="tv-visually-hidden" htmlFor={id}>{t('language')}</label>
      <select
        id={id}
        value={language}
        onChange={e => setLanguage(e.target.value as Language)}
        aria-label={t('language')}
      >
        {LANGUAGES.map(l => (
          <option key={l.code} value={l.code}>{l.native}</option>
        ))}
      </select>
    </span>
  );
}
