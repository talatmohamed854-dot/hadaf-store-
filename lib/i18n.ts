/** Language is chosen on the storefront and shared with other pages through localStorage. */
export type Lang = 'ar' | 'en';
export function readLang(): Lang {
  try { return localStorage.getItem('hadaf-lang') === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
}
export function saveLang(lang: Lang) {
  try { localStorage.setItem('hadaf-lang', lang); } catch { /* ignore */ }
}
