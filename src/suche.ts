import { LAENDER } from './daten';
import { OHNE_NAMEN } from './schulen';
import type { Ortsdaten, Schuldaten, Zeitungsdaten } from './typen';

// `ort` is the municipality index of a place.
export type Fund = { art: 'ort' | 'zeitung' | 'gruppe' | 'schulzeitung'; text: string; zusatz: string; pfad: string; rang: number; ort?: number };

export const falte = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// `namen` are the spellings that count as an exact hit, `schluessel` is everything the words may match, `auch` are older names that match too.
type Eintrag = { namen: string[]; schluessel: string; auch?: [gefaltet: string, text: string][]; fund: Omit<Fund, 'rang'>; gewicht: number };

const ohneZusatz = (s: string) => s.replace(/\s*[(,].*$/, '');

export function index(z: Zeitungsdaten | null, o: Ortsdaten | null, s: Schuldaten | null): Eintrag[] {
  const l: Eintrag[] = [];
  z?.zeitungen.forEach((x) => l.push({ namen: [falte(x.name), falte(x.kuerzel ?? '')], schluessel: falte(`${x.name} ${x.kuerzel ?? ''}`), gewicht: 3, fund: { art: 'zeitung', text: x.name, zusatz: x.sitz.ort, pfad: `/zeitung/${x.id}` } }));
  z?.gruppen.forEach((g) => l.push({ namen: [falte(g.name)], schluessel: falte(g.name), gewicht: 1, fund: { art: 'gruppe', text: g.name, zusatz: 'Verlagsgruppe', pfad: `/gruppe/${g.id}` } }));
  o?.name.forEach((n, i) => {
    const k = o.kreise[o.kreis[i]!]!;
    if (o.ew[i]) l.push({ namen: [falte(n), falte(ohneZusatz(n)), ...o.plz[i]!.split(' ')], schluessel: falte(n) + ' ' + o.plz[i], gewicht: Math.log10(o.ew[i]! + 10) / 2, fund: { art: 'ort', text: n, zusatz: k.name === n ? LAENDER[k.land]! : k.name, pfad: `/ort/${o.slug[i]}`, ort: i } });
  });
  s?.zeitungen.forEach((x) => l.push({ namen: [x.name ?? '', x.schule, ...(x.auch ?? [])].map(falte), schluessel: falte(`${x.name ?? ''} ${x.schule} ${x.ort}`), auch: x.auch?.map((a) => [falte(a), a]), gewicht: x.stand === 'aktiv' ? 2 : 1, fund: { art: 'schulzeitung', text: x.name ?? OHNE_NAMEN, zusatz: `${x.schule}, ${x.ort}`, pfad: `/schuelerzeitungen/${x.id}` } }));
  return l;
}

export function suche(l: Eintrag[], eingabe: string, max = 9): Fund[] {
  const q = falte(eingabe);
  if (!q) return [];
  const worte = q.split(' ');
  const r: Fund[] = [];
  for (const e of l) {
    const fehlt = worte.filter((w) => !e.schluessel.includes(w));
    // The hit names the older title or school, otherwise nobody sees why it matches.
    const alt = fehlt.length ? e.auch?.find(([a]) => fehlt.every((w) => a.includes(w))) : undefined;
    if (fehlt.length && !alt) continue;
    const text = alt ? `${e.schluessel} ${alt[0]}` : e.schluessel;
    const rang = e.gewicht + (e.namen.includes(q) ? 8 : 0) + (text.startsWith(q) ? 4 : 0) + (worte.every((w) => ` ${text}`.includes(` ${w}`)) ? 3 : 0);
    r.push({ ...e.fund, ...(alt ? { zusatz: `${e.fund.zusatz}, früher ${alt[1]}` } : {}), rang });
  }
  return r.sort((a, b) => b.rang - a.rang || a.text.length - b.text.length).slice(0, max);
}
