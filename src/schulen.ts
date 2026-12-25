import type { Schuldaten, Stand, SzKurz } from './typen';

export const OHNE_NAMEN = 'Schülerzeitung';

export const STAND_TEXT: Record<Stand, string> = { aktiv: 'aktiv', ruhend: 'länger nicht nachgewiesen', historisch: 'historisch' };
export const STAENDE = Object.keys(STAND_TEXT) as Stand[];

// The first year whose evidence still counts as today.
const HEUTE = 2025;
export const standText = (z: Pick<SzKurz, 'stand' | 'bis'>): string =>
  z.stand === 'aktiv' ? ((z.bis ?? 0) >= HEUTE ? 'aktiv' : 'aktiv laut Schulwebsite') : z.stand === 'ruhend' ? (z.bis ? `zuletzt ${z.bis} nachgewiesen` : 'ohne Datum belegt') : z.bis ? `historisch, zuletzt ${z.bis}` : 'historisch';

// Active papers first, then the ones with the newest evidence.
export const nachStand = (a: SzKurz, b: SzKurz) => STAENDE.indexOf(a.stand) - STAENDE.indexOf(b.stand) || (b.bis ?? 0) - (a.bis ?? 0);

// The papers at every point of the map, best first.
export const jeSchule = (d: Schuldaten, zeigen: (z: SzKurz) => boolean): Map<number, SzKurz[]> => {
  const m = new Map<number, SzKurz[]>();
  for (const z of d.zeitungen) {
    if (!zeigen(z)) continue;
    const l = m.get(z.punkt);
    if (l) l.push(z); else m.set(z.punkt, [z]);
  }
  for (const l of m.values()) l.sort(nachStand);
  return m;
};
