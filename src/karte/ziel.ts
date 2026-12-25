// What the map component and the rest of the app share, without loading the map library.
export const DEUTSCHLAND: [number, number, number, number] = [5.87, 47.27, 15.04, 55.06];

export type Treffer = { art: 'ort'; i: number } | { art: 'schule'; punkt: number };
export type Ziel = { bbox: [number, number, number, number]; maxZoom?: number };
export type Rand = { top: number; bottom: number; left: number; right: number };
export type Kartensteuerung = { zoom: (d: number) => void };
