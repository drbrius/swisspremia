/* =========================================================================
   Kantonsseiten mit echten Praemientabellen

       node tools/build_kantone.js

   Schreibt kantone/index.html und je Kanton kantone/<slug>.html aus
   data/praemien.js und data/plz.js – denselben Daten wie der Rechner.

   Warum: Der Rechner rendert seine Zahlen erst im Browser. Suchmaschinen
   und Antwortmaschinen lesen statisches HTML; fuer sie war die Seite bisher
   ein leeres Formular. Diese Seiten zeigen die Zahlen im HTML, mit Quelle
   und Datum – genau das, was zitiert wird.

   Das ist kein Doorway-Netzwerk: Jede Seite hat eigene Zahlen, eigene
   Regionen, eigene Orte. Die Seiten gehoeren nur zu swisspremia.ch; der
   Marken-Generator entfernt die Verweise (siehe neue-marke.js).

   Reihenfolge: build_data.js -> build_kantone.js -> build_ratgeber.js
   (schreibt die Sitemap mit allen Seiten) -> neue-marke.js
   ========================================================================= */
"use strict";

const fs = require("fs");
const path = require("path");

const STAMM = path.join(__dirname, "..");
const ZIEL = path.join(STAMM, "kantone");
const BASIS = "https://www.swisspremia.ch";
const MARKE = "SwissPremia";
/* STAND=2026-10-26 haelt das Datum fest, wenn nur das Seitengeruest neu
   gebaut wird und die Praemiendaten gleich bleiben. */
const HEUTE = process.env.STAND || new Date().toISOString().slice(0, 10);
/* Google will im Article-Markup Datum mit Uhrzeit und Zeitzone. */
const ZEITPUNKT = HEUTE + "T08:00:00+01:00";

/* Daten laden wie der Browser. */
global.window = {};
require(path.join(STAMM, "data", "praemien.js"));
require(path.join(STAMM, "data", "plz.js"));
const KK = global.window.KK_DATA;
const PLZ = global.window.PLZ_DATA;
const JAHR = KK.jahr;

const KANTONE = [
  ["AG", "Aargau", "aargau"], ["AI", "Appenzell Innerrhoden", "appenzell-innerrhoden"],
  ["AR", "Appenzell Ausserrhoden", "appenzell-ausserrhoden"], ["BE", "Bern", "bern"],
  ["BL", "Basel-Landschaft", "basel-landschaft"], ["BS", "Basel-Stadt", "basel-stadt"],
  ["FR", "Freiburg", "freiburg"], ["GE", "Genf", "genf"], ["GL", "Glarus", "glarus"],
  ["GR", "Graubünden", "graubuenden"], ["JU", "Jura", "jura"], ["LU", "Luzern", "luzern"],
  ["NE", "Neuenburg", "neuenburg"], ["NW", "Nidwalden", "nidwalden"], ["OW", "Obwalden", "obwalden"],
  ["SG", "St. Gallen", "st-gallen"], ["SH", "Schaffhausen", "schaffhausen"], ["SO", "Solothurn", "solothurn"],
  ["SZ", "Schwyz", "schwyz"], ["TG", "Thurgau", "thurgau"], ["TI", "Tessin", "tessin"], ["UR", "Uri", "uri"],
  ["VD", "Waadt", "waadt"], ["VS", "Wallis", "wallis"], ["ZG", "Zug", "zug"], ["ZH", "Zürich", "zuerich"]
];

/* ------------------------------------------------------------ Helfer */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const chf = (n) => "CHF " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
const chf2 = (n) => "CHF " + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
const bildUrl = (id, w, h) => `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=entropy&w=${w}&h=${h}&q=70`;
const BILD = "photo-1454165804606-c3d57bc86b40";

/* Regionen und Beispielorte je Kanton aus den PLZ-Daten. */
function regionenVon(kt) {
  const orte = {};
  for (const plz in PLZ) for (const [ort, k, reg] of PLZ[plz]) {
    if (k !== kt) continue;
    (orte[reg] = orte[reg] || new Set()).add(ort);
  }
  return Object.keys(orte).map(Number).sort().map((reg) => ({
    reg, anzahl: orte[reg].size,
    beispiele: [...orte[reg]].filter((o) => o.length < 22).sort((a, b) => a.localeCompare(b, "de")).slice(0, 6)
  }));
}

function angebote(kt, reg, alter, franchise, n) {
  const liste = KK.praemien[`${kt}${reg}|${alter}|${franchise}|M`] || [];
  return liste.slice(0, n).map(([v, mo, p]) => ({ kasse: KK.versicherer[v], modell: KK.modelle[mo], monat: p, jahr: p * 12 }));
}

/* -------------------------------------------------------- Bausteine */
function jsonld(o) { return '  <script type="application/ld+json">\n  ' + JSON.stringify(o, null, 2).replace(/\n/g, "\n  ") + "\n  </script>\n"; }

function kopf(o) {
  const url = BASIS + o.pfad, titel = esc(o.titel + " | " + MARKE), beschr = esc(o.beschreibung), og = bildUrl(BILD, 1200, 630);
  return `<!DOCTYPE html>
<html lang="de-CH">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${titel}</title>
  <meta name="description" content="${beschr}">
  <link rel="canonical" href="${url}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="geo.region" content="CH${o.kt ? "-" + o.kt : ""}">

  <meta property="og:type" content="article">
  <meta property="og:locale" content="de_CH">
  <meta property="og:site_name" content="${MARKE}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${titel}">
  <meta property="og:description" content="${beschr}">
  <meta property="og:image" content="${og}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${titel}">
  <meta name="twitter:description" content="${beschr}">
  <meta name="twitter:image" content="${og}">

${o.jsonld}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preload" as="image" href="${bildUrl(BILD, 720, 900).replace("q=70", "q=45")}" media="(max-width: 700px)" fetchpriority="high">
  <link rel="preload" as="image" href="${bildUrl(BILD, 1440, 810).replace("q=70", "q=55")}" media="(min-width: 701px)" fetchpriority="high">
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Figtree:wght@300;400;500;600;700&display=swap" onload="this.onload=null;this.rel='stylesheet'">
  <noscript>
    <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  </noscript>
  <link rel="stylesheet" href="/css/style.css">
  <link rel="stylesheet" href="/css/lp.css">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <style>
    .kt-text h2 { font-size: 1.45rem; margin: 44px 0 12px; }
    .kt-text h3 { font-size: 1.1rem; margin: 26px 0 10px; color: var(--slate-tief); }
    .kt-text p, .kt-text li { font-size: 1.02rem; line-height: 1.7; }
    .kt-text ul { margin: 10px 0 10px 22px; }
    .kt-kern { background: var(--creme); border-left: 3px solid var(--gold); padding: 18px 22px; border-radius: var(--radius); margin: 22px 0; font-size: 1.02rem; line-height: 1.65; }
    .kt-tabelle-wrap { overflow-x: auto; margin: 10px 0 6px; }
    .kt-tabelle { width: 100%; border-collapse: collapse; font-size: .95rem; min-width: 560px; }
    .kt-tabelle th, .kt-tabelle td { padding: 10px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
    .kt-tabelle th { font-size: .78rem; letter-spacing: .08em; text-transform: uppercase; color: var(--text-soft); font-weight: 600; }
    .kt-tabelle td.zahl, .kt-tabelle th.zahl { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .kt-tabelle tr:first-child td { font-weight: 600; color: var(--slate-tief); }
    .kt-hinweis { font-size: .82rem; color: var(--text-soft); margin: 6px 0 0; line-height: 1.55; }
    .kt-stand { margin-top: 36px; font-size: .82rem; color: var(--text-soft); }
    .kt-weiter { margin-top: 56px; }
    .kt-weiter h2 { font-size: 1.25rem; margin-bottom: 18px; }
    .kt-karten .lp-fact h3 { font-size: 1rem; }
    .kt-karten .lp-fact h3 a { color: inherit; text-decoration: none; }
    .kt-karten .lp-fact h3 a:hover { color: var(--petrol); }
    .kt-karten .lp-fact .kt-preis { font-size: 1.35rem; font-weight: 600; color: var(--petrol); margin: 6px 0 2px; }
    .brotkrumen { font-size: .82rem; color: var(--text); margin-bottom: 18px; }
    .brotkrumen a { color: inherit; }
    .ratgeber-hero { --hero-bild: url("${bildUrl(BILD, 1440, 810).replace("q=70", "q=55")}"); }
    @media (max-width: 700px) { .ratgeber-hero { --hero-bild: url("${bildUrl(BILD, 720, 900).replace("q=70", "q=45")}"); } }${o.stil || ""}
  </style>
</head>
<body>
`;
}

function kopfzeile() {
  return `<header class="topbar">
  <div class="container topbar-inner">
    <a href="/" class="logo">
      <span class="logo-cross" aria-hidden="true"></span>
      <span>Swiss<strong>Premia</strong> <small>Krankenkassen-Vergleich</small></span>
    </a>
    <nav class="nav">
      <a href="/#rechner">Prämien vergleichen</a>
      <a href="/kantone/">Kantone</a>
      <a href="/ratgeber/">Ratgeber</a>
      <a href="/#beratung" class="btn btn-small btn-primary">Kostenlose Beratung</a>
    </nav>
  </div>
</header>

<main>

`;
}

function fusszeile() {
  return `</main>

<footer class="footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <div class="logo footer-logo"><span class="logo-cross" aria-hidden="true"></span> Swiss<strong>Premia</strong></div>
        <p>Unabhängiger Krankenkassenvergleich für die Schweiz. Kostenlos und unverbindlich.</p>
      </div>
      <div>
        <h2>Datenquelle</h2>
        <p>Krankenkassen-Prämien ${JAHR}: Bundesamt für Gesundheit (BAG),<br>
        <a href="https://www.priminfo.admin.ch" target="_blank" rel="noopener">priminfo.admin.ch</a> · <a href="/kantone/">Alle Kantone</a> · <a href="/praemienregion/">Prämienregion nach PLZ</a> · <a href="/ratgeber/">Ratgeber</a></p>
      </div>
      <div>
        <h2>Rechtliches</h2>
        <p>Alle Angaben ohne Gewähr. Der Leistungskatalog der Grundversicherung ist gesetzlich festgelegt und bei allen Kassen identisch. SwissPremia ist eine Vergleichsplattform und selbst kein Versicherungsvermittler: Ihre Angaben gehen an einen lizenzierten Vermittler, der Sie berät. Einzelheiten in der <a href="/datenschutz.html">Datenschutzerklärung</a>.</p>
      </div>
    </div>
    <p class="copyright">© 2026 SwissPremia · <a href="/impressum.html">Impressum</a> · <a href="/datenschutz.html">Datenschutz</a></p>
  </div>
</footer>

<script src="/js/lead-core.js" defer></script>
</body>
</html>
`;
}

function tabelle(zeilen, hinweis) {
  if (!zeilen.length) return "<p class=\"kt-hinweis\">Für diese Kombination liegen keine Tarife vor.</p>";
  return `<div class="kt-tabelle-wrap"><table class="kt-tabelle">
<thead><tr><th>#</th><th>Krankenkasse</th><th>Modell</th><th class="zahl">Prämie / Monat</th><th class="zahl">Prämie / Jahr</th></tr></thead>
<tbody>
${zeilen.map((z, i) => `<tr><td>${i + 1}</td><td>${esc(z.kasse)}</td><td>${esc(z.modell)}</td><td class="zahl">${chf2(z.monat)}</td><td class="zahl">${chf(z.jahr)}</td></tr>`).join("\n")}
</tbody></table></div>
<p class="kt-hinweis">${hinweis}</p>`;
}

/* ----------------------------------------------------------- Seiten */
function kantonSeite([kt, name, slug]) {
  const regionen = regionenVon(kt);
  const url = BASIS + "/kantone/" + slug + ".html";
  const erste = regionen[0];
  const top = angebote(kt, erste.reg, "E", 300, 10);
  const guenstig = top[0];
  const teuerst = top[top.length - 1];
  const mehrereRegionen = regionen.length > 1;
  const regionText = mehrereRegionen
    ? `${regionen.length} Prämienregionen`
    : "eine einzige Prämienregion – dieselbe Kasse kostet im ganzen Kanton gleich viel";

  /* Spanne ueber alle Regionen: guenstigstes Standard-Angebot je Region. */
  const spanne = regionen.map((r) => { const a = angebote(kt, r.reg, "E", 300, 1)[0]; return a ? a.monat : null; }).filter(Boolean);

  const beschreibung = `Krankenkassenvergleich Kanton ${name} ${JAHR}: die günstigsten Krankenkassen je Prämienregion für Erwachsene, junge Erwachsene und Kinder. Offizielle BAG-Prämien, ab ${guenstig ? chf2(guenstig.monat) : "–"} pro Monat.`;

  const faq = [
    { f: `Wie viele Prämienregionen hat der Kanton ${name}?`,
      a: mehrereRegionen
        ? `Der Kanton ${name} ist in ${regionen.length} Prämienregionen eingeteilt. Massgebend ist die Wohngemeinde. Region 1 ist in der Regel die teuerste, Region ${regionen.length} die günstigste.`
        : `Der Kanton ${name} hat eine einzige Prämienregion. Dieselbe Kasse kostet im ganzen Kanton gleich viel.` },
    { f: `Welche Krankenkasse ist im Kanton ${name} ${JAHR} am günstigsten?`,
      a: guenstig
        ? `Für Erwachsene mit Franchise CHF 300 und Unfalldeckung ist ${JAHR} in Prämienregion ${erste.reg || 1} das günstigste Angebot ${guenstig.kasse} im ${guenstig.modell} mit ${chf2(guenstig.monat)} pro Monat (BAG-Prämiendaten ${JAHR}). Mit höherer Franchise sinkt die Prämie deutlich.`
        : `Für diese Kombination liegen keine Daten vor.` },
    { f: `Wie gross ist der Unterschied zwischen günstigster und teurer Kasse im Kanton ${name}?`,
      a: guenstig && teuerst && top.length > 1
        ? `Allein unter den zehn günstigsten Angeboten in Region ${erste.reg || 1} liegen ${chf(Math.round((teuerst.monat - guenstig.monat) * 12))} pro Jahr – bei gesetzlich identischen Leistungen. Zu teureren Kassen ist der Abstand noch grösser.`
        : `Die Unterschiede zwischen den Kassen betragen bei identischen Leistungen oft mehrere hundert bis über tausend Franken pro Jahr.` },
    { f: `Wo beantrage ich im Kanton ${name} die Prämienverbilligung?`,
      a: `Die Prämienverbilligung ist kantonal geregelt. Zuständig ist die vom Kanton ${name} bezeichnete Stelle, meist die Ausgleichskasse oder Sozialversicherungsanstalt. In vielen Kantonen müssen Sie den Antrag selbst stellen.` }
  ];

  const ld = jsonld({
    "@context": "https://schema.org", "@type": "Article",
    "headline": `Krankenkassenvergleich Kanton ${name} ${JAHR}`,
    "description": beschreibung, "image": bildUrl(BILD, 1200, 630),
    "datePublished": ZEITPUNKT, "dateModified": ZEITPUNKT, "inLanguage": "de-CH", "mainEntityOfPage": url,
    "author": { "@type": "Organization", "name": MARKE, "url": BASIS + "/" },
    "publisher": { "@type": "Organization", "name": MARKE, "url": BASIS + "/" },
    "about": { "@type": "AdministrativeArea", "name": `Kanton ${name}`, "containedInPlace": { "@type": "Country", "name": "Schweiz" } },
    /* Google wertet jeden Dataset-Block aus (Search Console › Datensätze):
       description ist Pflicht, creator muss Organization oder Person sein
       (GovernmentOrganization wird abgelehnt), license wird empfohlen. Die
       Lizenz ist die des BAG-Datensatzes auf opendata.swiss. */
    "isBasedOn": {
      "@type": "Dataset",
      "name": `Prämien der obligatorischen Krankenpflegeversicherung ${JAHR}`,
      "description": `Offizielle Prämien ${JAHR} der obligatorischen Krankenpflegeversicherung (Grundversicherung) aller in der Schweiz zugelassenen Krankenversicherer, nach Kanton, Prämienregion, Altersgruppe, Franchise, Unfalldeckung und Versicherungsmodell. Herausgegeben vom Bundesamt für Gesundheit (BAG).`,
      "url": "https://opendata.swiss/de/dataset/health-insurance-premiums",
      "sameAs": "https://www.priminfo.admin.ch/",
      "license": "https://opendata.swiss/de/terms-of-use#terms_by",
      "isAccessibleForFree": true,
      "creator": { "@type": "Organization", "name": "Bundesamt für Gesundheit (BAG)", "url": "https://www.bag.admin.ch/" },
      "keywords": ["Krankenkassenprämien", "Grundversicherung", "OKP", "Franchise", "Prämienregion", "Schweiz"],
      "inLanguage": "de-CH",
      "temporalCoverage": `${JAHR}`,
      "spatialCoverage": { "@type": "Place", "name": "Schweiz" }
    }
  }) + jsonld({
    "@context": "https://schema.org", "@type": "FAQPage",
    "mainEntity": faq.map((q) => ({ "@type": "Question", "name": q.f, "acceptedAnswer": { "@type": "Answer", "text": q.a } }))
  }) + jsonld({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Start", "item": BASIS + "/" },
      { "@type": "ListItem", "position": 2, "name": "Kantone", "item": BASIS + "/kantone/" },
      { "@type": "ListItem", "position": 3, "name": `Kanton ${name}`, "item": url }
    ]
  });

  const regionenHtml = regionen.map((r) => {
    const titelRegion = mehrereRegionen ? `Prämienregion ${r.reg}` : "Alle Gemeinden";
    const orte = r.beispiele.length ? `<p>${mehrereRegionen ? `Dazu gehören unter anderem ${r.beispiele.map(esc).join(", ")} – insgesamt ${r.anzahl} Ortschaften.` : `Beispiele: ${r.beispiele.map(esc).join(", ")}.`}</p>` : "";
    return `
      <h2>${titelRegion}</h2>
      ${orte}
      <h3>Erwachsene ab 26 · Franchise CHF 300 · mit Unfalldeckung</h3>
      ${tabelle(angebote(kt, r.reg, "E", 300, 10), `Die zehn günstigsten Angebote über alle Modelle. Mit höherer Franchise sinkt die Prämie, mit Unfallausschluss (bei Anstellung ab 8 Stunden pro Woche) ebenfalls.`)}
      <h3>Junge Erwachsene 19–25 · Franchise CHF 300 · mit Unfalldeckung</h3>
      ${tabelle(angebote(kt, r.reg, "J", 300, 5), "Die fünf günstigsten Angebote.")}
      <h3>Kinder bis 18 · Franchise CHF 0 · mit Unfalldeckung</h3>
      ${tabelle(angebote(kt, r.reg, "K", 0, 5), "Die fünf günstigsten Angebote. Viele Kassen gewähren ab dem zweiten oder dritten Kind zusätzlich Rabatt – hier nicht eingerechnet.")}`;
  }).join("\n");

  const andere = KANTONE.filter((k) => k[0] !== kt).slice(0, 3);

  return kopf({ pfad: "/kantone/" + slug + ".html", kt, titel: `Krankenkassenvergleich Kanton ${name} ${JAHR}: Prämien aller Kassen`, beschreibung, jsonld: ld }) +
    kopfzeile() +
    `<section class="lp-hero auf-dunkel ratgeber-hero">
  <div class="container narrow">
    <span class="eyebrow">Krankenkassenvergleich ${JAHR} · Kanton ${esc(name)}</span>
    <h1>Krankenkassenvergleich Kanton ${esc(name)} ${JAHR}</h1>
    <p class="lead">Die günstigsten Krankenkassen im Kanton ${esc(name)} für ${JAHR} – je Prämienregion, für Erwachsene, junge Erwachsene und Kinder. Aus den offiziellen Prämiendaten des Bundesamts für Gesundheit.</p>
  </div>
</section>

<section class="section">
  <div class="container narrow">
    <nav class="brotkrumen" aria-label="Pfad"><a href="/">Start</a> › <a href="/kantone/">Kantone</a> › Kanton ${esc(name)}</nav>
    <article class="kt-text">
      <div class="kt-kern">
        <strong>Das Wichtigste:</strong> Der Kanton ${esc(name)} hat ${regionText}.
        ${guenstig ? `Das günstigste Angebot für Erwachsene (Franchise CHF 300, mit Unfalldeckung) kostet ${JAHR} in Region ${erste.reg || 1} <strong>${chf2(guenstig.monat)} pro Monat</strong> – ${esc(guenstig.kasse)}, ${esc(guenstig.modell)}.` : ""}
        ${spanne.length > 1 ? ` Zwischen der günstigsten und der teuersten Region liegen beim jeweils günstigsten Angebot ${chf2(Math.max(...spanne) - Math.min(...spanne))} pro Monat.` : ""}
        Quelle: BAG-Prämiendaten ${JAHR}.
      </div>
      <p>Die Grundversicherung leistet bei jeder Kasse dasselbe – das steht im Gesetz. Unterschiedlich ist nur die Prämie, und die hängt von drei Dingen ab: Ihrer Prämienregion, Ihrer Franchise und Ihrem Versicherungsmodell. Die Tabellen zeigen die günstigsten Angebote für die häufigste Kombination; Ihre persönliche Prämie berechnen Sie mit Postleitzahl im <a href="/#rechner">Prämienrechner</a>.</p>
      ${regionenHtml}
      <h2>So lesen Sie die Tabellen</h2>
      <ul>
        <li><strong>Modell:</strong> Hausarzt-, HMO-, Telmed- und flexible Modelle sind günstiger als das Standardmodell, schränken aber die freie Arztwahl ein. Notfälle sind in jedem Modell gedeckt.</li>
        <li><strong>Franchise:</strong> CHF 300 ist die tiefste Stufe für Erwachsene. Mit CHF 2'500 sinkt die Prämie deutlich, dafür tragen Sie mehr selbst. <a href="/ratgeber/franchise-waehlen.html">Welche Franchise lohnt sich?</a></li>
        <li><strong>Unfalldeckung:</strong> Wer mindestens 8 Stunden pro Woche angestellt ist, ist über den Arbeitgeber unfallversichert und kann sie ausschliessen.</li>
        <li><strong>Wechsel:</strong> Kündigung bis 30. November, Wechsel auf 1. Januar. <a href="/ratgeber/krankenkasse-wechseln.html">So geht der Kassenwechsel.</a></li>
      </ul>
      <p class="center-note" style="margin-top:28px"><a class="btn btn-primary" href="/#rechner">Ihre Prämie im Kanton ${esc(name)} berechnen</a></p>
    </article>

    <h2 style="margin-top:52px">Häufige Fragen zum Kanton ${esc(name)}</h2>
    <div class="lp-faq" style="margin-top:18px">
${faq.map((q) => `      <details>\n        <summary>${esc(q.f)}</summary>\n        <p>${esc(q.a)}</p>\n      </details>`).join("\n")}
    </div>

    <p class="kt-stand">Stand: ${HEUTE.slice(8, 10)}.${HEUTE.slice(5, 7)}.${HEUTE.slice(0, 4)}. Prämien der obligatorischen Krankenpflegeversicherung ${JAHR}, Bundesamt für Gesundheit (BAG), <a href="https://www.priminfo.admin.ch" target="_blank" rel="noopener">priminfo.admin.ch</a>. Monatsprämien in CHF, gerundet; je Kasse und Modell der günstigste Tarif. Alle Angaben ohne Gewähr.</p>

    <div class="kt-weiter">
      <h2>Weitere Kantone</h2>
      <div class="lp-facts kt-karten">
${andere.map((k) => `        <div class="lp-fact"><span class="eyebrow">Kanton</span><h3><a href="/kantone/${k[2]}.html">Krankenkassenvergleich ${esc(k[1])}</a></h3><p><a href="/kantone/${k[2]}.html">Zu den Prämien ${JAHR}</a></p></div>`).join("\n")}
        <div class="lp-fact"><span class="eyebrow">Übersicht</span><h3><a href="/kantone/">Alle 26 Kantone</a></h3><p>Günstigste Prämie je Kanton auf einen Blick.</p></div>
      </div>
    </div>
  </div>
</section>

` + fusszeile();
}

function uebersicht() {
  const karten = KANTONE.map(([kt, name, slug]) => {
    const regionen = regionenVon(kt);
    const g = angebote(kt, regionen[0].reg, "E", 300, 1)[0];
    return { kt, name, slug, regionen: regionen.length, preis: g ? g.monat : null, kasse: g ? g.kasse : "" };
  });
  const ld = jsonld({
    "@context": "https://schema.org", "@type": "CollectionPage",
    "name": `Krankenkassenvergleich nach Kanton ${JAHR}`, "url": BASIS + "/kantone/", "inLanguage": "de-CH",
    "hasPart": karten.map((k) => ({ "@type": "Article", "headline": `Krankenkassenvergleich Kanton ${k.name} ${JAHR}`, "url": `${BASIS}/kantone/${k.slug}.html` }))
  }) + jsonld({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [{ "@type": "ListItem", "position": 1, "name": "Start", "item": BASIS + "/" }, { "@type": "ListItem", "position": 2, "name": "Kantone", "item": BASIS + "/kantone/" }]
  });
  return kopf({ pfad: "/kantone/", titel: `Krankenkassenvergleich nach Kanton ${JAHR}: alle 26 Kantone`, beschreibung: `Krankenkassenvergleich ${JAHR} für jeden Kanton der Schweiz: günstigste Krankenkasse, Prämienregionen und Prämientabellen für Erwachsene, junge Erwachsene und Kinder – aus den offiziellen BAG-Daten.`, jsonld: ld }) +
    kopfzeile() +
    `<section class="lp-hero auf-dunkel ratgeber-hero">
  <div class="container narrow">
    <span class="eyebrow">Krankenkassenvergleich ${JAHR}</span>
    <h1>Krankenkassenvergleich nach Kanton</h1>
    <p class="lead">Für jeden der 26 Kantone: die günstigsten Krankenkassen ${JAHR} je Prämienregion, mit echten Zahlen aus den offiziellen Daten des Bundes.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <p class="center-note">Günstigstes Angebot für Erwachsene ab 26, Franchise CHF 300, mit Unfalldeckung, in Prämienregion 1 des Kantons. Quelle: BAG-Prämiendaten ${JAHR}.</p>
    <div class="lp-facts kt-karten" style="margin-top:26px">
${karten.map((k) => `      <div class="lp-fact"><span class="eyebrow">${k.regionen === 1 ? "1 Prämienregion" : k.regionen + " Prämienregionen"}</span><h3><a href="/kantone/${k.slug}.html">Kanton ${esc(k.name)}</a></h3>${k.preis ? `<div class="kt-preis">ab ${chf2(k.preis)}</div><p>${esc(k.kasse)}</p>` : ""}<p style="margin-top:12px"><a class="btn btn-small btn-ghost" href="/kantone/${k.slug}.html">Prämien ${JAHR}</a></p></div>`).join("\n")}
    </div>
    <p class="center-note" style="margin-top:52px"><a class="btn btn-primary btn-big" href="/#rechner">Ihre Prämie mit Postleitzahl berechnen</a></p>
  </div>
</section>

` + fusszeile();
}

/* ------------------------------------------------- Prämienregion nach PLZ
   Antwort auf die Suchen «prämienregion», «prämienregionen», «priminfo»:
   PLZ eingeben, Region sehen, dazu die günstigsten Kassen der Region.
   Die Regionstabelle aller Kantone steht als statisches HTML auf der Seite
   (für Suchmaschinen), die Suche selbst braucht nur data/plz.js. Die fünf
   günstigsten Angebote je Region werden beim Bau eingebettet, damit die
   Seite nicht die 750 KB Prämiendaten laden muss. Eigenes Datum, weil
   die Kantonsseiten mit STAND auf dem Datenstand gehalten werden. */
const PLZ_SEITE_STAND = process.env.PLZ_STAND || new Date().toISOString().slice(0, 10);

function plzSeite() {
  const pfad = "/praemienregion/";
  const url = BASIS + pfad;
  const zeit = PLZ_SEITE_STAND + "T08:00:00+01:00";

  const kantone = KANTONE.map(([kt, name, slug]) => ({ kt, name, slug, regionen: regionenVon(kt) }));
  const anzahlRegionen = kantone.reduce((s, k) => s + k.regionen.length, 0);
  let mehrfach = 0, anzahlPlz = 0;
  for (const plz in PLZ) { anzahlPlz++; if (new Set(PLZ[plz].map((e) => e[1] + e[2])).size > 1) mehrfach++; }

  /* Eingebettete Daten fuer die Suche: Kantonsname/Slug/Regionenzahl und
     die fuenf guenstigsten Angebote je Region (Erwachsene, F300, mit Unfall). */
  const KT = {}, TOP = {};
  for (const k of kantone) {
    KT[k.kt] = [k.name, k.slug, k.regionen.length];
    for (const r of k.regionen) {
      TOP[k.kt + r.reg] = angebote(k.kt, r.reg, "E", 300, 5).map((a) => [a.kasse, a.modell, a.monat]);
    }
  }

  const beschreibung = `Prämienregion nach PLZ finden: Postleitzahl eingeben und sehen, in welcher der ${anzahlRegionen} Prämienregionen ${JAHR} Ihr Wohnort liegt – mit den günstigsten Krankenkassen Ihrer Region. Offizielle BAG-Daten.`;

  const faq = [
    { f: "Wie finde ich meine Prämienregion?",
      a: `Geben Sie oben Ihre Postleitzahl ein. Massgebend ist Ihre Wohngemeinde: Bei ${mehrfach} der ${String(anzahlPlz).replace(/\B(?=(\d{3})+(?!\d))/g, "'")} Postleitzahlen liegen die Orte in verschiedenen Prämienregionen – dann zeigt die Suche alle Möglichkeiten mit Ortsnamen.` },
    { f: `Wie viele Prämienregionen gibt es in der Schweiz?`,
      a: `${JAHR} gibt es ${anzahlRegionen} Prämienregionen. Ein Kanton hat höchstens drei; kleinere Kantone wie Basel-Stadt, Genf oder Zug haben nur eine, dann kostet dieselbe Kasse im ganzen Kanton gleich viel.` },
    { f: "Ist Prämienregion 1 die teuerste?",
      a: "In der Regel ja. Die Regionen sind nach dem Kostenniveau nummeriert: Region 1 umfasst meist die Städte und Agglomerationen mit den höchsten Gesundheitskosten, Region 2 und 3 ländlichere Gemeinden mit tieferen Prämien." },
    { f: "Was ist der Unterschied zu priminfo.admin.ch?",
      a: "priminfo.admin.ch ist der offizielle Prämienrechner des Bundesamts für Gesundheit (BAG). SwissPremia ist eine unabhängige Vergleichsplattform und nicht Teil des BAG. Wir verwenden dieselben vom BAG veröffentlichten Prämiendaten und ergänzen sie um eine persönliche Beratung durch einen lizenzierten Vermittler." },
    { f: "Ändert sich meine Prämie, wenn ich umziehe?",
      a: "Ja, wenn die neue Gemeinde in einer anderen Prämienregion oder einem anderen Kanton liegt. Die Kasse passt die Prämie ab dem Umzug an. Das berechtigt aber nicht automatisch zu einem ausserordentlichen Kassenwechsel; dafür gelten die normalen Fristen." }
  ];

  const ld = jsonld({
    "@context": "https://schema.org", "@type": "WebPage",
    "name": `Prämienregion nach PLZ finden ${JAHR}`,
    "description": beschreibung, "url": url, "inLanguage": "de-CH",
    "datePublished": zeit, "dateModified": zeit,
    "publisher": { "@type": "Organization", "name": MARKE, "url": BASIS + "/" },
    "about": { "@type": "Thing", "name": "Prämienregionen der obligatorischen Krankenpflegeversicherung" },
    "isBasedOn": {
      "@type": "Dataset",
      "name": `Prämienregionen und Prämien der obligatorischen Krankenpflegeversicherung ${JAHR}`,
      "description": `Zuordnung aller Schweizer Gemeinden und Postleitzahlen zu den Prämienregionen sowie die Prämien ${JAHR} der obligatorischen Krankenpflegeversicherung aller zugelassenen Krankenversicherer. Herausgegeben vom Bundesamt für Gesundheit (BAG).`,
      "url": "https://opendata.swiss/de/dataset/health-insurance-premiums",
      "sameAs": "https://www.priminfo.admin.ch/",
      "license": "https://opendata.swiss/de/terms-of-use#terms_by",
      "isAccessibleForFree": true,
      "creator": { "@type": "Organization", "name": "Bundesamt für Gesundheit (BAG)", "url": "https://www.bag.admin.ch/" },
      "keywords": ["Prämienregion", "Postleitzahl", "Krankenkassenprämien", "Grundversicherung", "Schweiz"],
      "inLanguage": "de-CH",
      "temporalCoverage": `${JAHR}`,
      "spatialCoverage": { "@type": "Place", "name": "Schweiz" }
    }
  }) + jsonld({
    "@context": "https://schema.org", "@type": "FAQPage",
    "mainEntity": faq.map((q) => ({ "@type": "Question", "name": q.f, "acceptedAnswer": { "@type": "Answer", "text": q.a } }))
  }) + jsonld({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Start", "item": BASIS + "/" },
      { "@type": "ListItem", "position": 2, "name": "Prämienregion nach PLZ", "item": url }
    ]
  });

  const stil = `
    .plz-suche { background: #fff; border: 1px solid var(--line); border-radius: var(--radius-lg, 20px); padding: 26px 26px 22px; box-shadow: 0 18px 50px rgba(0,0,0,.06); margin: -70px 0 10px; position: relative; }
    .plz-suche label { display: block; font-weight: 600; margin-bottom: 10px; }
    .plz-zeile { display: flex; gap: 12px; flex-wrap: wrap; }
    .plz-zeile input { flex: 1 1 180px; font-size: 1.35rem; padding: 14px 16px; border: 1px solid var(--line); border-radius: var(--radius); font-family: inherit; letter-spacing: .08em; min-width: 0; }
    .plz-zeile input:focus { outline: 2px solid var(--petrol); outline-offset: 1px; }
    .plz-treffer { margin-top: 22px; }
    .plz-karte { border-top: 1px solid var(--line); padding-top: 20px; margin-top: 20px; }
    .plz-karte:first-child { border-top: 0; margin-top: 0; padding-top: 0; }
    .plz-ort { font-size: .9rem; color: var(--text-soft); margin: 0 0 4px; }
    .plz-region { font-size: 1.7rem; font-weight: 600; color: var(--petrol); margin: 0 0 4px; line-height: 1.2; }
    .plz-region-info { font-size: .95rem; margin: 0 0 14px; }
    .plz-aktionen { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 16px; align-items: center; }
    .plz-aktionen a.link { font-size: .92rem; }
    .kt-tabelle.kompakt { min-width: 0; }
    @media (max-width: 700px) {
      .plz-suche { margin-top: -40px; padding: 20px 16px; } .plz-region { font-size: 1.4rem; }
      .kt-tabelle.kompakt th:first-child, .kt-tabelle.kompakt td:first-child { display: none; }
      .kt-tabelle.kompakt th, .kt-tabelle.kompakt td { padding: 9px 6px; font-size: .85rem; }
      .kt-tabelle.kompakt th { font-size: .68rem; letter-spacing: .04em; }
    }`;

  const regionTabelle = kantone.map((k) => k.regionen.map((r, i) => {
    const g = angebote(k.kt, r.reg, "E", 300, 1)[0];
    const regText = k.regionen.length > 1 ? `Region ${r.reg}` : "eine Region";
    return `<tr>${i === 0 ? `<td rowspan="${k.regionen.length}"><a href="/kantone/${k.slug}.html">${esc(k.name)}</a></td>` : ""}<td>${regText}</td><td>${r.beispiele.slice(0, 4).map(esc).join(", ")}${r.anzahl > 4 ? " …" : ""}</td><td class="zahl">${r.anzahl}</td><td class="zahl">${g ? chf2(g.monat) : "–"}</td></tr>`;
  }).join("\n")).join("\n");

  /* Das Suchskript. Bewusst ohne Abhaengigkeiten; alles, was aus den Daten
     kommt, wird vor dem Einsetzen entschaerft. */
  const skript = `<script>
window.REGION_KT = ${JSON.stringify(KT)};
window.REGION_TOP = ${JSON.stringify(TOP)};
(function () {
  "use strict";
  var feld = document.getElementById("plzFeld");
  var aus = document.getElementById("plzTreffer");
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var chf = function (n) { var t = n.toFixed(2).split("."); return "CHF " + t[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, "'") + "." + t[1]; };
  var daten = null, wartend = false;

  function laden(fertig) {
    if (window.PLZ_DATA) { fertig(); return; }
    if (wartend) return;
    wartend = true;
    var s = document.createElement("script");
    s.src = "/data/plz.js";
    s.onload = function () { wartend = false; fertig(); };
    s.onerror = function () { wartend = false; aus.innerHTML = '<p class="field-hint err">Die Daten konnten nicht geladen werden. Bitte Seite neu laden.</p>'; };
    document.head.appendChild(s);
  }

  function zeigen() {
    var plz = feld.value.replace(/\\D/g, "").slice(0, 4);
    if (plz.length < 4) { aus.innerHTML = ""; return; }
    if (!window.PLZ_DATA) { aus.innerHTML = '<p class="field-hint">Daten werden geladen …</p>'; laden(zeigen); return; }
    var eintraege = window.PLZ_DATA[plz];
    if (!eintraege) { aus.innerHTML = '<p class="field-hint err">Postleitzahl ' + esc(plz) + ' nicht gefunden – bitte prüfen.</p>'; return; }
    var gruppen = [];
    eintraege.forEach(function (e) {
      var g = gruppen.filter(function (x) { return x.kt === e[1] && x.reg === e[2]; })[0];
      if (!g) { g = { kt: e[1], reg: e[2], orte: [] }; gruppen.push(g); }
      if (g.orte.indexOf(e[0]) < 0) g.orte.push(e[0]);
    });
    gruppen.sort(function (a, b) { return a.kt === b.kt ? a.reg - b.reg : a.kt < b.kt ? -1 : 1; });
    var html = gruppen.length > 1
      ? '<p class="field-hint">Die Postleitzahl ' + esc(plz) + ' umfasst Orte in ' + gruppen.length + ' Prämienregionen. Massgebend ist Ihre Wohngemeinde:</p>'
      : "";
    html += gruppen.map(function (g) {
      var k = window.REGION_KT[g.kt] || [g.kt, "", 1];
      var mehrere = k[2] > 1;
      var top = window.REGION_TOP[g.kt + g.reg] || [];
      var zeilen = top.map(function (a, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(a[0]) + "</td><td>" + esc(a[1]) + '</td><td class="zahl">' + chf(a[2]) + "</td></tr>";
      }).join("");
      return '<div class="plz-karte">' +
        '<p class="plz-ort">' + esc(plz + " " + g.orte.join(", ")) + " · Kanton " + esc(k[0]) + "</p>" +
        '<p class="plz-region">' + (mehrere ? "Prämienregion " + g.reg : "Einzige Prämienregion") + "</p>" +
        '<p class="plz-region-info">' + (mehrere
          ? "Der Kanton " + esc(k[0]) + " hat " + k[2] + " Prämienregionen." + (g.reg === 1 ? " Region 1 ist in der Regel die teuerste." : "")
          : "Im Kanton " + esc(k[0]) + " kostet dieselbe Kasse überall gleich viel.") + "</p>" +
        (zeilen ? '<div class="kt-tabelle-wrap"><table class="kt-tabelle kompakt"><thead><tr><th>#</th><th>Krankenkasse</th><th>Modell</th><th class="zahl">Prämie / Monat</th></tr></thead><tbody>' + zeilen + "</tbody></table></div>" +
          '<p class="kt-hinweis">Die fünf günstigsten Angebote ${JAHR} in dieser Region: Erwachsene ab 26, Franchise CHF 300, mit Unfalldeckung. Quelle: BAG.</p>' : "") +
        '<div class="plz-aktionen"><a class="btn btn-primary" href="/?plz=' + esc(plz) + '#rechner">Persönlichen Vergleich für ' + esc(plz) + ' starten</a>' +
        (k[1] ? '<a class="link" href="/kantone/' + esc(k[1]) + '.html">Alle Prämien im Kanton ' + esc(k[0]) + "</a>" : "") + "</div>" +
        "</div>";
    }).join("");
    aus.innerHTML = html;
  }

  feld.addEventListener("focus", function () { laden(function () {}); }, { once: true });
  feld.addEventListener("input", zeigen);
  document.getElementById("plzForm").addEventListener("submit", function (e) { e.preventDefault(); zeigen(); });
  var start = (location.search.match(/[?&]plz=(\\d{4})(?:&|$)/) || [])[1];
  if (start) { feld.value = start; zeigen(); }
})();
</script>
`;

  return kopf({ pfad, titel: `Prämienregion nach PLZ finden ${JAHR}: alle Gemeinden der Schweiz`, beschreibung, jsonld: ld, stil }) +
    kopfzeile() +
    `<section class="lp-hero auf-dunkel ratgeber-hero">
  <div class="container narrow">
    <span class="eyebrow">Prämienregionen ${JAHR} · BAG-Daten</span>
    <h1>Prämienregion nach PLZ finden</h1>
    <p class="lead">Postleitzahl eingeben und sofort sehen, in welcher Prämienregion Ihr Wohnort ${JAHR} liegt – mit den günstigsten Krankenkassen Ihrer Region.</p>
  </div>
</section>

<section class="section">
  <div class="container narrow">
    <form class="plz-suche" id="plzForm" role="search" action="/praemienregion/" method="get">
      <label for="plzFeld">Ihre Postleitzahl</label>
      <div class="plz-zeile">
        <input type="text" id="plzFeld" name="plz" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" placeholder="z. B. 8001" autocomplete="postal-code" aria-describedby="plzTreffer">
        <button class="btn btn-primary" type="submit">Region anzeigen</button>
      </div>
      <div class="plz-treffer" id="plzTreffer" aria-live="polite"></div>
    </form>

    <nav class="brotkrumen" aria-label="Pfad" style="margin-top:34px"><a href="/">Start</a> › Prämienregion nach PLZ</nav>
    <article class="kt-text">
      <div class="kt-kern">
        <strong>Das Wichtigste:</strong> Die Schweiz ist ${JAHR} in <strong>${anzahlRegionen} Prämienregionen</strong> eingeteilt. Dieselbe Krankenkasse kostet mit demselben Modell und derselben Franchise je nach Region unterschiedlich viel. Massgebend ist Ihre Wohngemeinde. Die Zuordnung stammt vom Bundesamt für Gesundheit (BAG).
      </div>

      <h2>Was ist eine Prämienregion?</h2>
      <p>Die Krankenkassen dürfen ihre Prämien innerhalb eines Kantons nach Regionen abstufen, weil die Gesundheitskosten in Städten höher sind als auf dem Land. Jeder Kanton hat eine bis drei Regionen. Welche Gemeinde in welche Region gehört, legt das Eidgenössische Departement des Innern fest; die Liste wird mit den Prämien jedes Jahr veröffentlicht. Mehr dazu im Ratgeber <a href="/ratgeber/praemienregionen.html">Prämienregionen verstehen</a>.</p>

      <h2>Prämienregion und priminfo.admin.ch</h2>
      <p>Der offizielle Prämienrechner des Bundes heisst <a href="https://www.priminfo.admin.ch" target="_blank" rel="noopener">priminfo.admin.ch</a>. SwissPremia ist eine unabhängige Vergleichsplattform und nicht Teil des BAG. Wir verwenden dieselben veröffentlichten Daten: die Zuordnung der Postleitzahlen zu den Prämienregionen und die Prämien aller ${Object.keys(KK.versicherer).length} zugelassenen Krankenversicherer. Wer nach dem Vergleich Unterstützung beim Wechsel möchte, erhält über uns eine kostenlose Beratung durch einen lizenzierten Vermittler.</p>

      <h2>Alle Prämienregionen ${JAHR} nach Kanton</h2>
      <p>Günstigstes Angebot je Region für Erwachsene ab 26, Franchise CHF 300, mit Unfalldeckung. Die Kantonsseiten zeigen die zehn günstigsten Kassen je Region sowie die Prämien für junge Erwachsene und Kinder.</p>
      <div class="kt-tabelle-wrap"><table class="kt-tabelle">
<thead><tr><th>Kanton</th><th>Region</th><th>Beispielorte</th><th class="zahl">Orte</th><th class="zahl">ab / Monat</th></tr></thead>
<tbody>
${regionTabelle}
</tbody></table></div>
      <p class="kt-hinweis">«Orte» zählt die Ortschaften aus dem Postleitzahlenverzeichnis, die der Region zugeordnet sind.</p>
      <p class="center-note" style="margin-top:28px"><a class="btn btn-primary" href="/#rechner">Ihre persönliche Prämie berechnen</a></p>
    </article>

    <h2 style="margin-top:52px">Häufige Fragen zur Prämienregion</h2>
    <div class="lp-faq" style="margin-top:18px">
${faq.map((q) => `      <details>\n        <summary>${esc(q.f)}</summary>\n        <p>${esc(q.a)}</p>\n      </details>`).join("\n")}
    </div>

    <p class="kt-stand">Stand: ${PLZ_SEITE_STAND.slice(8, 10)}.${PLZ_SEITE_STAND.slice(5, 7)}.${PLZ_SEITE_STAND.slice(0, 4)}. Prämienregionen und Prämien der obligatorischen Krankenpflegeversicherung ${JAHR}, Bundesamt für Gesundheit (BAG). Monatsprämien in CHF; je Kasse und Modell der günstigste Tarif. Alle Angaben ohne Gewähr.</p>
  </div>
</section>

` + skript + fusszeile();
}

/* ------------------------------------------------------------ Start */
fs.mkdirSync(ZIEL, { recursive: true });
fs.mkdirSync(path.join(STAMM, "praemienregion"), { recursive: true });
fs.writeFileSync(path.join(STAMM, "praemienregion", "index.html"), plzSeite(), "utf8");
let ok = 0;
for (const k of KANTONE) {
  const regionen = regionenVon(k[0]);
  if (!regionen.length) { console.error("Keine Regionen fuer " + k[0]); continue; }
  fs.writeFileSync(path.join(ZIEL, k[2] + ".html"), kantonSeite(k), "utf8"); ok++;
}
fs.writeFileSync(path.join(ZIEL, "index.html"), uebersicht(), "utf8");
console.log(`\n  ${ok} Kantonsseiten + Uebersicht  ->  kantone/   (Praemien ${JAHR})\n`);
