import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppLocale } from './studio-localization';

export type Appearance = 'dark' | 'light';
const APPEARANCE_KEY = 'adigun-cabin-appearance:v1';
const SEARCH_KEY = 'adigun-cabin-search:v1';
export const PREFERENCE_COPY = {
  en: { theme: 'Theme', dark: 'Dark', light: 'Light', language: 'Language', tools: 'Language, theme and search', search: 'Search Studio', hint: 'Search native tools, zones, scenes or the current project.', empty: 'No matching native results.', close: 'Close Studio tools', results: 'results' },
  de: { theme: 'Darstellung', dark: 'Dunkel', light: 'Hell', language: 'Sprache', tools: 'Sprache, Darstellung und Suche', search: 'Studio durchsuchen', hint: 'Native Werkzeuge, Zonen, Szenen oder das aktuelle Projekt suchen.', empty: 'Keine passenden Ergebnisse.', close: 'Studio-Werkzeuge schließen', results: 'Ergebnisse' },
  yo: { theme: 'Àwọ̀ ojú ewé', dark: 'Dúdú', light: 'Ìmọ́lẹ̀', language: 'Èdè', tools: 'Èdè, àwọ̀ ojú ewé àti ìwádìí', search: 'Wa nínú Studio', hint: 'Wa irinṣẹ́, agbègbè, scene tàbí iṣẹ́ tó ṣí sílẹ̀.', empty: 'Kò sí àbájáde tó bá ìwádìí mu.', close: 'Pa àwọn irinṣẹ́ Studio mọ́', results: 'àbájáde' },
  pcm: { theme: 'How e go look', dark: 'Dark', light: 'Light', language: 'Language', tools: 'Language, how e go look and search', search: 'Find things for Studio', hint: 'Find real tools, zones, scenes or di project wey open.', empty: 'No native result match wetin you find.', close: 'Close di Studio tools', results: 'results' },
} as const;

export function useAppearance() {
  const [appearance, setAppearance] = useState<Appearance>(() => {
    try { return localStorage.getItem(APPEARANCE_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.hbTheme = appearance;
    document.documentElement.style.colorScheme = appearance;
    try { localStorage.setItem(APPEARANCE_KEY, appearance); } catch { /* The current view still changes when storage is unavailable. */ }
  }, [appearance]);
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === APPEARANCE_KEY) setAppearance(event.newValue === 'light' ? 'light' : 'dark'); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return [appearance, setAppearance] as const;
}

export function ThemeToggle({ locale, appearance, change }: { locale: AppLocale; appearance: Appearance; change: (value: Appearance) => void }) {
  const copy = PREFERENCE_COPY[locale];
  return <button type="button" className="product-theme-toggle" aria-label={copy.theme} aria-pressed={appearance === 'light'} title={`${copy.theme}: ${appearance === 'light' ? copy.light : copy.dark}`} onClick={() => change(appearance === 'dark' ? 'light' : 'dark')}><span aria-hidden="true">{appearance === 'dark' ? '◐' : '☀'}</span></button>;
}

export type StudioSearchResult = { id: string; title: string; detail: string; keywords?: string; run: () => void };
const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss');

export function StudioTools({ locale, changeLocale, appearance, changeAppearance, results, close, account, accountLabel }: {
  locale: AppLocale; changeLocale: (locale: AppLocale) => void; appearance: Appearance; changeAppearance: (value: Appearance) => void;
  results: StudioSearchResult[]; close: () => void; account: () => void; accountLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(() => { try { return localStorage.getItem(SEARCH_KEY) ?? ''; } catch { return ''; } });
  const copy = PREFERENCE_COPY[locale];
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = results.filter((result) => terms.every((term) => normalize(`${result.title} ${result.detail} ${result.keywords ?? ''}`).includes(term)));
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    search.current?.focus();
    return () => { if (node?.open) node.close(); };
  }, []);
  useEffect(() => { try { localStorage.setItem(SEARCH_KEY, query); } catch { /* Search also works without storage. */ } }, [query]);
  return <dialog ref={dialog} className="studio-tools-dialog" aria-labelledby="studio-tools-heading" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
  }}>
    <header><h2 id="studio-tools-heading">{copy.tools}</h2><button type="button" className="icon-button" aria-label={copy.close} onClick={close}>×</button></header>
    <div className="studio-preferences-row">
      <label>{copy.language}<select aria-label={copy.language} value={locale} onChange={(event) => changeLocale(event.target.value as AppLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="yo">Yorùbá</option><option value="pcm">Nigerian Pidgin</option></select></label>
      <label>{copy.theme}<select aria-label={copy.theme} value={appearance} onChange={(event) => changeAppearance(event.target.value as Appearance)}><option value="dark">{copy.dark}</option><option value="light">{copy.light}</option></select></label>
    </div>
    <button className="button button-outline" type="button" onClick={() => { close(); account(); }}>{accountLabel}</button>
    <label className="studio-search-label">{copy.search}<input ref={search} type="search" value={query} aria-label={copy.search} onChange={(event) => setQuery(event.target.value)} /></label>
    <p>{copy.hint}</p><small role="status">{matches.length} {copy.results}</small>
    <div className="studio-search-results">{matches.map((result) => <button type="button" key={result.id} aria-label={result.title} data-search-id={result.id} onClick={() => { close(); requestAnimationFrame(result.run); }}><strong>{result.title}</strong><small>{result.detail}</small></button>)}{!matches.length && <p>{copy.empty}</p>}</div>
  </dialog>;
}
