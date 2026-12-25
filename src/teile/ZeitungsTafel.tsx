import { useMemo } from 'react';
import { datum, ort, zahl } from '../daten';
import { istLokal, lokaleTitel, type Belegung } from '../karte/bild';
import type { Ausgabe, Ortsdaten, Zeitung, Zeitungsdaten } from '../typen';
import { Icon } from './Icon';
import { Verweis } from './Verweis';

const auflage = (z: Zeitung) => (z.auflage ? `${zahl(z.auflage.verkauft)} verkaufte Exemplare` : null);

export const Logo = ({ z }: { z: Zeitung }) => (z.logo ? <img className="zlogo" src={z.logo} alt={z.name} loading="lazy" /> : <span className="zname">{z.name}</span>);

function Zeile({ z, a, zusatz, d }: { z: Zeitung; a?: Ausgabe; zusatz?: string; d: Zeitungsdaten }) {
  const haupt = z.gehoertZu ? d.zeitungen.find((x) => x.id === z.gehoertZu) : undefined;
  const lokal = a && !a.bundesweit && a.name !== z.name && a.name !== 'Gesamtausgabe' && z.ausgaben.length > 1 ? a.name : null;
  // A local edition without its own masthead is listed under the main paper's name.
  const kopf = haupt && z.art === 'lokalausgabe' ? haupt : z;
  return (
    <li>
      <Verweis href={`/zeitung/${z.id}`} className="zeile">
        <span className="zeile-text">
          <Logo z={kopf} />
          {kopf.logo && <span className="sr">{kopf.name}</span>}
          {kopf !== z && <span>Lokalausgabe {z.name}</span>}
          {lokal && <span>Ausgabe {lokal}</span>}
          {haupt && kopf === z && <span>gehört zu: {haupt.name}</span>}
          {zusatz && <span>{zusatz}</span>}
          {auflage(z) && <span>{auflage(z)}</span>}
        </span>
        <Icon name="weiter" />
      </Verweis>
    </li>
  );
}

export function OrtTafel({ i, d, o, bel }: { i: number; d: Zeitungsdaten; o: Ortsdaten; bel: Belegung[] }) {
  const x = ort(o, i);
  const hier = bel[i]!;
  const einmal = (l: Belegung) => [...new Map(l.map((b) => [b.z, b])).values()];
  const titel = new Set(lokaleTitel(hier, d));
  const kern = einmal(hier.filter((b) => b.wie === 'kern' && titel.has(b.z)));
  const drin = new Set(hier.filter((b) => b.wie === 'kern' && istLokal(d.zeitungen[b.z]!)).map((b) => b.z));
  const teil = einmal(hier.filter((b) => b.wie === 'teil' && !drin.has(b.z)));
  teil.forEach((b) => drin.add(b.z));
  const rand = einmal(hier.filter((b) => b.wie === 'rand' && !drin.has(b.z)));
  const boulevard = einmal(hier.filter((b) => b.wie === 'kern' && !istLokal(d.zeitungen[b.z]!)));
  return (
    <article>
      <h1>{x.name}</h1>
      <p className="unter">{x.kreis === x.name ? x.kreisBez : `${x.kreisBez} ${x.kreis}`}, {zahl(x.ew)} Einwohner</p>
      {kern.length > 0 ? (
        <ul className="zeilen">{kern.map((b) => <Zeile key={b.z} z={d.zeitungen[b.z]!} a={d.zeitungen[b.z]!.ausgaben[b.a]} d={d} />)}</ul>
      ) : (
        <p>{teil.length ? 'Nur Teile der Gemeinde gehören zum Gebiet einer Lokalzeitung.' : 'Für diese Gemeinde ist keine Lokalzeitung belegt.'}</p>
      )}
      {teil.length > 0 && <><h2>In einem Teil der Gemeinde</h2><ul className="zeilen">{teil.map((b) => <Zeile key={b.z} z={d.zeitungen[b.z]!} zusatz={b.teil} d={d} />)}</ul></>}
      {rand.length > 0 && <><h2>Am Rand des Verbreitungsgebiets</h2><ul className="zeilen">{rand.map((b) => <Zeile key={b.z} z={d.zeitungen[b.z]!} a={d.zeitungen[b.z]!.ausgaben[b.a]} d={d} />)}</ul></>}
      {boulevard.length > 0 && <><h2>Boulevard</h2><ul className="zeilen">{boulevard.map((b) => <Zeile key={b.z} z={d.zeitungen[b.z]!} a={d.zeitungen[b.z]!.ausgaben[b.a]} d={d} />)}</ul></>}
    </article>
  );
}

const Fakt = ({ was, children }: { was: string; children: React.ReactNode }) => (children ? <div><dt>{was}</dt><dd>{children}</dd></div> : null);

export function ZeitungTafel({ z, d, o, onAusgabe }: { z: Zeitung; d: Zeitungsdaten; o: Ortsdaten; onAusgabe: (id: string | null) => void }) {
  const gruppe = d.gruppen.find((g) => g.id === z.gruppe);
  const haupt = z.gehoertZu ? d.zeitungen.find((x) => x.id === z.gehoertZu) : undefined;
  const kinder = useMemo(() => d.zeitungen.filter((x) => x.gehoertZu === z.id), [d, z]);
  const gemeinden = useMemo(() => new Set(z.ausgaben.flatMap((a) => a.kern)), [z]);
  const ew = [...gemeinden].reduce((s, i) => s + o.ew[i]!, 0);
  const lokal = z.ausgaben.filter((a) => !a.bundesweit);
  const teilausgaben = kinder.filter((k) => k.art === 'lokalausgabe');
  const schwestern = kinder.filter((k) => k.art !== 'lokalausgabe');
  return (
    <article>
      {z.logo && <img className="zlogo gross" src={z.logo} alt="" />}
      <h1>{z.name}</h1>
      {haupt && <p className="unter">Ausgabe der Zeitung <Verweis href={`/zeitung/${haupt.id}`}>{haupt.name}</Verweis></p>}
      {z.geschichte && <p>{z.geschichte}</p>}
      <dl>
        <Fakt was="Verkaufte Auflage">{z.auflage && <>{zahl(z.auflage.verkauft)}{z.auflage.epaper ? `, davon ${zahl(z.auflage.epaper)} E‑Paper` : ''}<small>{z.auflage.quelle}, {datum(z.auflage.stand)}{z.auflage.gemeinsamMit?.length ? `, gemeinsam mit ${z.auflage.gemeinsamMit.join(', ')}` : ''}</small></>}</Fakt>
        <Fakt was="Verlag">{z.verlag}</Fakt>
        <Fakt was="Gruppe">{gruppe && <Verweis href={`/gruppe/${gruppe.id}`}>{gruppe.name}</Verweis>}</Fakt>
        <Fakt was="Sitz"><Verweis href={`/ort/${o.slug[z.sitz.i]}`}>{z.sitz.ort}</Verweis></Fakt>
        <Fakt was="Erscheint">{z.erscheint.text ?? z.erscheint.tage.join(', ')}</Fakt>
        <Fakt was="Gegründet">{z.gegruendet}</Fakt>
        <Fakt was="Überregionales">{z.mantel}</Fakt>
        <Fakt was="Format">{z.format}</Fakt>
        <Fakt was="Gebiet">{gemeinden.size > 0 && `${zahl(gemeinden.size)} ${gemeinden.size === 1 ? 'Gemeinde' : 'Gemeinden'}, ${zahl(ew)} Einwohner`}</Fakt>
        <Fakt was="Website">{z.website && <a href={z.website} target="_blank" rel="noreferrer">{new URL(z.website).hostname.replace(/^www\./, '')}</a>}</Fakt>
      </dl>
      {lokal.length > 1 && (
        <>
          <h2>Lokalausgaben</h2>
          <ul className="ausgaben" onMouseLeave={() => onAusgabe(null)}>
            {lokal.map((a) => (
              <li key={a.id} onMouseEnter={() => onAusgabe(a.id)}>
                <b>{a.name}</b>
                <span>{a.kern.length === 1 ? o.name[a.kern[0]!] : `${a.kern.length} Gemeinden`}{a.auflage?.verkauft ? `, ${zahl(a.auflage.verkauft)} verkauft` : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {teilausgaben.length > 0 && (
        <>
          <h2>Lokalausgaben</h2>
          <ul className="ausgaben">
            {teilausgaben.map((k) => <li key={k.id}><b><Verweis href={`/zeitung/${k.id}`}>{k.name}</Verweis></b><span>{k.auflage ? `${zahl(k.auflage.verkauft)} verkauft` : ''}</span></li>)}
          </ul>
        </>
      )}
      {schwestern.length > 0 && <><h2>Zeitungen mit eigenem Titel</h2><ul className="zeilen">{schwestern.map((k) => <Zeile key={k.id} z={k} d={{ ...d, zeitungen: [] }} />)}</ul></>}
      {lokal.some((a) => a.sicherheit === 'niedrig') && <p className="hinweis">Das Gebiet ist nur ungefähr bekannt. {lokal.find((a) => a.sicherheit === 'niedrig')?.notiz}</p>}
      <details>
        <summary>Quellen</summary>
        <ul className="quellen">
          {z.mediadaten.map((m) => <li key={m.url}><a href={m.url} target="_blank" rel="noreferrer">{m.titel}</a>{m.gueltigAb ? `, gültig ab ${datum(m.gueltigAb)}` : ''}</li>)}
          {z.quellen.map((q) => <li key={q.url}><a href={q.url} target="_blank" rel="noreferrer">{q.was ?? new URL(q.url).hostname}</a></li>)}
        </ul>
        {z.notiz && <p>{z.notiz}</p>}
      </details>
    </article>
  );
}

export function GruppeTafel({ id, d }: { id: string; d: Zeitungsdaten }) {
  const g = d.gruppen.find((x) => x.id === id)!;
  const titel = d.zeitungen.filter((z) => z.gruppe === id);
  const summe = titel.filter((z) => z.auflage && !z.gehoertZu).reduce((s, z) => s + z.auflage!.verkauft, 0);
  return (
    <article>
      <h1>{g.name}</h1>
      <p className="unter">{titel.length} {titel.length === 1 ? 'Zeitung' : 'Zeitungen'}{summe ? `, zusammen ${zahl(summe)} verkaufte Exemplare` : ''}</p>
      <ul className="zeilen">{titel.toSorted((a, b) => (b.auflage?.verkauft ?? 0) - (a.auflage?.verkauft ?? 0)).map((z) => <Zeile key={z.id} z={z} d={d} />)}</ul>
    </article>
  );
}
