import { useDeferredValue, useMemo, useState } from 'react';
import { LAENDER, zahl } from '../daten';
import { falte } from '../suche';
import { OHNE_NAMEN, standText } from '../teile/SchulTafel';
import { Verweis } from '../teile/Verweis';
import type { Ortsdaten, Schuldaten, Zeitungsdaten } from '../typen';

type Spalte<T> = { titel: string; zelle: (x: T) => React.ReactNode; wert: (x: T) => string | number; zahl?: boolean };

const JE = 200;

function Tabelle<T extends { id: string }>({ zeilen, spalten, start }: { zeilen: T[]; spalten: Spalte<T>[]; start: number }) {
  const [sort, setSort] = useState<[number, 1 | -1]>([start, 1]);
  const [bis, setBis] = useState(JE);
  const s = spalten[sort[0]]!;
  const sortiert = useMemo(() => zeilen.toSorted((a, b) => {
    const x = s.wert(a), y = s.wert(b);
    const leer = (v: string | number) => v === '' || v === -Infinity;
    if (leer(x) !== leer(y)) return leer(x) ? 1 : -1;
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'de', { numeric: true })) * sort[1];
  }), [zeilen, s, sort]);
  return (
    <>
      <div className="tabelle">
        <table>
          <thead>
            <tr>
              {spalten.map((p, i) => (
                <th key={p.titel} className={p.zahl ? 'zahl' : undefined} aria-sort={sort[0] === i ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined}>
                  <button onClick={() => setSort([i, sort[0] === i ? (sort[1] === 1 ? -1 : 1) : p.zahl ? -1 : 1])}>{p.titel}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{sortiert.slice(0, bis).map((z) => <tr key={z.id}>{spalten.map((p) => <td key={p.titel} className={p.zahl ? 'zahl' : undefined}>{p.zelle(z)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {bis < sortiert.length && <button className="mehr" onClick={() => setBis(bis + JE * 5)}>Mehr anzeigen</button>}
    </>
  );
}

const Auswahl = ({ name, wert, setze, optionen }: { name: string; wert: string; setze: (s: string) => void; optionen: [string, string][] }) => (
  <select aria-label={name} value={wert} onChange={(e) => setze(e.target.value)}>
    <option value="">{name}</option>
    {optionen.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
  </select>
);

const landOptionen = Object.entries(LAENDER);

export function ZeitungsListe({ d, o }: { d: Zeitungsdaten; o: Ortsdaten }) {
  const [text, setText] = useState('');
  const [land, setLand] = useState('');
  const [gruppe, setGruppe] = useState('');
  const q = falte(useDeferredValue(text));
  const landVon = (i: number) => o.kreise[o.kreis[i]!]!.land;
  const gruppen = useMemo(() => new Map(d.gruppen.map((g) => [g.id, g.name])), [d]);
  const zeilen = d.zeitungen.filter((z) => (!land || landVon(z.sitz.i) === land) && (!gruppe || z.gruppe === gruppe) && (!q || falte(`${z.name} ${z.verlag} ${z.sitz.ort}`).includes(q)));
  return (
    <article>
      <h1>Tageszeitungen</h1>
      <div className="filter">
        <input type="search" placeholder="Name, Verlag oder Ort" aria-label="Name, Verlag oder Ort" value={text} onChange={(e) => setText(e.target.value)} />
        <Auswahl name="Alle Länder" wert={land} setze={setLand} optionen={landOptionen} />
        <Auswahl name="Alle Gruppen" wert={gruppe} setze={setGruppe} optionen={d.gruppen.map((g): [string, string] => [g.id, g.name]).toSorted((a, b) => a[1].localeCompare(b[1], 'de'))} />
        <output>{zahl(zeilen.length)}</output>
        <a href="/daten/zeitungen.csv" download>CSV</a>
      </div>
      <Tabelle zeilen={zeilen} start={0} spalten={[
        { titel: 'Name', zelle: (z) => <Verweis href={`/zeitung/${z.id}`}>{z.name}</Verweis>, wert: (z) => z.name },
        { titel: 'Sitz', zelle: (z) => z.sitz.ort, wert: (z) => z.sitz.ort },
        { titel: 'Land', zelle: (z) => landVon(z.sitz.i), wert: (z) => landVon(z.sitz.i) },
        { titel: 'Gruppe', zelle: (z) => gruppen.get(z.gruppe) ?? '', wert: (z) => gruppen.get(z.gruppe) ?? '' },
        { titel: 'Gegründet', zahl: true, zelle: (z) => z.gegruendet ?? '', wert: (z) => z.gegruendet ?? -Infinity },
        { titel: 'Verkauft', zahl: true, zelle: (z) => (z.auflage ? zahl(z.auflage.verkauft) : ''), wert: (z) => z.auflage?.verkauft ?? -Infinity },
      ]} />
    </article>
  );
}

export function SchulListe({ d }: { d: Schuldaten }) {
  const [text, setText] = useState('');
  const [land, setLand] = useState('');
  const [stand, setStand] = useState('');
  const [art, setArt] = useState('');
  const q = falte(useDeferredValue(text));
  const arten = useMemo(() => [...new Set(d.zeitungen.map((z) => z.art).filter(Boolean))].toSorted((a, b) => a.localeCompare(b, 'de')).map((a): [string, string] => [a, a]), [d]);
  const zeilen = useMemo(() => d.zeitungen.filter((z) => (!land || z.land === land) && (!stand || z.stand === stand) && (!art || z.art === art) && (!q || falte(`${z.name ?? ''} ${z.schule} ${z.ort}`).includes(q))), [d, land, stand, art, q]);
  return (
    <article>
      <h1>Schülerzeitungen</h1>
      <div className="filter">
        <input type="search" placeholder="Name, Schule oder Ort" aria-label="Name, Schule oder Ort" value={text} onChange={(e) => setText(e.target.value)} />
        <Auswahl name="Alle Länder" wert={land} setze={setLand} optionen={landOptionen} />
        <Auswahl name="Alle Schularten" wert={art} setze={setArt} optionen={arten} />
        <Auswahl name="Jeder Stand" wert={stand} setze={setStand} optionen={[['aktiv', 'aktiv'], ['ruhend', 'länger nicht nachgewiesen'], ['historisch', 'eingestellt']]} />
        <output>{zahl(zeilen.length)}</output>
        <a href="/daten/schuelerzeitungen.csv" download>CSV</a>
      </div>
      <Tabelle zeilen={zeilen} start={0} spalten={[
        { titel: 'Name', zelle: (z) => <Verweis href={`/schuelerzeitungen/${z.id}`}>{z.name ?? OHNE_NAMEN}</Verweis>, wert: (z) => z.name ?? '' },
        { titel: 'Schule', zelle: (z) => z.schule, wert: (z) => z.schule },
        { titel: 'Ort', zelle: (z) => z.ort, wert: (z) => z.ort },
        { titel: 'Land', zelle: (z) => z.land, wert: (z) => z.land },
        { titel: 'Stand', zelle: (z) => standText(z), wert: (z) => ({ aktiv: 0, ruhend: 1, historisch: 2 })[z.stand] * 1e4 - (z.bis ?? 0) },
        { titel: 'Seit', zahl: true, zelle: (z) => z.von ?? '', wert: (z) => z.von ?? -Infinity },
      ]} />
    </article>
  );
}
