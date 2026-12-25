import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ladeOrte, ladeSchulzeitungen, ladeZeitungen, zahl } from './daten';
import { belege, lokaleZeitungen, schulbild, zeitungsbild, type Faerbung } from './karte/bild';
import { flaeche, stufe } from './karte/farben';
import { DEUTSCHLAND, Karte, type Kartensteuerung, type Treffer, type Ziel } from './karte/Karte';
import { gehe, lies, usePfad } from './router';
import { Info } from './seiten/Info';
import { SchulListe, ZeitungsListe } from './seiten/Listen';
import { Icon } from './teile/Icon';
import { Logo } from './teile/Logo';
import { SchulTafel } from './teile/SchulTafel';
import { Suchfeld } from './teile/Suchfeld';
import { Verweis } from './teile/Verweis';
import { GruppeTafel, OrtTafel, ZeitungTafel } from './teile/ZeitungsTafel';
import type { Ortsdaten, Schuldaten, Stand, Zeitungsdaten } from './typen';

const useDaten = <T,>(lade: () => Promise<T>, noetig: boolean) => {
  const [d, setD] = useState<T | null>(null);
  const [fehler, setFehler] = useState(false);
  useEffect(() => {
    if (!noetig || d) return;
    lade().then(setD, () => setFehler(true));
  }, [noetig, d, lade]);
  return [d, fehler] as const;
};

const useBreit = () => {
  const [b, setB] = useState(() => matchMedia('(min-width: 800px)').matches);
  useEffect(() => {
    const m = matchMedia('(min-width: 800px)');
    const h = () => setB(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return b;
};

const dunkelAmAnfang = () => document.documentElement.dataset.farbschema === 'dunkel';

export function App() {
  const pfad = usePfad();
  const route = useMemo(() => lies(pfad), [pfad]);
  const schulen = route.karte === 'schuelerzeitungen';
  const [zd, zFehler] = useDaten<Zeitungsdaten>(ladeZeitungen, !schulen);
  const [od, oFehler] = useDaten<Ortsdaten>(ladeOrte, true);
  const [sd, sFehler] = useDaten<Schuldaten>(ladeSchulzeitungen, schulen);
  const [dunkel, setDunkel] = useState(dunkelAmAnfang);
  const [faerbung, setFaerbung] = useState<Faerbung>('zeitung');
  const [staende, setStaende] = useState<Record<Stand, boolean>>({ aktiv: true, ruhend: true, historisch: false });
  const [ausgabe, setAusgabe] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<{ t: Treffer; x: number; y: number } | null>(null);
  const breit = useBreit();
  const steuerung = useRef<Kartensteuerung | null>(null);

  const bel = useMemo(() => (zd && od ? belege(zd, od) : null), [zd, od]);
  const zeitung = route.seite === 'zeitung' && zd ? zd.zeitungen.findIndex((z) => z.id === route.id) : -1;
  const ortI = route.seite === 'ort' && od ? od.slug.indexOf(route.slug) : -1;
  const schulzeitung = route.seite === 'detail' && sd ? sd.zeitungen.find((z) => z.id === route.id) : undefined;
  const gruppe = route.seite === 'gruppe' && zd?.gruppen.some((g) => g.id === route.id) ? route.id : undefined;
  const fehlt = (route.seite === 'zeitung' && zd && zeitung < 0) || (route.seite === 'ort' && od && ortI < 0) || (route.seite === 'detail' && sd && !schulzeitung) || (route.seite === 'gruppe' && zd && !gruppe);
  const tafel = zeitung >= 0 || ortI >= 0 || !!schulzeitung || !!gruppe || !!fehlt;

  useEffect(() => { setAusgabe(null); }, [pfad]);
  useEffect(() => {
    document.documentElement.dataset.farbschema = dunkel ? 'dunkel' : 'hell';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#17181a' : '#ffffff');
  }, [dunkel]);

  const sichtbar = useMemo(() => (sd ? sd.zeitungen.flatMap((z, i) => (staende[z.stand] || z === schulzeitung ? [i] : [])) : []), [sd, staende, schulzeitung]);
  const bild = useMemo(() => {
    const leer = { flaechen: [], gebiete: [], namen: { type: 'FeatureCollection' as const, features: [] }, punkte: null, ort: null, punkt: null };
    if (schulen) return sd ? schulbild(sd, sichtbar, schulzeitung?.punkt ?? null) : leer;
    if (!zd || !bel) return leer;
    if (zeitung >= 0 && ausgabe) {
      const z = zd.zeitungen[zeitung]!;
      const b = zeitungsbild(zd, bel, faerbung, dunkel, { zeitung });
      return { ...b, gebiete: [z.ausgaben.find((a) => a.id === ausgabe)?.kern ?? []] };
    }
    return zeitungsbild(zd, bel, faerbung, dunkel, { ...(zeitung >= 0 ? { zeitung } : {}), ...(gruppe ? { gruppe } : {}), ...(ortI >= 0 ? { ort: ortI } : {}) });
  }, [schulen, sd, sichtbar, schulzeitung, zd, bel, zeitung, ausgabe, faerbung, dunkel, gruppe, ortI]);

  const ziel = useMemo((): Ziel | null => {
    const um = (is: number[]): Ziel | null => {
      if (!od || !is.length) return null;
      const lon = is.map((i) => od.lon[i]!), lat = is.map((i) => od.lat[i]!);
      return { bbox: [Math.min(...lon) - 0.08, Math.min(...lat) - 0.05, Math.max(...lon) + 0.08, Math.max(...lat) + 0.05] };
    };
    if (schulzeitung && sd) { const p = sd.punkte[schulzeitung.punkt]!; return { bbox: [p.lon - 0.01, p.lat - 0.01, p.lon + 0.01, p.lat + 0.01], maxZoom: 12.5 }; }
    if (zeitung >= 0 && zd) { const g = zd.zeitungen.filter((z, i) => i === zeitung || z.gehoertZu === zd.zeitungen[zeitung]!.id).flatMap((z) => z.ausgaben.flatMap((a) => a.kern)); return g.length ? um(g) : { bbox: DEUTSCHLAND }; }
    if (gruppe && zd) return um(zd.zeitungen.filter((z) => z.gruppe === gruppe).flatMap((z) => z.ausgaben.flatMap((a) => a.kern)));
    if (ortI >= 0) { const z = um([ortI]); return z && { ...z, maxZoom: 9.5 }; }
    return null;
    // Only a new selection moves the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pfad, od, zd, sd]);

  const klick = useCallback((t: Treffer | null) => {
    if (!t) { gehe(schulen ? '/schuelerzeitungen' : '/'); return; }
    if (t.art === 'ort') { if (od) gehe(`/ort/${od.slug[t.i]}`); return; }
    const erste = sd?.zeitungen.filter((z) => z.punkt === t.punkt).toSorted((a, b) => (a.stand > b.stand ? 1 : -1))[0];
    if (erste) gehe(`/schuelerzeitungen/${erste.id}`);
  }, [schulen, od, sd]);
  const zeigen = useCallback((t: Treffer | null, x: number, y: number) => setHinweis(t ? { t, x, y } : null), []);

  const wechsleFarbschema = () => {
    setDunkel(!dunkel);
    try { localStorage.setItem('farbschema', dunkel ? 'hell' : 'dunkel'); } catch { /* private mode */ }
  };

  const seite = route.seite === 'liste' || route.seite === 'info' || route.seite === 'impressum' || route.seite === 'datenschutz';
  const rand = breit ? { top: 40, bottom: 40, left: tafel ? 440 : 40, right: 40 } : { top: 16, bottom: tafel ? innerHeight * 0.5 : 150, left: 16, right: 16 };
  const anzahl = useMemo(() => sd && ({ aktiv: 0, ruhend: 0, historisch: 0, ...Object.fromEntries(['aktiv', 'ruhend', 'historisch'].map((s) => [s, sd.zeitungen.filter((z) => z.stand === s).length])) } as Record<Stand, number>), [sd]);

  return (
    <>
      <header>
        <Verweis href="/" className="heim" aria-label="Zeitungskarte, Startseite"><Logo /></Verweis>
        <Suchfeld
          zeitungen={schulen ? null : zd} orte={od} schulen={schulen ? sd : null} platzhalter={schulen ? 'Schule, Ort oder Zeitung' : 'Ort, PLZ oder Zeitung'}
          {...(schulen && od ? { onOrt: (i: number) => { gehe('/schuelerzeitungen'); steuerung.current?.standort(od.lon[i]!, od.lat[i]!); } } : {})}
        />
        <nav aria-label="Karten" className="umschalter">
          <Verweis href="/" aria-current={!schulen ? 'page' : undefined}>Tageszeitungen</Verweis>
          <Verweis href="/schuelerzeitungen" aria-current={schulen ? 'page' : undefined}>Schülerzeitungen</Verweis>
        </nav>
        <div className="werkzeuge">
          {route.seite === 'liste'
            ? <Verweis href={schulen ? '/schuelerzeitungen' : '/'} aria-label="Karte" title="Karte"><Icon name="karte" /></Verweis>
            : <Verweis href={schulen ? '/schuelerzeitungen/liste' : '/liste'} aria-label="Liste" title="Liste"><Icon name="liste" /></Verweis>}
          <Verweis href="/info" aria-label="Info" title="Info" aria-current={route.seite === 'info' ? 'page' : undefined}><Icon name="info" /></Verweis>
          <button onClick={wechsleFarbschema} aria-label={dunkel ? 'Helles Farbschema' : 'Dunkles Farbschema'} title={dunkel ? 'Hell' : 'Dunkel'}><Icon name={dunkel ? 'sonne' : 'mond'} /></button>
        </div>
      </header>
      <main>
        <Karte bild={bild} dunkel={dunkel} ziel={ziel} rand={rand} onKlick={klick} onZeigen={zeigen} steuerung={steuerung} />
        {hinweis && breit && od && <Hinweis {...hinweis} zd={zd} od={od} sd={sd} bel={bel} />}
        {(zFehler || oFehler || sFehler) && <p className="meldung" role="alert">Die Daten ließen sich nicht laden. Prüfe die Verbindung und lade die Seite neu.</p>}
        <div className="zoom">
          <button onClick={() => steuerung.current?.zoom(1)} aria-label="Vergrößern"><Icon name="plus" /></button>
          <button onClick={() => steuerung.current?.zoom(-1)} aria-label="Verkleinern"><Icon name="minus" /></button>
        </div>
        {!schulen && zeitung < 0 && !gruppe && (
          <fieldset className="legende">
            <legend className="sr">Farben der Karte</legend>
            {([['zeitung', 'Zeitung'], ['gruppe', 'Verlagsgruppe'], ['anzahl', 'Anzahl']] as const).map(([k, t]) => (
              <label key={k}><input type="radio" name="farbe" checked={faerbung === k} onChange={() => setFaerbung(k)} />{t}</label>
            ))}
            {faerbung === 'anzahl' && (
              <ol className="skala" aria-label="Lokalzeitungen je Gemeinde">
                {['0', '1', '2', '3', '4', '5+'].map((t, n) => <li key={t}><i style={{ background: stufe(n, dunkel) }} />{t}</li>)}
              </ol>
            )}
            {faerbung === 'gruppe' && zd && (
              <ul className="gruppen">
                {zd.gruppen.filter((g) => g.farbe >= 0).toSorted((a, b) => a.farbe - b.farbe).map((g) => <li key={g.id}><Verweis href={`/gruppe/${g.id}`}><i style={{ background: flaeche(g.farbe, dunkel) }} />{g.name}</Verweis></li>)}
                <li><span><i style={{ background: flaeche(-1, dunkel) }} />andere</span></li>
              </ul>
            )}
          </fieldset>
        )}
        {schulen && anzahl && (
          <fieldset className="legende">
            <legend className="sr">Angezeigte Zeitungen</legend>
            {([['aktiv', 'aktiv'], ['ruhend', 'länger nicht nachgewiesen'], ['historisch', 'historisch']] as const).map(([k, t]) => (
              <label key={k}><input type="checkbox" checked={staende[k]} onChange={(e) => setStaende({ ...staende, [k]: e.target.checked })} /><i className={`punkt ${k}`} />{t} <span>{zahl(anzahl[k])}</span></label>
            ))}
          </fieldset>
        )}
        {tafel && (
          <aside className="tafel" key={pfad}>
            <Verweis href={schulen ? '/schuelerzeitungen' : '/'} className="zu" aria-label="Schließen"><Icon name="zu" /></Verweis>
            {fehlt && <article><h1>Nicht gefunden</h1><p>Diese Seite gibt es nicht. Vielleicht hat sich der Name geändert, die Suche hilft weiter.</p></article>}
            {ortI >= 0 && zd && od && bel && <OrtTafel i={ortI} d={zd} o={od} bel={bel} />}
            {zeitung >= 0 && zd && od && <ZeitungTafel z={zd.zeitungen[zeitung]!} d={zd} o={od} onAusgabe={setAusgabe} />}
            {gruppe && zd && <GruppeTafel id={gruppe} d={zd} />}
            {schulzeitung && sd && <SchulTafel punkt={schulzeitung.punkt} id={schulzeitung.id} d={sd} />}
          </aside>
        )}
        {seite && (
          <div className="seite">
            {route.seite === 'liste' && (schulen ? sd && <SchulListe d={sd} /> : zd && od && <ZeitungsListe d={zd} o={od} />)}
            {(route.seite === 'info' || route.seite === 'impressum' || route.seite === 'datenschutz') && <Info seite={route.seite} />}
          </div>
        )}
      </main>
    </>
  );
}

function Hinweis({ t, x, y, zd, od, sd, bel }: { t: Treffer; x: number; y: number; zd: Zeitungsdaten | null; od: Ortsdaten; sd: Schuldaten | null; bel: ReturnType<typeof belege> | null }) {
  let kopf = '';
  let zeilen: string[] = [];
  if (t.art === 'ort' && zd && bel) {
    kopf = od.name[t.i]!;
    zeilen = lokaleZeitungen(bel[t.i]!, zd).map((z) => zd.zeitungen[z]!.name);
    if (!zeilen.length) zeilen = ['keine Lokalzeitung belegt'];
  } else if (t.art === 'schule' && sd) {
    kopf = sd.punkte[t.punkt]!.schule;
    zeilen = sd.zeitungen.filter((z) => z.punkt === t.punkt).slice(0, 4).map((z) => z.name ?? 'Schülerzeitung');
  }
  const links = x > innerWidth - 280;
  return <div className="hinweis-karte" style={{ transform: `translate(${links ? x - 14 : x + 14}px, ${y + 14}px)${links ? ' translateX(-100%)' : ''}` }}><b>{kopf}</b>{zeilen.map((z) => <span key={z}>{z}</span>)}</div>;
}
