import { useSyncExternalStore } from 'react';
import { LAENDER, landSlug } from './daten';

export type Route =
  | { karte: 'zeitungen'; seite: 'karte' }
  | { karte: 'zeitungen'; seite: 'ort'; slug: string }
  | { karte: 'zeitungen'; seite: 'zeitung'; id: string }
  | { karte: 'zeitungen'; seite: 'gruppe'; id: string }
  | { karte: 'zeitungen'; seite: 'liste' }
  | { karte: 'zeitungen'; seite: 'info' | 'impressum' | 'datenschutz' }
  | { karte: 'schuelerzeitungen'; seite: 'karte' }
  | { karte: 'schuelerzeitungen'; seite: 'detail'; id: string }
  | { karte: 'schuelerzeitungen'; seite: 'liste' }
  | { karte: 'zeitungen' | 'schuelerzeitungen'; seite: 'unbekannt' };

export function lies(pfad: string): Route {
  let teile: string[];
  try { teile = pfad.split('/').filter(Boolean).map(decodeURIComponent); } catch { teile = ['', '', '']; }
  const [a, b] = teile;
  if (a === 'schuelerzeitungen' && teile.length < 3) {
    if (b === 'liste') return { karte: a, seite: 'liste' };
    return b ? { karte: a, seite: 'detail', id: b } : { karte: a, seite: 'karte' };
  }
  if (teile.length === 0) return { karte: 'zeitungen', seite: 'karte' };
  if (teile.length === 2) {
    if (a === 'ort') return { karte: 'zeitungen', seite: 'ort', slug: b! };
    if (a === 'zeitung' || a === 'gruppe') return { karte: 'zeitungen', seite: a, id: b! };
  }
  if (teile.length === 1 && (a === 'liste' || a === 'info' || a === 'impressum' || a === 'datenschutz')) return { karte: 'zeitungen', seite: a };
  return { karte: a === 'schuelerzeitungen' ? a : 'zeitungen', seite: 'unbekannt' };
}

// `nr` counts navigations, so choosing the same thing again moves the map back to it.
export type Stelle = { pfad: string; abfrage: string; nr: number };

// The static list of a state is the list with that filter in the app.
export const landliste = (pfad: string): string | null => {
  const slug = /^\/schuelerzeitungen\/liste\/([a-z-]+)\/?$/.exec(pfad)?.[1];
  const land = Object.keys(LAENDER).find((l) => landSlug(l) === slug);
  return land ? `/schuelerzeitungen/liste?land=${land}` : null;
};

const beginne = (): Stelle => {
  const liste = landliste(location.pathname);
  if (liste) history.replaceState(history.state, '', liste);
  return { pfad: location.pathname, abfrage: location.search, nr: 0 };
};

let stelle: Stelle | undefined;
const aktuell = () => (stelle ??= beginne());
const hoerer = new Set<() => void>();
const melde = () => {
  stelle = { pfad: location.pathname, abfrage: location.search, nr: aktuell().nr + 1 };
  hoerer.forEach((h) => h());
};

// Runs before another page comes, while the history entry is still the old one.
let vorher: (() => void) | null = null;
export const vorWechsel = (f: (() => void) | null) => { vorher = f; };

export const gehe = (ziel: string) => {
  vorher?.();
  if (ziel !== location.pathname + location.search) history.pushState(null, '', ziel);
  melde();
};

const abonniere = (h: () => void) => {
  if (!hoerer.size) addEventListener('popstate', melde);
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
    if (!hoerer.size) removeEventListener('popstate', melde);
  };
};

export const useStelle = () => useSyncExternalStore(abonniere, aktuell);

// Filters of a list stand in the address, length and scroll position in the history entry: Back brings the list back as it was.
type Merkzettel = { zeilen?: number; oben?: number };
export const gemerkt = (): Merkzettel => (history.state as Merkzettel | null) ?? {};
export const merke = (neu: Merkzettel, abfrage: string = location.search) => {
  // Safari refuses more than 100 changes in a short time.
  try { history.replaceState({ ...gemerkt(), ...neu }, '', location.pathname + abfrage); } catch { /* the list works without it */ }
};
