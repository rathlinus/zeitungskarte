// Checks the data files against the schema and against each other. Run before every build.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { liesGemeinden } from './lesen';

const text = z.string().trim().min(1);
const url = z.string().regex(/^https?:\/\/\S+$/);
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const ags = z.string().regex(/^\d{8}$/);
const Zeitung = z.strictObject({
  id, name: text, weitere_namen: z.array(text).optional(), kuerzel: text.optional(), art: z.enum(['hauptzeitung', 'kopfblatt', 'lokalausgabe', 'ueberregional', 'boulevard', 'wirtschaft', 'minderheit']), gehoert_zu: id.optional(), lokalteil: z.literal(true).optional(),
  mantel: z.object({ von: id.optional().nullable(), text: text.optional().nullable() }).optional(), verlag: text, gruppe: text, sitz: z.strictObject({ ort: text, ags }), website: url.optional(),
  erscheint: z.object({ tage: z.array(z.enum(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])).min(1), text: text.optional().nullable(), nur_epaper: z.array(z.string()).optional().nullable() }),
  gegruendet: z.int().min(1600).max(2027).optional(), geschichte: text.optional(), format: text.optional(),
  ausgaben: z.array(z.strictObject({
    id, name: text, belegung: z.union([z.string(), z.number()]).optional(), bundesweit: z.boolean().optional(), kern: z.array(ags).optional(), rand: z.array(ags).optional(), teile: z.array(z.object({ gemeinde: ags, teil: z.string().nullable().optional() })).optional(),
    auflage: z.record(z.string(), z.union([z.number(), z.string()])).optional(), beleg: z.array(z.object({ titel: z.string().optional(), url: url.optional(), seite: z.union([z.number(), z.string()]).optional(), art: z.string().optional() })).optional(), sicherheit: z.enum(['hoch', 'mittel', 'niedrig']), notiz: z.string().optional(),
  })).min(1),
  auflage_verlag: z.record(z.string(), z.union([z.number(), z.string()])).optional(), mediadaten: z.array(z.object({ titel: text, gueltig_ab: z.string().optional(), url: url.optional() })).optional(),
  quellen: z.array(z.object({ url, was: z.string().nullable().optional() })).min(1), notiz: z.string().optional(), ivw: z.array(z.string()).optional(), ivw_notiz: z.string().optional(),
});
const datum = z.string().regex(/^(1[89]|20)\d\d(-\d\d(-\d\d)?)?$/);
const Schule = z.strictObject({ lon: z.number().min(5.5).max(15.5), lat: z.number().min(47).max(55.3), schule: text, strasse: z.string().optional(), plz: z.string().optional(), ort: text, land: z.string().length(2), art: z.string(), website: url.optional(), ungenau: z.boolean().optional() });
const Schulzeitung = z.object({
  id, schuleId: text, name: text.nullable(), schule: text, ort: text, land: z.string().length(2), art: z.string(), stand: z.enum(['aktiv', 'ruhend', 'historisch']), bis: z.int().nullable(), von: z.int().nullable(), medium: z.enum(['print', 'online', 'beides']).nullable(),
  frueher: z.array(text).optional(), damals: z.array(text).optional(), vorgaenger: z.array(id).optional(), nachfolger: z.array(id).optional(), letzterNachweis: datum.optional(), ersterNachweis: datum.optional(), gegruendet: z.int().optional(), links: z.record(z.enum(['website', 'seite', 'instagram', 'ausgaben', 'archiv']), url.optional()).optional(), quellen: z.array(z.object({ url, was: z.string().optional() })), kontakt: z.string().regex(/^[^@\s]+@[^@\s]+$/).optional(),
});

const fehler: string[] = [];
const pruefe = <T,>(wo: string, s: z.ZodType<T>, x: unknown): T | null => {
  const r = s.safeParse(x);
  if (r.success) return r.data;
  fehler.push(...r.error.issues.slice(0, 4).map((i) => `${wo}: ${i.path.join('.')} ${i.message}`));
  return null;
};
const json = (f: string) => {
  const t = readFileSync(f, 'utf8');
  // library records come with umlauts in two characters, search and sorting need them in one
  if (t !== t.normalize('NFC')) fehler.push(`${f}: Umlaute in zerlegter Form`);
  return JSON.parse(t) as unknown;
};

const { gemeinden } = liesGemeinden();
const bekannt = new Set(gemeinden.map((g) => g.ags));
const zeitungen = readdirSync('daten/zeitungen').map((f) => ({ f, z: pruefe(f, Zeitung, json(`daten/zeitungen/${f}`)) }));
const ids = new Set(zeitungen.map(({ f }) => f.replace('.json', '')));
for (const { f, z: x } of zeitungen) {
  if (!x) continue;
  if (f !== `${x.id}.json`) fehler.push(`${f}: id ${x.id} passt nicht zum Dateinamen`);
  if (x.gehoert_zu && !ids.has(x.gehoert_zu)) fehler.push(`${f}: gehoert_zu ${x.gehoert_zu} gibt es nicht`);
  if (new Set(x.ausgaben.map((a) => a.id)).size !== x.ausgaben.length) fehler.push(`${f}: Ausgabe doppelt`);
  for (const a of x.ausgaben) {
    if (!a.bundesweit && !a.kern?.length && !a.teile?.length) fehler.push(`${f}/${a.id}: Gebiet ist leer`);
    for (const g of [x.sitz.ags, ...(a.kern ?? []), ...(a.rand ?? []), ...(a.teile ?? []).map((t) => t.gemeinde)]) if (!bekannt.has(g)) fehler.push(`${f}/${a.id}: Gemeinde ${g} gibt es nicht`);
  }
}
for (const i of Object.keys(json('daten/auflagen.json') as object)) if (!ids.has(i)) fehler.push(`auflagen.json: ${i} gibt es nicht`);

let n = 0;
const sz = new Set<string>();
const folgen: [string, string][] = [];
if (existsSync('daten/schuelerzeitungen')) for (const f of readdirSync('daten/schuelerzeitungen')) {
  const { schulen, zeitungen: l } = json(`daten/schuelerzeitungen/${f}`) as { schulen: Record<string, unknown>; zeitungen: unknown[] };
  for (const [k, s] of Object.entries(schulen)) pruefe(`${f} ${k}`, Schule, s);
  for (const x of l) {
    const r = pruefe(`${f} ${(x as { id: string }).id}`, Schulzeitung, x);
    if (!r) continue;
    n++;
    if (sz.has(r.id)) fehler.push(`${f}: ${r.id} doppelt`);
    sz.add(r.id);
    for (const i of [...(r.vorgaenger ?? []), ...(r.nachfolger ?? [])]) folgen.push([r.id, i]);
    if (!schulen[r.schuleId]) fehler.push(`${f} ${r.id}: Schule ${r.schuleId} fehlt`);
  }
}
for (const [a, b] of folgen) if (!sz.has(b)) fehler.push(`${a}: Vorgänger oder Nachfolger ${b} gibt es nicht`);
for (const [alt, neu] of Object.entries(json('daten/umgezogen.json') as Record<string, string>)) {
  if (sz.has(alt)) fehler.push(`umgezogen.json: ${alt} gibt es noch`);
  if (!sz.has(neu)) fehler.push(`umgezogen.json: ${neu} gibt es nicht`);
}
if (fehler.length) {
  console.error(fehler.slice(0, 60).join('\n') + (fehler.length > 60 ? `\n… insgesamt ${fehler.length} Fehler` : ''));
  process.exit(1);
}
console.log(`In Ordnung: ${zeitungen.length} Zeitungen, ${n} Schülerzeitungen`);
