// Files in public/daten, written by skripte/daten.ts and read by the app.

export type Quelle = { url: string; was?: string };

export type Ausgabe = {
  id: string;
  name: string;
  // Municipality indexes (position in orte.json).
  kern: number[];
  rand: number[];
  // Only parts of a municipality belong to the edition: [municipality, part].
  teile: [number, string][];
  bundesweit?: boolean;
  auflage?: { verkauft?: number; verbreitet?: number; gedruckt?: number; stand?: string };
  sicherheit: 'hoch' | 'mittel' | 'niedrig';
  notiz?: string;
  beleg?: { titel: string; url: string; seite?: number };
};

export type Zeitung = {
  id: string;
  name: string;
  kuerzel?: string;
  /** A national paper with its own local section in the areas of its regional editions. */
  lokalteil?: true;
  art: 'hauptzeitung' | 'kopfblatt' | 'lokalausgabe' | 'ueberregional' | 'boulevard' | 'wirtschaft' | 'minderheit';
  gehoertZu?: string;
  verlag: string;
  gruppe: string;
  sitz: { ort: string; i: number };
  website?: string;
  erscheint: { tage: string[]; text?: string; nurEpaper?: string[] };
  gegruendet?: number;
  geschichte?: string;
  format?: string;
  mantel?: string;
  /** Sold copies per issue, for the papers in `gemeinsamMit` together. `zusatz` says what the figure leaves out. */
  auflage?: { verkauft: number; epaper?: number; stand: string; quelle: string; gemeinsamMit?: string[]; zusatz?: string; notiz?: string };
  ausgaben: Ausgabe[];
  mediadaten: { titel: string; gueltigAb?: string; url: string }[];
  quellen: Quelle[];
  notiz?: string;
  logo?: string;
  /** Widest sharp display of a small bitmap logo in CSS pixels. */
  logoBreite?: number;
  // Palette index, never shared by neighbouring papers.
  farbe: number;
  // Where the name stands on the map, and how big.
  punkt?: [number, number];
  groesse?: number;
};

// `farbe` is -1 for all but the largest groups. `auflage` counts every title once.
export type Gruppe = { id: string; name: string; sitz?: string; website?: string; farbe: number; auflage: number };

export type Zeitungsdaten = { stand: string; zeitungen: Zeitung[]; gruppen: Gruppe[] };

// Columns instead of objects: about 11,000 municipalities.
export type Ortsdaten = {
  name: string[];
  bez: string[];
  kreis: number[];
  ew: number[];
  lon: number[];
  lat: number[];
  plz: string[];
  slug: string[];
  kreise: { name: string; bez: string; land: string }[];
  // Uninhabited area -> municipality whose papers colour it.
  wie: Record<string, number>;
};

export type Ort = { i: number; name: string; bez: string; kreis: string; kreisBez: string; land: string; ew: number; lon: number; lat: number; plz: string[]; slug: string };

export type Stand = 'aktiv' | 'ruhend' | 'historisch';

// One line per school paper for map, list and search. Details are in schuelerzeitungen/<land>.json.
export type SzKurz = {
  id: string;
  name: string | null;
  schule: string;
  ort: string;
  land: string;
  art: string;
  stand: Stand;
  // Year of the newest evidence, first known year.
  bis: number | null;
  von: number | null;
  medium: 'print' | 'online' | 'beides' | null;
  // Earlier titles and what the school was called then. Only the search uses them.
  auch?: string[];
  punkt: number;
};

export type SzDetail = {
  id: string;
  frueher?: string[];
  // The school's name in the time of the paper, where it differs from today's.
  damals?: string[];
  // Ids of the papers it continued and that continued it.
  vorgaenger?: string[];
  nachfolger?: string[];
  gegruendet?: number;
  letzterNachweis?: string;
  ersterNachweis?: string;
  aktuellGenannt?: boolean;
  eingestellt?: boolean;
  erscheint?: string;
  preis?: string;
  auflage?: string;
  umfang?: string;
  beschreibung?: string;
  kontakt?: string;
  links?: { website?: string; seite?: string; instagram?: string; ausgaben?: string; archiv?: string };
  auszeichnungen?: { wettbewerb: string; jahr?: number; platz?: string; kategorie?: string; quelle?: string }[];
  katalog?: { titel: string; url: string }[];
  quellen: Quelle[];
  notiz?: string;
};

export type SzPunkt = { lon: number; lat: number; schule: string; ort: string; land: string; art: string; ungenau?: boolean };

// Address and website, only needed in the panel. Keyed by point index.
export type SzSchule = { strasse?: string; plz?: string; website?: string };
export type SzLand = { schulen: Record<string, SzSchule>; zeitungen: SzDetail[] };

export type Schuldaten = { stand: string; zeitungen: SzKurz[]; punkte: SzPunkt[] };
// In the file, school, place, state and type stand only once, at the point.
export type SchuldatenDatei = Omit<Schuldaten, 'zeitungen'> & { zeitungen: Omit<SzKurz, 'schule' | 'ort' | 'land' | 'art'>[] };
