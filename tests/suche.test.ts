import { describe, expect, it } from 'vitest';
import { falte, index, suche } from '../src/suche';
import type { Ortsdaten, Schuldaten } from '../src/typen';

const orte: Ortsdaten = {
  name: ['Mühlhausen', 'Mülheim an der Ruhr', 'Alfeld (Leine)', 'Alfeld', 'Forst', 'Alfelder Berg'], bez: ['Stadt', 'Stadt', 'Stadt', 'Gemeinde', 'Gemeindefreies Gebiet', 'Stadt'], kreis: [0, 1, 2, 3, 3, 3], ew: [36000, 170000, 18000, 1100, 0, 900000],
  lon: [0, 0, 0, 0, 0, 0], lat: [0, 0, 0, 0, 0, 0], plz: ['99974', '45468 45470', '31061', '91236', '', '12345'], slug: ['muehlhausen', 'muelheim', 'alfeld-leine', 'alfeld', 'forst', 'alfelder-berg'],
  kreise: [{ name: 'Unstrut-Hainich-Kreis', bez: '', land: 'TH' }, { name: 'Mülheim an der Ruhr', bez: '', land: 'NW' }, { name: 'Hildesheim', bez: '', land: 'NI' }, { name: 'Nürnberger Land', bez: '', land: 'BY' }], wie: {},
};
const l = index(null, orte, null);
const pfade = (q: string) => suche(l, q).map((f) => f.pfad);

describe('Suche', () => {
  it('findet Orte ohne Umlaute, mit Umlauten und über die Postleitzahl', () => {
    expect(pfade('muhlhausen')).toEqual([]);
    expect(pfade('muehlhausen')).toEqual(['/ort/muehlhausen']);
    expect(pfade('Mühlhausen')).toEqual(['/ort/muehlhausen']);
    expect(pfade('45470')).toEqual(['/ort/muelheim']);
  });
  it('stellt den exakten Namen nach vorn und bei gleichen Namen den größeren Ort', () => {
    expect(pfade('Alfeld')).toEqual(['/ort/alfeld-leine', '/ort/alfeld', '/ort/alfelder-berg']);
    expect(pfade('Alfeld Leine')).toEqual(['/ort/alfeld-leine']);
  });
  it('lässt unbewohnte Gebiete weg', () => {
    expect(pfade('Forst')).toEqual([]);
  });
  it('findet Schülerzeitungen über den alten Namen der Schule und nennt ihn', () => {
    const s: Schuldaten = { stand: '', punkte: [], zeitungen: [{ id: 'buergerschreck', name: 'Bürgerschreck', schule: 'Marion Dönhoff Gymnasium', ort: 'Hamburg', land: 'HH', art: 'Gymnasium', stand: 'historisch', bis: 1980, von: 1975, medium: 'print', auch: ['Gymnasium Willhöden'], punkt: 0 }] };
    const zusatz = (q: string) => suche(index(null, null, s), q).map((f) => f.zusatz);
    expect(zusatz('Willhöden Hamburg')).toEqual(['Marion Dönhoff Gymnasium, Hamburg, früher Gymnasium Willhöden']);
    expect(zusatz('Bürgerschreck')).toEqual(['Marion Dönhoff Gymnasium, Hamburg']);
    expect(zusatz('Willhöden Bremen')).toEqual([]);
  });
  it('faltet Sonderzeichen', () => {
    expect(falte('  Größe – „Öko“ ')).toBe('groesse oeko');
    expect(falte('Größe'.normalize('NFD'))).toBe('groesse');
  });
});
