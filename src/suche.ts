import { LAENDER } from './daten';
import { OHNE_NAMEN } from './schulen';
import type { Ortsdaten, Schuldaten, Zeitungsdaten } from './typen';

// `ort` is the municipality index of a place.
export type Fund = { art: 'ort' | 'zeitung' | 'gruppe' | 'schulzeitung'; text: string; zusatz: string; pfad: string; rang: number; ort?: number };

export const falte = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// `namen` are the spellings that count as an exact hit, `schluessel` is everything the words may match.
type Eintrag = { namen: string[]; schluessel: string; fund: Omit<Fund, 'rang'>; gewicht: number };

const ohneZusatz = (s: string) => s.replace(/\s*[(,].*$/, '');

export function index(z: Zeitungsdaten | null, o: Ortsdaten | null, s: Schuldaten | null): Eintrag[] {
  const l: Eintrag[] = [];
  z?.zeitungen.forEach((x) => l.push({ namen: [falte(x.name), falte(x.kuerzel ?? '')], schluessel: falte(`${x.name} ${x.kuerzel ?? ''}`), gewicht: 3, fund: { art: 'zeitung', text: x.name, zusatz: x.sitz.ort, pfad: `/zeitung/${x.id}` } }));
  z?.gruppen.forEach((g) => l.push({ namen: [falte(g.name)], schluessel: falte(g.name), gewicht: 1, fund: { art: 'gruppe', text: g.name, zusatz: 'Verlagsgruppe', pfad: `/gruppe/${g.id}` } }));
  o?.name.forEach((n, i) => {
    const k = o.kreise[o.kreis[i]!]!;
    if (o.ew[i]) l.push({ namen: [falte(n), falte(ohneZusatz(n)), ...o.plz[i]!.split(' ')], schluessel: falte(n) + ' ' + o.plz[i], gewicht: Math.log10(o.ew[i]! + 10) / 2, fund: { art: 'ort', text: n, zusatz: k.name === n ? LAENDER[k.land]! : k.name, pfad: `/ort/${o.slug[i]}`, ort: i } });
  });
  s?.zeitungen.forEach((x) => l.push({ namen: [falte(x.name ?? ''), falte(x.schule)], schluessel: falte(`${x.name ?? ''} ${x.schule} ${x.ort}`), gewicht: x.stand === 'aktiv' ? 2 : 1, fund: { art: 'schulzeitung', text: x.name ?? OHNE_NAMEN, zusatz: `${x.schule}, ${x.ort}`, pfad: `/schuelerzeitungen/${x.id}` } }));
  return l;
}

export function suche(l: Eintrag[], eingabe: string, max = 9): Fund[] {
  const q = falte(eingabe);
  if (!q) return [];
  const worte = q.split(' ');
  const r: Fund[] = [];
  for (const e of l) {
    if (!worte.every((w) => e.schluessel.includes(w))) continue;
    const rang = e.gewicht + (e.namen.includes(q) ? 8 : 0) + (e.schluessel.startsWith(q) ? 4 : 0) + (worte.every((w) => (' ' + e.schluessel).includes(' ' + w)) ? 3 : 0);
    r.push({ ...e.fund, rang });
  }
  return r.sort((a, b) => b.rang - a.rang || a.text.length - b.text.length).slice(0, max);
}
