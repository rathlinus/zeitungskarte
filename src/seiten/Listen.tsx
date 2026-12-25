import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LAENDER, zahl } from '../daten';
import { gemerkt, merke } from '../router';
import { OHNE_NAMEN, STAENDE, STAND_TEXT, standText } from '../schulen';
import { falte } from '../suche';
import { Verweis } from '../teile/Verweis';
import { gemeinsam } from '../teile/ZeitungsTafel';
import { TITEL } from '../titel';
import type { Ortsdaten, Schuldaten, SzKurz, Zeitung, Zeitungsdaten } from '../typen';

type Wert = string | number | null | undefined;
type Spalte<T> = { id: string; titel: string; zelle: (x: T) => ReactNode; wert: (x: T) => Wert; zahl?: boolean };
type Filter<T> = { id: string; alle: string; optionen: [string, string][]; wert: (x: T) => string };

const JE = 200;
const ordnung = new Intl.Collator('de', { numeric: true });

// Entries without a value come last in both directions.
const ordne = <T,>(l: T[], wert: (x: T) => Wert, richtung: 1 | -1): T[] => {
  const paare = l.map((x): [T, Wert] => [x, wert(x)]);
  const leer = (w: Wert) => w === '' || w === null || w === undefined;
  return [
    ...paare.filter(([, w]) => !leer(w)).sort(([, a], [, b]) => richtung * (typeof a === 'number' && typeof b === 'number' ? a - b : ordnung.compare(String(a), String(b)))),
    ...paare.filter(([, w]) => leer(w)),
  ].map(([x]) => x);
};

type Props<T> = { titel: string; seitentitel: (land?: string) => string; alle: T[]; suchtext: (x: T) => string; platzhalter: string; filter: Filter<T>[]; spalten: Spalte<T>[]; start: string; csv: string };

function Liste<T extends { id: string }>({ titel, seitentitel, alle, suchtext, platzhalter, filter, spalten, start, csv }: Props<T>) {
  const [f, setF] = useState<Record<string, string>>(() => {
    const q = Object.fromEntries(new URLSearchParams(location.search));
    // A value that does not exist would empty the list without showing up in the filter.
    for (const x of filter) if (!x.optionen.some(([k]) => k === q[x.id])) delete q[x.id];
    return q;
  });
  const [zeilen, setZeilen] = useState(() => gemerkt().zeilen ?? JE);
  useEffect(() => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    merke({ zeilen }, q && `?${q}`);
  }, [f, zeilen]);
  useEffect(() => { document.title = seitentitel(LAENDER[f.land ?? '']); }, [f.land, seitentitel]);
  const waehle = (neu: Record<string, string>) => { setF({ ...f, ...neu }); setZeilen(JE); };

  const sort = f.sort ?? start;
  const spalte = spalten.find((s) => s.id === sort.replace(/^-/, '')) ?? spalten[0]!;
  const ab = sort.startsWith('-');
  const texte = useMemo(() => new Map(alle.map((x) => [x, falte(suchtext(x))])), [alle, suchtext]);
  const grund = useMemo(() => ordne(alle, spalten[0]!.wert, 1), [alle, spalten]);
  const geordnet = useMemo(() => ordne(grund, spalte.wert, ab ? -1 : 1), [grund, spalte, ab]);
  const q = falte(useDeferredValue(f.q ?? ''));
  const gefunden = geordnet.filter((x) => filter.every((y) => !f[y.id] || y.wert(x) === f[y.id]) && (!q || texte.get(x)!.includes(q)));
  return (
    <article>
      <h1>{titel}</h1>
      <div className="filter">
        <input type="search" placeholder={platzhalter} aria-label={platzhalter} value={f.q ?? ''} onChange={(e) => waehle({ q: e.target.value })} />
        {filter.map((x) => (
          <select key={x.id} aria-label={x.alle} value={f[x.id] ?? ''} onChange={(e) => waehle({ [x.id]: e.target.value })}>
            <option value="">{x.alle}</option>
            {x.optionen.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        ))}
        <output>{zahl(gefunden.length)}</output>
        <a href={csv} download>CSV</a>
      </div>
      <div className="tabelle">
        <table>
          <thead>
            <tr>
              {spalten.map((s) => (
                <th key={s.id} className={s.zahl ? 'zahl' : undefined} aria-sort={s === spalte ? (ab ? 'descending' : 'ascending') : undefined}>
                  <button onClick={() => waehle({ sort: (s === spalte ? !ab : s.zahl) ? `-${s.id}` : s.id })}>{s.titel}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{gefunden.slice(0, zeilen).map((x) => <tr key={x.id}>{spalten.map((s) => <td key={s.id} className={s.zahl ? 'zahl' : undefined}>{s.zelle(x)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {zeilen < gefunden.length && <button className="mehr" onClick={() => setZeilen(zeilen + JE * 5)}>Mehr anzeigen</button>}
    </article>
  );
}

const landOptionen = Object.entries(LAENDER);

const zeitungText = (z: Zeitung) => `${z.name} ${z.verlag} ${z.sitz.ort}`;
export function ZeitungsListe({ d, o }: { d: Zeitungsdaten; o: Ortsdaten }) {
  const { filter, spalten } = useMemo((): { filter: Filter<Zeitung>[]; spalten: Spalte<Zeitung>[] } => {
    const gruppen = new Map(d.gruppen.map((g) => [g.id, g.name]));
    const land = (z: Zeitung) => o.kreise[o.kreis[z.sitz.i]!]!.land;
    return {
      filter: [
        { id: 'land', alle: 'Alle Länder', optionen: landOptionen, wert: land },
        { id: 'gruppe', alle: 'Alle Gruppen', optionen: [...gruppen].toSorted((a, b) => ordnung.compare(a[1], b[1])), wert: (z) => z.gruppe },
      ],
      spalten: [
        { id: 'name', titel: 'Name', zelle: (z) => <Verweis href={`/zeitung/${z.id}`}>{z.name}</Verweis>, wert: (z) => z.name },
        { id: 'sitz', titel: 'Sitz', zelle: (z) => z.sitz.ort, wert: (z) => z.sitz.ort },
        { id: 'bundesland', titel: 'Land', zelle: land, wert: land },
        { id: 'verlagsgruppe', titel: 'Gruppe', zelle: (z) => gruppen.get(z.gruppe), wert: (z) => gruppen.get(z.gruppe) },
        { id: 'gegruendet', titel: 'Gegründet', zahl: true, zelle: (z) => z.gegruendet, wert: (z) => z.gegruendet },
        { id: 'auflage', titel: 'Verkauft', zahl: true, zelle: (z) => z.auflage && <>{zahl(z.auflage.verkauft)}{gemeinsam(z) && <small>{gemeinsam(z)}</small>}</>, wert: (z) => z.auflage?.verkauft },
      ],
    };
  }, [d, o]);
  return <Liste titel="Tageszeitungen" seitentitel={TITEL.liste} alle={d.zeitungen} suchtext={zeitungText} platzhalter="Name, Verlag oder Ort" filter={filter} spalten={spalten} start="name" csv="/daten/zeitungen.csv" />;
}

const schulText = (z: SzKurz) => [z.name, z.schule, z.ort, ...(z.auch ?? [])].filter(Boolean).join(' ');
const SCHULSPALTEN: Spalte<SzKurz>[] = [
  { id: 'name', titel: 'Name', zelle: (z) => <Verweis href={`/schuelerzeitungen/${z.id}`}>{z.name ?? OHNE_NAMEN}</Verweis>, wert: (z) => z.name },
  { id: 'schule', titel: 'Schule', zelle: (z) => z.schule, wert: (z) => z.schule },
  { id: 'ort', titel: 'Ort', zelle: (z) => z.ort, wert: (z) => z.ort },
  { id: 'bundesland', titel: 'Land', zelle: (z) => z.land, wert: (z) => z.land },
  { id: 'nachweis', titel: 'Stand', zelle: standText, wert: (z) => STAENDE.indexOf(z.stand) * 1e4 - (z.bis ?? 0) },
  { id: 'von', titel: 'Erster Nachweis', zahl: true, zelle: (z) => z.von, wert: (z) => z.von },
];
export function SchulListe({ d }: { d: Schuldaten }) {
  const filter = useMemo((): Filter<SzKurz>[] => [
    { id: 'land', alle: 'Alle Länder', optionen: landOptionen, wert: (z) => z.land },
    { id: 'art', alle: 'Alle Schularten', optionen: [...new Set(d.zeitungen.map((z) => z.art).filter(Boolean))].toSorted(ordnung.compare).map((a) => [a, a]), wert: (z) => z.art },
    { id: 'stand', alle: 'Jeder Stand', optionen: STAENDE.map((s) => [s, STAND_TEXT[s]]), wert: (z) => z.stand },
  ], [d]);
  return <Liste titel="Schülerzeitungen" seitentitel={TITEL.schulliste} alle={d.zeitungen} suchtext={schulText} platzhalter="Name, Schule oder Ort" filter={filter} spalten={SCHULSPALTEN} start="nachweis" csv="/daten/schuelerzeitungen.csv" />;
}
