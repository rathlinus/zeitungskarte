import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { STAND_FARBE, THEMA } from './farben';

// Municipalities that share a fill. `muster` holds the colours of all papers for the stripes.
export type Flaeche = { gemeinden: number[]; farbe: string; muster?: string[] };

export type Kartenbild = {
  flaechen: Flaeche[];
  // Groups of municipalities; a border is drawn wherever two neighbours belong to different groups.
  gebiete: number[][];
  // Local editions inside an area, separated by a thin line.
  ausgaben?: number[][];
  namen: FeatureCollection<Point>;
  punkte: FeatureCollection<Point> | null;
  // Municipality that is open in the panel.
  ort: number | null;
  punkt: string | null;
};

const HOF = 1.4;
const FETT = ['Nunito Sans ExtraBold'];
const HALBFETT = ['Nunito Sans SemiBold'];
const NORMAL = ['Nunito Sans Regular'];
const name: ExpressionSpecification = ['coalesce', ['get', 'name:de'], ['get', 'name']];

export const musterId = (farben: string[]) => 'm' + farben.join('');

// Municipality tiles carry their index as feature ID; the very first one (0) has none.
const NR: ExpressionSpecification = ['to-number', ['id'], 0];

const match = (feld: 'i' | 'l' | 'r', gruppen: { gemeinden: number[]; wert: string | number }[], sonst: string | number): ExpressionSpecification => {
  const arme = gruppen.filter((g) => g.gemeinden.length).flatMap((g) => [g.gemeinden, g.wert]);
  return arme.length ? (['match', feld === 'i' ? NR : ['get', feld], ...arme, sonst] as unknown as ExpressionSpecification) : (['literal', sonst] as unknown as ExpressionSpecification);
};

export function stil(b: Kartenbild, dunkel: boolean, wurzel: string): StyleSpecification {
  const t = dunkel ? THEMA.dunkel : THEMA.hell;
  const mitMuster = b.flaechen.filter((f) => f.muster && f.muster.length > 1);
  const schulen = b.punkte !== null;
  const klasse = (feld: 'l' | 'r', gruppen = b.gebiete) => match(feld, gruppen.map((gemeinden, i) => ({ gemeinden, wert: i + 1 })), 0);
  const linie = (id: string, e: number, minzoom: number, breite: ExpressionSpecification | number, deckkraft: number): LayerSpecification => ({
    id, type: 'line', source: 'gebiete', 'source-layer': 'grenzen', minzoom, filter: ['==', ['get', 'e'], e],
    paint: { 'line-color': t.linie, 'line-width': breite, 'line-opacity': deckkraft }, layout: { 'line-join': 'round' },
  });
  const strasse = (id: string, kinds: string[], minzoom: number, breite: ExpressionSpecification, deckkraft: number): LayerSpecification => ({
    id, type: 'line', source: 'basis', 'source-layer': 'roads', minzoom, filter: ['in', ['get', 'kind'], ['literal', kinds]],
    paint: { 'line-color': schulen ? t.strassenrand : t.strasse, 'line-width': breite, 'line-opacity': deckkraft }, layout: { 'line-cap': 'round', 'line-join': 'round' },
  });
  const orte = (id: string, filter: FilterSpecification, minzoom: number, maxzoom: number, groesse: ExpressionSpecification | number, schrift: string[]): LayerSpecification => ({
    id, type: 'symbol', source: 'basis', 'source-layer': 'places', minzoom, maxzoom, filter,
    layout: { 'text-field': name, 'text-font': schrift, 'text-size': groesse, 'text-max-width': 7, 'text-padding': 4, 'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'population'], 0]] },
    paint: { 'text-color': t.schriftLeise, 'text-halo-color': t.hof, 'text-halo-width': HOF, 'text-opacity': 0.95 },
  });

  const layers: LayerSpecification[] = [
    { id: 'grund', type: 'background', paint: { 'background-color': t.wasser } },
    { id: 'land', type: 'fill', source: 'basis', 'source-layer': 'earth', paint: { 'fill-color': t.grund } },
    { id: 'gem-grund', type: 'fill', source: 'gebiete', 'source-layer': 'gem', paint: { 'fill-color': t.leer, 'fill-antialias': false } },
    { id: 'gruen', type: 'fill', source: 'basis', 'source-layer': 'landuse', minzoom: 8, filter: ['in', ['get', 'kind'], ['literal', ['forest', 'wood', 'park', 'nature_reserve', 'national_park']]], paint: { 'fill-color': t.gruen, 'fill-opacity': schulen ? 1 : 0 } },
    { id: 'gem', type: 'fill', source: 'gebiete', 'source-layer': 'gem', paint: { 'fill-color': match('i', b.flaechen.map((f) => ({ gemeinden: f.gemeinden, wert: f.farbe })), 'rgba(0,0,0,0)'), 'fill-antialias': false } },
  ];
  if (mitMuster.length) {
    layers.push({
      id: 'gem-muster', type: 'fill', source: 'gebiete', 'source-layer': 'gem', minzoom: 7,
      filter: ['in', NR, ['literal', mitMuster.flatMap((f) => f.gemeinden)]],
      paint: { 'fill-pattern': match('i', mitMuster.map((f) => ({ gemeinden: f.gemeinden, wert: musterId(f.muster!) })), ''), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 7.6, 1], 'fill-antialias': false },
    });
  }
  layers.push(
    { id: 'wasser', type: 'fill', source: 'basis', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': t.wasser } },
    { id: 'fluss', type: 'line', source: 'basis', 'source-layer': 'water', minzoom: 7, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'river']], paint: { 'line-color': t.wasser, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 7, 0.8, 12, 3] } },
    strasse('strasse-klein', ['minor_road', 'other'], 12, ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.6, 16, 7], 0.85),
    strasse('strasse-gross', ['major_road'], 8.5, ['interpolate', ['exponential', 1.6], ['zoom'], 8.5, 0.5, 12, 2, 16, 11], 0.8),
    strasse('autobahn', ['highway'], 6.5, ['interpolate', ['exponential', 1.6], ['zoom'], 6.5, 0.6, 12, 3.2, 16, 15], 0.95),
    { id: 'bahn', type: 'line', source: 'basis', 'source-layer': 'roads', minzoom: 11, filter: ['==', ['get', 'kind'], 'rail'], paint: { 'line-color': t.bahn, 'line-width': 1, 'line-opacity': 0.7 } },
    linie('grenze-gemeinde', 3, 8, ['interpolate', ['linear'], ['zoom'], 8, 0.25, 12, 0.7], dunkel ? 0.3 : 0.22),
    linie('grenze-kreis', 2, 6.2, ['interpolate', ['linear'], ['zoom'], 6.2, 0.3, 12, 1.2], dunkel ? 0.42 : 0.35),
    linie('grenze-land', 1, 4, ['interpolate', ['linear'], ['zoom'], 4, 0.6, 12, 2], dunkel ? 0.6 : 0.5),
  );
  if (b.ausgaben?.length) {
    layers.push({
      id: 'ausgabe', type: 'line', source: 'gebiete', 'source-layer': 'grenzen', minzoom: 6.5, filter: ['!=', klasse('l', b.ausgaben), klasse('r', b.ausgaben)] as FilterSpecification,
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': t.linie, 'line-width': ['interpolate', ['linear'], ['zoom'], 6.5, 0.3, 9, 0.9, 12, 1.4], 'line-opacity': 0.55 },
    });
  }
  if (b.gebiete.length) {
    layers.push({
      id: 'gebiet', type: 'line', source: 'gebiete', 'source-layer': 'grenzen', filter: ['!=', klasse('l'), klasse('r')] as FilterSpecification,
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': t.linie, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 8, 1.3, 12, 2.6], 'line-opacity': 0.85 },
    });
  }
  if (b.ort !== null) {
    layers.push({
      id: 'ort', type: 'line', source: 'gebiete', 'source-layer': 'grenzen', filter: ['!=', ['==', ['get', 'l'], b.ort], ['==', ['get', 'r'], b.ort]],
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': t.linie, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2, 12, 4.5] },
    });
  }
  layers.push(
    orte('orte-klein', ['all', ['==', ['get', 'kind'], 'locality'], ['<', ['coalesce', ['get', 'population_rank'], 0], 8]], 9.5, 24, ['interpolate', ['linear'], ['zoom'], 9.5, 10, 14, 14], NORMAL),
    orte('orte-mittel', ['all', ['==', ['get', 'kind'], 'locality'], ['>=', ['coalesce', ['get', 'population_rank'], 0], 8], ['<', ['coalesce', ['get', 'population_rank'], 0], 11]], 7.6, 24, ['interpolate', ['linear'], ['zoom'], 7.6, 10.5, 14, 17], NORMAL),
    orte('orte-gross', ['all', ['==', ['get', 'kind'], 'locality'], ['>=', ['coalesce', ['get', 'population_rank'], 0], 11]], schulen ? 5 : 6.4, 24, ['interpolate', ['linear'], ['zoom'], 5, 11, 12, 20], HALBFETT),
  );
  if (b.namen.features.length) {
    const namensschild = (id: string, lokal: boolean, minzoom: number): LayerSpecification => ({
      id, type: 'symbol', source: 'namen', minzoom, filter: ['==', ['get', 'lokal'], lokal],
      layout: { 'text-field': ['get', 't'], 'text-font': lokal ? HALBFETT : FETT, 'text-size': ['interpolate', ['linear'], ['zoom'], 5, ['*', 0.62, ['get', 'g']], 9, ['*', lokal ? 1.05 : 1.25, ['get', 'g']]], 'text-max-width': 6, 'text-line-height': 1.05, 'text-padding': 3, 'symbol-sort-key': ['get', 'r'],
        // A name whose place is taken moves a little up or down instead of disappearing.
        'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': 0.35 },
      paint: { 'text-color': t.schrift, 'text-halo-color': t.hof, 'text-halo-width': HOF },
    });
    layers.push(namensschild('ausgabennamen', true, b.ausgaben ? 8.2 : 5), namensschild('zeitungsnamen', false, 4));
  }
  if (schulen) {
    const farbe = ['match', ['get', 's'], 'aktiv', STAND_FARBE.aktiv[dunkel ? 'dunkel' : 'hell'], 'ruhend', STAND_FARBE.ruhend[dunkel ? 'dunkel' : 'hell'], STAND_FARBE.historisch[dunkel ? 'dunkel' : 'hell']] as ExpressionSpecification;
    const hohl = ['==', ['get', 's'], 'historisch'] as ExpressionSpecification;
    const ordnung = ['match', ['get', 's'], 'aktiv', 3, 'ruhend', 2, 1] as ExpressionSpecification;
    layers.push(
      { id: 'schulen', type: 'circle', source: 'schulen', layout: { 'circle-sort-key': ordnung },
        paint: { 'circle-radius': ['interpolate', ['exponential', 1.4], ['zoom'], 5, 1.9, 8, 3.6, 12, 7, 16, 11], 'circle-color': ['case', hohl, dunkel ? '#1a1b1e' : '#ffffff', farbe], 'circle-stroke-color': ['case', hohl, farbe, dunkel ? '#131416' : '#ffffff'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', hohl, 0.8, 0.4], 10, ['case', hohl, 1.6, 1.2]] } },
      { id: 'schulen-namen', type: 'symbol', source: 'schulen', minzoom: 9.5, layout: { 'text-field': ['get', 't'], 'text-font': HALBFETT, 'text-size': ['interpolate', ['linear'], ['zoom'], 9.5, 11, 14, 14], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.8, 'text-justify': 'auto', 'text-max-width': 9, 'symbol-sort-key': ['-', 0, ordnung] }, paint: { 'text-color': t.schrift, 'text-halo-color': t.hof, 'text-halo-width': HOF } },
      { id: 'schule-gewaehlt', type: 'circle', source: 'schulen', filter: ['==', ['get', 'p'], b.punkt ?? ''], paint: { 'circle-radius': ['interpolate', ['exponential', 1.4], ['zoom'], 5, 6, 12, 11, 16, 16], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': t.linie, 'circle-stroke-width': 2.5 } },
    );
  }
  return {
    version: 8,
    glyphs: `${wurzel}/karte/schrift/{fontstack}/{range}.pbf`,
    sources: {
      basis: { type: 'vector', url: `pmtiles://${wurzel}/karte/basis.pmtiles`, attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>' },
      gebiete: { type: 'vector', url: `pmtiles://${wurzel}/karte/gebiete.pmtiles`, attribution: '© GeoBasis-DE / <a href="https://www.bkg.bund.de">BKG</a> 2026' },
      ...(b.namen.features.length ? { namen: { type: 'geojson', data: b.namen } } : {}),
      ...(b.punkte ? { schulen: { type: 'geojson', data: b.punkte } } : {}),
    },
    layers,
  };
}
