import { useEffect, useRef } from 'react';
import { addProtocol, AttributionControl, Map as Kartenflaeche, setWorkerUrl } from 'maplibre-gl';
import type { LngLatBoundsLike, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Protocol } from 'pmtiles';
import { stil, type Kartenbild } from './stil';

setWorkerUrl(workerUrl);
addProtocol('pmtiles', new Protocol().tile);

export const DEUTSCHLAND: [number, number, number, number] = [5.87, 47.27, 15.04, 55.06];

export type Treffer = { art: 'ort'; i: number } | { art: 'schule'; punkt: number };
export type Ziel = { bbox: [number, number, number, number]; maxZoom?: number };
export type Rand = { top: number; bottom: number; left: number; right: number };
export type Kartensteuerung = { zoom: (d: number) => void; standort: (lon: number, lat: number) => void };

type Props = {
  bild: Kartenbild;
  dunkel: boolean;
  ziel: Ziel | null;
  rand: Rand;
  onKlick: (t: Treffer | null) => void;
  onZeigen: (t: Treffer | null, x: number, y: number) => void;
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

export function Karte({ bild, dunkel, ziel, rand, onKlick, onZeigen, steuerung }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const karte = useRef<Kartenflaeche | null>(null);
  const ruf = useRef({ onKlick, onZeigen, rand });
  ruf.current = { onKlick, onZeigen, rand };

  useEffect(() => {
    const m = new Kartenflaeche({
      container: el.current!,
      style: stil(bild, dunkel, location.origin),
      bounds: (ziel?.bbox ?? DEUTSCHLAND) as LngLatBoundsLike,
      fitBoundsOptions: { padding: rand, ...(ziel?.maxZoom ? { maxZoom: ziel.maxZoom } : {}) },
      minZoom: 4,
      maxZoom: 17,
      maxBounds: [[-3, 43.5], [24, 58.5]],
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
      fadeDuration: 120,
    });
    karte.current = m;
    (window as unknown as { karte: unknown }).karte = m;
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    m.once('style.load', () => {
      bereit.current = true;
      if (soll.current.bild !== bild || soll.current.dunkel !== dunkel) m.setStyle(stil(soll.current.bild, soll.current.dunkel, location.origin), { diff: true });
    });
    m.setMissingStyleImageResolver((id) => {
      const farben = id.match(/#[0-9a-f]{6}/g);
      if (id.startsWith('m#') && farben) m.addImage(id, streifen(farben), { pixelRatio: 2 });
    });
    const treffer = (e: MapMouseEvent): Treffer | null => {
      if (m.getLayer('schulen')) {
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
    m.on('click', (e) => ruf.current.onKlick(treffer(e)));
    let bild_ = 0;
    m.on('mousemove', (e) => {
      cancelAnimationFrame(bild_);
      bild_ = requestAnimationFrame(() => {
        if (!m.isStyleLoaded() && !m.getLayer('gem-grund')) return;
        const t = m.isMoving() ? null : treffer(e);
        m.getCanvas().style.cursor = t ? 'pointer' : '';
        ruf.current.onZeigen(t, e.point.x, e.point.y);
      });
    });
    m.on('mouseout', () => { cancelAnimationFrame(bild_); ruf.current.onZeigen(null, 0, 0); });
    m.on('movestart', () => ruf.current.onZeigen(null, 0, 0));
    steuerung.current = {
      zoom: (d) => m.easeTo({ zoom: m.getZoom() + d, duration: ruhig() ? 0 : 220 }),
      standort: (lon, lat) => m.easeTo({ center: [lon, lat], zoom: Math.max(m.getZoom(), 11), padding: ruf.current.rand, duration: ruhig() ? 0 : 700 }),
    };
    return () => { m.remove(); karte.current = null; bereit.current = false; steuerung.current = null; };
    // The map is created once; later changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const soll = useRef({ bild, dunkel });
  const bereit = useRef(false);
  useEffect(() => {
    if (soll.current.bild === bild && soll.current.dunkel === dunkel) return;
    soll.current = { bild, dunkel };
    // The first style must be in place before it can be changed in parts.
    if (bereit.current) karte.current!.setStyle(stil(bild, dunkel, location.origin), { diff: true });
  }, [bild, dunkel]);

  const erstes = useRef(true);
  useEffect(() => {
    if (erstes.current) { erstes.current = false; return; }
    if (ziel) karte.current?.fitBounds(ziel.bbox as LngLatBoundsLike, { padding: ruf.current.rand, maxZoom: ziel.maxZoom ?? 11.5, duration: ruhig() ? 0 : 700 });
  }, [ziel]);

  return <div ref={el} className="karte" />;
}
