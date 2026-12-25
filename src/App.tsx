import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ladeOrte, ladeSchulzeitungen, ladeZeitungen, ort, zahl } from './daten';
import { belege, lokaleZeitungen, schulbild, zeitungsbild, type Faerbung } from './karte/bild';
import { flaeche, STAND_FARBE, stufe } from './karte/farben';
import { DEUTSCHLAND, type Kartensteuerung, type Treffer, type Ziel } from './karte/ziel';
import { gehe, gemerkt, lies, merke, useStelle, vorWechsel } from './router';
import { jeSchule, OHNE_NAMEN, STAENDE, STAND_TEXT } from './schulen';
import { Info } from './seiten/Info';
import { SchulListe, ZeitungsListe } from './seiten/Listen';
import { Icon } from './teile/Icon';
import { Logo } from './teile/Logo';
import { SchulTafel } from './teile/SchulTafel';
import { Suchfeld } from './teile/Suchfeld';
import { Verweis } from './teile/Verweis';
import { GruppeTafel, OrtTafel, ZeitungTafel } from './teile/ZeitungsTafel';
import { TITEL } from './titel';
import type { Ortsdaten, Schuldaten, Stand, Zeitungsdaten } from './typen';

const Karte = lazy(() => import('./karte/Karte').then((m) => ({ default: m.Karte })));

// Loads once it is needed and tries again when the connection is back.
const useDaten = <T,>(lade: () => Promise<T>, noetig: boolean) => {
  const [d, setD] = useState<T | null>(null);
  const [fehler, setFehler] = useState(false);
  useEffect(() => {
    if (!noetig || d) return;
    const hole = () => lade().then((x) => { setD(x); setFehler(false); }, () => setFehler(true));
    void hole();
    addEventListener('online', hole);
    return () => removeEventListener('online', hole);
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
type Kartenfehler = 'webgl' | 'laden' | null;

export function App() {
  const { pfad, abfrage, nr } = useStelle();
  const route = useMemo(() => lies(pfad), [pfad]);
  const schulen = route.karte === 'schuelerzeitungen';
  const wurzel = schulen ? '/schuelerzeitungen' : '/';
  const text = route.seite === 'info' || route.seite === 'impressum' || route.seite === 'datenschutz' || route.seite === 'unbekannt';
  const seite = text || route.seite === 'liste';
  const [gesucht, setGesucht] = useState(false);
  const noetig = !text || gesucht;
  const [zd, zFehler] = useDaten<Zeitungsdaten>(ladeZeitungen, noetig && !schulen);
  const [od, oFehler] = useDaten<Ortsdaten>(ladeOrte, noetig);
  const [sd, sFehler] = useDaten<Schuldaten>(ladeSchulzeitungen, noetig && schulen);
  const [kFehler, setKFehler] = useState<Kartenfehler>(null);
  const [dunkel, setDunkel] = useState(dunkelAmAnfang);
  const [faerbung, setFaerbung] = useState<Faerbung>('zeitung');
  const [staende, setStaende] = useState<Record<Stand, boolean>>({ aktiv: true, ruhend: true, historisch: false });
  const [ausgabe, setAusgabe] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<{ t: Treffer; x: number; y: number } | null>(null);
  const breit = useBreit();
  const steuerung = useRef<Kartensteuerung | null>(null);
  // The map library is only loaded for a map, and stays once it is there.
  const mitKarte = useRef(false);
  if (!seite) mitKarte.current = true;

  const bel = useMemo(() => (zd && od ? belege(zd, od) : null), [zd, od]);
  const zeitung = route.seite === 'zeitung' && zd ? zd.zeitungen.findIndex((z) => z.id === route.id) : -1;
  const ortI = route.seite === 'ort' && od ? od.slug.indexOf(route.slug) : -1;
  const schulzeitung = route.seite === 'detail' && sd ? sd.zeitungen.find((z) => z.id === route.id) : undefined;
  const gruppe = route.seite === 'gruppe' && zd ? zd.gruppen.find((g) => g.id === route.id) : undefined;
  const fehlt = (route.seite === 'zeitung' && zd && zeitung < 0) || (route.seite === 'ort' && od && ortI < 0) || (route.seite === 'detail' && sd && !schulzeitung) || (route.seite === 'gruppe' && zd && !gruppe);
  const tafel = zeitung >= 0 || ortI >= 0 || !!schulzeitung || !!gruppe || !!fehlt;

  useEffect(() => { setAusgabe(null); setHinweis(null); }, [pfad]);
  useEffect(() => {
    document.documentElement.dataset.farbschema = dunkel ? 'dunkel' : 'hell';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#17181a' : '#ffffff');
  }, [dunkel]);

  const titel = fehlt || route.seite === 'unbekannt' ? TITEL.unbekannt
    : route.seite === 'karte' ? (schulen ? TITEL.schulen : TITEL.start)
    : route.seite === 'info' || route.seite === 'impressum' || route.seite === 'datenschutz' ? TITEL[route.seite]
    : zeitung >= 0 ? TITEL.zeitung(zd!.zeitungen[zeitung]!.name)
    : gruppe ? TITEL.gruppe(gruppe.name)
    : schulzeitung ? TITEL.schulzeitung(schulzeitung.name, schulzeitung.schule, schulzeitung.ort)
    : ortI >= 0 ? TITEL.ort(od!.name[ortI]!, ort(od!, ortI).kreis) : null;
  useEffect(() => { if (titel) document.title = titel; }, [titel]);

  // After a navigation, keyboard and screen reader continue at the new heading.
  const fokus = useRef(nr);
  useEffect(() => {
    if (fokus.current === nr) return;
    const h = document.querySelector<HTMLElement>('main h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    if (h || route.seite === 'karte') fokus.current = nr;
  });

  const punkte = useMemo(() => (sd ? jeSchule(sd, (z) => staende[z.stand] || z === schulzeitung) : null), [sd, staende, schulzeitung]);
  const bild = useMemo(() => {
    if (schulen && sd && punkte) return schulbild(sd, punkte, schulzeitung?.punkt ?? null);
    if (schulen || !zd || !bel) return { flaechen: [], gebiete: [], namen: { type: 'FeatureCollection' as const, features: [] }, punkte: null, ort: null, punkt: null };
    return zeitungsbild(zd, bel, faerbung, dunkel, { ...(zeitung >= 0 ? { zeitung, ausgabe } : {}), ...(gruppe ? { gruppe: gruppe.id } : {}), ...(ortI >= 0 ? { ort: ortI } : {}) });
  }, [schulen, sd, punkte, schulzeitung, zd, bel, zeitung, ausgabe, faerbung, dunkel, gruppe, ortI]);

  const ziel = useMemo((): Ziel | null => {
    const um = (is: number[], maxZoom?: number): Ziel | null => {
      if (!od || !is.length) return null;
      const lon = is.map((i) => od.lon[i]!), lat = is.map((i) => od.lat[i]!);
      return { bbox: [Math.min(...lon) - 0.08, Math.min(...lat) - 0.05, Math.max(...lon) + 0.08, Math.max(...lat) + 0.05], ...(maxZoom ? { maxZoom } : {}) };
    };
    const gebiet = (auswahl: (z: Zeitungsdaten['zeitungen'][number]) => boolean) => zd!.zeitungen.filter(auswahl).flatMap((z) => z.ausgaben.flatMap((a) => (a.kern.length ? a.kern : a.teile.map((t) => t[0]))));
    if (schulzeitung && sd) { const p = sd.punkte[schulzeitung.punkt]!; return { bbox: [p.lon - 0.01, p.lat - 0.01, p.lon + 0.01, p.lat + 0.01], maxZoom: 12.5 }; }
    if (zeitung >= 0) { const z = zd!.zeitungen[zeitung]!; return um(gebiet((x) => x === z || x.gehoertZu === z.id)) ?? { bbox: DEUTSCHLAND }; }
    if (gruppe) return um(gebiet((z) => z.gruppe === gruppe.id));
    if (ortI >= 0) return um([ortI], 9.5);
    // The search on the map of the schools leads to a place: ?ort=hannover
    const gesuchterOrt = schulen && route.seite === 'karte' && od ? od.slug.indexOf(new URLSearchParams(abfrage).get('ort') ?? '') : -1;
    return gesuchterOrt >= 0 ? um([gesuchterOrt], 11.5) : null;
    // Only a new selection moves the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nr, od, zd, sd]);

  const klick = useCallback((t: Treffer | null) => {
    if (!t) { if (tafel) gehe(wurzel); return; }
    if (t.art === 'ort') { if (od) gehe(`/ort/${od.slug[t.i]}`); return; }
    const erste = punkte?.get(t.punkt)?.[0];
    if (erste) gehe(`/schuelerzeitungen/${erste.id}`);
  }, [tafel, wurzel, od, punkte]);
  const zeigen = useCallback((t: Treffer | null, x: number, y: number) => setHinweis(t ? { t, x, y } : null), []);

  const wechsleFarbschema = () => {
    setDunkel(!dunkel);
    try { localStorage.setItem('farbschema', dunkel ? 'hell' : 'dunkel'); } catch { /* private mode */ }
  };

  const rand = breit ? { top: 40, bottom: 40, left: tafel ? 440 : 40, right: 40 } : { top: 16, bottom: tafel ? innerHeight * 0.5 : 150, left: 16, right: 16 };
  const anzahl = useMemo(() => {
    const n: Record<Stand, number> = { aktiv: 0, ruhend: 0, historisch: 0 };
    sd?.zeitungen.forEach((z) => { n[z.stand]++; });
    return n;
  }, [sd]);
  const nichtGeladen = (noetig && (oFehler || (schulen ? sFehler : zFehler))) || (!seite && kFehler === 'laden');
  const hinweisKarte = hinweis && breit && !seite ? inhaltVon(hinweis.t, zd, od, sd, bel, punkte) : null;

  return (
    <>
      <header>
        <Verweis href="/" className="heim" aria-label="Zeitungskarte, Startseite"><Logo /></Verweis>
        <Suchfeld
          zeitungen={schulen ? null : zd} orte={od} schulen={schulen ? sd : null} platzhalter={schulen ? 'Schule, Ort oder Zeitung' : 'Ort, PLZ oder Zeitung'} onBenutzt={() => setGesucht(true)}
          {...(schulen && od ? { onOrt: (i: number) => gehe(`/schuelerzeitungen?ort=${od.slug[i]}`) } : {})}
        />
        <nav aria-label="Karten" className="umschalter">
          <Verweis href="/" aria-current={!schulen ? 'page' : undefined}>Tageszeitungen</Verweis>
          <Verweis href="/schuelerzeitungen" aria-current={schulen ? 'page' : undefined}>Schülerzeitungen</Verweis>
        </nav>
        <div className="werkzeuge">
          {route.seite === 'liste'
            ? <Verweis href={wurzel} aria-label="Karte" title="Karte"><Icon name="karte" /></Verweis>
            : <Verweis href={schulen ? '/schuelerzeitungen/liste' : '/liste'} aria-label="Liste" title="Liste"><Icon name="liste" /></Verweis>}
          <Verweis href="/info" aria-label="Info" title="Info" aria-current={route.seite === 'info' ? 'page' : undefined}><Icon name="info" /></Verweis>
          <button onClick={wechsleFarbschema} aria-label={dunkel ? 'Helles Farbschema' : 'Dunkles Farbschema'} title={dunkel ? 'Hell' : 'Dunkel'}><Icon name={dunkel ? 'sonne' : 'mond'} /></button>
        </div>
      </header>
      <main>
        {mitKarte.current && (
          <div className="kartenteil" inert={seite} data-tafel={tafel || undefined}>
            <Auffang fehler={<Meldung neu>Die Karte ließ sich nicht laden. Prüfe die Verbindung.</Meldung>}>
              <Suspense fallback={null}>
                <Karte bild={bild} dunkel={dunkel} modus={schulen ? 'schule' : 'ort'} ziel={ziel} rand={rand} onKlick={klick} onZeigen={zeigen} onFehler={setKFehler} steuerung={steuerung} />
              </Suspense>
            </Auffang>
            {hinweisKarte && <Hinweis x={hinweis!.x} y={hinweis!.y} {...hinweisKarte} />}
            {kFehler === 'webgl' && !tafel && <Meldung>Dein Browser kann die Karte nicht zeichnen, weil WebGL 2 fehlt oder abgeschaltet ist. Alle Einträge stehen auch in der <Verweis href={schulen ? '/schuelerzeitungen/liste' : '/liste'}>Liste</Verweis>.</Meldung>}
            {kFehler !== 'webgl' && (
              <div className="zoom">
                <button onClick={() => steuerung.current?.zoom(1)} aria-label="Vergrößern"><Icon name="plus" /></button>
                <button onClick={() => steuerung.current?.zoom(-1)} aria-label="Verkleinern"><Icon name="minus" /></button>
              </div>
            )}
            {kFehler !== 'webgl' && !schulen && zeitung < 0 && !gruppe && (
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
            {kFehler !== 'webgl' && schulen && sd && (
              <fieldset className="legende">
                <legend className="sr">Angezeigte Zeitungen</legend>
                {STAENDE.map((k) => {
                  const farbe = STAND_FARBE[k][dunkel ? 'dunkel' : 'hell'];
                  return <label key={k}><input type="checkbox" checked={staende[k]} onChange={(e) => setStaende({ ...staende, [k]: e.target.checked })} /><i className="punkt" style={k === 'historisch' ? { border: `2px solid ${farbe}` } : { background: farbe }} />{STAND_TEXT[k]} <span>{zahl(anzahl[k])}</span></label>;
                })}
              </fieldset>
            )}
          </div>
        )}
        {tafel && (
          <aside className="tafel" key={pfad}>
            <Verweis href={wurzel} className="zu" aria-label="Schließen"><Icon name="zu" /></Verweis>
            {fehlt && <article><h1>Nicht gefunden</h1><p>Diese Seite gibt es nicht. Vielleicht hat sich der Name geändert, die Suche hilft weiter.</p></article>}
            {ortI >= 0 && zd && od && bel && <OrtTafel i={ortI} d={zd} o={od} bel={bel} />}
            {zeitung >= 0 && zd && od && <ZeitungTafel z={zd.zeitungen[zeitung]!} d={zd} o={od} onAusgabe={setAusgabe} />}
            {gruppe && zd && <GruppeTafel g={gruppe} d={zd} />}
            {schulzeitung && sd && <SchulTafel punkt={schulzeitung.punkt} id={schulzeitung.id} d={sd} />}
          </aside>
        )}
        {seite && (
          <Seite key={pfad}>
            {route.seite === 'liste' && (schulen ? sd && <SchulListe d={sd} /> : zd && od && <ZeitungsListe d={zd} o={od} />)}
            {(route.seite === 'info' || route.seite === 'impressum' || route.seite === 'datenschutz') && <Info seite={route.seite} />}
            {route.seite === 'unbekannt' && <article className="text"><h1>Nicht gefunden</h1><p>Diese Seite gibt es nicht. Zur <Verweis href={wurzel}>Karte</Verweis> oder zur <Verweis href={schulen ? '/schuelerzeitungen/liste' : '/liste'}>Liste</Verweis>.</p></article>}
          </Seite>
        )}
        {nichtGeladen && <Meldung neu>Die Daten ließen sich nicht laden. Prüfe die Verbindung.</Meldung>}
      </main>
    </>
  );
}

const Meldung = ({ children, neu = false }: { children: React.ReactNode; neu?: boolean }) => (
  <p className="meldung" role="alert">{children}{neu && <> <button onClick={() => location.reload()}>Neu laden</button></>}</p>
);

class Auffang extends Component<{ fehler: React.ReactNode; children: React.ReactNode }, { kaputt: boolean }> {
  override state = { kaputt: false };
  static getDerivedStateFromError = () => ({ kaputt: true });
  override render() { return this.state.kaputt ? this.props.fehler : this.props.children; }
}

// Lists and texts over the map. Remembers how far it was scrolled.
function Seite({ children }: { children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const uhr = useRef(0);
  const da = !!children && (!Array.isArray(children) || children.some(Boolean));
  useLayoutEffect(() => { if (da) el.current!.scrollTop = gemerkt().oben ?? 0; }, [da]);
  const halteFest = () => merke({ oben: el.current!.scrollTop });
  useEffect(() => {
    vorWechsel(halteFest);
    return () => { vorWechsel(null); clearTimeout(uhr.current); };
  }, []);
  return <div className="seite" ref={el} onScroll={() => { clearTimeout(uhr.current); uhr.current = window.setTimeout(halteFest, 120); }}>{children}</div>;
}

function inhaltVon(t: Treffer, zd: Zeitungsdaten | null, od: Ortsdaten | null, sd: Schuldaten | null, bel: ReturnType<typeof belege> | null, punkte: ReturnType<typeof jeSchule> | null) {
  if (t.art === 'ort') {
    if (!zd || !od || !bel) return null;
    const namen = lokaleZeitungen(bel[t.i]!, zd).map((z) => zd.zeitungen[z]!.name);
    return { kopf: od.name[t.i]!, zeilen: namen.length ? namen : ['keine Lokalzeitung belegt'] };
  }
  const l = punkte?.get(t.punkt);
  return sd && l ? { kopf: sd.punkte[t.punkt]!.schule, zeilen: [...l.slice(0, 4).map((z) => z.name ?? OHNE_NAMEN), ...(l.length > 4 ? [`und ${l.length - 4} weitere`] : [])] } : null;
}

// Stands next to the pointer and flips to the other side at the edge of the map.
function Hinweis({ x, y, kopf, zeilen }: { x: number; y: number; kopf: string; zeilen: string[] }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const k = el.current!, f = k.offsetParent!;
    const links = x + 14 + k.offsetWidth > f.clientWidth - 8, oben = y + 14 + k.offsetHeight > f.clientHeight - 8;
    k.style.transform = `translate(${links ? x - 14 - k.offsetWidth : x + 14}px, ${oben ? y - 14 - k.offsetHeight : y + 14}px)`;
  });
  return <div ref={el} className="hinweis-karte"><b>{kopf}</b>{zeilen.map((z, i) => <span key={i}>{z}</span>)}</div>;
}
