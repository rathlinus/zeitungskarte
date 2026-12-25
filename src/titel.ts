import { OHNE_NAMEN } from './schulen';

const inLand = (land?: string) => (land === 'Saarland' ? 'im Saarland' : `in ${land ?? 'Deutschland'}`);

// Page titles, the same in the static pages and in the app.
export const TITEL = {
  start: 'Zeitungskarte: welche Tageszeitung wo erscheint',
  liste: (land?: string) => `Alle Tageszeitungen ${inLand(land)}`,
  schulen: 'Karte der Schülerzeitungen in Deutschland',
  schulliste: (land?: string) => `Alle Schülerzeitungen ${inLand(land)}`,
  info: 'Info zur Zeitungskarte',
  impressum: 'Impressum der Zeitungskarte',
  datenschutz: 'Datenschutz auf der Zeitungskarte',
  unbekannt: 'Nicht gefunden, Zeitungskarte',
  zeitung: (name: string) => `${name}: Verbreitungsgebiet und Auflage`,
  gruppe: (name: string) => `${name}: alle Tageszeitungen`,
  ort: (name: string, kreis: string) => `Zeitungen in ${name}${kreis === name ? '' : ` (${kreis})`}`,
  schulzeitung: (name: string | null, schule: string, ort: string) => `${name ? `${name}, ` : ''}${OHNE_NAMEN} (${schule}, ${ort})`,
};
