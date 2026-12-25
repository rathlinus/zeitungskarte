// Builds the files the app loads (public/daten) from the data in daten/.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Gruppe, Ortsdaten, SchuldatenDatei, Zeitung, Zeitungsdaten } from '../src/typen';
import { faerbe, punkte } from './gebiete';
import { liesGemeinden, liesGruppen, liesSchulzeitungen, liesZeitungen, slug } from './lesen';

const ZIEL = 'public/daten';
rmSync(ZIEL, { recursive: true, force: true });
mkdirSync(`${ZIEL}/schuelerzeitungen`, { recursive: true });
const schreibe = (datei: string, inhalt: unknown) => writeFileSync(`${ZIEL}/${datei}`, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt));
const csv = (zeilen: (string | number | null | undefined)[][]) => '﻿' + zeilen.map((z) => z.map((x) => { const s = String(x ?? ''); return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }).join(';')).join('\n') + '\n';
const stand = process.env.DATENSTAND ?? new Date().toISOString().slice(0, 10);

const { gemeinden, kreise } = liesGemeinden();
const nr = new Map(gemeinden.map((g, i) => [g.ags, i]));
const vergeben = new Map<string, number>();
for (const g of gemeinden) vergeben.set(slug(g.name), (vergeben.get(slug(g.name)) ?? 0) + (g.ew ? 1 : 0));
const kreisNr = new Map(kreise.map((k, i) => [k.ags, i]));
const slugs = new Set<string>();
const orte: Ortsdaten = {
  name: gemeinden.map((g) => g.name), bez: gemeinden.map((g) => g.bez), kreis: gemeinden.map((g) => kreisNr.get(g.ags.slice(0, 5))!), ew: gemeinden.map((g) => g.ew),
  lon: gemeinden.map((g) => g.lon), lat: gemeinden.map((g) => g.lat), plz: gemeinden.map((g) => g.plz.join(' ')),
  slug: gemeinden.map((g) => {
    let s = slug(g.name);
    if (vergeben.get(s) !== 1 || !g.ew) s += '-' + slug(kreise[kreisNr.get(g.ags.slice(0, 5))!]!.name);
    if (slugs.has(s)) s += '-' + g.ags;
    slugs.add(s);
    return s;
  }),
  kreise: kreise.map(({ name, bez, land }) => ({ name, bez, land })),
  wie: Object.fromEntries(gemeinden.flatMap((g, i) => (g.ew ? [] : [[i, umgebung(g.nachbarn)]]))),
};
// Uninhabited areas (forests) are drawn like the largest inhabited neighbour.
function umgebung(nachbarn: string[]): number {
  const l = nachbarn.map((a) => nr.get(a)!).filter((n) => gemeinden[n]!.ew).sort((a, b) => gemeinden[b]!.ew - gemeinden[a]!.ew);
  return l[0] ?? -1;
}
schreibe('orte.json', orte);

const roh = liesZeitungen();
const auflagen = JSON.parse(readFileSync('daten/auflagen.json', 'utf8')) as Record<string, { verkauft: number; epaper?: number; stand: string; ivw: string[] }>;
const name = new Map(roh.map((z) => [z.id, z.name]));
const gemeinsam = new Map<string, string[]>();
for (const [id, a] of Object.entries(auflagen)) { const k = a.ivw.join(); gemeinsam.set(k, [...(gemeinsam.get(k) ?? []), id]); }
const gruppen = liesGruppen(roh);
const gr = new Map(gruppen.flatMap((g) => [g.name, ...(g.auch ?? [])].map((n) => [n, g.id])));
const zeitungen: Zeitung[] = roh.map((z) => {
  const a = auflagen[z.id];
  const v = z.auflage_verlag;
  const mit = a ? gemeinsam.get(a.ivw.join())!.filter((i) => i !== z.id).map((i) => name.get(i)!) : [];
  const logo = ['svg', 'png', 'webp'].find((e) => existsSync(`daten/logos/${z.id}.${e}`));
  const breite = logo === 'png' ? Math.round(readFileSync(`daten/logos/${z.id}.png`).readUInt32BE(16) / 1.6) : 0;
  return {
    id: z.id, name: z.name, kuerzel: z.kuerzel, art: z.art, ...(z.lokalteil ? { lokalteil: true as const } : {}), gehoertZu: z.gehoert_zu, verlag: z.verlag, gruppe: gr.get(z.gruppe)!, sitz: { ort: z.sitz.ort, i: nr.get(z.sitz.ags)! }, website: z.website,
    erscheint: { tage: z.erscheint.tage, text: z.erscheint.text, ...(z.erscheint.nur_epaper?.length ? { nurEpaper: z.erscheint.nur_epaper } : {}) },
    gegruendet: z.gegruendet, geschichte: z.geschichte, format: z.format, mantel: z.mantel?.text,
    // The IVW reports some papers only together. The publisher's own figure for the single title says more then.
    auflage: v?.verkauft && v.stand && (!a || mit.length) ? { verkauft: v.verkauft, stand: v.stand, quelle: 'Verlagsangabe' }
      : a ? { verkauft: a.verkauft, epaper: a.epaper, stand: a.stand, quelle: 'IVW', ...(mit.length ? { gemeinsamMit: mit } : {}) } : undefined,
    ausgaben: z.ausgaben.map((x) => ({
      id: x.id, name: x.name, kern: (x.kern ?? []).map((g) => nr.get(g)!), rand: (x.rand ?? []).map((g) => nr.get(g)!), teile: (x.teile ?? []).map((t): [number, string] => [nr.get(t.gemeinde)!, t.teil ?? '']),
      ...(x.bundesweit ? { bundesweit: true } : {}), ...(x.auflage ? { auflage: x.auflage } : {}), sicherheit: x.sicherheit, notiz: x.notiz,
      ...(x.beleg?.[0]?.url ? { beleg: { titel: x.beleg[0].titel ?? 'Quelle', url: x.beleg[0].url, seite: x.beleg[0].seite } } : {}),
    })),
    mediadaten: (z.mediadaten ?? []).filter((m) => m.url).map((m) => ({ titel: m.titel, gueltigAb: m.gueltig_ab, url: m.url! })),
    quellen: z.quellen, notiz: z.notiz, logo: logo && `/logos/${z.id}.${logo}`, ...(breite && breite < 260 ? { logoBreite: breite } : {}), farbe: 0,
  };
});
const nachbarn = gemeinden.map((g) => g.nachbarn.map((a) => nr.get(a)!));
faerbe(zeitungen, orte, nachbarn);
punkte(zeitungen, orte, nachbarn);
const verkauft = (id: string) => {
  // Figures reported jointly and editions inside a main paper's total count once.
  const schon = new Set<string>();
  return zeitungen.filter((z) => z.gruppe === id && z.auflage && !zeitungen.some((h) => h.id === z.gehoertZu && h.gruppe === id && h.auflage)).reduce((s, z) => {
    const k = auflagen[z.id]?.ivw.join() ?? z.id;
    if (schon.has(k)) return s;
    schon.add(k);
    return s + z.auflage!.verkauft;
  }, 0);
};
const mitAuflage = gruppen.map((g) => ({ g, auflage: verkauft(g.id) }));
const lokaleGruppen = new Set(zeitungen.filter((z) => !['ueberregional', 'boulevard', 'wirtschaft'].includes(z.art)).map((z) => z.gruppe));
const groesste = mitAuflage.filter((x) => lokaleGruppen.has(x.g.id)).sort((a, b) => b.auflage - a.auflage).slice(0, 10).map((x) => x.g.id);
const daten: Zeitungsdaten = { stand, zeitungen, gruppen: mitAuflage.map(({ g, auflage }): Gruppe => ({ id: g.id, name: g.name, sitz: g.sitz, website: g.website, farbe: groesste.indexOf(g.id), auflage })) };
schreibe('zeitungen.json', daten);
if (existsSync('daten/logos')) cpSync('daten/logos', 'public/logos', { recursive: true });
const land = (i: number) => orte.kreise[orte.kreis[i]!]!.land;
const grName = new Map(gruppen.map((g) => [g.id, g.name]));
schreibe('zeitungen.csv', csv([
  ['id', 'name', 'sitz', 'land', 'verlag', 'gruppe', 'erscheint', 'gegruendet', 'verkaufte_auflage', 'auflage_stand', 'auflage_quelle', 'website', 'gemeinden'],
  ...zeitungen.map((z) => [z.id, z.name, z.sitz.ort, land(z.sitz.i), z.verlag, grName.get(z.gruppe), z.erscheint.text, z.gegruendet, z.auflage?.verkauft, z.auflage?.stand, z.auflage?.quelle, z.website, [...new Set(z.ausgaben.flatMap((a) => a.kern))].map((i) => gemeinden[i]!.ags).join(' ')]),
]));

const { kurz, punkte: pt, details } = liesSchulzeitungen();
schreibe('schuelerzeitungen.json', { stand, zeitungen: kurz.map(({ schule: _s, ort: _o, land: _l, art: _a, ...z }) => z), punkte: pt } satisfies SchuldatenDatei);
for (const [l, d] of Object.entries(details)) schreibe(`schuelerzeitungen/${l.toLowerCase()}.json`, d);
const det = new Map(Object.values(details).flatMap((d) => d.zeitungen).map((d) => [d.id, d]));
const adresse = Object.assign({}, ...Object.values(details).map((d) => d.schulen)) as (typeof details)[string]['schulen'];
schreibe('schuelerzeitungen.csv', csv([
  ['id', 'name', 'schule', 'schulart', 'strasse', 'plz', 'ort', 'land', 'lat', 'lon', 'stand', 'gegruendet', 'erster_nachweis', 'letzter_nachweis', 'medium', 'erscheint', 'website', 'instagram', 'schulwebsite', 'quellen'],
  ...kurz.map((z) => { const p = pt[z.punkt]!, s = adresse[z.punkt]!, d = det.get(z.id); return [z.id, z.name, z.schule, z.art, s.strasse, s.plz, z.ort, z.land, p.lat, p.lon, z.stand, d?.gegruendet, d?.ersterNachweis, d?.letzterNachweis, z.medium, d?.erscheint, d?.links?.website, d?.links?.instagram, s.website, d?.quellen.map((q) => q.url).join(' ')]; }),
]));
console.log(`${zeitungen.length} Zeitungen, ${gruppen.length} Gruppen, ${kurz.length} Schülerzeitungen an ${pt.length} Schulen`, readdirSync(ZIEL).join(' '));
