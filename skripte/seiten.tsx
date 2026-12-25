// Writes a static page for every newspaper, municipality and school paper into dist/, so links have
// titles and previews and the content can be read without JavaScript.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { datum, ergaenze, kreisText, LAENDER, landSlug, ort, zahl, type Zahlen } from '../src/daten';
import { amOrt, belege, gebiet } from '../src/karte/bild';
import { OHNE_NAMEN, standText } from '../src/schulen';
import { Info } from '../src/seiten/Info';
import { umfang } from '../src/teile/ZeitungsTafel';
import { TITEL } from '../src/titel';
import type { Ortsdaten, SchuldatenDatei, SzDetail, SzLand, Zeitungsdaten } from '../src/typen';

const WURZEL = process.env.SITE_URL ?? 'https://zeitungskarte.linusrath.de';
const json = <T,>(f: string) => JSON.parse(readFileSync(`public/daten/${f}`, 'utf8')) as T;
const vorlage = readFileSync('dist/index.html', 'utf8');
// The map library is a file of its own, map pages ask for it right away.
const kartenteil = readdirSync('dist/assets').find((f) => /^Karte-.*\.js$/.test(f))!;
const e = (s: string | number | undefined | null) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kurz = (s: string) => (s.length > 158 ? s.slice(0, 155).replace(/\s+\S*$/, '') + ' …' : s);
const adressen: string[] = [];

function seite(pfad: string, titel: string, beschreibung: string, inhalt: string, { bild = 'zeitungen', index = true, karte = true, daten }: { bild?: string; index?: boolean; karte?: boolean; daten?: object } = {}) {
  const url = WURZEL + pfad;
  const kopf = [
    `<title>${e(titel)}</title>`, `<meta name="description" content="${e(kurz(beschreibung))}" />`, `<link rel="canonical" href="${e(url)}" />`,
    `<meta property="og:title" content="${e(titel)}" />`, `<meta property="og:description" content="${e(kurz(beschreibung))}" />`, `<meta property="og:url" content="${e(url)}" />`,
    '<meta property="og:type" content="website" />', '<meta property="og:locale" content="de_DE" />', '<meta property="og:site_name" content="Zeitungskarte" />',
    `<meta property="og:image" content="${WURZEL}/og-${bild}.png" />`, '<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />', '<meta name="twitter:card" content="summary_large_image" />',
    ...(karte ? [`<link rel="modulepreload" href="/assets/${kartenteil}" />`] : []), ...(index ? [] : ['<meta name="robots" content="noindex" />']), ...(daten ? [`<script type="application/ld+json">${JSON.stringify(daten).replace(/</g, '\\u003c')}</script>`] : []),
  ].join('\n    ');
  const html = vorlage.replace(/<title>[\s\S]*?<\/title>/, '').replace(/\s*<meta name="description"[^>]*>/, '\n    ' + kopf).replace('<div id="app"></div>', `<div id="app"><main class="statisch">${inhalt.startsWith('<article') ? inhalt : `<article>${inhalt}</article>`}</main></div>`);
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
  const orte = gebiet(z).sort((a, b) => o.ew[b]! - o.ew[a]!);
  const haupt = z.gehoertZu ? nach.get(z.gehoertZu) : undefined;
  const lokal = z.ausgaben.filter((a) => !a.bundesweit);
  const mehr = orte.length > 4 ? 3 : 4;
  const wo = orte.length ? `Erscheint in ${orte.slice(0, mehr).map((i) => o.name[i]).join(', ')}${orte.length > mehr ? ` und ${zahl(orte.length - mehr)} weiteren Gemeinden` : ''}.` : lokal.length ? `Erscheint in ${umfang({ kern: [], teile: lokal.flatMap((a) => a.teile) }, o).replace('Teile', 'Teilen')}.` : 'Erscheint bundesweit.';
  const mit = z.auflage?.gemeinsamMit ? ` zusammen mit ${z.auflage.gemeinsamMit.join(', ')}` : '';
  seite(`/zeitung/${z.id}`, TITEL.zeitung(z.name), `${z.name} aus ${z.sitz.ort}, ${gruppe.get(z.gruppe)?.name ?? z.verlag}. ${wo}${z.auflage ? ` Verkaufte Auflage: ${zahl(z.auflage.verkauft)}${mit}.` : ''}`,
    `<h1>${e(z.name)}</h1>${z.geschichte ? `<p>${e(z.geschichte)}</p>` : ''}${fakten([
      ['Ausgabe der Zeitung', haupt && link(`/zeitung/${haupt.id}`, haupt.name)], ['Verkaufte Auflage', z.auflage && `${zahl(z.auflage.verkauft)}${e(mit)} (${e([z.auflage.quelle, datum(z.auflage.stand), z.auflage.zusatz].filter(Boolean).join(', '))})`],
      ['Verlag', e(z.verlag)], ['Gruppe', gruppe.has(z.gruppe) && link(`/gruppe/${z.gruppe}`, gruppe.get(z.gruppe)!.name)], ['Sitz', e(z.sitz.ort)], ['Erscheint', e(z.erscheint.text ?? z.erscheint.tage.join(', '))],
      ['Gegründet', e(z.gegruendet)], ['Website', z.website && link(z.website, z.website)],
    ])}${lokal.map((a) => `<h2>${e(z.ausgaben.length > 1 ? a.name : 'Gebiet')}</h2><p>${[...a.kern.map((i) => link(`/ort/${o.slug[i]}`, o.name[i]!)), ...a.teile.map(([i, t]) => link(`/ort/${o.slug[i]}`, o.name[i]!) + (t ? ` (${e(t)})` : ''))].join(', ')}</p>`).join('')}`,
    { daten: { '@context': 'https://schema.org', '@type': 'Newspaper', name: z.name, publisher: { '@type': 'Organization', name: z.verlag }, ...(z.website ? { url: z.website } : {}), ...(z.gegruendet ? { foundingDate: String(z.gegruendet) } : {}), ...(orte.length ? { areaServed: orte.slice(0, 40).map((i) => o.name[i]) } : {}) } });
}
for (const g of d.gruppen) {
  const t = d.zeitungen.filter((z) => z.gruppe === g.id);
  seite(`/gruppe/${g.id}`, TITEL.gruppe(g.name), `Welche Tageszeitungen gehören zu ${g.name}? ${t.slice(0, 5).map((z) => z.name).join(', ')}${t.length > 5 ? ` und ${t.length - 5} weitere` : ''}.`, `<h1>${e(g.name)}</h1>${liste(t.map((z) => link(`/zeitung/${z.id}`, z.name)))}`);
}
o.name.forEach((name, i) => {
  if (!o.ew[i]) return;
  const x = ort(o, i);
  const { ganz, teil, rand } = amOrt(bel[i]!, d);
  const hier = [...ganz.map((v) => ({ ...v, wie: 'kern' })), ...teil.map((v) => ({ ...v, wie: 'teil' })), ...rand.map((v) => ({ ...v, wie: 'rand' }))];
  const kern = ganz.map((v) => d.zeitungen[v.z]!);
  seite(`/ort/${x.slug}`, TITEL.ort(name, x.kreis), kern.length ? `Tageszeitungen für ${name}: ${kern.map((z) => z.name).join(', ')}.` : `Welche Tageszeitungen gibt es in ${name}?`,
    `<h1>${e(name)}</h1><p>${e(kreisText(x))}, ${e(LAENDER[x.land])}, ${zahl(x.ew)} Einwohner</p>${hier.length ? liste(hier.map((b) => { const z = d.zeitungen[b.z]!; return link(`/zeitung/${z.id}`, z.name) + (b.wie === 'teil' ? ` (nur ${e(b.ausgaben.map((a) => a.teil).join(', '))})` : b.wie === 'rand' ? ' (am Rand des Verbreitungsgebiets)' : z.auflage && !z.auflage.gemeinsamMit ? `, ${zahl(z.auflage.verkauft)} verkaufte Exemplare` : ''); })) : '<p>Für diese Gemeinde ist keine Lokalzeitung belegt.</p>'}`);
});
const details = new Map(Object.keys(LAENDER).flatMap((l) => { try { return json<SzLand>(`schuelerzeitungen/${l.toLowerCase()}.json`).zeitungen.map((x): [string, SzDetail] => [x.id, x]); } catch { return []; } }));
const szName = new Map(s.zeitungen.map((z) => [z.id, z.name ?? OHNE_NAMEN]));
const andere = (ids?: string[]) => ids?.map((i) => link(`/schuelerzeitungen/${i}`, szName.get(i)!)).join(', ');
for (const z of s.zeitungen) {
  const x = details.get(z.id)!;
  const n = z.name ?? OHNE_NAMEN;
  const stand = standText(z);
  seite(`/schuelerzeitungen/${z.id}`, TITEL.schulzeitung(z.name, z.schule, z.ort), `Schülerzeitung${z.name ? ` „${z.name}“` : ''}: ${z.schule}, ${z.ort} (${LAENDER[z.land]}), ${stand}. ${x.beschreibung ?? ''}`,
    `<h1>${e(n)}</h1><p>${e(z.schule)}, ${e(z.ort)}, ${e(LAENDER[z.land])}</p>${x.beschreibung ? `<p>${e(x.beschreibung)}</p>` : ''}${fakten([
      ['Stand', stand], ['Gegründet', e(x.gegruendet)], ['Erster Nachweis', !x.gegruendet && e(z.von)], ['Früher', e(x.frueher?.join(', '))], ['Schule damals', e(x.damals?.join(', '))], ['Vorgänger', andere(x.vorgaenger)], ['Nachfolger', andere(x.nachfolger)], ['Erscheint', e(x.erscheint)], ['Website', x.links?.website && link(x.links.website, x.links.website)],
    ])}${x.auszeichnungen?.length ? `<h2>Auszeichnungen</h2>${liste(x.auszeichnungen.map((a) => e([a.wettbewerb, a.jahr, a.platz].filter(Boolean).join(', '))))}` : ''}<h2>Quellen</h2>${liste([...(x.katalog ?? []).map((k) => link(k.url, k.titel)), ...x.quellen.map((q) => link(q.url, q.was ?? q.url))])}`,
    { bild: 'schuelerzeitungen' });
}
// Entries that were merged into another one keep their old address.
for (const [alt, neu] of Object.entries(JSON.parse(readFileSync('daten/umgezogen.json', 'utf8')) as Record<string, string>)) {
  const ziel = `/schuelerzeitungen/${neu}`;
  mkdirSync(`dist/schuelerzeitungen/${alt}`, { recursive: true });
  writeFileSync(`dist/schuelerzeitungen/${alt}/index.html`, `<!doctype html><html lang="de"><head><meta charset="utf-8" /><title>Zeitungskarte</title><link rel="canonical" href="${WURZEL}${ziel}" /><meta http-equiv="refresh" content="0; url=${ziel}" /></head><body><p><a href="${ziel}">Weiter</a></p></body></html>\n`);
}
const jeLand = (l: string) => d.zeitungen.filter((z) => o.kreise[o.kreis[z.sitz.i]!]!.land === l);
seite('/', TITEL.start, `Karte von ${zahl(d.zeitungen.length)} Tageszeitungen und Lokalausgaben in Deutschland mit Verbreitungsgebiet, Verlag und Auflage, und von ${zahl(s.zeitungen.length)} Schülerzeitungen.`, `<h1>Zeitungskarte</h1><p>Welche Tageszeitung erscheint in welcher Gemeinde? ${link('/liste', 'Alle Tageszeitungen')}, ${link('/schuelerzeitungen/liste', 'alle Schülerzeitungen')}, ${link('/info', 'Info')}.</p>`);
seite('/liste', TITEL.liste(), `Liste aller ${zahl(d.zeitungen.length)} deutschen Tageszeitungen und Lokalausgaben mit Sitz, Verlagsgruppe, Gründungsjahr und Auflage.`, `<h1>Tageszeitungen</h1>${Object.entries(LAENDER).map(([l, n]) => (jeLand(l).length ? `<h2>${n}</h2>${liste(jeLand(l).map((z) => `${link(`/zeitung/${z.id}`, z.name)}, ${e(z.sitz.ort)}`))}` : '')).join('')}`, { karte: false });
seite('/schuelerzeitungen', TITEL.schulen, `${zahl(s.zeitungen.length)} Schülerzeitungen von der Grundschule bis zur Berufsschule, aktive und historische, auf einer Karte.`, `<h1>Schülerzeitungen</h1><p>${link('/schuelerzeitungen/liste', 'Alle Schülerzeitungen als Liste')}</p>`, { bild: 'schuelerzeitungen' });
const jeName = (l: string) => s.zeitungen.filter((z) => z.land === l).sort((a, b) => a.ort.localeCompare(b.ort, 'de') || a.schule.localeCompare(b.schule, 'de'));
seite('/schuelerzeitungen/liste', TITEL.schulliste(), `Liste von ${zahl(s.zeitungen.length)} Schülerzeitungen mit Schule, Ort und Stand.`, `<h1>Schülerzeitungen</h1>${liste(Object.keys(LAENDER).map((l) => `${link(`/schuelerzeitungen/liste/${landSlug(l)}`, LAENDER[l]!)}, ${zahl(jeName(l).length)}`))}`, { bild: 'schuelerzeitungen', karte: false });
for (const l of Object.keys(LAENDER)) {
  const t = jeName(l);
  seite(`/schuelerzeitungen/liste/${landSlug(l)}`, TITEL.schulliste(LAENDER[l]), `Liste von ${zahl(t.length)} Schülerzeitungen aus ${LAENDER[l]} mit Schule, Ort und Stand.`, `<h1>${TITEL.schulliste(LAENDER[l])}</h1>${liste(t.map((z) => `${link(`/schuelerzeitungen/${z.id}`, z.name ?? OHNE_NAMEN)}, ${e(z.schule)}, ${e(z.ort)}, ${standText(z)}`))}`, { bild: 'schuelerzeitungen', karte: false });
}
const text = (welche: 'info' | 'impressum' | 'datenschutz') => renderToStaticMarkup(<Info seite={welche} zahlen={json<Zahlen>('zahlen.json')} />);
seite('/info', TITEL.info, 'Woher die Daten der Zeitungskarte stammen, was aufgenommen ist und wie du Fehler melden kannst.', text('info'), { karte: false });
seite('/impressum', TITEL.impressum, 'Wer die Zeitungskarte betreibt.', text('impressum'), { index: false, karte: false });
seite('/datenschutz', TITEL.datenschutz, 'Diese Website setzt keine Cookies und lädt nichts von fremden Servern.', text('datenschutz'), { index: false, karte: false });

writeFileSync('dist/404.html', vorlage.replace(/<title>[\s\S]*?<\/title>/, `<title>${TITEL.unbekannt}</title><meta name="robots" content="noindex" />`).replace('<div id="app"></div>', '<div id="app"><main class="statisch"><article><h1>Nicht gefunden</h1><p>Diese Seite gibt es nicht. <a href="/">Zur Karte</a></p></article></main></div>'));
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
- ${WURZEL}/schuelerzeitungen/liste/<bundesland>: alle Schülerzeitungen eines Bundeslands
- [Info](${WURZEL}/info): Definitionen, Methode, Quellen
`);
console.log(adressen.length, 'Seiten');
