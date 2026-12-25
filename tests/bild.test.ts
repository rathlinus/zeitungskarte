import { describe, expect, it } from 'vitest';
import { amOrt, belege, lokaleTitel, lokaleZeitungen, schulbild } from '../src/karte/bild';
import type { Ausgabe, Ortsdaten, Schuldaten, Zeitung, Zeitungsdaten } from '../src/typen';

const orte: Ortsdaten = {
  name: ['A', 'B', 'C', 'Wald'], bez: ['', '', '', ''], kreis: [0, 0, 1, 1], ew: [1000, 5000, 2000, 0], lon: [0, 1, 2, 3], lat: [0, 0, 0, 0], plz: ['', '', '', ''], slug: ['a', 'b', 'c', 'wald'],
  kreise: [{ name: 'K0', bez: '', land: 'NI' }, { name: 'K1', bez: '', land: 'NI' }], wie: { 3: 2 },
};
const ausgabe = (x: Partial<Ausgabe>): Ausgabe => ({ id: 'g', name: 'Gesamt', kern: [], rand: [], teile: [], sicherheit: 'hoch', ...x });
const zeitung = (id: string, i: number, ausgaben: Ausgabe[], x: Partial<Zeitung> = {}): Zeitung => ({ id, name: id, art: 'hauptzeitung', verlag: '', gruppe: '', sitz: { ort: '', i }, erscheint: { tage: ['Mo'] }, ausgaben, mediadaten: [], quellen: [], farbe: 0, ...x });
const daten = (zeitungen: Zeitung[]): Zeitungsdaten => ({ stand: '', zeitungen, gruppen: [] });

describe('Belegung einer Gemeinde', () => {
  it('nennt die Zeitung aus dem eigenen Ort zuerst, dann die aus dem Kreis', () => {
    const d = daten([zeitung('fern', 2, [ausgabe({ kern: [0, 1, 2] })]), zeitung('kreis', 1, [ausgabe({ kern: [0, 1] })]), zeitung('ort', 0, [ausgabe({ kern: [0] })])]);
    expect(belege(d, orte)[0]!.map((b) => d.zeitungen[b.z]!.id)).toEqual(['ort', 'kreis', 'fern']);
  });
  it('zählt Boulevard und Randgebiete nicht als Lokalzeitung', () => {
    const d = daten([zeitung('bild', 0, [ausgabe({ kern: [0] })], { art: 'boulevard' }), zeitung('rand', 1, [ausgabe({ rand: [0] })]), zeitung('lokal', 0, [ausgabe({ kern: [0] })])]);
    expect(lokaleZeitungen(belege(d, orte)[0]!, d)).toEqual([2]);
  });
  it('zählt eine überregionale Zeitung mit eigenem Lokalteil dort als Lokalzeitung, nach der Zeitung vom Ort', () => {
    const sz = zeitung('sz', 0, [ausgabe({ id: 'stadt', kern: [0], auflage: { verkauft: 100 } })], { art: 'ueberregional', lokalteil: true, auflage: { verkauft: 9000, stand: '', quelle: '' } });
    const d = daten([sz, zeitung('merkur', 0, [ausgabe({ kern: [0] })], { auflage: { verkauft: 300, stand: '', quelle: '' } })]);
    expect(lokaleZeitungen(belege(d, orte)[0]!, d)).toEqual([1, 0]);
  });
  it('nimmt Teilgebiete nur, wenn keine Zeitung die ganze Gemeinde abdeckt', () => {
    const d = daten([zeitung('teil', 1, [ausgabe({ teile: [[0, 'Nord'], [2, 'Dorf']] })]), zeitung('ganz', 0, [ausgabe({ kern: [0] })])]);
    const b = belege(d, orte);
    expect(lokaleZeitungen(b[0]!, d)).toEqual([1]);
    expect(lokaleZeitungen(b[2]!, d)).toEqual([0]);
  });
  it('färbt unbewohnte Gebiete wie den Nachbarn', () => {
    const d = daten([zeitung('c', 2, [ausgabe({ kern: [2] })])]);
    expect(belege(d, orte)[3]).toEqual(belege(d, orte)[2]);
  });
});

describe('Punkte der Schülerzeitungen', () => {
  it('zeigt je Schule den besten Stand und den Namen dazu', () => {
    const z = (id: string, stand: 'aktiv' | 'historisch', punkt: number, name: string | null) => ({ id, name, schule: 's', ort: 'o', land: 'NI', art: '', stand, bis: null, von: null, medium: null, punkt });
    const d: Schuldaten = { stand: '', punkte: [{ lon: 9, lat: 52, schule: 's', ort: 'o', land: 'NI', art: '' }], zeitungen: [z('alt', 'historisch', 0, 'Alt'), z('neu', 'aktiv', 0, 'Neu')] };
    const f = schulbild(d, [0, 1], null).punkte!.features;
    expect(f).toHaveLength(1);
    expect(f[0]!.properties).toMatchObject({ s: 'aktiv', n: 0 });
  });
});

describe('Lokalausgaben und ihre Hauptzeitung', () => {
  const d = daten([
    zeitung('freie-presse', 1, [ausgabe({ kern: [0, 1, 2] })]),
    zeitung('chemnitzer', 1, [ausgabe({ kern: [1] })], { art: 'lokalausgabe', gehoertZu: 'freie-presse' }),
    zeitung('eigener-titel', 2, [ausgabe({ kern: [2] })], { art: 'kopfblatt', gehoertZu: 'freie-presse' }),
  ]);
  const b = belege(d, orte);
  it('zählt eine Lokalausgabe zur Hauptzeitung und nicht doppelt', () => {
    expect(lokaleTitel(b[1]!, d)).toEqual([1]);
    expect(lokaleZeitungen(b[1]!, d)).toEqual([0]);
  });
  it('zeigt ein Kopfblatt unter eigenem Namen statt der Hauptzeitung', () => {
    expect(lokaleZeitungen(b[2]!, d)).toEqual([2]);
  });
  it('nennt die Hauptzeitung, wo es keine Lokalausgabe gibt', () => {
    expect(lokaleZeitungen(b[0]!, d)).toEqual([0]);
  });
});

describe('Zeitungen mit Stadtteilausgaben und Schwestertiteln', () => {
  const d = daten([
    zeitung('schwester', 0, [ausgabe({ kern: [0] })], { art: 'kopfblatt', gehoertZu: 'stadtzeitung' }),
    zeitung('bezirksblatt', 0, [ausgabe({ teile: [[0, 'Süden']], kern: [1] })], { art: 'kopfblatt', gehoertZu: 'andere' }),
    zeitung('stadtzeitung', 0, [ausgabe({ id: 'nord', teile: [[0, 'Norden']] }), ausgabe({ id: 'sued', teile: [[0, 'Süden']] })]),
  ]);
  const { ganz, teil } = amOrt(belege(d, orte)[0]!, d);
  it('behandelt mehrere Stadtteilausgaben wie die ganze Stadt und nennt die Hauptzeitung zuerst', () => {
    expect(ganz.map((v) => d.zeitungen[v.z]!.id)).toEqual(['stadtzeitung', 'schwester']);
    expect(ganz[0]!.ausgaben).toHaveLength(2);
  });
  it('führt eine Zeitung für einen einzelnen Stadtteil getrennt auf', () => {
    expect(teil.map((v) => [d.zeitungen[v.z]!.id, v.ausgaben[0]!.teil])).toEqual([['bezirksblatt', 'Süden']]);
  });
});
