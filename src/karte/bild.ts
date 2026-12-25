import type { Feature, FeatureCollection, Point } from 'geojson';
import type { Ortsdaten, Schuldaten, Stand, Zeitung, Zeitungsdaten } from '../typen';
import { flaeche, kraeftig, stufe } from './farben';
import type { Flaeche, Kartenbild } from './stil';

export type Faerbung = 'zeitung' | 'gruppe' | 'anzahl';

// What a municipality reads: [paper, edition, how]. The most local paper comes first.
export type Belegung = { z: number; a: number; wie: 'kern' | 'teil' | 'rand'; teil?: string }[];

const LOKAL = new Set(['hauptzeitung', 'kopfblatt', 'lokalausgabe', 'minderheit']);
export const istLokal = (z: Zeitung) => LOKAL.has(z.art) || !!z.lokalteil;

export function belege(d: Zeitungsdaten, o: Ortsdaten): Belegung[] {
  const b: Belegung[] = o.name.map(() => []);
  const dichte = d.zeitungen.map((z) => {
    const ew = [...new Set(z.ausgaben.flatMap((a) => a.kern))].reduce((s, i) => s + o.ew[i]!, 0);
    // The total of a national paper says nothing about its local section, only its regional editions count.
    const verkauft = z.lokalteil ? z.ausgaben.reduce((s, a) => s + (a.kern.length ? a.auflage?.verkauft ?? 0 : 0), 0) : z.auflage?.verkauft ?? 0;
    return ew ? verkauft / ew : 0;
  });
  d.zeitungen.forEach((z, zi) => z.ausgaben.forEach((a, ai) => {
    for (const i of a.kern) b[i]!.push({ z: zi, a: ai, wie: 'kern' });
    for (const [i, teil] of a.teile) b[i]!.push({ z: zi, a: ai, wie: 'teil', teil });
    for (const i of a.rand) b[i]!.push({ z: zi, a: ai, wie: 'rand' });
  }));
  for (const [i, n] of Object.entries(o.wie)) if (n >= 0) b[+i] = b[n]!.map((x) => ({ ...x }));
  const rang = { kern: 0, teil: 1, rand: 2 };
  b.forEach((l, i) => {
    const naehe = (zi: number) => {
      const s = d.zeitungen[zi]!.sitz.i;
      return s === i ? 2 : o.kreis[s] === o.kreis[i] ? 1 : 0;
    };
    const neben = (zi: number) => (d.zeitungen[zi]!.gehoertZu ? 1 : 0);
    const ganz = new Set(l.filter((x) => x.wie === 'kern' || l.some((y) => y !== x && y.z === x.z && x.wie === 'teil' && y.wie === 'teil')).map((x) => x.z));
    l.sort((x, y) => (ganz.has(x.z) ? 0 : rang[x.wie]) - (ganz.has(y.z) ? 0 : rang[y.wie]) || naehe(y.z) - naehe(x.z) || neben(x.z) - neben(y.z) || dichte[y.z]! - dichte[x.z]! || x.z - y.z);
  });
  return b;
}

const gruppiere = <K,>(paare: Iterable<[K, number]>) => {
  const m = new Map<K, number[]>();
  for (const [k, i] of paare) {
    const l = m.get(k);
    if (l) l.push(i); else m.set(k, [i]);
  }
  return m;
};

const LEER: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };

// Local editions without their own masthead ("Chemnitzer Zeitung" of the "Freie Presse") share colour and name with the main paper.
const einheiten = new WeakMap<Zeitungsdaten, number[]>();
export const einheit = (d: Zeitungsdaten): number[] => {
  let e = einheiten.get(d);
  if (!e) {
    const nr = new Map(d.zeitungen.map((z, i) => [z.id, i]));
    e = d.zeitungen.map((z, i) => (z.art === 'lokalausgabe' && z.gehoertZu ? nr.get(z.gehoertZu) ?? i : i));
    einheiten.set(d, e);
  }
  return e;
};

// Titles sold side by side in the same area (Weser-Kurier and Bremer Nachrichten): the sister title covers most of the main
// paper's area. Everywhere else a title of its own replaces the main paper (Chemnitzer Zeitung for the Freie Presse).
const parallele = new WeakMap<Zeitungsdaten, Set<string>>();
const parallel = (d: Zeitungsdaten): Set<string> => {
  let p = parallele.get(d);
  if (!p) {
    p = new Set();
    const nach = new Map(d.zeitungen.map((z) => [z.id, z]));
    const gebiet = (z: Zeitung) => new Set(z.ausgaben.flatMap((a) => [...a.kern, ...a.teile.map((t) => t[0])]));
    for (const z of d.zeitungen) {
      const haupt = z.gehoertZu ? nach.get(z.gehoertZu) : undefined;
      if (!haupt) continue;
      const g = gebiet(haupt), k = gebiet(z);
      if (g.size && [...g].filter((i) => k.has(i)).length >= g.size / 2) p.add(`${z.id} ${haupt.id}`);
    }
    parallele.set(d, p);
  }
  return p;
};

export type Vorort = { z: number; ausgaben: { a: number; teil?: string }[] };

// The papers of one municipality. `ganz`: covers it, also with several district editions. `teil`: only some districts.
export function amOrt(b: Belegung, d: Zeitungsdaten): { ganz: Vorort[]; teil: Vorort[]; rand: Vorort[]; weitere: Vorort[] } {
  const r = { ganz: [] as Vorort[], teil: [] as Vorort[], rand: [] as Vorort[], weitere: [] as Vorort[] };
  for (const [z, l] of gruppiere(b.map((x): [number, number] => [x.z, b.indexOf(x)]))) {
    const e = l.map((i) => b[i]!);
    const kern = e.filter((x) => x.wie === 'kern'), teil = e.filter((x) => x.wie === 'teil');
    const art = kern.length || teil.length > 1 ? 'ganz' : teil.length ? 'teil' : 'rand';
    const ausgaben = (kern.length ? kern : teil.length ? teil : e).map((x) => ({ a: x.a, ...(x.teil ? { teil: x.teil } : {}) }));
    r[istLokal(d.zeitungen[z]!) ? art : 'weitere'].push({ z, ausgaben });
  }
  const p = parallel(d);
  for (const k of ['ganz', 'teil'] as const) {
    const kinder = r.ganz.map((x) => d.zeitungen[x.z]!).filter((z) => z.gehoertZu);
    r[k] = r[k].filter((x) => { const id = d.zeitungen[x.z]!.id; return !kinder.some((z) => z.gehoertZu === id && !p.has(`${z.id} ${id}`)); });
  }
  return r;
}

// Titles that count as local papers here.
export const lokaleTitel = (b: Belegung, d: Zeitungsdaten): number[] => {
  const { ganz, teil } = amOrt(b, d);
  return (ganz.length ? ganz : teil).map((x) => x.z);
};

export const lokaleZeitungen = (b: Belegung, d: Zeitungsdaten): number[] => [...new Set(lokaleTitel(b, d).map((i) => einheit(d)[i]!))];

const namen = (d: Zeitungsdaten, nur?: Set<number>): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: d.zeitungen.flatMap((z, i): Feature<Point>[] => z.punkt && (!nur || nur.has(i))
    ? [{ type: 'Feature', properties: { t: z.name.includes('/') && z.kuerzel ? z.kuerzel : z.name, g: z.groesse ?? 12, r: -(z.groesse ?? 12), lokal: einheit(d)[i] !== i }, geometry: { type: 'Point', coordinates: z.punkt } }] : []),
});

export function zeitungsbild(d: Zeitungsdaten, bel: Belegung[], f: Faerbung, dunkel: boolean, wahl: { zeitung?: number; gruppe?: string; ort?: number }): Kartenbild {
  const ort = wahl.ort ?? null;
  if (wahl.zeitung !== undefined) {
    const z = d.zeitungen[wahl.zeitung]!;
    const kinder = d.zeitungen.filter((k) => k.gehoertZu === z.id);
    const inKindern = new Set(kinder.flatMap((k) => k.ausgaben.flatMap((a) => a.kern)));
    // The own area comes last, so the titles inside it keep their colour.
    const familie = [...kinder, z];
    const teile = familie.flatMap((k) => k.ausgaben.filter((a) => !a.bundesweit).map((a) => ({ k, a })));
    const flaechen: Flaeche[] = [];
    const schon = new Set<number>();
    for (const { k, a } of teile) {
      const neu = a.kern.filter((i) => !schon.has(i) && schon.add(i));
      flaechen.push({ gemeinden: neu, farbe: flaeche(k.farbe, dunkel) });
    }
    const schwach = [...new Set(teile.flatMap(({ a }) => [...a.rand, ...a.teile.map((t) => t[0])]))].filter((i) => !schon.has(i));
    const leer = dunkel ? '#222327' : '#ffffff';
    if (schwach.length) flaechen.push({ gemeinden: schwach, farbe: leer, muster: [flaeche(z.farbe, dunkel), leer] });
    return { flaechen, gebiete: [...teile.map(({ k, a }) => (k === z ? a.kern.filter((i) => !inKindern.has(i)) : a.kern)), schwach].filter((g) => g.length), namen: kinder.length ? namen(d, new Set(d.zeitungen.flatMap((k, i) => (kinder.includes(k) ? [i] : [])))) : LEER, punkte: null, ort, punkt: null };
  }
  if (wahl.gruppe !== undefined) {
    const von = new Set(d.zeitungen.flatMap((z, i) => (z.gruppe === wahl.gruppe ? [i] : [])));
    const m = gruppiere(bel.flatMap((b, i) => lokaleZeitungen(b, d).filter((z) => von.has(z)).slice(0, 1).map((z): [number, number] => [z, i])));
    return { flaechen: [...m].map(([z, gemeinden]) => ({ gemeinden, farbe: flaeche(d.zeitungen[z]!.farbe, dunkel) })), gebiete: [...m.values()], namen: namen(d, von), punkte: null, ort, punkt: null };
  }
  const lokal = bel.map((b) => lokaleZeitungen(b, d));
  if (f === 'anzahl') {
    const m = gruppiere(lokal.map((l, i): [number, number] => [Math.min(5, l.length), i]));
    return { flaechen: [...m].map(([n, gemeinden]) => ({ gemeinden, farbe: stufe(n, dunkel) })), gebiete: [], namen: LEER, punkte: null, ort, punkt: null };
  }
  const gr = new Map(d.gruppen.map((g) => [g.id, g.farbe]));
  const farbe = (z: number) => flaeche(f === 'gruppe' ? gr.get(d.zeitungen[z]!.gruppe) ?? -1 : d.zeitungen[z]!.farbe, dunkel);
  const schluessel = lokal.map((l) => (f === 'gruppe' ? [...new Map(l.map((z) => [d.zeitungen[z]!.gruppe, z])).values()] : l));
  const m = gruppiere(schluessel.flatMap((l, i): [string, number][] => (l.length ? [[l.slice(0, 4).map(farbe).join(), i]] : [])));
  const gebiete = gruppiere(schluessel.flatMap((l, i): [string, number][] => (l.length ? [[f === 'gruppe' ? d.zeitungen[l[0]!]!.gruppe : String(l[0]), i]] : [])));
  const ausgaben = f === 'zeitung' ? gruppiere(bel.flatMap((b, i): [number, number][] => { const t = lokaleTitel(b, d); return t.length ? [[t[0]!, i]] : []; })) : new Map<number, number[]>();
  return { flaechen: [...m].map(([k, gemeinden]) => { const muster = [...new Set(k.split(','))]; return { gemeinden, farbe: muster[0]!, muster }; }), gebiete: [...gebiete.values()], ausgaben: [...ausgaben.values()], namen: f === 'zeitung' ? namen(d) : LEER, punkte: null, ort, punkt: null };
}

export const schulbild = (d: Schuldaten, sichtbar: number[], punkt: number | null): Kartenbild => {
  const rang: Record<Stand, number> = { aktiv: 2, ruhend: 1, historisch: 0 };
  const jePunkt = new Map<number, { stand: Stand; namen: string[] }>();
  for (const k of sichtbar) {
    const z = d.zeitungen[k]!;
    const p = jePunkt.get(z.punkt) ?? { stand: z.stand, namen: [] };
    if (rang[z.stand] > rang[p.stand]) p.stand = z.stand;
    if (z.name) p.namen.push(z.name);
    jePunkt.set(z.punkt, p);
  }
  return {
    flaechen: [], gebiete: [], namen: LEER, ort: null, punkt: punkt === null ? null : String(punkt),
    punkte: {
      type: 'FeatureCollection',
      features: [...jePunkt].map(([n, p]) => {
        const q = d.punkte[n]!;
        return { type: 'Feature', properties: { n, p: String(n), s: p.stand, t: p.namen.length > 1 ? `${p.namen[0]} +${p.namen.length - 1}` : p.namen[0] ?? '' }, geometry: { type: 'Point', coordinates: [q.lon, q.lat] } };
      }),
    },
  };
};

export { kraeftig };
