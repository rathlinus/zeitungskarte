import { useSyncExternalStore } from 'react';

export type Route =
  | { karte: 'zeitungen'; seite: 'karte' }
  | { karte: 'zeitungen'; seite: 'ort'; slug: string }
  | { karte: 'zeitungen'; seite: 'zeitung'; id: string }
  | { karte: 'zeitungen'; seite: 'gruppe'; id: string }
  | { karte: 'zeitungen'; seite: 'liste' }
  | { karte: 'schuelerzeitungen'; seite: 'karte' }
  | { karte: 'schuelerzeitungen'; seite: 'detail'; id: string }
  | { karte: 'schuelerzeitungen'; seite: 'liste' }
  | { karte: 'zeitungen' | 'schuelerzeitungen'; seite: 'info' | 'impressum' | 'datenschutz' };

export function lies(pfad: string): Route {
  const [a, b] = pfad.split('/').filter(Boolean).map(decodeURIComponent);
  if (a === 'schuelerzeitungen') {
    if (b === 'liste') return { karte: a, seite: 'liste' };
    return b ? { karte: a, seite: 'detail', id: b } : { karte: a, seite: 'karte' };
  }
  if (a === 'ort' && b) return { karte: 'zeitungen', seite: 'ort', slug: b };
  if (a === 'zeitung' && b) return { karte: 'zeitungen', seite: 'zeitung', id: b };
  if (a === 'gruppe' && b) return { karte: 'zeitungen', seite: 'gruppe', id: b };
  if (a === 'liste') return { karte: 'zeitungen', seite: 'liste' };
  if (a === 'info' || a === 'impressum' || a === 'datenschutz') return { karte: 'zeitungen', seite: a };
  return { karte: 'zeitungen', seite: 'karte' };
}

const hoerer = new Set<() => void>();
const melde = () => hoerer.forEach((h) => h());

export const gehe = (pfad: string) => {
  if (pfad === location.pathname) return;
  history.pushState(null, '', pfad);
  melde();
};

const abonniere = (h: () => void) => {
  hoerer.add(h);
  addEventListener('popstate', h);
  return () => {
    hoerer.delete(h);
    removeEventListener('popstate', h);
  };
};

export const usePfad = () => useSyncExternalStore(abonniere, () => location.pathname);
