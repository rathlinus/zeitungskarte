import { Fragment, useEffect, useState } from 'react';
import { datum, LAENDER, ladeSchulzeitungDetails } from '../daten';
import { nachStand, OHNE_NAMEN, standText } from '../schulen';
import type { Schuldaten, SzDetail, SzKurz, SzLand } from '../typen';
import { Verweis } from './Verweis';

const MEDIUM = { print: 'gedruckt', online: 'online', beides: 'gedruckt und online' } as const;

const Fakt = ({ was, children }: { was: string; children: React.ReactNode }) => (children ? <div><dt>{was}</dt><dd>{children}</dd></div> : null);
const Aussen = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

function Eintrag({ z, x, d }: { z: SzKurz; x: SzDetail | undefined; d: Schuldaten }) {
  const l = x?.links;
  const andere = (ids?: string[]) => ids?.map((id, i) => <Fragment key={id}>{i > 0 && ', '}<Verweis href={`/schuelerzeitungen/${id}`}>{d.zeitungen.find((y) => y.id === id)?.name ?? OHNE_NAMEN}</Verweis></Fragment>);
  return (
    <>
      <p className={`stand ${z.stand}`}>{standText(z)}</p>
      {x?.beschreibung && <p>{x.beschreibung}</p>}
      {x && (
        <dl>
          <Fakt was="Medium">{z.medium && MEDIUM[z.medium]}</Fakt>
          <Fakt was="Erscheint">{x.erscheint}</Fakt>
          <Fakt was="Gegründet">{x.gegruendet}</Fakt>
          <Fakt was="Erster Nachweis">{!x.gegruendet && x.ersterNachweis && x.ersterNachweis.slice(0, 4) !== x.letzterNachweis?.slice(0, 4) && datum(x.ersterNachweis)}</Fakt>
          <Fakt was="Neuester Nachweis">{x.letzterNachweis ? datum(x.letzterNachweis) + (x.aktuellGenannt ? ', heute ohne Datum auf der Website der Schule' : '') : x.aktuellGenannt && 'steht ohne Datum auf der Website der Schule'}</Fakt>
          <Fakt was="Früher">{x.frueher?.join(', ')}</Fakt>
          <Fakt was="Schule damals">{x.damals?.join(', ')}</Fakt>
          <Fakt was="Vorgänger">{andere(x.vorgaenger)}</Fakt>
          <Fakt was="Nachfolger">{andere(x.nachfolger)}</Fakt>
          <Fakt was="Preis">{x.preis}</Fakt>
          <Fakt was="Auflage">{x.auflage}</Fakt>
          <Fakt was="Umfang">{x.umfang}</Fakt>
          <Fakt was="Website">{l?.website && <Aussen href={l.website}>{new URL(l.website).hostname.replace(/^www\./, '')}</Aussen>}</Fakt>
          <Fakt was="Auf der Schulseite">{l?.seite && l.seite !== l.website && <Aussen href={l.seite}>Seite über die Zeitung</Aussen>}</Fakt>
          <Fakt was="Ausgaben">{(l?.ausgaben && <Aussen href={l.ausgaben}>Ausgabe lesen</Aussen>) || (l?.archiv && <Aussen href={l.archiv}>Archiv</Aussen>)}</Fakt>
          <Fakt was="Instagram">{l?.instagram && <Aussen href={l.instagram}>{new URL(l.instagram).pathname.replace(/\//g, '')}</Aussen>}</Fakt>
          <Fakt was="Kontakt">{x.kontakt && <a href={`mailto:${x.kontakt}`}>{x.kontakt}</a>}</Fakt>
        </dl>
      )}
      {x?.auszeichnungen && x.auszeichnungen.length > 0 && (
        <>
          <h2>Auszeichnungen</h2>
          <ul className="ausgaben preise">
            {x.auszeichnungen.map((a, i) => <li key={i}><b>{a.wettbewerb}{a.jahr ? ` ${a.jahr}` : ''}</b><span>{[a.platz, a.kategorie].filter(Boolean).join(', ')}</span></li>)}
          </ul>
        </>
      )}
      {x && (
        <details>
          <summary>Quellen</summary>
          <ul className="quellen">
            {x.katalog?.map((k) => <li key={k.url}><Aussen href={k.url}>{k.titel}</Aussen></li>)}
            {x.quellen.map((q) => <li key={q.url}><Aussen href={q.url}>{q.was ?? new URL(q.url).hostname.replace(/^www\./, '')}</Aussen></li>)}
          </ul>
          {x.notiz && <p>{x.notiz}</p>}
        </details>
      )}
    </>
  );
}

export function SchulTafel({ punkt, id, d }: { punkt: number; id: string | null; d: Schuldaten }) {
  const p = d.punkte[punkt]!;
  const [details, setDetails] = useState<SzLand | null>(null);
  const [fehler, setFehler] = useState(false);
  useEffect(() => {
    let da = true;
    setFehler(false);
    ladeSchulzeitungDetails(p.land).then((x) => da && setDetails(x), () => da && setFehler(true));
    return () => { da = false; };
  }, [p.land]);
  const alle = d.zeitungen.filter((z) => z.punkt === punkt).toSorted(nachStand);
  const s = details?.schulen[punkt];
  const gewaehlt = alle.find((z) => z.id === id) ?? alle[0];
  if (!gewaehlt) return null;
  const andere = alle.filter((z) => z !== gewaehlt);
  return (
    <article>
      <h1>{gewaehlt.name ?? OHNE_NAMEN}</h1>
      <p className="unter">
        {s?.website ? <Aussen href={s.website}>{p.schule}</Aussen> : p.schule}<br />
        {[s?.strasse, [s?.plz, p.ort].filter(Boolean).join(' '), LAENDER[p.land] === p.ort ? '' : LAENDER[p.land]].filter(Boolean).join(', ')}
      </p>
      {p.ungenau && <p className="hinweis">Der Punkt zeigt den Ort, nicht das Schulgebäude.</p>}
      <Eintrag z={gewaehlt} x={details?.zeitungen.find((x) => x.id === gewaehlt.id)} d={d} />
      {fehler && <p className="hinweis">Die Einzelheiten ließen sich nicht laden. Prüfe die Verbindung und öffne den Eintrag noch einmal.</p>}
      {andere.length > 0 && (
        <>
          <h2>Weitere Zeitungen dieser Schule</h2>
          <ul className="zeilen">
            {andere.map((z) => <li key={z.id}><Verweis href={`/schuelerzeitungen/${z.id}`} className="zeile"><span className="zeile-text"><span className="zname">{z.name ?? OHNE_NAMEN}</span><span>{standText(z)}</span></span></Verweis></li>)}
          </ul>
        </>
      )}
    </article>
  );
}
