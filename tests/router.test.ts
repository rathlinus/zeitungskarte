import { describe, expect, it } from 'vitest';
import { lies } from '../src/router';

describe('Adressen', () => {
  it('erkennt Seiten mit und ohne Schrägstrich am Ende', () => {
    expect(lies('/')).toEqual({ karte: 'zeitungen', seite: 'karte' });
    expect(lies('/ort/hannover/')).toEqual({ karte: 'zeitungen', seite: 'ort', slug: 'hannover' });
    expect(lies('/schuelerzeitungen/liste')).toEqual({ karte: 'schuelerzeitungen', seite: 'liste' });
    expect(lies('/schuelerzeitungen/ratsblatt')).toEqual({ karte: 'schuelerzeitungen', seite: 'detail', id: 'ratsblatt' });
  });
  it('führt alles andere zu „Nicht gefunden“', () => {
    for (const p of ['/gibts-nicht', '/ort', '/ort/hannover/extra', '/liste/x', '/%E0%A4%A']) expect(lies(p)).toEqual({ karte: 'zeitungen', seite: 'unbekannt' });
    expect(lies('/schuelerzeitungen/a/b')).toEqual({ karte: 'schuelerzeitungen', seite: 'unbekannt' });
  });
});
