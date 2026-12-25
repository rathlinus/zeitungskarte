import { describe, expect, it } from 'vitest';
import { landliste, lies } from '../src/router';

describe('Adressen', () => {
  it('erkennt Seiten mit und ohne Schrägstrich am Ende', () => {
    expect(lies('/')).toEqual({ karte: 'zeitungen', seite: 'karte' });
    expect(lies('/ort/hannover/')).toEqual({ karte: 'zeitungen', seite: 'ort', slug: 'hannover' });
    expect(lies('/schuelerzeitungen/liste')).toEqual({ karte: 'schuelerzeitungen', seite: 'liste' });
    expect(lies('/schuelerzeitungen/ratsblatt')).toEqual({ karte: 'schuelerzeitungen', seite: 'detail', id: 'ratsblatt' });
  });
  it('kennt die Listen der Länder', () => {
    expect(landliste('/schuelerzeitungen/liste/thueringen')).toBe('/schuelerzeitungen/liste?land=TH');
    expect(landliste('/schuelerzeitungen/liste/atlantis')).toBeNull();
    expect(landliste('/schuelerzeitungen/liste')).toBeNull();
  });
  it('führt alles andere zu „Nicht gefunden“', () => {
    for (const p of ['/gibts-nicht', '/ort', '/ort/hannover/extra', '/liste/x', '/%E0%A4%A']) expect(lies(p)).toEqual({ karte: 'zeitungen', seite: 'unbekannt' });
    expect(lies('/schuelerzeitungen/a/b')).toEqual({ karte: 'schuelerzeitungen', seite: 'unbekannt' });
  });
});
