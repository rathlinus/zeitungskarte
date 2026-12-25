import { useEffect, useRef, useState } from 'react';
import { addProtocol, AttributionControl, Map as Kartenflaeche, setWorkerUrl } from 'maplibre-gl';
import type { LngLatBoundsLike, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Protocol } from 'pmtiles';
import { stil, type Kartenbild } from './stil';
import { DEUTSCHLAND, type Kartensteuerung, type Rand, type Treffer, type Ziel } from './ziel';

setWorkerUrl(workerUrl);

// Waits, but not longer than until the connection is back or the answer is no longer needed.
const pause = (ms: number, signal: AbortSignal) => new Promise<void>((weiter) => {
  const fertig = () => { clearTimeout(uhr); removeEventListener('online', fertig); signal.removeEventListener('abort', fertig); weiter(); };
  const uhr = setTimeout(fertig, ms);
  addEventListener('online', fertig);
  signal.addEventListener('abort', fertig);
});

// A failed request is repeated for as long as the map needs it, so the map completes itself. The first
// failure stays quiet; `gestoert` holds the ones that keep failing.
const kacheln = new Protocol();
const gestoert = new Set<string>();
let melde: (fehler: boolean) => void = () => {};
addProtocol('pmtiles', async (frage, abbruch) => {
  try {
    for (let ms = 1000; ; ms = Math.min(2 * ms, 30000)) {
      try { return await kacheln.tile(frage, abbruch); } catch (e) {
        abbruch.signal.throwIfAborted();
        if (ms > 1000) { gestoert.add(frage.url); melde(true); }
        console.warn(frage.url, e);
        // Forget the file, the library would keep the failed answer.
        for (const datei of [...kacheln.tiles.keys()]) if (frage.url.includes(datei)) kacheln.tiles.delete(datei);
        await pause(ms, abbruch.signal);
        abbruch.signal.throwIfAborted();
      }
    }
  } finally {
    if (gestoert.delete(frage.url) && !gestoert.size) melde(false);
  }
});

type Props = {
  bild: Kartenbild;
  dunkel: boolean;
  // What a click can hit.
  modus: Treffer['art'];
  ziel: Ziel | null;
  rand: Rand;
  onKlick: (t: Treffer | null) => void;
  onZeigen: (t: Treffer | null, x: number, y: number) => void;
  onFehler: (f: 'webgl' | 'laden' | null) => void;
  steuerung: { current: Kartensteuerung | null };
};

const W = 13;
// Diagonal stripes, one band per paper, tileable.
const streifen = (farben: string[]) => {
  const n = farben.length * W * 2;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  const d = x.createImageData(n, n);
  const rgb = farben.map((f) => [1, 3, 5].map((p) => parseInt(f.slice(p, p + 2), 16)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const f = rgb[Math.floor(((i + j) % n) / (W * 2))]!;
    d.data.set([f[0]!, f[1]!, f[2]!, 255], (j * n + i) * 4);
  }
  return d;
};

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Karte(props: Props) {
  const { bild, dunkel, ziel, rand } = props;
  const el = useRef<HTMLDivElement>(null);
  const [karte, setKarte] = useState<Kartenflaeche | null>(null);
  const ruf = useRef(props);
  ruf.current = props;

  useEffect(() => {
    let m: Kartenflaeche;
    try {
      m = new Kartenflaeche({
        container: el.current!,
        style: stil(bild, dunkel, location.origin),
        bounds: (ziel?.bbox ?? DEUTSCHLAND) as LngLatBoundsLike,
        fitBoundsOptions: { padding: rand, ...(ziel?.maxZoom ? { maxZoom: ziel.maxZoom } : {}) },
        minZoom: 4,
        maxZoom: 17,
        maxBounds: [[-4.5, 43], [25.5, 59]],
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
        locale: { 'Map.Title': 'Karte', 'AttributionControl.ToggleAttribution': 'Quellen der Karte' },
        fadeDuration: 120,
      });
    } catch {
      // Browsers without WebGL 2.
      ruf.current.onFehler('webgl');
      return;
    }
    (window as unknown as { karte: unknown }).karte = m;
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    // The first style must be in place before it can be changed in parts.
    m.once('style.load', () => setKarte(m));
    m.setMissingStyleImageResolver((id) => {
      const farben = id.match(/#[0-9a-f]{6}/g);
      if (id.startsWith('m#') && farben) m.addImage(id, streifen(farben), { pixelRatio: 2 });
    });
    melde = (fehler) => ruf.current.onFehler(fehler ? 'laden' : null);
    // undefined: the map is not ready to say what lies there.
    const treffer = (e: MapMouseEvent): Treffer | null | undefined => {
      const schulen = ruf.current.modus === 'schule';
      if (!m.getLayer(schulen ? 'schulen' : 'gem-grund')) return undefined;
      if (schulen) {
        const r = 7;
        const f = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['schulen'] });
        if (!f.length) return null;
        const naechster = f.map((z) => {
          const p = m.project((z.geometry as GeoJSON.Point).coordinates as [number, number]);
          return { z, d: Math.hypot(p.x - e.point.x, p.y - e.point.y) };
        }).sort((a, b) => a.d - b.d)[0]!;
        return { art: 'schule', punkt: Number(naechster.z.properties.n) };
      }
      const f = m.queryRenderedFeatures(e.point, { layers: ['gem-grund'] })[0];
      return f && !f.properties.u ? { art: 'ort', i: Number(f.id ?? 0) } : null;
    };
    m.on('click', (e) => { const t = treffer(e); if (t !== undefined) ruf.current.onKlick(t); });
    let bild_ = 0;
    m.on('mousemove', (e) => {
      cancelAnimationFrame(bild_);
      bild_ = requestAnimationFrame(() => {
        const t = (!m.isMoving() && treffer(e)) || null;
        m.getCanvas().style.cursor = t ? 'pointer' : '';
        ruf.current.onZeigen(t, e.point.x, e.point.y);
      });
    });
    m.on('mouseout', () => { cancelAnimationFrame(bild_); ruf.current.onZeigen(null, 0, 0); });
    m.on('movestart', () => ruf.current.onZeigen(null, 0, 0));
    props.steuerung.current = { zoom: (d) => m.easeTo({ zoom: m.getZoom() + d, duration: ruhig() ? 0 : 220 }) };
    return () => { melde = () => {}; cancelAnimationFrame(bild_); m.remove(); setKarte(null); ruf.current.steuerung.current = null; };
    // The map is created once; later changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steht = useRef({ bild, dunkel });
  useEffect(() => {
    if (!karte || (steht.current.bild === bild && steht.current.dunkel === dunkel)) return;
    steht.current = { bild, dunkel };
    karte.setStyle(stil(bild, dunkel, location.origin), { diff: true });
  }, [karte, bild, dunkel]);

  const gezeigt = useRef(ziel);
  useEffect(() => {
    if (!karte || !ziel || gezeigt.current === ziel) return;
    gezeigt.current = ziel;
    karte.fitBounds(ziel.bbox as LngLatBoundsLike, { padding: ruf.current.rand, maxZoom: ziel.maxZoom ?? 11.5, duration: ruhig() ? 0 : 700 });
  }, [karte, ziel]);

  return <div ref={el} className="karte" />;
}
