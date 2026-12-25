import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Ausgabe, SzDetail, SzKurz, SzLand, SzPunkt, SzSchule, Zeitung } from '../src/typen';

export type RohAusgabe = {
  id: string; name: string; belegung?: string; bundesweit?: boolean; kern?: string[]; rand?: string[]; teile?: { gemeinde: string; teil?: string }[];
  auflage?: { verkauft?: number; verbreitet?: number; gedruckt?: number; stand?: string; quelle?: string };
  beleg?: { titel?: string; url?: string; seite?: number; art?: string }[]; sicherheit: Ausgabe['sicherheit']; notiz?: string;
};
export type RohZeitung = {
  id: string; name: string; weitere_namen?: string[]; kuerzel?: string; art: Zeitung['art']; gehoert_zu?: string; lokalteil?: true; mantel?: { von?: string; text?: string };
  verlag: string; gruppe: string; sitz: { ort: string; ags: string }; website?: string; erscheint: { tage: string[]; text?: string; nur_epaper?: string[] };
  gegruendet?: number; geschichte?: string; format?: string; ausgaben: RohAusgabe[]; auflage_verlag?: { verkauft?: number; verbreitet?: number; stand?: string };
  mediadaten?: { titel: string; gueltig_ab?: string; url?: string }[]; quellen: { url: string; was?: string }[]; notiz?: string; ivw?: string[]; ivw_notiz?: string;
};
export type RohGruppe = { id: string; name: string; auch?: string[]; sitz?: string; website?: string; auflage?: number };
// `mit` are the papers the figure is reported together with, `zusatz` says what it leaves out.
export type RohAuflage = { verkauft: number; epaper?: number; stand: string; quelle: 'IVW' | 'Verlag'; ivw?: string[]; mit?: string[]; zusatz?: string };

export const slug = (s: string) =>
  s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const tabelle = (datei: string) => readFileSync(datei, 'utf8').trimEnd().split('\n').slice(1).map((z) => z.split(';'));

export function liesGemeinden() {
  const gemeinden = tabelle('daten/gebiete/gemeinden.csv').map(([ags, name, bez, ew, lon, lat, plz, nachbarn]) => ({
    ags: ags!, name: name!, bez: bez!, ew: +ew!, lon: +lon!, lat: +lat!, plz: plz!.split(' ').filter(Boolean), nachbarn: nachbarn!.split(' ').filter(Boolean),
  }));
  const kreise = tabelle('daten/gebiete/kreise.csv').map(([ags, name, bez, land]) => ({ ags: ags!, name: name!, bez: bez!, land: land! }));
  return { gemeinden, kreise };
}

const json = <T,>(datei: string) => JSON.parse(readFileSync(datei, 'utf8')) as T;

export const liesZeitungen = () => readdirSync('daten/zeitungen').filter((f) => f.endsWith('.json')).sort().map((f) => json<RohZeitung>(`daten/zeitungen/${f}`));

export function liesGruppen(zeitungen: RohZeitung[]): RohGruppe[] {
  const g = existsSync('daten/gruppen.json') ? json<RohGruppe[]>('daten/gruppen.json') : [];
  const bekannt = new Set(g.flatMap((x) => [x.name, ...(x.auch ?? [])]));
  const neu = [...new Set(zeitungen.map((z) => z.gruppe))].filter((n) => !bekannt.has(n)).map((n) => ({ id: slug(n), name: n }));
  return [...g.filter((x) => zeitungen.some((z) => [x.name, ...(x.auch ?? [])].includes(z.gruppe))), ...neu];
}

type RohSchulzeitung = SzDetail & Omit<SzKurz, 'punkt' | 'auch'> & { schuleId: string };
export function liesSchulzeitungen() {
  const kurz: SzKurz[] = [], punkte: SzPunkt[] = [], details: Record<string, SzLand> = {};
  if (existsSync('daten/schuelerzeitungen')) for (const f of readdirSync('daten/schuelerzeitungen').filter((x) => x.endsWith('.json')).sort()) {
    const land = f.slice(0, -5).toUpperCase();
    const { schulen, zeitungen } = json<{ schulen: Record<string, SzPunkt & SzSchule>; zeitungen: RohSchulzeitung[] }>(`daten/schuelerzeitungen/${f}`);
    const nr = new Map<string, number>();
    const adressen: SzLand['schulen'] = {};
    details[land] = { schulen: adressen, zeitungen: zeitungen.map(({ schuleId, name, schule, ort, land: l, art, stand, bis, von, medium, ...d }) => {
      if (!nr.has(schuleId)) { const { strasse, plz, website, ...punkt } = schulen[schuleId]!; nr.set(schuleId, punkte.length); adressen[punkte.length] = { strasse, plz, website }; punkte.push(punkt); }
      const auch = [...(d.frueher ?? []), ...(d.damals ?? [])];
      kurz.push({ id: d.id, name, schule, ort, land: l, art, stand, bis, von, medium, ...(auch.length ? { auch } : {}), punkt: nr.get(schuleId)! });
      return d;
    }) };
  }
  return { kurz, punkte, details };
}
