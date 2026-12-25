import { useMemo } from 'react';
import { datum, kreisText, ort, zahl } from '../daten';
import { amOrt, gebiet, type Belegung, type Vorort } from '../karte/bild';
import type { Ausgabe, Gruppe, Ortsdaten, Zeitung, Zeitungsdaten } from '../typen';
import { Icon } from './Icon';
import { Verweis } from './Verweis';

// Some papers only have a circulation figure together with others.
export const gemeinsam = (z: Zeitung) => {
  const mit = z.auflage?.gemeinsamMit ?? [];
  return mit.length > 2 ? `zusammen mit ${mit.length} weiteren Titeln` : mit.length ? `zusammen mit ${mit.join(' und ')}` : '';
};
const auflage = (z: Zeitung) => z.auflage && `${zahl(z.auflage.verkauft)} verkaufte Exemplare ${gemeinsam(z)}`.trim();

export const Logo = ({ z }: { z: Zeitung }) => (z.logo ? <img className="zlogo" src={z.logo} alt={z.name} loading="lazy" style={z.logoBreite ? { maxWidth: Math.min(220, z.logoBreite) } : undefined} /> : <span className="zname">{z.name}</span>);

function Zeile({ z, ausgaben = [], teil = false, d }: { z: Zeitung; ausgaben?: { a: number; teil?: string }[]; teil?: boolean; d: Zeitungsdaten }) {
  const haupt = z.gehoertZu ? d.zeitungen.find((x) => x.id === z.gehoertZu) : undefined;
  // A local edition without its own masthead is listed under the main paper's name.
  const kopf = haupt && z.art === 'lokalausgabe' ? haupt : z;
  const namen = z.ausgaben.length > 1 ? ausgaben.map((x) => z.ausgaben[x.a]!).filter((a) => !a.bundesweit && a.name !== z.name && a.name !== 'Gesamtausgabe').map((a) => a.name) : [];
  return (
    <li>
      <Verweis href={`/zeitung/${z.id}`} className="zeile">
        <span className="zeile-text">
          <Logo z={kopf} />
          {kopf !== z && <span>Lokalausgabe {z.name}</span>}
          {teil ? ausgaben.map((x) => x.teil && <span key={x.a}>{x.teil}</span>) : namen.length > 0 && <span>{namen.length > 1 ? 'Ausgaben' : 'Ausgabe'} {namen.join(', ')}</span>}
          {haupt && kopf === z && <span>gehört zu: {haupt.name}</span>}
          {auflage(z) && <span>{auflage(z)}</span>}
        </span>
        <Icon name="weiter" />
      </Verweis>
    </li>
  );
}

export function OrtTafel({ i, d, o, bel }: { i: number; d: Zeitungsdaten; o: Ortsdaten; bel: Belegung[] }) {
  const x = ort(o, i);
  const { ganz, teil, rand, weitere } = amOrt(bel[i]!, d);
  const zeilen = (l: Vorort[], nurTeil = false) => <ul className="zeilen">{l.map((v) => <Zeile key={v.z} z={d.zeitungen[v.z]!} ausgaben={v.ausgaben} teil={nurTeil} d={d} />)}</ul>;
  return (
    <article>
      <h1>{x.name}</h1>
      <p className="unter">{kreisText(x)}, {zahl(x.ew)} Einwohner</p>
      {ganz.length > 0 ? zeilen(ganz) : <p>{teil.length ? 'Nur Teile der Gemeinde gehören zum Gebiet einer Lokalzeitung.' : 'Für diese Gemeinde ist keine Lokalzeitung belegt.'}</p>}
      {teil.length > 0 && <><h2>In einem Teil der Gemeinde</h2>{zeilen(teil, true)}</>}
      {rand.length > 0 && <><h2>Am Rand des Verbreitungsgebiets</h2>{zeilen(rand)}</>}
      {weitere.length > 0 && <><h2>Boulevard und Überregionales</h2>{zeilen(weitere)}</>}
    </article>
  );
}

// District editions have no whole municipality.
export const umfang = ({ kern, teile }: Pick<Ausgabe, 'kern' | 'teile'>, o: Ortsdaten) => {
  if (kern.length) return kern.length === 1 ? o.name[kern[0]!]! : `${zahl(kern.length)} Gemeinden`;
  const orte = [...new Set(teile.map((t) => o.name[t[0]]!))];
  return orte.length > 2 ? `Teile von ${zahl(orte.length)} Gemeinden` : `Teile von ${orte.join(' und ')}`;
};

const Fakt = ({ was, children }: { was: string; children: React.ReactNode }) => (children ? <div><dt>{was}</dt><dd>{children}</dd></div> : null);

export function ZeitungTafel({ z, d, o, onAusgabe }: { z: Zeitung; d: Zeitungsdaten; o: Ortsdaten; onAusgabe: (id: string | null) => void }) {
  const gruppe = d.gruppen.find((g) => g.id === z.gruppe);
  const haupt = z.gehoertZu ? d.zeitungen.find((x) => x.id === z.gehoertZu) : undefined;
  const kinder = useMemo(() => d.zeitungen.filter((x) => x.gehoertZu === z.id), [d, z]);
  const gemeinden = useMemo(() => gebiet(z), [z]);
  const ew = gemeinden.reduce((s, i) => s + o.ew[i]!, 0);
  const lokal = z.ausgaben.filter((a) => !a.bundesweit);
  const teilausgaben = kinder.filter((k) => k.art === 'lokalausgabe');
  const schwestern = kinder.filter((k) => k.art !== 'lokalausgabe');
  return (
    <article>
      {z.logo && <img className="zlogo gross" src={z.logo} alt="" style={z.logoBreite ? { maxWidth: z.logoBreite } : undefined} />}
      <h1>{z.name}</h1>
      {haupt && <p className="unter">Ausgabe der Zeitung <Verweis href={`/zeitung/${haupt.id}`}>{haupt.name}</Verweis></p>}
      {z.geschichte && <p>{z.geschichte}</p>}
      <dl>
        <Fakt was="Verkaufte Auflage">{z.auflage && <>{zahl(z.auflage.verkauft)}{z.auflage.epaper ? `, davon ${zahl(z.auflage.epaper)} E‑Paper` : ''}<small>{[z.auflage.quelle, datum(z.auflage.stand), z.auflage.zusatz, z.auflage.gemeinsamMit && `zusammen mit ${z.auflage.gemeinsamMit.join(', ')}`].filter(Boolean).join(', ')}</small></>}</Fakt>
        <Fakt was="Verlag">{z.verlag}</Fakt>
        <Fakt was="Gruppe">{gruppe && <Verweis href={`/gruppe/${gruppe.id}`}>{gruppe.name}</Verweis>}</Fakt>
        <Fakt was="Sitz"><Verweis href={`/ort/${o.slug[z.sitz.i]}`}>{z.sitz.ort}</Verweis></Fakt>
        <Fakt was="Erscheint">{z.erscheint.text ?? z.erscheint.tage.join(', ')}</Fakt>
        <Fakt was="Gegründet">{z.gegruendet}</Fakt>
        <Fakt was="Überregionales">{z.mantel}</Fakt>
        <Fakt was="Format">{z.format}</Fakt>
        <Fakt was="Gebiet">{gemeinden.length > 0 ? `${umfang({ kern: gemeinden, teile: [] }, o)}, ${zahl(ew)} Einwohner` : lokal.length > 0 && umfang({ kern: [], teile: lokal.flatMap((a) => a.teile) }, o)}</Fakt>
        <Fakt was="Website">{z.website && <a href={z.website} target="_blank" rel="noreferrer">{new URL(z.website).hostname.replace(/^www\./, '')}</a>}</Fakt>
      </dl>
      {lokal.length > 1 && (
        <>
          <h2>Lokalausgaben</h2>
          <ul className="ausgaben" onMouseLeave={() => onAusgabe(null)}>
            {lokal.map((a) => (
              <li key={a.id} className={a.kern.length ? undefined : 'lang'} onMouseEnter={() => onAusgabe(a.id)}>
                <b>{a.name}</b>
                <span>{a.kern.length ? umfang(a, o) : a.teile.map(([i, t]) => t || o.name[i]).join(', ')}{a.auflage?.verkauft ? `, ${zahl(a.auflage.verkauft)} verkauft` : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {teilausgaben.length > 0 && (
        <>
          <h2>Lokalausgaben</h2>
          <ul className="ausgaben">
            {teilausgaben.map((k) => <li key={k.id} className={gemeinsam(k) ? 'lang' : undefined}><b><Verweis href={`/zeitung/${k.id}`}>{k.name}</Verweis></b><span>{k.auflage ? `${zahl(k.auflage.verkauft)} verkauft ${gemeinsam(k)}` : ''}</span></li>)}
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
        {z.auflage?.notiz && <p>{z.auflage.notiz}</p>}
      </details>
    </article>
  );
}

export function GruppeTafel({ g, d }: { g: Gruppe; d: Zeitungsdaten }) {
  const titel = d.zeitungen.filter((z) => z.gruppe === g.id);
  return (
    <article>
      <h1>{g.name}</h1>
      <p className="unter">{titel.length} {titel.length === 1 ? 'Zeitung' : 'Zeitungen'}{g.auflage ? `, zusammen rund ${zahl(g.auflage < 10000 ? Math.round(g.auflage / 100) * 100 : Math.round(g.auflage / 1000) * 1000)} verkaufte Exemplare` : ''}</p>
      <ul className="zeilen">{titel.toSorted((a, b) => (b.auflage?.verkauft ?? 0) - (a.auflage?.verkauft ?? 0)).map((z) => <Zeile key={z.id} z={z} d={d} />)}</ul>
    </article>
  );
}
