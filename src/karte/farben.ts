// Colours for the map. Areas get their colour from an index (0..9) that the data build assigns
// so that neighbouring newspapers never share one.

const hex = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  return '#' + rgb.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
  }).join('');
};

const TOENE = [250, 65, 150, 340, 105, 200, 25, 290, 180, 125];

// -1: publishing groups without a colour of their own.
export const flaeche = (i: number, dunkel: boolean) => {
  if (i < 0) return dunkel ? '#4b4c50' : '#d3d3cd';
  const h = TOENE[i % TOENE.length]!;
  const tief = i % 2 ? 0.02 : 0;
  return dunkel ? hex(0.45 + tief, 0.085, h) : hex(0.83 - tief, 0.09, h);
};
export const kraeftig = (i: number, dunkel: boolean) => {
  const h = TOENE[i % TOENE.length]!;
  return dunkel ? hex(0.72, 0.13, h) : hex(0.55, 0.13, h);
};

// Number of local papers per municipality, 0 to 5 and more.
export const stufe = (n: number, dunkel: boolean) => {
  const i = Math.min(n, 5);
  if (i === 0) return dunkel ? '#3a2a2a' : '#f3dcd8';
  return dunkel ? hex(0.3 + i * 0.075, 0.04 + i * 0.012, 245) : hex(0.96 - i * 0.085, 0.02 + i * 0.022, 245);
};

export type Stand = 'aktiv' | 'ruhend' | 'historisch';
export const STAND_FARBE: Record<Stand, { hell: string; dunkel: string }> = {
  aktiv: { hell: hex(0.52, 0.13, 155), dunkel: hex(0.78, 0.14, 155) },
  ruhend: { hell: hex(0.64, 0.13, 65), dunkel: hex(0.8, 0.12, 80) },
  historisch: { hell: '#8a8a86', dunkel: '#85858c' },
};

export const THEMA = {
  hell: { grund: '#ecece8', land: '#f8f8f5', wasser: '#d5dfe4', gruen: '#eef1e8', strasse: '#ffffff', strassenrand: '#d8d8d2', bahn: '#c9c9c4', linie: '#1a1a1a', leer: '#ffffff', schrift: '#1a1a1a', schriftLeise: '#6b6b66', hof: '#ffffff' },
  dunkel: { grund: '#131416', land: '#1a1b1e', wasser: '#0d1418', gruen: '#1b1f1c', strasse: '#34363b', strassenrand: '#3a3c42', bahn: '#3a3c41', linie: '#f2f2f0', leer: '#222327', schrift: '#f2f2f0', schriftLeise: '#a3a3a0', hof: '#131416' },
} as const;
