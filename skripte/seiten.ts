// Writes a static page for every newspaper, municipality and school paper into dist/, so links have
// titles and previews and the content can be read without JavaScript.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { datum, ergaenze, LAENDER, ort, zahl } from '../src/daten';
import { amOrt, belege } from '../src/karte/bild';
import type { Ortsdaten, SchuldatenDatei, SzDetail, SzLand, Zeitungsdaten } from '../src/typen';

const WURZEL = process.env.SITE_URL ?? 'https://zeitungskarte.linusrath.de';
const json = <T,>(f: string) => JSON.parse(readFileSync(`public/daten/${f}`, 'utf8')) as T;
const vorlage = readFileSync('dist/index.html', 'utf8');
const e = (s: string | number | undefined | null) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kurz = (s: string) => (s.length > 158 ? s.slice(0, 155).replace(/\s+\S*$/, '') + ' …' : s);
const adressen: string[] = [];

function seite(pfad: string, titel: string, beschreibung: string, inhalt: string, { bild = 'zeitungen', index = true, daten }: { bild?: string; index?: boolean; daten?: object } = {}) {
  const url = WURZEL + pfad;
  const kopf = [
    `<title>${e(titel)}</title>`, `<meta name="description" content="${e(kurz(beschreibung))}" />`, `<link rel="canonical" href="${e(url)}" />`,
    `<meta property="og:title" content="${e(titel)}" />`, `<meta property="og:description" content="${e(kurz(beschreibung))}" />`, `<meta property="og:url" content="${e(url)}" />`,
    '<meta property="og:type" content="website" />', '<meta property="og:locale" content="de_DE" />', '<meta property="og:site_name" content="Zeitungskarte" />',
    `<meta property="og:image" content="${WURZEL}/og-${bild}.png" />`, '<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />', '<meta name="twitter:card" content="summary_large_image" />',
    ...(index ? [] : ['<meta name="robots" content="noindex" />']), ...(daten ? [`<script type="application/ld+json">${JSON.stringify(daten).replace(/</g, '\\u003c')}</script>`] : []),
  ].join('\n    ');
  const html = vorlage.replace(/<title>[\s\S]*?<\/title>/, '').replace(/\s*<meta name="description"[^>]*>/, '\n    ' + kopf).replace('<div id="app"></div>', `<div id="app"><main class="statisch"><article class="text">${inhalt}</article></main></div>`);
  const ordner = `dist${pfad === '/' ? '' : pfad}`;
  mkdirSync(ordner, { recursive: true });
  writeFileSync(`${ordner}/index.html`, html);
  if (index) adressen.push(pfad);
}

const link = (pfad: string, text: string) => `<a href="${e(pfad)}">${e(text)}</a>`;
const liste = (l: string[]) => (l.length ? `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
const fakten = (f: [string, string | undefined | null | false][]) => `<dl>${f.filter(([, v]) => v).map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

const d = json<Zeitungsdaten>('zeitungen.json');
const o = json<Ortsdaten>('orte.json');
const s = ergaenze(json<SchuldatenDatei>('schuelerzeitungen.json'));
const bel = belege(d, o);
const gruppe = new Map(d.gruppen.map((g) => [g.id, g]));
const nach = new Map(d.zeitungen.map((z) => [z.id, z]));

for (const z of d.zeitungen) {
  const orte = [...new Set(z.ausgaben.flatMap((a) => a.kern))].sort((a, b) => o.ew[b]! - o.ew[a]!);
  const haupt = z.gehoertZu ? nach.get(z.gehoertZu) : undefined;
  const wo = orte.length ? `Erscheint in ${orte.slice(0, 3).map((i) => o.name[i]).join(', ')}${orte.length > 3 ? ` und ${orte.length - 3} weiteren Gemeinden` : ''}.` : 'Erscheint bundesweit.';
  seite(`/zeitung/${z.id}`, `${z.name}: Verbreitungsgebiet und Auflage`, `${z.name} aus ${z.sitz.ort}, ${gruppe.get(z.gruppe)?.name ?? z.verlag}. ${wo}${z.auflage ? ` Verkaufte Auflage: ${zahl(z.auflage.verkauft)}.` : ''}`,
    `<h1>${e(z.name)}</h1>${z.geschichte ? `<p>${e(z.geschichte)}</p>` : ''}${fakten([
      ['Ausgabe der Zeitung', haupt && link(`/zeitung/${haupt.id}`, haupt.name)], ['Verkaufte Auflage', z.auflage && `${zahl(z.auflage.verkauft)} (${e(z.auflage.quelle)}, ${e(datum(z.auflage.stand))})`],
      ['Verlag', e(z.verlag)], ['Gruppe', gruppe.has(z.gruppe) && link(`/gruppe/${z.gruppe}`, gruppe.get(z.gruppe)!.name)], ['Sitz', e(z.sitz.ort)], ['Erscheint', e(z.erscheint.text ?? z.erscheint.tage.join(', '))],
      ['Gegründet', e(z.gegruendet)], ['Website', z.website && link(z.website, z.website)],
    ])}${z.ausgaben.filter((a) => !a.bundesweit).map((a) => `<h2>${e(z.ausgaben.length > 1 ? a.name : 'Gebiet')}</h2><p>${a.kern.map((i) => link(`/ort/${o.slug[i]}`, o.name[i]!)).join(', ')}</p>`).join('')}`,
    { daten: { '@context': 'https://schema.org', '@type': 'Newspaper', name: z.name, publisher: { '@type': 'Organization', name: z.verlag }, ...(z.website ? { url: z.website } : {}), ...(z.gegruendet ? { foundingDate: String(z.gegruendet) } : {}), ...(orte.length ? { areaServed: orte.slice(0, 40).map((i) => o.name[i]) } : {}) } });
}
for (const g of d.gruppen) {
  const t = d.zeitungen.filter((z) => z.gruppe === g.id);
  seite(`/gruppe/${g.id}`, `${g.name}: alle Tageszeitungen`, `Welche Tageszeitungen gehören zu ${g.name}? ${t.slice(0, 5).map((z) => z.name).join(', ')}${t.length > 5 ? ` und ${t.length - 5} weitere` : ''}.`, `<h1>${e(g.name)}</h1>${liste(t.map((z) => link(`/zeitung/${z.id}`, z.name)))}`);
}
o.name.forEach((name, i) => {
  if (!o.ew[i]) return;
  const x = ort(o, i);
  const { ganz, teil, rand } = amOrt(bel[i]!, d);
  const hier = [...ganz.map((v) => ({ ...v, wie: 'kern' })), ...teil.map((v) => ({ ...v, wie: 'teil' })), ...rand.map((v) => ({ ...v, wie: 'rand' }))];
  const kern = ganz.map((v) => d.zeitungen[v.z]!);
  seite(`/ort/${x.slug}`, `Zeitungen in ${name}${x.kreis === name ? '' : ` (${x.kreis})`}`, kern.length ? `Tageszeitungen für ${name}: ${kern.map((z) => z.name).join(', ')}.` : `Welche Tageszeitungen gibt es in ${name}?`,
    `<h1>${e(name)}</h1><p>${e(x.kreis === name ? x.kreisBez : `${x.kreisBez} ${x.kreis}`)}, ${e(LAENDER[x.land])}, ${zahl(x.ew)} Einwohner</p>${hier.length ? liste(hier.map((b) => { const z = d.zeitungen[b.z]!; return link(`/zeitung/${z.id}`, z.name) + (b.wie === 'teil' ? ` (nur ${e(b.ausgaben.map((a) => a.teil).join(', '))})` : b.wie === 'rand' ? ' (am Rand des Verbreitungsgebiets)' : z.auflage ? `, ${zahl(z.auflage.verkauft)} verkaufte Exemplare` : ''); })) : '<p>Für diese Gemeinde ist keine Lokalzeitung belegt.</p>'}`);
});
const details = new Map(Object.keys(LAENDER).flatMap((l) => { try { return json<SzLand>(`schuelerzeitungen/${l.toLowerCase()}.json`).zeitungen.map((x): [string, SzDetail] => [x.id, x]); } catch { return []; } }));
for (const z of s.zeitungen) {
  const x = details.get(z.id)!;
  const n = z.name ?? 'Schülerzeitung';
  seite(`/schuelerzeitungen/${z.id}`, `${n}, Schülerzeitung der Schule ${z.schule}`, `${z.name ? `„${z.name}“ ist eine Schülerzeitung` : 'Schülerzeitung'} der Schule ${z.schule} in ${z.ort} (${LAENDER[z.land]}). ${x.beschreibung ?? ''}`,
    `<h1>${e(n)}</h1><p>${e(z.schule)}, ${e(z.ort)}, ${e(LAENDER[z.land])}</p>${x.beschreibung ? `<p>${e(x.beschreibung)}</p>` : ''}${fakten([
      ['Stand', z.stand === 'aktiv' ? 'aktiv' : z.bis ? `zuletzt ${z.bis} nachgewiesen` : 'historisch'], ['Seit', e(x.gegruendet ?? z.von)], ['Erscheint', e(x.erscheint)], ['Website', x.links?.website && link(x.links.website, x.links.website)],
    ])}${x.auszeichnungen?.length ? `<h2>Auszeichnungen</h2>${liste(x.auszeichnungen.map((a) => e([a.wettbewerb, a.jahr, a.platz].filter(Boolean).join(', '))))}` : ''}<h2>Quellen</h2>${liste([...(x.katalog ?? []).map((k) => link(k.url, k.titel)), ...x.quellen.map((q) => link(q.url, q.was ?? q.url))])}`,
    { bild: 'schuelerzeitungen' });
}
const jeLand = (l: string) => d.zeitungen.filter((z) => o.kreise[o.kreis[z.sitz.i]!]!.land === l);
seite('/', 'Zeitungskarte: welche Tageszeitung wo erscheint', `Karte von ${zahl(d.zeitungen.length)} Tageszeitungen und Lokalausgaben in Deutschland mit Verbreitungsgebiet, Verlag und Auflage, und von ${zahl(s.zeitungen.length)} Schülerzeitungen.`, `<h1>Zeitungskarte</h1><p>Welche Tageszeitung erscheint in welcher Gemeinde? ${link('/liste', 'Alle Tageszeitungen')}, ${link('/schuelerzeitungen/liste', 'alle Schülerzeitungen')}, ${link('/info', 'Info')}.</p>`);
seite('/liste', 'Alle Tageszeitungen in Deutschland', `Liste aller ${zahl(d.zeitungen.length)} deutschen Tageszeitungen und Lokalausgaben mit Sitz, Verlagsgruppe, Gründungsjahr und Auflage.`, `<h1>Tageszeitungen</h1>${Object.entries(LAENDER).map(([l, n]) => (jeLand(l).length ? `<h2>${n}</h2>${liste(jeLand(l).map((z) => `${link(`/zeitung/${z.id}`, z.name)}, ${e(z.sitz.ort)}`))}` : '')).join('')}`);
seite('/schuelerzeitungen', 'Karte der Schülerzeitungen in Deutschland', `${zahl(s.zeitungen.length)} Schülerzeitungen von der Grundschule bis zur Berufsschule, aktive und historische, auf einer Karte.`, `<h1>Schülerzeitungen</h1><p>${link('/schuelerzeitungen/liste', 'Alle Schülerzeitungen als Liste')}</p>`, { bild: 'schuelerzeitungen' });
seite('/schuelerzeitungen/liste', 'Alle Schülerzeitungen in Deutschland', `Liste von ${zahl(s.zeitungen.length)} Schülerzeitungen mit Schule, Ort und Stand.`, `<h1>Schülerzeitungen</h1>${Object.entries(LAENDER).map(([l, n]) => { const t = s.zeitungen.filter((z) => z.land === l && z.stand !== 'historisch'); return t.length ? `<h2>${n}</h2>${liste(t.map((z) => `${link(`/schuelerzeitungen/${z.id}`, z.name ?? 'Schülerzeitung')}, ${e(z.schule)}, ${e(z.ort)}`))}` : ''; }).join('')}`, { bild: 'schuelerzeitungen' });
seite('/info', 'Info zur Zeitungskarte', 'Woher die Daten der Zeitungskarte stammen, was aufgenommen ist und wie du Fehler melden kannst.', '<h1>Info</h1>');
seite('/impressum', 'Impressum der Zeitungskarte', 'Wer die Zeitungskarte betreibt.', '<h1>Impressum</h1><p>Linus Rath, info@linusrath.de</p>', { index: false });
seite('/datenschutz', 'Datenschutz auf der Zeitungskarte', 'Diese Website setzt keine Cookies und lädt nichts von fremden Servern.', '<h1>Datenschutz</h1>', { index: false });

writeFileSync('dist/404.html', vorlage.replace(/<title>[\s\S]*?<\/title>/, '<title>Nicht gefunden, Zeitungskarte</title><meta name="robots" content="noindex" />'));
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adressen.map((p) => `<url><loc>${e(WURZEL + p)}</loc><lastmod>${d.stand}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${WURZEL}/sitemap.xml\n`);
writeFileSync('dist/llms.txt', `# Zeitungskarte

> Karte aller deutschen Tageszeitungen mit ihren Lokalausgaben (${d.zeitungen.length}) und der Schülerzeitungen (${s.zeitungen.length}). Stand ${d.stand}. Sprache: Deutsch.

Jede Zeitung, jede Gemeinde und jede Schülerzeitung hat eine eigene, ohne JavaScript lesbare Seite.

## Daten
- [Tageszeitungen, CSV](${WURZEL}/daten/zeitungen.csv): Name, Sitz, Verlag, Gruppe, Auflage, Gemeindeschlüssel des Verbreitungsgebiets
- [Schülerzeitungen, CSV](${WURZEL}/daten/schuelerzeitungen.csv): Name, Schule, Ort, Koordinaten, Stand, Nachweise, Quellen
- [Sitemap](${WURZEL}/sitemap.xml)

## Seiten
- ${WURZEL}/ort/<gemeinde>: Tageszeitungen einer Gemeinde
- ${WURZEL}/zeitung/<id>: eine Tageszeitung mit allen Gemeinden
- ${WURZEL}/schuelerzeitungen/<id>: eine Schülerzeitung
- [Info](${WURZEL}/info): Definitionen, Methode, Quellen
`);
console.log(adressen.length, 'Seiten');
