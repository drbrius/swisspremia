# Projektstand SwissPremia – Übergabe

Stand: 20. August 2026. Dieses Dokument fasst zusammen, was gebaut wurde, warum es so
gebaut wurde und was offen ist. Gedacht als Einstieg für eine neue Arbeitssitzung.

> **Keine Zugangsdaten in dieser Datei.** Das Repository ist öffentlich. Schlüssel und
> Passwörter gehören ausschliesslich ins Apps Script beziehungsweise in den jeweiligen Dienst.

---

## 1. Was das Geschäft ist

**SwissPremia ist eine Vergleichsplattform, kein Versicherungsvermittler.**

Besucher vergleichen Krankenkassenprämien mit den offiziellen BAG-Daten und fordern eine
Beratung an. Die Anfrage wird gegen Entgelt an einen **lizenzierten Versicherungsvermittler**
weitergegeben, der berät und abschliesst. SwissPremia berät selbst nicht und erhält keine
Abschlussentschädigung von Versicherern.

Das ist wichtig, weil die Website ursprünglich als Vermittler-Site gebaut war und an
21 Stellen etwas anderes behauptete. Alle Texte sind inzwischen korrigiert.
**Diese Unterscheidung nicht wieder verwischen** – sie bestimmt Impressum, Datenschutz und
jeden Einwilligungstext.

| | |
|---|---|
| Betreiber | SwissPremia, Inh. Ramseier, Feldmoosstrasse 1, 8853 Lachen |
| Handelsregister | kein Eintrag |
| Kontakt | info@swisspremia.ch |

---

## 2. Rechtlicher Rahmen

**Telefonische Kaltakquise ist in der Schweiz seit dem 1.9.2024 verboten** (Branchen-
vereinbarung BVV 3.0, vom Bundesrat am 14.8.2024 allgemeinverbindlich erklärt). Als
Kaltakquise gilt der Kontakt zu Personen, die beim betreffenden Versicherer nie oder seit
über 36 Monaten nicht mehr versichert waren.

Die gesamte Akquise ist deshalb auf **Inbound** ausgelegt: Es wird nur kontaktiert, wer
über ein Formular ausdrücklich darum gebeten hat. Die Einwilligung nennt die Weitergabe
an den Vermittler ausdrücklich – ohne das wäre sie als Rechtsgrundlage wertlos.

**Noch anwaltlich zu prüfen:** ob der Vertrag mit den abnehmenden Vermittlern regelt, dass
diese nach der Übergabe zur eigenen verantwortlichen Stelle werden. Die Datenschutz-
erklärung sagt das; der Vertrag sollte es auch sagen.

---

## 3. Was live ist

**https://www.swisspremia.ch** – Vercel deployt automatisch aus GitHub, ein Push ist nach
rund 15 Sekunden online.

| Baustein | Stand |
|---|---|
| Domain, SSL (Let's Encrypt) | läuft, Apex leitet mit 308 auf www |
| Prämienrechner, BAG-Daten 2026, alle 34 Versicherer | läuft |
| Vier Kampagnen-Landingpages | läuft |
| Formular → Lead-Mail + Kundenbestätigung | läuft |
| Google Sheet als Lead-Übersicht | läuft |
| Nachfass-Erinnerung nach 30 Minuten | läuft |
| Google Search Console, Sitemap eingereicht | 5 Seiten erkannt |
| Impressum, Datenschutzerklärung | vollständig |
| Markendateien für Social Media | im Ordner `marke/` |

---

## 4. Technischer Aufbau

Statische Website, kein Build-Schritt, kein Backend.

```
Besucher füllt Formular aus
        │
        ▼  fetch, mode no-cors
Google Apps Script (im Google-Konto des Betreibers)
        │
        ├──► Lead-Mail an info@swisspremia.ch
        ├──► Bestätigung an den Interessenten, mit seinen Angaben
        └──► Zeile im Google Sheet
                 │
                 └──► Versand läuft über Brevo (Absender info@swisspremia.ch)
```

### Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Startseite: Rechner, Zielgruppen, FAQ, Beratungsformular |
| `lp/neu-in-der-schweiz.html` | **Hauptlandingpage**, zweisprachig DE/EN |
| `lp/baby.html`, `lp/junge-erwachsene.html`, `lp/praemien-2027.html` | weitere Zielgruppen |
| `lp/danke.html` | Danke-Seite, `noindex` |
| `js/lead-core.js` | **Zentrale Konfiguration**, Quellen-Tracking, Versand, Auto-Antwort |
| `js/lp.js` | Sprachumschaltung, Formularlogik der Landingpages |
| `js/app.js` | Prämienrechner |
| `tools/lead-webhook.gs` | Apps Script: Mails, Sheet, Erinnerung, Brevo |
| `tools/build_data.js` | erzeugt `data/` aus den BAG-Excel-Dateien |
| `AKQUISE.md` | Akquiseplan, Telefon-Script, Compliance |
| `SOCIAL.md` | Profiltexte, 12 fertige Beiträge, Kampagnen-Setup |

### Konten und Dienste

| Dienst | Wofür | Zugang |
|---|---|---|
| GitHub `drbrius/swisspremia` | Quellcode, öffentlich | Token in der Windows-Anmeldeinformationsverwaltung |
| Vercel, Projekt `swisspremia` | Hosting, Auto-Deploy | CLI war abgemeldet |
| Hostpoint (seit 02.12.2026, vorher Swizzonic) | Domain und DNS, Postfach | Control Panel |
| Google Apps Script + Sheet | Lead-Verarbeitung | Google-Konto drbrius@gmail.com |
| Brevo | E-Mail-Versand, 300/Tag gratis | Konto „Swisspremia" |
| Google Search Console | Domain-Property | verifiziert per TXT |

### DNS bei Hostpoint

Seit 02.12.2026 liegen Domain, DNS und Postfach bei Hostpoint (Nameserver
`ns.hostpoint.ch`, `ns2.hostpoint.ch`, `ns3.hostpoint.ch`). Am selben Tag
direkt bei allen drei Nameservern geprüft. Hostpoint legt beim Einrichten
eigene Standardwerte an (A, AAAA und `*` auf den Hostpoint-Webserver) –
die AAAA-Einträge sind gelöscht, A und `*` zeigen auf Vercel. Autoritativ
abfragen: `Resolve-DnsName -Server ns.hostpoint.ch`. Ältere Abschnitte
weiter unten, die Swizzonic nennen, beschreiben den Stand davor.

```
swisspremia.ch          A      216.150.1.1              (Vercel)
*.swisspremia.ch        A      216.150.1.1
www                     CNAME  f4074d37bb8b0f91.vercel-dns-016.com
swisspremia.ch          MX     mx1.mail.hostpoint.ch, mx2.mail.hostpoint.ch
swisspremia.ch          TXT    v=spf1 redirect=spf.mail.hostpoint.ch
swisspremia.ch          TXT    brevo-code:...
swisspremia.ch          TXT    google-site-verification=...
brevo1._domainkey       CNAME  b1.swisspremia-ch.dkim.brevo.com
brevo2._domainkey       CNAME  b2.swisspremia-ch.dkim.brevo.com
_dmarc                  TXT    v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com
```

---

## 5. Mehrere Marken auf einer Lead-Liste

Ziel sind bis zu 20 Websites, die alle in dieselbe Lead-Liste einzahlen. Jede
Anfrage trägt die Marke, aus der sie stammt.

### Wie eine Marke entsteht

```
node tools/neue-marke.js kassenklar     # eine Marke
node tools/neue-marke.js --alle         # alle aus tools/marken.json
```

Der Generator nimmt die Website im Projektstamm als Vorlage und schreibt
`sites/<id>/` neu. Drei Dinge gehören zu einer Marke:

| Datei | Inhalt |
|---|---|
| `tools/marken.json` | Name, Domain, E-Mail, Farben, Icon-Zeichen |
| `tools/themes/<id>.css` | das Design – **von Hand geschrieben** |
| `abschnitte` in `marken.json` | Reihenfolge der Abschnitte auf der Startseite |
| `texte` in `marken.json` | woertliche Textersetzungen |
| `tools/logos/<id>.svg` | gezeichnetes Logo, ersetzt die CSS-Bildmarke |
| `sites/<id>/` | Ergebnis, wird bei jedem Lauf überschrieben |

**Nie in `sites/` arbeiten.** Alles dort ist Ergebnis. Änderungen gehören in die
Vorlage im Projektstamm oder in das Theme, danach neu erzeugen.

Der Generator weigert sich, eine Marke ohne eigenes Theme zu bauen. Eine reine
Farbkopie wäre für Google eine Dublette und für Besucher nicht unterscheidbar –
lieber ein Fehler als zwanzig gleich aussehende Seiten.

### Wie die Zuordnung funktioniert

In `js/lead-core.js` stehen zwei Zeilen je Marke:

```js
SITE_ID: "kassenklar",
SITE_NAME: "Kassenklar",
```

`SITE_NAME` reist als Feld `Website` mit jedem Lead an **denselben** Webhook und
landet in der neuen Sheet-Spalte `Website`, direkt hinter `Status`. Ausserdem
steht die Marke im Betreff der Lead-Mail. In der Kundenbestätigung erscheint sie
nicht – der Interessent hat mit den anderen Marken nichts zu tun.

Das Apps Script gleicht fehlende Spalten in einem bestehenden Sheet selbst an
(`spaltenAngleichen`). Ohne das wären beim ersten Lead nach der Umstellung alle
Werte um eine Spalte verrutscht.

### Reihenfolge der Abschnitte

Die Startseite der Vorlage hat sechs Abschnitte mit `id`: `rechner`, `situation`,
`warum`, `ablauf`, `fragen`, `beratung`. Das Feld `abschnitte` in `marken.json`
bestimmt, in welcher Reihenfolge sie erscheinen.

Umsortiert wird **im Dokument**, nicht per CSS-`order`. Wer die Seite mit der
Tastatur bedient oder vorlesen laesst, folgt der Reihenfolge im HTML – eine rein
optische Umsortierung wuerde beides auseinanderlaufen lassen.

Stimmt die Liste nicht mit der Vorlage ueberein, bricht der Generator ab und
nennt den fehlenden Abschnitt. Eine Startseite ohne Formular faellt beim
Durchklicken nicht zwingend auf – deshalb lieber ein Fehler.

### Icons

`tools/icons.js` erzeugt die komplette Favicon-Familie aus den Farbangaben in
`marken.json` – SVG, vier PNG-Grössen, apple-touch-icon und ein ICO mit 16, 32
und 48 Pixeln. Keine Fremdpakete, nur `zlib` aus Node. Das ICO enthält BMP-Daten
statt PNG, siehe den Fallstrick weiter unten.

### Deployment einer Marke

Ein Vercel-Projekt je Marke, **Root Directory** auf `sites/<id>` gesetzt, eigene
Domain darauf. Alle Projekte hängen am selben GitHub-Repository. Ein Push
aktualisiert damit alle Marken gleichzeitig.

### Ratgeber – nur auf swisspremia.ch

Unter `/ratgeber/` liegen zwölf Ratgeber zu drei Suchbegriff-Familien: Kassenwechsel
(Fristen, Kündigung, Franchise, Modelle, Zusatzversicherung), Region (Prämienregionen,
Zürich, Bern, Umzug) und Alter (Kinder, 19–25, ab 26). Jede Seite hat Article-,
FAQPage- und BreadcrumbList-Markup, Canonical, Open Graph und steht in der Sitemap.

```
node tools/build_ratgeber.js      # Inhalte aus tools/ratgeber-inhalte.js, schreibt
                                  # ratgeber/ und die komplette sitemap.xml
```

**Die Ratgeber werden bewusst nicht auf andere Marken kopiert.** Derselbe Text auf
zwanzig Domains wäre eine Dublette und würde allen Marken zusammen schaden. Der
Marken-Generator übernimmt den Ordner nicht und entfernt Navigationslink und
Sitemap-Einträge (`ratgeberVerweiseEntfernen`). Andere Marken brauchen eigene Texte.

**Keine Prämienbeträge in den Ratgebern.** Fristen, Franchisestufen und Selbstbehalt
stehen im Gesetz und ändern sich selten; Preise gehören in den Rechner, wo sie aus
den BAG-Daten kommen. Ein Ratgeber mit eingetippten Beträgen ist nach einem Jahr
falsch, ohne dass es jemand merkt.

### Reels als Code (tools/reels)

Sechs Reels in 9:16 mit Text im Bild und Stimme, gebaut mit Remotion. Die Inhalte
stehen in `tools/reels/src/reels.js` – je Szene Bildtext, Sprechtext und Mindestdauer.
Liegt eine Tonspur vor, wird die Szene so lang wie der Ton; sonst gilt die Mindestdauer.

```
cd tools/reels
npm install
$env:ELEVENLABS_API_KEY = "..."          # nur fuer dieses Fenster
$env:ELEVENLABS_VOICE_ID = "XrExE9yKIg1WjnnlVkGX"   # Matilda; jede andere geht
npm run stimme                            # erzeugt public/audio/*.mp3, ueberspringt Vorhandenes
npm run render                            # schreibt out/*.mp4
```

**Der ElevenLabs-Schluessel kommt nur aus der Umgebung**, nie in eine Datei im
Repository – es ist oeffentlich. Der Schluessel, der im Oktober 2026 benutzt wurde, stand
im Chat und ist zu erneuern.

**Der mitgelieferte Chrome Headless startet auf diesem Rechner nicht** (`spawn EFTYPE`,
vermutlich weil das Projekt in OneDrive liegt). `render.js` nimmt deshalb den installierten
Chrome oder Edge. Das gilt auch fuer `npx remotion still` und `compositions`: immer
`--browser-executable` mitgeben.

Die Tonspuren sind eingecheckt (104 Dateien, 6,3 MB), die Videos nicht.

**Serie 2 (24.10.2026): fuenfzehn Reels mit Grafik**, alle auf Deutsch, 15-22 s. Die
fuenfzehn Grafikszenen (Kalender, Brief, Selbstbehalt, Modelle, Karte, Familie,
Zeitstrahl, Schalter, Tacho, Schloss, Muenzen, Checkliste, Treppe, Raster, Jahresring)
stehen in `src/Grafik.jsx`, die gemeinsame Bewegungsschicht in `src/Bausteine.jsx`:
driftender Hintergrund, Wort-fuer-Wort-Typografie mit Schaerfe-Einzug, Szenenuebergaenge,
Pulsringe, Fortschrittsstrich. Alle 21 Reels teilen sie.

**Rendern im Vordergrund, in Gruppen von vier bis fuenf.** Ein Hintergrund-Render wurde
beim Ende der Sitzungsantwort abgebrochen. Vor dem Rendern Standbilder mit
`npx remotion still` pruefen – die Sichtung hat sechs Layoutfehler gefunden, die im Code
nicht sichtbar waren (Umschlag auf dem Gebaeude, Text auf dem Bogen, Figur in der Stufe).

**Karussells (28.10.2026): zwei Bild-Beitraege je Tag zusaetzlich zu den Reels.** Vier
Formate in `tools/reels/funnel/karussell.js` – Fakt des Tages (20 KVG-Fakten), Mythos-Check
(die zwoelf Mythen mit Stempel), Zahl des Tages (eine Zahl aus den BAG-Praemien je Region)
und Kanton-Steckbrief (Tabelle je Kanton) –, Folien-Design in `src/Karussell.jsx`
(1080 × 1350, Fraunces als Serife neben Figtree, Unsplash-Fotos als 4:5-Zuschnitt). Gleiche
Kette wie die Reels: Planeintrag mit `typ: "karussell"`, Rendern als JPEG, Upload je Folie,
Veroeffentlichung als CAROUSEL ueber `posten.js`. Sichtpruefung mit `npm run karussell`.
Doku in `tools/reels/FUNNEL.md`, Abschnitt «Karussells».

### Kantonsseiten mit echten Prämientabellen (nur SwissPremia)

Unter `/kantone/` liegt je Kanton eine Seite mit den günstigsten Angeboten je Prämienregion
(Erwachsene Franchise 300, junge Erwachsene, Kinder Franchise 0), Beispielorten, FAQ mit
konkreten Zahlen und Article-/FAQPage-/BreadcrumbList-Markup – 26 Seiten plus Übersicht.

```
node tools/build_kantone.js      # liest data/praemien.js und data/plz.js
```

Grund: Der Rechner rendert seine Zahlen erst im Browser; Suchmaschinen und Antwortmaschinen
lesen statisches HTML. Diese Seiten sind der Ort, an dem die Zahlen zitierbar stehen. Kein
Doorway-Netzwerk: eigene Zahlen, eigene Regionen, eigene Orte je Seite. Der Marken-Generator
entfernt die Verweise wie bei den Ratgebern. `llms.txt` im Stamm beschreibt die Seite für
Antwortmaschinen.

### Prämiendaten 2027 – neue Quelle, neuer Modellschnitt

Seit 2027 gibt es das Gesamtverzeichnis auf priminfo nur noch als PDF. Die Daten kommen als
`Prämien_CH.csv` vom offenen Datenportal (opendata.swiss, Datensatz «health-insurance-premiums»),
rund 26 MB, 220 000 Zeilen:

```
node tools/build_data.js <Pfad zur Praemien_CH.csv>
```

Dazu `tools/regionen-<Jahr>.xlsx` (priminfo, Prämienregionen, Blatt B_NPA) und optional
`tools/versicherer-*.xlsx` (Namen). Beide brauchen das npm-Paket xlsx: `npm i --no-save xlsx`
im Stamm, ohne package.json. Die Codes haben sich geändert (`PR_REG_1`, `AKA_03_ERW`,
`MIT_UNF`, `FRA_06_E_2500`), das Skript kennt sie.

**Das BAG trennt Hausarzt und HMO nicht mehr** – beides ist `PRAXIS`. Die vier Modelle der
Website sind deshalb neu: Standard, Hausarzt-/HMO, Telmed/digital, flexibel. 32 Versicherer
statt 34. Die Jahreszahl steht im Datensatz und wird nirgends mehr von Hand gepflegt – ausser
in Titeln, Descriptions und Texten der HTML-Vorlagen, dort per Suchen/Ersetzen.

Der Reel-Funnel liest dieselbe Datei: `tools/reels/funnel/daten.js` kennt die Modelle seit
28.10.2026 als Standard, Hausarzt (= Hausarzt/HMO), Telmed, Flex – vorher stand dort noch
die alte Reihenfolge mit HMO an dritter Stelle, was Telmed-Angebote als HMO beschriftet
haette.

### Der Vorbehalt, der bleibt

20 fast identische Vergleichsseiten sind in Googles Spam-Richtlinien als
Doorway-Netzwerk beschrieben. Die übliche Folge ist keine Abstrafung einzelner
Seiten, sondern aller zusammen – swisspremia.ch eingeschlossen. Für bezahlten
Verkehr und Direktzugriffe funktioniert der Aufbau, für organische Suche ist er
ein Risiko.

Wer das Risiko klein halten will, gibt jeder Marke einen eigenen Blickwinkel
statt nur einer eigenen Farbe: eigene Zielgruppe, eigene Texte, eigene Fragen im
Formular. Der Generator erzwingt bereits ein eigenes Theme; eigene Inhalte sind
der nächste Schritt und Handarbeit.

---

## 6. Entscheidungen, die nicht rückgängig gemacht werden sollten

**formsubmit.co ist abgeschaltet.** Der Dienst war am 14.8.2026 über Stunden nicht
erreichbar (HTTP 000), hat dabei Leads verschluckt und den Notfall-Pfad ausgelöst, der
ungefragt das Mailprogramm des Besuchers öffnete. `FORMSUBMIT_AKTIV` steht auf `false`.
Nicht ohne Not reaktivieren.

**Kein ungefragtes Mailprogramm mehr.** Schlägt der Versand fehl, bleibt das Formular
stehen und zeigt eine Meldung mit «Erneut senden» und einem anklickbaren Mail-Link.
Es öffnet sich nichts von selbst.

**Versand über Brevo, nicht über Gmail.** `MailApp.sendEmail()` kennt die Option `from`
nicht und ignoriert sie stillschweigend. Nur `GmailApp` kann den Absender ändern, und auch
nur auf einen in Gmail bestätigten Alias. Der Alias scheiterte am SMTP-Server von Swizzonic
(Authentifizierungsfehler). Deshalb Brevo. Fällt Brevo aus, fällt das Skript automatisch
auf Gmail zurück.

**Telegram wurde entfernt.** Der Betreiber wollte einen reinen E-Mail-Weg.

**Auto-, Hausrat- und Haftpflicht-Rechner wurden entfernt.** Nur Krankenkasse, weil dafür
amtliche Daten existieren. Die früheren Marktspannen-Kalibrierungen sind hinfällig.

**Nur eine Zielgruppe bekommt Werbebudget: Neuzuzüger.** Gesetzlicher Kaufzwang, kein
bestehender Berater, ganzjährig, dünne Konkurrenz auf Englisch. Die anderen drei laufen
organisch. CHF 300 auf vier Kampagnen verteilt kämen nie aus der Lernphase.

**Auf den Landingpages steht die Botschaft vor dem Formular**, auch auf dem Handy. Wer
zuerst ein Formular sieht und nicht weiss wofür, füllt es nicht aus.

**Auf der Neuzuzüger-Seite gibt es keine Fragen zur heutigen Kasse.** Wer neu zuzieht, hat
noch keine – die Felder wären sinnlose Reibung auf der einzigen bezahlten Landingpage.

---

## 7. Gelernte Fallstricke

**Das Apps Script wird durch einen Push nicht aktualisiert.** Es liegt im Google-Konto.
Nach jeder Änderung: Inhalt von `tools/lead-webhook.gs` in den Editor kopieren, dann
*Bereitstellen ▸ Bereitstellungen verwalten ▸ Stift ▸ Neue Version*. Wählt man
«Neue Bereitstellung», ändert sich die URL und `WEBHOOK_URL` muss nachgezogen werden.

**Swizzonic hängt die Domain an den Datensatznamen an.** `@` eintippen ergibt
`@.swisspremia.ch` und funktioniert nicht. Stattdessen `swisspremia.ch` schreiben.

**Es darf nur einen SPF-Eintrag geben.** Zwei nebeneinander machen beide ungültig – dann
landet auch die normale Swizzonic-Post im Spam.

**Der lokale Testserver `npx serve` verwirft Query-Parameter**, wenn er `/pfad.html` auf
`/pfad` umleitet. Für UTM-Tests die URL ohne `.html` aufrufen.

**Google akzeptiert kein `data:`-URI als Favicon.** Es braucht echte Dateien unter einer
abrufbaren URL. Der Favicon-Crawler ist ein eigener Vorgang und braucht Tage bis Wochen.

**Bilder in E-Mails werden standardmässig blockiert.** Das Kopfband ist deshalb aus
Tabellenzellen gezeichnet, nicht als Bilddatei geladen.

**Prüfen statt glauben.** Mehrfach meldete eine Oberfläche Erfolg, während die Messung von
aussen das Gegenteil zeigte – Brevo meldete «Authentifiziert», bevor die DNS-Einträge
publiziert waren. Autoritativ abfragen: `Resolve-DnsName -Server dns1.swizzonic.ch`.

---

## 8. Offene Punkte

### Dringend

**Brevo-API-Schlüssel austauschen.** Der aktuell im Apps Script hinterlegte Schlüssel wurde
im Chat im Klartext übermittelt und gilt damit als offengelegt. In Brevo neu erzeugen, alten
löschen und den neuen als **Skripteigenschaft** `BREVO_API_SCHLUESSEL` eintragen
(Apps Script ▸ Zahnrad ▸ Skripteigenschaften), nicht mehr im Code. Dann `versandPruefen()`
ausführen – im Protokoll muss «BREVO» stehen.

**Achtung beim Aktualisieren des Skripts (seit 27.11.2026 behoben):** Bis dahin stand der
Schlüssel im Code. Wer eine neue Fassung aus dem Repo hineinkopierte, überschrieb ihn mit dem
leeren Wert – danach gingen alle Bestätigungen über Gmail raus und landeten bei Besuchern im
Spam. Seit dem Umzug in die Skripteigenschaften übersteht der Schlüssel jedes Ersetzen.

**Meta-Werbekonto.** Der einzige Kanal, der kurzfristig Leads bringt. Die Prüfung dauert
24–48 Stunden und ist der Engpass. Alles Weitere steht in `SOCIAL.md`.

### Vor dem Kampagnenstart

- **Testdaten löschen**: rund zehn Einträge im Google Sheet und im Postfach
- **SPF um Brevo ergänzen** – bestehende Zeile bearbeiten, nicht ergänzen:
  `v=spf1 a mx include:spf.webapps.net include:spf.brevo.com ~all`
- **Prüfen, ob die Kundenbestätigung aktuell ist**: Sie muss sagen «leiten Ihre Anfrage an
  einen lizenzierten Versicherungsvermittler weiter», nicht «melden uns telefonisch»
- **Facebook-Seite** mit mindestens drei Beiträgen füllen, bevor Anzeigen laufen

### Optional

- `BERATER_TELEFON`, `WHATSAPP_NUMMER`, `TERMIN_URL` in `js/lead-core.js` – solange leer,
  bleiben die Schaltflächen auf der Danke-Seite ausgeblendet
- Vorname des Inhabers im Impressum ergänzen (sicherere Form als nur der Nachname)
- Prämiendaten Ende September auf 2027 aktualisieren, siehe README

---

## 9. Was als Nächstes ansteht

Die Technik ist fertig. **Was fehlt, ist Verkehr.**

SEO liefert frühestens in Monaten – für «Krankenkasse vergleichen» stehen comparis.ch und
bonus.ch mit zwanzig Jahren Vorsprung. Gewinnbar sind die Nischen, auf die die
Landingpages ausgerichtet sind, und auch die brauchen Zeit.

Das ursprüngliche Ziel waren fünf Leads bis zum 21. August. Dieser Termin ist verstrichen,
weil das Werbekonto nie eingerichtet wurde. Der Erwartungswert bleibt: **5–14 verwertbare
Leads für CHF 200** über Meta Lead Ads mit Instant Forms.

Der nächste sinnvolle Schritt ist das Werbekonto – nicht ein weiteres Detail an der Website.
