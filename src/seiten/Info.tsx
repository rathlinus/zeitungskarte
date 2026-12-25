import { useEffect, useState } from 'react';
import { ladeZahlen, zahl, type Zahlen } from '../daten';
import { STAND_TEXT } from '../schulen';
import { Verweis } from '../teile/Verweis';

const Aussen = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
const MELDEN = 'https://github.com/rathlinus/zeitungskarte/issues/new';

export function Info({ seite, zahlen = null }: { seite: 'info' | 'impressum' | 'datenschutz'; zahlen?: Zahlen | null }) {
  if (seite === 'impressum') return <Impressum />;
  if (seite === 'datenschutz') return <Datenschutz />;
  return <Ueber zahlen={zahlen} />;
}

function Ueber({ zahlen }: { zahlen: Zahlen | null }) {
  const [n, setN] = useState(zahlen);
  useEffect(() => { ladeZahlen().then(setN, () => {}); }, []);
  return (
    <article className="text">
      <h1>Info</h1>
      <p>Die Karte zeigt, welche Tageszeitung in welcher Gemeinde erscheint und welche Schule eine Schülerzeitung hat oder hatte.{n && ` Zurzeit sind es ${zahl(n.zeitungen)} Tageszeitungen und Lokalausgaben und ${zahl(n.schuelerzeitungen)} Schülerzeitungen.`}</p>

      <h2>Tageszeitungen</h2>
      <p>Aufgenommen sind Zeitungen mit allgemeinem Nachrichtenteil, die mindestens zweimal in der Woche erscheinen, gedruckt oder als E-Paper. Lokalausgaben mit eigenem Titel haben einen eigenen Eintrag. Wochenzeitungen und Anzeigenblätter fehlen.</p>
      <p>Die Gebiete stammen aus den Mediadaten der Verlage, also aus ihren Preislisten und Verbreitungskarten. Jedes Gebiet wurde zweimal unabhängig ausgelesen und verglichen. Welche Unterlage zugrunde liegt, steht bei jeder Zeitung unter „Quellen“. Ist ein Gebiet nur ungefähr bekannt, steht das dabei.</p>
      <p>Gestreifte Gemeinden haben mehrere Lokalzeitungen. Wälder und andere Gebiete ohne Einwohner sind wie ihre Umgebung gefärbt. Benachbarte Zeitungen bekommen verschiedene Farben, eine weitere Bedeutung haben die Farben nicht.</p>
      <p>Die Auflage ist die verkaufte Auflage je Erscheinungstag einschließlich E-Paper, wie sie die Informationsgemeinschaft zur Feststellung der Verbreitung von Werbeträgern (IVW) ausweist. Manche Zeitungen führt die IVW nur gemeinsam oder ohne E-Paper, dann steht das bei der Zahl. Gibt es dort keine, steht hier die Angabe des Verlags oder nichts.</p>

      <h2>Schülerzeitungen</h2>
      <p>Aufgenommen sind Zeitungen, Magazine und Blogs, die Schülerinnen und Schüler einer Schule machen, von der Grundschule bis zur Berufsschule. Gefunden wurden sie auf den Websites der Schulen, in den Siegerlisten der Schülerzeitungswettbewerbe, in der Zeitschriftendatenbank, in der Wikipedia und in Presseberichten.</p>
      <dl>
        <div><dt>{STAND_TEXT.aktiv}</dt><dd>Es gibt einen Nachweis seit dem Schuljahr 2025/26. Oder die Schule stellt die Zeitung heute auf ihrer Website vor, und dort steht kein älteres Datum.</dd></div>
        <div><dt>{STAND_TEXT.ruhend}</dt><dd>Der neueste Nachweis stammt aus den Jahren 2018 bis 2025 oder hat kein Datum. Das gilt auch, wenn die Zeitung noch auf der Schulwebsite steht, die neueste Ausgabe dort aber älter ist.</dd></div>
        <div><dt>{STAND_TEXT.historisch}</dt><dd>Der neueste Nachweis ist älter, oder die Zeitung wurde eingestellt.</dd></div>
      </dl>
      <p>Der Name fehlt, wenn die Schule nur eine Schülerzeitungs-AG erwähnt. Namen von Schülerinnen, Schülern und Lehrkräften stehen hier nicht.</p>

      <h2>Etwas fehlt oder stimmt nicht?</h2>
      <p>Schreib es als <Aussen href={MELDEN}>Hinweis auf GitHub</Aussen> oder an <a href="mailto:info@linusrath.de">info@linusrath.de</a>. Hilfreich ist ein Link, der es belegt.</p>

      <h2>Daten</h2>
      <p>Alle Einträge gibt es zum Herunterladen: <a href="/daten/zeitungen.csv" download>Tageszeitungen (CSV)</a>, <a href="/daten/schuelerzeitungen.csv" download>Schülerzeitungen (CSV)</a>. Der Quelltext liegt auf <Aussen href="https://github.com/rathlinus/zeitungskarte">GitHub</Aussen>.{n && ` Stand der Daten: ${n.stand.split('-').reverse().map(Number).join('.')}.`}</p>
      <ul className="quellen">
        <li>Gemeindegrenzen und Ortsnamen: © GeoBasis-DE / <Aussen href="https://www.bkg.bund.de">BKG</Aussen> 2026, <Aussen href="https://www.govdata.de/dl-de/by-2-0">Datenlizenz Deutschland, Namensnennung 2.0</Aussen></li>
        <li>Hintergrundkarte: © <Aussen href="https://www.openstreetmap.org/copyright">OpenStreetMap</Aussen>-Mitwirkende, aufbereitet von <Aussen href="https://protomaps.com">Protomaps</Aussen></li>
        <li>Postleitzahlen: <Aussen href="https://www.openplzapi.org">OpenPLZ</Aussen>, ODbL</li>
        <li>Schulverzeichnis: <Aussen href="https://jedeschule.codefor.de">JedeSchule</Aussen> und die Schulverzeichnisse der Länder</li>
        <li>Schülerzeitungen in Bibliotheken: <Aussen href="https://zdb-katalog.de">Zeitschriftendatenbank</Aussen> und <Aussen href="https://schularchive.bbf.dipf.de">Schularchive der BBF</Aussen></li>
        <li>Abgeschaltete Websites von Schulen: <Aussen href="https://web.archive.org">Internet Archive</Aussen> und <Aussen href="https://commoncrawl.org">Common Crawl</Aussen></li>
        <li>Auflagen: <Aussen href="https://www.ivw.de">IVW</Aussen></li>
      </ul>
      <p className="fuss"><Verweis href="/impressum">Impressum</Verweis> <Verweis href="/datenschutz">Datenschutz</Verweis></p>
    </article>
  );
}

const Impressum = () => (
  <article className="text">
    <h1>Impressum</h1>
    <p>Linus Rath<br /><a href="mailto:info@linusrath.de">info@linusrath.de</a></p>
    <p>Die Zeitungskarte ist ein privates Projekt ohne Werbung. Zeitungsnamen und Logos gehören den jeweiligen Verlagen und stehen hier nur, um die Zeitungen zu kennzeichnen.</p>
  </article>
);

const Datenschutz = () => (
  <article className="text">
    <h1>Datenschutz</h1>
    <p>Diese Website setzt keine Cookies, zählt keine Besuche und lädt nichts von fremden Servern. Auch Karte und Schriften kommen vom eigenen Server.</p>
    <p>Beim Aufruf speichert der Webserver für 90 Tage die üblichen Protokolldaten: IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browserkennung. Sie dienen nur dem Betrieb und der Abwehr von Angriffen (Art. 6 Abs. 1 Buchst. f DSGVO).</p>
    <p>Wenn du zwischen hellem und dunklem Farbschema wechselst, merkt sich dein Browser die Wahl. Sie wird nicht übertragen.</p>
    <p>Einträge zu Schülerzeitungen nennen die Zeitung und die Schule, keine Personen. Wer einen Eintrag ändern oder entfernen lassen möchte, schreibt an <a href="mailto:info@linusrath.de">info@linusrath.de</a>.</p>
    <p>Verantwortlich: Linus Rath, <Verweis href="/impressum">Impressum</Verweis>. Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung und Widerspruch und kannst dich bei einer Datenschutzaufsichtsbehörde beschweren.</p>
  </article>
);
