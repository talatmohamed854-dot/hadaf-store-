/** Language is chosen on the storefront and shared with other pages through localStorage. */
export type Lang = 'ar' | 'en';
export function readLang(): Lang {
  try { const v = localStorage.getItem('hadaf-lang'); if (v === 'ar' || v === 'en') return v; return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en'; } catch { return 'en'; }
}
export function saveLang(lang: Lang) {
  try { localStorage.setItem('hadaf-lang', lang); } catch { /* ignore */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('hadaf-language-change'));
}
