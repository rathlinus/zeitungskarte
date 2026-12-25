import type { Ort, Ortsdaten, Schuldaten, SzDetail, Zeitungsdaten } from './typen';

const cache = new Map<string, Promise<unknown>>();

const lade = <T,>(datei: string): Promise<T> => {
  let p = cache.get(datei);
  if (!p) {
    p = fetch(`/daten/${datei}`).then((r) => {
      if (!r.ok) throw new Error(`${datei}: HTTP ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(datei));
    cache.set(datei, p);
  }
  return p as Promise<T>;
};

export const ladeZeitungen = () => lade<Zeitungsdaten>('zeitungen.json');
export const ladeOrte = () => lade<Ortsdaten>('orte.json');
export const ladeSchulzeitungen = () => lade<Schuldaten>('schuelerzeitungen.json');
export const ladeSchulzeitungDetails = (land: string) => lade<SzDetail[]>(`schuelerzeitungen/${land.toLowerCase()}.json`);

export const ort = (d: Ortsdaten, i: number): Ort => {
  const k = d.kreise[d.kreis[i]!]!;
  return { i, name: d.name[i]!, bez: d.bez[i]!, kreis: k.name, kreisBez: k.bez, land: k.land, ew: d.ew[i]!, lon: d.lon[i]!, lat: d.lat[i]!, plz: d.plz[i]!.split(' ').filter(Boolean), slug: d.slug[i]! };
};

export const LAENDER: Record<string, string> = {
  BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen',
};

const nf = new Intl.NumberFormat('de-DE');
export const zahl = (n: number) => nf.format(n);

// "2026-Q3" -> "3. Quartal 2026", "2026-06-19" -> "19. Juni 2026"
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const datum = (s: string) => {
  const q = /^(\d{4})-?Q(\d)$/.exec(s);
  if (q) return `${q[2]}. Quartal ${q[1]}`;
  const [j, m, t] = s.split('-');
  if (!m) return j!;
  const monat = MONATE[+m - 1];
  return t ? `${+t}. ${monat} ${j}` : `${monat} ${j}`;
};
