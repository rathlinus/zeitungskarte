import { belege, einheit, istLokal, lokaleTitel, lokaleZeitungen } from '../src/karte/bild';
import type { Ortsdaten, Zeitung } from '../src/typen';

const FARBEN = 10;

// Neighbouring or overlapping papers get different palette colours (DSATUR).
export function faerbe(zeitungen: Zeitung[], orte: Ortsdaten, nachbarn: number[][]) {
  const d = { stand: '', gruppen: [], zeitungen };
  const lokal = belege(d, orte).map((b) => lokaleZeitungen(b, d));
  const kanten = zeitungen.map(() => new Set<number>());
  const verbinde = (a: number[], b: number[]) => { for (const x of a) for (const y of b) if (x !== y) { kanten[x]!.add(y); kanten[y]!.add(x); } };
  lokal.forEach((l, i) => { verbinde(l, l); for (const n of nachbarn[i]!) verbinde(l, lokal[n]!); });
  const farbe = zeitungen.map(() => -1);
  const benutzt = Array<number>(FARBEN).fill(0);
  const offen = new Set(zeitungen.flatMap((z, i) => (istLokal(z) && einheit(d)[i] === i ? [i] : [])));
  while (offen.size) {
    let best = -1, wert = -1;
    for (const i of offen) {
      const s = new Set([...kanten[i]!].map((n) => farbe[n]!).filter((f) => f >= 0)).size * 1000 + kanten[i]!.size;
      if (s > wert) { wert = s; best = i; }
    }
    const tabu = [...kanten[best]!].map((n) => farbe[n]!);
    const frei = [...Array(FARBEN).keys()].sort((a, b) => tabu.filter((t) => t === a).length - tabu.filter((t) => t === b).length || benutzt[a]! - benutzt[b]!);
    farbe[best] = frei[0]!;
    benutzt[frei[0]!]!++;
    offen.delete(best);
  }
  zeitungen.forEach((z, i) => { z.farbe = Math.max(0, farbe[einheit(d)[i]!]!); });
}

// Puts each paper's name where its area is widest.
export function punkte(zeitungen: Zeitung[], orte: Ortsdaten, nachbarn: number[][]) {
  const d = { stand: '', gruppen: [], zeitungen };
  const bel = belege(d, orte);
  const erste = bel.map((b) => lokaleZeitungen(b, d)[0] ?? -1);
  const titel = bel.map((b) => lokaleTitel(b, d)[0] ?? -1);
  zeitungen.forEach((z, zi) => {
    if (!istLokal(z)) return;
    const alle = (einheit(d)[zi] === zi ? erste : titel).flatMap((e, i) => (e === zi && orte.ew[i] ? [i] : []));
    if (!alle.length) return;
    const drin = new Set(alle);
    const grenze = new Set(alle.flatMap((i) => nachbarn[i]!.filter((n) => !drin.has(n))));
    const abstand = (a: number, b: number) => Math.hypot((orte.lon[a]! - orte.lon[b]!) * 0.63, orte.lat[a]! - orte.lat[b]!);
    let best = alle[0]!, weit = -1;
    for (const i of alle) {
      let m = Infinity;
      for (const g of grenze) m = Math.min(m, abstand(i, g));
      if (m > weit) { weit = m; best = i; }
    }
    z.punkt = [orte.lon[best]!, orte.lat[best]!];
    z.groesse = Math.round(Math.min(21, Math.max(9.5, 8 + Math.sqrt(alle.reduce((s, i) => s + orte.ew[i]!, 0)) / 80)) * 10) / 10;
  });
}
