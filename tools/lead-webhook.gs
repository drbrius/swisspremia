/**
 * =========================================================================
 *  SwissPremia – Lead-Empfang (Google Apps Script)
 * =========================================================================
 *
 *  Was passiert, sobald jemand das Formular abschickt:
 *
 *    1. Du bekommst die Lead-Anfrage als E-Mail an info@swisspremia.ch.
 *    2. Der Interessent bekommt eine Bestätigung mit seinen Angaben.
 *    3. Der Lead wird zusätzlich in ein Google Sheet geschrieben – deine
 *       Übersicht mit Status, Kontaktversuchen und Wiedervorlage.
 *
 *  Kein Fremddienst, keine Kosten, keine Freischaltung durch Dritte.
 *
 *  ----- EINRICHTUNG (einmalig, ca. 10 Minuten) ---------------------------
 *
 *  A) Sheet und Skript anlegen
 *     1. Neues Google Sheet erstellen, z. B. "SwissPremia Leads".
 *     2. Menü  Erweiterungen ▸ Apps Script  öffnen.
 *     3. Den Inhalt dieser Datei komplett in den Editor kopieren und speichern.
 *
 *  B) Absenderadresse freischalten (wichtig, sonst kommt die Bestätigung
 *     von deiner Gmail-Adresse statt von info@swisspremia.ch)
 *     In Gmail:  Einstellungen ▸ Konten und Import ▸ "Senden als"
 *     ▸ Weitere E-Mail-Adresse hinzufügen ▸ info@swisspremia.ch
 *     ▸ Bestätigungslink in der Mail an info@swisspremia.ch anklicken.
 *     Klappt das nicht, trag unten bei ABSENDER_EMAIL einfach '' ein –
 *     dann verschickt Google die Bestätigung von deiner Standardadresse.
 *
 *  C) Veröffentlichen
 *     1. Im Apps-Script-Editor: Bereitstellen ▸ Neue Bereitstellung
 *        ▸ Typ "Web-App"
 *        ▸ Ausführen als: Ich
 *        ▸ Zugriff: Jeder
 *     2. Die angezeigte URL (endet auf /exec) kopieren und in
 *        js/lead-core.js bei WEBHOOK_URL eintragen.
 *     3. Einmal die Funktion  einrichten()  im Editor ausführen und die
 *        Berechtigungen bestätigen. Das legt die Kopfzeile im Sheet an und
 *        aktiviert die Nachfass-Erinnerung.
 *     4. Mit  testLead()  einen Probelauf machen – danach solltest du eine
 *        E-Mail haben und eine Zeile im Sheet sehen.
 *
 *  D) Optional: Versand ueber Brevo statt ueber Gmail
 *     Nur damit ist die Absenderadresse wirklich frei waehlbar - Google
 *     erlaubt einen abweichenden Absender nur bei bestaetigtem Alias.
 *     1. Konto auf brevo.com anlegen (gratis bis 300 Mails pro Tag, EU-Hosting).
 *     2. Senders, Domains & Dedicated IPs ▸ Domains ▸ Domain hinzufuegen
 *        ▸ swisspremia.ch ▸ die angezeigten DNS-Eintraege bei Swizzonic
 *        setzen (Verifizierungs-TXT, DKIM, DMARC). Ein paar Stunden warten,
 *        bis Brevo die Domain als verifiziert anzeigt.
 *     3. Settings ▸ SMTP & API ▸ API Keys ▸ Schluessel erzeugen.
 *     4. Im Apps-Script-Editor links auf das Zahnrad (Projekteinstellungen)
 *        ▸ ganz unten "Skripteigenschaften" ▸ "Skripteigenschaft hinzufuegen":
 *          Eigenschaft:  BREVO_API_SCHLUESSEL
 *          Wert:         der Schluessel (beginnt mit xkeysib-)
 *        Dort ueberlebt er jedes Ersetzen des Codes. Frueher stand er im
 *        Code selbst - beim Hineinkopieren einer neuen Fassung aus dem
 *        (oeffentlichen) Repo wurde er still geloescht, und alle Mails
 *        gingen wieder ueber Gmail raus.
 *     5. Funktion versandPruefen() ausfuehren und das Protokoll lesen.
 *     Faellt Brevo einmal aus, verschickt das Skript automatisch wieder
 *     ueber Gmail - eine Anfrage geht dadurch nie verloren.
 *
 *  Wichtig: Nach jeder Änderung am Code musst du unter "Bereitstellen"
 *  eine NEUE VERSION veröffentlichen, sonst läuft weiter die alte.
 *  Danach einmal versandPruefen() ausführen: Steht dort nicht "BREVO",
 *  landen die Bestätigungen bei vielen Besuchern im Spam.
 * =========================================================================
 */

/* ======================== KONFIG – hier anpassen ======================== */
var KONFIG = {
  BLATT_NAME: 'Leads',

  // Hierhin geht die Lead-Anfrage.
  BENACHRICHTIGUNG_EMAIL: 'info@swisspremia.ch',

  // Absender der Bestätigung an den Interessenten.
  // Funktioniert NUR, wenn die Adresse in Gmail unter "Senden als"
  // freigeschaltet ist – prüfbar mit der Funktion aliasePruefen().
  // Klappt die Freischaltung nicht (z. B. weil der Hoster keinen
  // SMTP-Versand erlaubt), hier '' eintragen: Dann verschickt Google
  // von deiner Kontoadresse, der Empfänger sieht aber weiterhin
  // "SwissPremia" als Namen, und Antworten gehen an ANTWORT_EMAIL.
  ABSENDER_EMAIL: 'info@swisspremia.ch',
  ABSENDER_NAME: 'SwissPremia',

  // ---- Versand ueber Brevo (optional, aber empfohlen) ----------------
  // Traegst du hier einen API-Schluessel ein, verschickt das Skript ueber
  // Brevo statt ueber Gmail. Erst dann ist ABSENDER_EMAIL wirklich der
  // sichtbare Absender - Google laesst das ohne bestaetigten Alias nicht zu.
  // Schluessel holen: app.brevo.com ▸ Settings ▸ SMTP & API ▸ API Keys.
  // NICHT hier eintragen, sondern als Skripteigenschaft BREVO_API_SCHLUESSEL
  // (Anleitung oben, Abschnitt D). Das Repo ist oeffentlich, und ein Wert
  // hier geht beim naechsten Hineinkopieren des Codes verloren.
  // Ein Wert hier gilt nur noch als Notbehelf, wenn die Eigenschaft fehlt.
  BREVO_API_SCHLUESSEL: '',

  // Wohin Antworten des Interessenten gehen sollen.
  // Unabhängig vom Absender – funktioniert immer, ohne Freischaltung.
  ANTWORT_EMAIL: 'info@swisspremia.ch',

  // Bestätigung an den Interessenten verschicken?
  AUTO_ANTWORT: true,

  // Lead zusätzlich ins Google Sheet schreiben?
  // Die Mail geht in jedem Fall raus – das Sheet ist nur deine Übersicht.
  // Auf false setzen, wenn du ausschliesslich E-Mails willst.
  // Achtung: ohne Sheet gibt es auch keine Nachfass-Erinnerung.
  SHEET_SPEICHERN: true,

  // Nach wie vielen Minuten erinnert dich das Skript per E-Mail an einen
  // Lead, der noch auf "Neu" steht? 0 = Erinnerung ausgeschaltet.
  ERINNERUNG_NACH_MINUTEN: 30
};

/* Spalten des Sheets. Reihenfolge = Reihenfolge im Sheet. */
var SPALTEN = [
  'Eingang',
  'Status',
  'Website',
  'Priorität',
  'Kampagne',
  'Quelle',
  'Vorname',
  'Nachname',
  'Telefon',
  'E-Mail',
  'PLZ/Ort',
  'Personen',
  'Einreise',
  'Grundversicherung',
  'Franchise',
  'Zusatzversicherung',
  'Erreichbarkeit',
  'Sprache',
  'Interessen',
  'Berechnung',
  'Auswertung',
  'Bemerkung',
  'Einwilligung',
  'Kontaktversuche',
  'Nächster Schritt',
  'Notizen'
];

var STATUS_WERTE = ['Neu', 'Kontaktiert', 'Termin', 'Offerte', 'Abschluss', 'Verloren'];

/* Verwaltungsfelder, die den Interessenten nichts angehen. Die Einwilligung
   steht in der Kundenmail als Satz, nicht als Tabellenzeile. Die Auswertung
   bekommt in der Kundenmail einen eigenen Abschnitt – und nur, wenn die
   Person «per E-Mail zusenden» angekreuzt hat. */
var NICHT_ANZEIGEN = ['Website', 'Priorität', 'Kampagne', 'Quelle', 'Sprache', 'Zeitpunkt',
                      'Einwilligung', 'Einwilligungstext', 'Auswertung', 'Auswertung per E-Mail'];

/* ======================== Webhook-Einstieg ============================== */

function doPost(e) {
  try {
    var daten = JSON.parse(e.postData.contents);

    /* Die Mail hat Vorrang. Selbst wenn das Sheet zickt, geht der Lead raus. */
    var zeile = 0;
    if (KONFIG.SHEET_SPEICHERN) {
      try {
        zeile = leadSpeichern(daten);
      } catch (sheetFehler) {
        rohSichern('Sheet-Fehler: ' + sheetFehler + ' | ' + e.postData.contents);
      }
    }

    leadMelden(daten, zeile);
    /* _ohneBestaetigung: Folgemeldung derselben Person (etwa «Offerte
       anfordern» in der Auswertung) – sie hat ihre Bestätigung schon. */
    if (KONFIG.AUTO_ANTWORT && daten['E-Mail'] && !daten._ohneBestaetigung) bestaetigungSenden(daten);
    return antwort({ ok: true, zeile: zeile });
  } catch (fehler) {
    // Fehler protokollieren, aber nie den Lead verlieren: Rohdaten sichern.
    try {
      rohSichern(e && e.postData ? e.postData.contents : String(fehler));
    } catch (ignoriert) {}
    return antwort({ ok: false, fehler: String(fehler) });
  }
}

/* Stand des Codes. Die Web-App nennt ihn beim Aufruf im Browser - so sieht
   man von aussen, ob wirklich die neue Version bereitgestellt ist oder noch
   eine alte laeuft. Bei jeder Aenderung am Skript hochzaehlen. */
var FASSUNG = '2026-12-02b';

function doGet() {
  return antwort({
    ok: true,
    dienst: 'SwissPremia Lead-Empfang',
    fassung: FASSUNG,
    versand: brevoSchluessel() ? 'brevo' : 'google',
    zeit: new Date().toISOString()
  });
}

function antwort(objekt) {
  return ContentService
    .createTextOutput(JSON.stringify(objekt))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ======================== Sheet-Verwaltung ============================== */

function blattHolen() {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  var blatt = datei.getSheetByName(KONFIG.BLATT_NAME);

  if (!blatt) blatt = datei.insertSheet(KONFIG.BLATT_NAME);

  if (blatt.getLastRow() === 0) {
    blatt.appendRow(SPALTEN);
    blatt.getRange(1, 1, 1, SPALTEN.length)
         .setFontWeight('bold')
         .setBackground('#005786')
         .setFontColor('#ffffff');
    blatt.setFrozenRows(1);
    blatt.setColumnWidth(SPALTEN.indexOf('Quelle') + 1, 220);
    blatt.setColumnWidth(SPALTEN.indexOf('Berechnung') + 1, 260);
    blatt.setColumnWidth(SPALTEN.indexOf('Notizen') + 1, 260);
  } else {
    spaltenAngleichen(blatt);
  }

  return blatt;
}

/* Ergaenzt fehlende Spalten in einem bereits bestehenden Sheet.
   Ohne das wuerde eine neu eingefuegte Spalte alle Werte nach rechts
   verschieben, waehrend die Kopfzeile unveraendert bliebe. Die Spalte wird
   an genau der Stelle eingefuegt, an der sie in SPALTEN steht; vorhandene
   Zeilen bekommen dort eine leere Zelle. */
function spaltenAngleichen(blatt) {
  var breite = blatt.getLastColumn();
  if (breite === 0) return;

  var kopf = blatt.getRange(1, 1, 1, breite).getValues()[0];

  SPALTEN.forEach(function (name, i) {
    if (kopf[i] === name) return;
    if (kopf.indexOf(name) !== -1) return;   // vorhanden, nur an anderer Stelle

    blatt.insertColumnBefore(i + 1);
    blatt.getRange(1, i + 1)
         .setValue(name)
         .setFontWeight('bold')
         .setBackground('#005786')
         .setFontColor('#ffffff');
    kopf.splice(i, 0, name);
  });
}

function leadSpeichern(daten) {
  var blatt = blattHolen();

  // Gleichzeitige Formularabsendungen sauber serialisieren.
  var sperre = LockService.getScriptLock();
  sperre.waitLock(20000);

  try {
    var zeile = SPALTEN.map(function (spalte) {
      if (spalte === 'Eingang') return new Date();
      if (spalte === 'Status') return 'Neu';
      if (spalte === 'Kontaktversuche') return 0;
      if (spalte === 'Nächster Schritt') return 'Sofort anrufen';
      if (spalte === 'Notizen') return '';
      if (spalte === 'Einwilligung') return einwilligungZelle(daten);
      return daten[spalte] !== undefined ? daten[spalte] : '';
    });

    blatt.appendRow(zeile);
    var nr = blatt.getLastRow();

    blatt.getRange(nr, SPALTEN.indexOf('Status') + 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUS_WERTE, true).build()
    );
    blatt.getRange(nr, 1, 1, SPALTEN.length).setBackground('#fff8e1');

    return nr;
  } finally {
    sperre.releaseLock();
  }
}

/* Eine Zelle, die als Beleg taugt: Ja/Nein plus der Wortlaut, dem die
   Person zugestimmt hat. Leer, wenn das Formular noch nichts mitschickt. */
function einwilligungZelle(daten) {
  var status = feldWert(daten, 'Einwilligung');
  var wortlaut = feldWert(daten, 'Einwilligungstext');
  if (!status) return '';
  return status + (wortlaut ? ' – «' + wortlaut + '»' : '');
}

function rohSichern(inhalt) {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  var blatt = datei.getSheetByName('Fehler') || datei.insertSheet('Fehler');
  blatt.appendRow([new Date(), inhalt]);
}

/* ======================== Absenderadresse ============================== */
/**
 * Liefert ABSENDER_EMAIL zurück, aber nur wenn die Adresse in Gmail unter
 * "Senden als" freigeschaltet ist. Sonst null.
 *
 * Wichtig: MailApp.sendEmail() kennt die Option "from" gar nicht und
 * ignoriert sie stillschweigend – der Versand läuft dann immer über die
 * Standardadresse des Kontos. Nur GmailApp.sendEmail() kann den Absender
 * ändern, und auch nur auf einen bestätigten Alias. Deshalb wird hier
 * geprüft, bevor gesendet wird: ein unbekannter Absender führt sonst zu
 * einem Laufzeitfehler und der Lead ginge verloren.
 */
function absenderAlias() {
  if (!KONFIG.ABSENDER_EMAIL) return null;
  try {
    if (GmailApp.getAliases().indexOf(KONFIG.ABSENDER_EMAIL) >= 0) {
      return KONFIG.ABSENDER_EMAIL;
    }
  } catch (e) { /* keine Gmail-Berechtigung – dann eben Standardabsender */ }
  return null;
}

/* Der Brevo-Schluessel: zuerst aus den Skripteigenschaften, nur ersatzweise
   aus KONFIG. Leer = kein Brevo, Versand ueber Google. */
function brevoSchluessel() {
  try {
    var wert = PropertiesService.getScriptProperties().getProperty('BREVO_API_SCHLUESSEL');
    if (wert && String(wert).trim()) return String(wert).trim();
  } catch (e) { /* Eigenschaften nicht lesbar - dann KONFIG */ }
  return KONFIG.BREVO_API_SCHLUESSEL || '';
}

/* Verschickt über GmailApp, falls ein Alias gesetzt werden kann,
   sonst über MailApp mit der Standardadresse.
   Der Klartext bleibt immer dabei – manche Programme zeigen kein HTML. */
function mailSenden(empfaenger, betreff, text, antwortAn, html) {
  /* Erste Wahl: Brevo. Nur damit ist die Absenderadresse frei waehlbar.
     Scheitert der Versand, wird still auf Google zurueckgefallen - eine
     Anfrage darf nie an einem Dienstausfall verloren gehen. */
  if (brevoSchluessel()) {
    try {
      brevoSenden(empfaenger, betreff, text, antwortAn, html);
      return;
    } catch (fehler) {
      try { rohSichern('Brevo fehlgeschlagen, Rueckfall auf Gmail: ' + fehler); } catch (e) {}
    }
  }

  var alias = absenderAlias();
  var optionen = {
    name: KONFIG.ABSENDER_NAME,
    /* Die Antwortadresse braucht keine Freischaltung. Auch wenn der
       Absender die Gmail-Adresse bleibt, landen Antworten dadurch
       zuverlaessig im Geschaeftspostfach. */
    replyTo: antwortAn || KONFIG.ANTWORT_EMAIL || KONFIG.ABSENDER_EMAIL || undefined
  };
  if (html) optionen.htmlBody = html;

  if (alias) {
    optionen.from = alias;
    GmailApp.sendEmail(empfaenger, betreff, text, optionen);
    return;
  }

  optionen.to = empfaenger;
  optionen.subject = betreff;
  optionen.body = text;
  MailApp.sendEmail(optionen);
}

/**
 * Versand ueber die Brevo-Schnittstelle.
 * Erfolg meldet Brevo mit 201 (sofort) oder 202 (geplant).
 */
function brevoSenden(empfaenger, betreff, text, antwortAn, html) {
  /* Frueh und deutlich scheitern statt mit einem raetselhaften 401 von Brevo.
     "authentication not found in headers" bedeutet naemlich: leerer Schluessel. */
  var schluessel = brevoSchluessel();
  if (!schluessel) {
    throw new Error('Kein Brevo-Schluessel hinterlegt (Skripteigenschaft BREVO_API_SCHLUESSEL).');
  }
  if (!empfaenger) {
    throw new Error('Kein Empfaenger uebergeben - diese Funktion nicht direkt aufrufen, ' +
                    'sondern brevoTesten() im Auswahlfeld waehlen.');
  }

  var nutzlast = {
    sender: {
      name: KONFIG.ABSENDER_NAME,
      email: KONFIG.ABSENDER_EMAIL || KONFIG.ANTWORT_EMAIL
    },
    to: [{ email: empfaenger }],
    subject: betreff,
    // htmlContent ist bei Brevo Pflicht - notfalls aus dem Klartext bauen
    htmlContent: html || ('<pre style="font-family:sans-serif;white-space:pre-wrap;">' +
                          htmlSchuetzen(text) + '</pre>'),
    textContent: text,
    replyTo: { email: antwortAn || KONFIG.ANTWORT_EMAIL || KONFIG.ABSENDER_EMAIL }
  };

  var antwort = UrlFetchApp.fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'api-key': schluessel, 'accept': 'application/json' },
    payload: JSON.stringify(nutzlast),
    muteHttpExceptions: true
  });

  var code = antwort.getResponseCode();
  if (code !== 201 && code !== 202) {
    throw new Error('HTTP ' + code + ' – ' + antwort.getContentText().slice(0, 300));
  }
}

/**
 * Diagnose: Ueber welchen Weg gehen die Mails an die Besucher gerade raus?
 * Im Editor ausfuehren und ins Ausfuehrungsprotokoll schauen. Verschickt
 * nichts. Zeigt vom Schluessel nur Anfang und Ende.
 *
 * Landen Bestaetigungen im Spam, ist die haeufigste Ursache, dass Brevo
 * nicht (mehr) benutzt wird: Dann kommt die Mail von der Gmail-Adresse des
 * Kontos, obwohl sie wie SwissPremia aussieht - oder als info@swisspremia.ch
 * ueber Google, wofuer die Domain weder SPF noch DKIM hat.
 */
function versandPruefen() {
  var aus = [];
  var schluessel = '';
  var quelle = '';
  try {
    schluessel = PropertiesService.getScriptProperties().getProperty('BREVO_API_SCHLUESSEL') || '';
    if (schluessel) quelle = 'Skripteigenschaft';
  } catch (e) { aus.push('Skripteigenschaften nicht lesbar: ' + e); }
  if (!schluessel && KONFIG.BREVO_API_SCHLUESSEL) {
    schluessel = KONFIG.BREVO_API_SCHLUESSEL;
    quelle = 'KONFIG im Code (bitte in die Skripteigenschaft verschieben)';
  }

  if (schluessel) {
    var maske = schluessel.length > 14 ? schluessel.slice(0, 8) + '…' + schluessel.slice(-4) : '(zu kurz?)';
    aus.push('Brevo-Schluessel: vorhanden (' + quelle + '), ' + maske);
    var gueltig = false;
    var unklar = false;
    try {
      var r = UrlFetchApp.fetch('https://api.brevo.com/v3/account', {
        headers: { 'api-key': schluessel, 'accept': 'application/json' },
        muteHttpExceptions: true
      });
      var code = r.getResponseCode();
      gueltig = code === 200;
      /* 403 heisst nur: Dieser Schluessel darf die Kontoangaben nicht lesen
         (eingeschraenkte Rechte oder Konto noch nicht freigeschaltet). Ob er
         Mails verschicken darf, zeigt allein ein echter Versand. */
      unklar = code !== 200 && code !== 401;
      aus.push('Brevo-Konto: HTTP ' + code + (code === 200 ? ' – Schluessel gueltig'
        : code === 401 ? ' – Schluessel ungueltig oder geloescht' : ' – ' + r.getContentText().slice(0, 200)));
    } catch (e) { unklar = true; aus.push('Brevo nicht erreichbar: ' + e); }
    aus.push(unklar
      ? '=> Nicht entschieden: Die Kontoabfrage wurde abgelehnt, das sagt aber nichts ueber den Versand. ' +
        'Jetzt brevoTesten() ausfuehren – steht dort "Erfolgreich an Brevo uebergeben", gehen die Mails ueber BREVO. ' +
        'Steht dort "FEHLGESCHLAGEN", faellt jede Mail auf GOOGLE zurueck: dann in Brevo einen Schluessel ' +
        'ohne Einschraenkung erzeugen und pruefen, ob das Konto fuer den Versand freigeschaltet ist.'
      : gueltig
      ? '=> Mails an Besucher gehen ueber BREVO als ' + (KONFIG.ABSENDER_EMAIL || KONFIG.ANTWORT_EMAIL) +
        ' (mit DKIM der Domain – so soll es sein).'
      : '=> Brevo nimmt den Schluessel nicht an. Jede Mail faellt auf GOOGLE zurueck – Spam ist wahrscheinlich. ' +
        'In Brevo einen neuen Schluessel erzeugen und die Skripteigenschaft ersetzen.');
  } else {
    aus.push('Brevo-Schluessel: FEHLT');
    var alias = absenderAlias();
    var konto = '';
    try { konto = Session.getEffectiveUser().getEmail(); } catch (e) {}
    aus.push(alias
      ? '=> Mails gehen ueber GOOGLE als ' + alias + '. Die Domain erlaubt Google weder per SPF noch per DKIM – Spam ist wahrscheinlich.'
      : '=> Mails gehen ueber GOOGLE von der Kontoadresse ' + (konto || '(unbekannt)') +
        ' mit dem Namen "' + KONFIG.ABSENDER_NAME + '". Besucher sehen diese private Adresse.');
    aus.push('Abhilfe: Skripteigenschaft BREVO_API_SCHLUESSEL setzen (Anleitung oben, Abschnitt D).');
  }

  /* Letzte Eintraege im Blatt "Fehler", die den Versand betreffen */
  try {
    var blatt = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Fehler');
    if (blatt && blatt.getLastRow() > 0) {
      var n = Math.min(5, blatt.getLastRow());
      var zeilen = blatt.getRange(blatt.getLastRow() - n + 1, 1, n, 2).getValues()
        .filter(function (z) { return /brevo|mail/i.test(String(z[1])); });
      zeilen.forEach(function (z) { aus.push('Fehler-Blatt ' + z[0] + ': ' + String(z[1]).slice(0, 200)); });
    }
  } catch (e) { /* ohne Sheet keine Fehlerliste */ }

  Logger.log(aus.join('\n'));
  return aus;
}

/**
 * Diagnose: schickt eine Probemail ueber Brevo und zeigt die Antwort.
 * Im Editor ausfuehren und ins Ausfuehrungsprotokoll schauen.
 */
function brevoTesten() {
  if (!brevoSchluessel()) {
    Logger.log('Kein API-Schluessel hinterlegt – es wird weiter ueber Gmail verschickt.');
    return;
  }
  try {
    brevoSenden(
      KONFIG.BENACHRICHTIGUNG_EMAIL,
      'Brevo-Probelauf – SwissPremia',
      'Wenn diese Nachricht ankommt und als Absender ' + KONFIG.ABSENDER_EMAIL +
      ' zeigt, ist der Versand richtig eingerichtet.',
      null,
      htmlRahmen('Probelauf',
        '<p style="margin:0;">Wenn diese Nachricht ankommt und als Absender <strong>' +
        htmlSchuetzen(KONFIG.ABSENDER_EMAIL) + '</strong> zeigt, ist der Versand richtig eingerichtet.</p>',
        'SwissPremia · technischer Probelauf')
    );
    Logger.log('Erfolgreich an Brevo uebergeben. Posteingang von ' +
               KONFIG.BENACHRICHTIGUNG_EMAIL + ' pruefen.');
  } catch (fehler) {
    Logger.log('FEHLGESCHLAGEN: ' + fehler);
    Logger.log('401 = falscher Schluessel · 403 = Schluessel ohne Versandrecht oder Konto nicht freigeschaltet · ' +
               '400 mit "sender" = Domain noch nicht verifiziert');
  }
}

/* ======================== HTML-Gestaltung ============================== */
/**
 * E-Mail-HTML folgt anderen Regeln als eine Website: keine externen
 * Stylesheets, kein Flexbox oder Grid, alle Angaben direkt am Element.
 * Deshalb Tabellen und inline-Stile – das stellen Gmail, Outlook und
 * Apple Mail zuverlässig dar.
 */
var FARBE = {
  petrol: '#005786',
  slate: '#212d39',
  gold: '#ccba89',
  goldText: '#7d6839',
  creme: '#f4eee4',
  linie: '#dcdee2',
  flaeche: '#f7f8fa',
  text: '#3d4852',
  grau: '#7b8794',
  gruen: '#2e7d4f',
  gruenHell: '#edf7ef',
  amber: '#b7791f',
  amberHell: '#fff8e1',
  rot: '#b23a3a',
  rotHell: '#fbeeee'
};

function htmlSchuetzen(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Kopfband mit Wortmarke – bewusst ohne Bild, damit nichts blockiert wird
   oder als roter Platzhalter erscheint. */
function bannerHtml(unterzeile) {
  /* Die Bildmarke wird aus Tabellenzellen gezeichnet statt als Bild geladen.
     Mailprogramme blockieren externe Bilder standardmässig – so ist das
     Zeichen immer da, ohne dass der Empfänger etwas freigeben muss. */
  var marke =
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="38" ' +
      'style="width:38px;height:38px;background-color:#ffffff;border-radius:9px;">' +
      '<tr>' +
        '<td width="13" style="width:13px;">&nbsp;</td>' +
        '<td width="12" style="width:12px;height:11px;background-color:' + FARBE.petrol + ';font-size:0;line-height:0;">&nbsp;</td>' +
        '<td width="13" style="width:13px;">&nbsp;</td>' +
      '</tr>' +
      '<tr>' +
        '<td colspan="3" style="height:16px;background-color:' + FARBE.petrol + ';font-size:0;line-height:0;">&nbsp;</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="width:13px;">&nbsp;</td>' +
        '<td style="width:12px;height:11px;background-color:' + FARBE.petrol + ';font-size:0;line-height:0;">&nbsp;</td>' +
        '<td style="width:13px;">&nbsp;</td>' +
      '</tr>' +
    '</table>';

  return '' +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:' + FARBE.petrol + ';">' +
    '<tr><td style="padding:26px 32px 24px 32px;">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
        '<td valign="middle" style="padding-right:13px;">' + marke + '</td>' +
        '<td valign="middle">' +
          '<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:22px;line-height:1.15;color:#ffffff;letter-spacing:.3px;">' +
            'Swiss<strong style="font-weight:700;">Premia</strong>' +
          '</div>' +
          '<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:2.2px;text-transform:uppercase;color:' + FARBE.gold + ';padding-top:5px;">' +
            htmlSchuetzen(unterzeile) +
          '</div>' +
        '</td>' +
      '</tr></table>' +
    '</td></tr>' +
    '<tr><td style="background-color:' + FARBE.gold + ';font-size:0;line-height:0;height:4px;">&nbsp;</td></tr>' +
  '</table>';
}

/* Rahmen um den Inhalt: grauer Hintergrund, weisse Karte, Fusszeile. */
function htmlRahmen(unterzeile, inhalt, fusszeile) {
  return '' +
  '<!DOCTYPE html><html><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
  '<body style="margin:0;padding:0;background-color:#eef1f4;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef1f4;">' +
      '<tr><td align="center" style="padding:24px 12px;">' +
        '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:10px;overflow:hidden;">' +
          '<tr><td>' + bannerHtml(unterzeile) + '</td></tr>' +
          '<tr><td style="padding:32px;font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:' + FARBE.text + ';">' +
            inhalt +
          '</td></tr>' +
          '<tr><td style="background-color:' + FARBE.slate + ';padding:20px 32px;font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#9fb0c0;">' +
            fusszeile +
          '</td></tr>' +
        '</table>' +
      '</td></tr>' +
    '</table>' +
  '</body></html>';
}

/* Überschrift innerhalb der Karte */
function abschnittHtml(titel) {
  return '<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:' + FARBE.petrol +
         ';font-weight:600;padding:26px 0 10px 0;">' + htmlSchuetzen(titel) + '</div>';
}

/* Die Angaben als zweispaltige Tabelle statt als Textliste */
function angabenTabelleHtml(daten, mitVerwaltung) {
  var zeilen = '';
  Object.keys(daten).forEach(function (schluessel) {
    if (schluessel.charAt(0) === '_') return;
    if (schluessel === 'email') return;
    if (!mitVerwaltung && NICHT_ANZEIGEN_KERN.indexOf(schluesselKern(schluessel)) >= 0) return;
    var wert = String(daten[schluessel] == null ? '' : daten[schluessel]).trim();
    if (wert === '') return;
    if (!mitVerwaltung &&
        (wert === 'Keine Angabe' || wert === 'Weiss ich nicht' ||
         wert === 'Keine Berechnung durchgeführt')) return;

    zeilen +=
      '<tr>' +
        '<td style="padding:9px 14px;border-bottom:1px solid ' + FARBE.linie + ';color:' + FARBE.grau +
          ';font-size:13px;white-space:nowrap;vertical-align:top;width:38%;">' + htmlSchuetzen(schluessel) + '</td>' +
        '<td style="padding:9px 14px;border-bottom:1px solid ' + FARBE.linie + ';color:' + FARBE.slate +
          ';font-size:14px;font-weight:600;vertical-align:top;">' + htmlSchuetzen(wert) + '</td>' +
      '</tr>';
  });

  if (!zeilen) return '';
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
         'style="border:1px solid ' + FARBE.linie + ';border-radius:8px;overflow:hidden;">' +
         zeilen + '</table>';
}

/* Hervorgehobener Kasten (cremefarben, goldene Kante) */
function kastenHtml(inhalt) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">' +
    '<tr><td style="background-color:' + FARBE.creme + ';border-left:3px solid ' + FARBE.gold +
      ';border-radius:0 8px 8px 0;padding:16px 20px;font-size:14px;line-height:1.6;color:' + FARBE.slate + ';">' +
      inhalt +
    '</td></tr></table>';
}

/**
 * Diagnose: zeigt, welche Absenderadressen zur Verfügung stehen.
 * Im Editor ausführen und ins Ausführungsprotokoll schauen.
 */
function aliasePruefen() {
  var aliase = GmailApp.getAliases();
  Logger.log('Freigeschaltete Absenderadressen: ' +
    (aliase.length ? aliase.join(', ') : '(keine)'));
  Logger.log('Gewuenschter Absender: ' + KONFIG.ABSENDER_EMAIL);
  Logger.log(absenderAlias()
    ? '=> wird verwendet'
    : '=> NICHT verfuegbar, Mails gehen von der Standardadresse des Kontos raus');
}

/* ======================== E-Mail an dich =============================== */

/**
 * Vergleicht Feldnamen unempfindlich gegen Gross-/Kleinschreibung und
 * beschädigte Sonderzeichen: 'Priorität' und 'Priorit?t' ergeben beide
 * 'prioritt'. Ohne das rutschen interne Felder in die Kundenmail, sobald
 * ein Umlaut auf dem Transportweg kaputtgeht.
 */
function schluesselKern(name) {
  return String(name).toLowerCase().replace(/[^a-z]/g, '');
}

var NICHT_ANZEIGEN_KERN = NICHT_ANZEIGEN.map(schluesselKern);

/* Baut aus den ausgefüllten Feldern eine lesbare Liste. */
function angabenAuflisten(daten, mitVerwaltung) {
  var zeilen = [];
  Object.keys(daten).forEach(function (schluessel) {
    if (schluessel.charAt(0) === '_') return;
    if (schluessel === 'email') return; // Dublette zu "E-Mail"
    if (!mitVerwaltung && NICHT_ANZEIGEN_KERN.indexOf(schluesselKern(schluessel)) >= 0) return;
    var wert = String(daten[schluessel] == null ? '' : daten[schluessel]).trim();
    if (wert === '') return;
    // Platzhalter für leere Felder gehören nicht in die Kundenmail
    if (!mitVerwaltung &&
        (wert === 'Keine Angabe' || wert === 'Weiss ich nicht' ||
         wert === 'Keine Berechnung durchgeführt')) return;
    zeilen.push('  ' + schluessel + ': ' + wert);
  });
  return zeilen.join('\n');
}

/* ---------- Bausteine der Lead-Mail ---------- */

/* Liest ein Feld unempfindlich gegen Schreibweise und kaputte Umlaute. */
function feldWert(daten, name) {
  var kern = schluesselKern(name);
  var treffer = Object.keys(daten || {}).filter(function (k) {
    return schluesselKern(k) === kern;
  })[0];
  var wert = treffer === undefined ? '' : daten[treffer];
  return String(wert == null ? '' : wert).trim();
}

/* Platzhalter, die das Formular für leere Felder schickt. In der Lead-Mail
   bleiben sie sichtbar, aber gedämpft – "Keine Angabe" ist auch eine Auskunft. */
var PLATZHALTER = ['Keine Angabe', 'Weiss ich nicht', 'Keine Berechnung durchgeführt',
                   'Egal', 'Egal / jederzeit'];
function istPlatzhalter(wert) { return PLATZHALTER.indexOf(wert) >= 0; }

/* Schweizer Nummern lesbar: 0789156105 → 078 915 61 05 */
function telefonLesbar(tel) {
  var ziffern = String(tel || '').replace(/[^0-9+]/g, '');
  var m = ziffern.match(/^(?:\+41|0041)(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (m) return '+41 ' + m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4];
  m = ziffern.match(/^0(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (m) return '0' + m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4];
  return String(tel || '').trim();
}

function telefonLink(tel) {
  return String(tel || '').replace(/[^0-9+]/g, '');
}

function zeitstempel(datum) {
  return Utilities.formatDate(datum, Session.getScriptTimeZone(), 'dd.MM.yyyy, HH:mm');
}

/* Welche Felder in welchen Abschnitt gehören. Felder, die in keiner Liste
   stehen (etwa neue Fragen einer Landingpage), erscheinen unter "Weitere
   Angaben" – so geht nichts verloren. */
var KONTAKT_FELDER = ['Telefon', 'E-Mail', 'PLZ/Ort', 'Erreichbarkeit', 'Sprache'];
var SITUATION_FELDER = ['Personen', 'Kinder', 'Geburtstermin', 'Einreise', 'Alter', 'Situation',
                        'Grundversicherung', 'Franchise', 'Zusatzversicherung', 'Interessen', 'Bemerkung'];
/* Felder, die anderswo in der Mail stehen und in keiner Tabelle wiederholt werden. */
var EIGENS_FELDER = ['Anrede', 'Vorname', 'Nachname', 'Berechnung', 'Auswertung', 'Einwilligung', 'Einwilligungstext',
                     'Website', 'Priorität', 'Kampagne', 'Quelle', 'Zeitpunkt', 'email'];

/* Zeilen eines Abschnitts: [{name, wert}] – nur ausgefüllte Felder, in fester Reihenfolge. */
function abschnittZeilen(daten, felder) {
  return felder.map(function (name) {
    return { name: name, wert: feldWert(daten, name) };
  }).filter(function (z) { return z.wert !== ''; });
}

/* Alles, was keine Liste kennt. */
function restZeilen(daten) {
  var bekannt = [].concat(KONTAKT_FELDER, SITUATION_FELDER, EIGENS_FELDER).map(schluesselKern);
  return Object.keys(daten).filter(function (k) {
    return k.charAt(0) !== '_' && bekannt.indexOf(schluesselKern(k)) < 0;
  }).map(function (k) {
    return { name: k, wert: String(daten[k] == null ? '' : daten[k]).trim() };
  }).filter(function (z) { return z.wert !== ''; });
}

/* Status, Zeitpunkt, Seite und Wortlaut der Einwilligung. */
function einwilligungStatus(daten, eingang) {
  var quelle = feldWert(daten, 'Quelle');
  return {
    status: feldWert(daten, 'Einwilligung'),          // 'Ja', 'Nein' oder '' (alte Formularversion)
    wortlaut: feldWert(daten, 'Einwilligungstext'),
    wann: feldWert(daten, 'Zeitpunkt') || zeitstempel(eingang),
    seite: quelle.indexOf('→') >= 0 ? quelle.split('→').pop().trim() : ''
  };
}

/* Kleine Marken (Priorität, Erreichbarkeit, Kampagne). Jede ist eine eigene
   Mini-Tabelle als inline-block: nebeneinander, wo Platz ist, auf dem Handy
   untereinander. Outlook kennt inline-block nicht und stapelt – das ist
   in Ordnung. Alle in einer Tabellenzeile würden auf dem Handy den
   ganzen Brief über den rechten Rand hinausschieben. */
function markenHtml(marken) {
  if (!marken.length) return '';
  return '<div style="margin-top:14px;">' + marken.map(function (m) {
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
      'style="display:inline-block;vertical-align:top;margin:0 8px 8px 0;"><tr>' +
        '<td style="background-color:' + m.hintergrund + ';border:1px solid ' + m.rand +
          ';border-radius:999px;padding:5px 12px;font-family:Segoe UI,Helvetica,Arial,sans-serif;' +
          'font-size:12px;font-weight:600;line-height:1.3;color:' + m.farbe + ';white-space:nowrap;">' +
          htmlSchuetzen(m.text) +
        '</td>' +
      '</tr></table>';
  }).join('') + '</div>';
}

/* Eine Schaltfläche; mehrere stehen nebeneinander und brechen bei Platzmangel um. */
function knopfHtml(href, textHtml, gefuellt) {
  var hintergrund = gefuellt ? FARBE.petrol : '#ffffff';
  var farbe = gefuellt ? '#ffffff' : FARBE.petrol;
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    'style="display:inline-block;vertical-align:top;margin:0 10px 10px 0;"><tr>' +
      '<td style="background-color:' + hintergrund + ';border:2px solid ' + FARBE.petrol + ';border-radius:999px;">' +
        '<a href="' + htmlSchuetzen(href) + '" style="display:inline-block;padding:11px 22px;' +
          'font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;letter-spacing:.3px;' +
          'color:' + farbe + ';text-decoration:none;white-space:nowrap;">' + textHtml + '</a>' +
      '</td>' +
    '</tr></table>';
}

/* Zweispaltige Tabelle: links der Feldname, rechts der Wert.
   Platzhalter wie "Keine Angabe" erscheinen gedämpft. */
function zeilenTabelleHtml(zeilen) {
  var html = zeilen.map(function (z, i) {
    var rand = i === zeilen.length - 1 ? '' : 'border-bottom:1px solid ' + FARBE.linie + ';';
    var wert;
    if (z.html) wert = z.html;
    else if (istPlatzhalter(z.wert)) {
      wert = '<span style="color:' + FARBE.grau + ';font-weight:400;font-style:italic;">' +
             htmlSchuetzen(z.wert) + '</span>';
    } else wert = htmlSchuetzen(z.wert);
    return '<tr>' +
      '<td style="padding:9px 14px;' + rand + 'color:' + FARBE.grau +
        ';font-size:13px;vertical-align:top;width:36%;">' + htmlSchuetzen(z.name) + '</td>' +
      '<td style="padding:9px 14px;' + rand + 'color:' + FARBE.slate +
        ';font-size:14px;font-weight:600;vertical-align:top;line-height:1.5;">' + wert + '</td>' +
    '</tr>';
  }).join('');
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
         'style="border:1px solid ' + FARBE.linie + ';border-radius:8px;">' + html + '</table>';
}

function abschnittMitTabelleHtml(titel, zeilen) {
  if (!zeilen.length) return '';
  return abschnittHtml(titel) + zeilenTabelleHtml(zeilen);
}

/* Farbiger Hinweiskasten mit Titelzeile. */
function hinweisHtml(titel, inhaltHtml, hintergrund, kante) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td style="background-color:' + hintergrund + ';border-left:4px solid ' + kante +
      ';border-radius:0 8px 8px 0;padding:14px 18px;font-size:14px;line-height:1.6;color:' + FARBE.slate + ';">' +
      (titel ? '<div style="font-weight:700;color:' + kante + ';margin-bottom:4px;">' + titel + '</div>' : '') +
      inhaltHtml +
    '</td></tr></table>';
}

function linkHtml(href, text) {
  return '<a href="' + htmlSchuetzen(href) + '" style="color:' + FARBE.petrol + ';text-decoration:none;">' +
         htmlSchuetzen(text) + '</a>';
}

/* ======================== Auswertung =================================== */
/**
 * Die Startseite zeigt nach dem Absenden eine Auswertung: drei Kennzahlen
 * und die Rangliste der günstigsten Kassen. Dieselben Zahlen reisen im
 * Feld _auswertung mit (js/app.js, auswertungDaten) und werden hier zur
 * Tabelle – in der Lead-Mail immer, in der Kundenmail nur auf Wunsch.
 *
 * Alles daraus ist Fremdeingabe: auf feste Längen und Zeilenzahl gekürzt
 * und vor dem Einsetzen ins HTML entschärft.
 */
function kurz(wert, max) {
  var s = String(wert == null ? '' : wert).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function auswertungLesen(daten) {
  var a = daten && daten._auswertung;
  if (!a || typeof a !== 'object') return null;

  var zeilen = (Array.isArray(a.zeilen) ? a.zeilen : []).slice(0, 15).map(function (z) {
    z = z || {};
    return {
      rang: kurz(z.rang, 4), kasse: kurz(z.kasse, 60), modell: kurz(z.modell, 40),
      monat: kurz(z.monat, 16), jahr: kurz(z.jahr, 16), heute: z.heute === true
    };
  }).filter(function (z) { return z.kasse && z.monat; });
  if (!zeilen.length) return null;

  return {
    jahr: kurz(a.jahr, 4).replace(/[^0-9]/g, ''),
    titel: kurz(a.titel, 160),
    ort: kurz(a.ort, 120),
    kennzahlen: (Array.isArray(a.kennzahlen) ? a.kennzahlen : []).slice(0, 3).map(function (k) {
      k = k || {};
      return { name: kurz(k.name, 40), wert: kurz(k.wert, 30), sub: kurz(k.sub, 200) };
    }).filter(function (k) { return k.name && k.wert; }),
    zeilen: zeilen,
    quelle: kurz(a.quelle, 160)
  };
}

/* Kennzahlen und Rangliste als zwei Tabellen. */
function auswertungHtml(a) {
  var kopf = '<div style="font-size:13px;line-height:1.5;color:' + FARBE.grau + ';padding-bottom:12px;">' +
    htmlSchuetzen(a.titel) + (a.ort ? '<br>' + htmlSchuetzen(a.ort) : '') + '</div>';

  var kennzahlen = a.kennzahlen.length
    ? zeilenTabelleHtml(a.kennzahlen.map(function (k) {
        return {
          name: k.name, wert: k.wert,
          html: '<span style="font-size:16px;color:' + FARBE.petrol + ';">' + htmlSchuetzen(k.wert) + '</span>' +
                (k.sub ? '<div style="font-size:12px;font-weight:400;line-height:1.5;color:' + FARBE.grau + ';">' +
                         htmlSchuetzen(k.sub) + '</div>' : '')
        };
      }))
    : '';

  var zelle = 'padding:9px 10px;font-size:13px;line-height:1.45;vertical-align:top;';
  var kopfZelle = 'padding:8px 10px;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;font-weight:600;' +
                  'color:' + FARBE.grau + ';background-color:' + FARBE.flaeche + ';border-bottom:1px solid ' + FARBE.linie + ';';
  var zeilen = a.zeilen.map(function (z, i) {
    var rand = i === a.zeilen.length - 1 ? '' : 'border-bottom:1px solid ' + FARBE.linie + ';';
    var grund = z.heute ? 'background-color:' + FARBE.creme + ';' : '';
    return '<tr>' +
      '<td style="' + zelle + rand + grund + 'color:' + FARBE.grau + ';width:28px;">' + htmlSchuetzen(z.rang) + '</td>' +
      '<td style="' + zelle + rand + grund + 'color:' + FARBE.slate + ';">' +
        '<strong>' + htmlSchuetzen(z.kasse) + '</strong>' +
        '<div style="font-size:12px;color:' + FARBE.grau + ';">' + htmlSchuetzen(z.modell) +
          (z.heute ? ' · <span style="color:' + FARBE.petrol + ';font-weight:600;">Ihre heutige Kasse</span>' : '') +
        '</div></td>' +
      '<td style="' + zelle + rand + grund + 'color:' + FARBE.petrol + ';font-weight:700;white-space:nowrap;text-align:right;">' +
        htmlSchuetzen(z.monat) + '</td>' +
      '<td style="' + zelle + rand + grund + 'color:' + FARBE.grau + ';white-space:nowrap;text-align:right;">' +
        htmlSchuetzen(z.jahr) + '</td>' +
    '</tr>';
  }).join('');

  var rangliste =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
      'style="margin-top:14px;border:1px solid ' + FARBE.linie + ';border-radius:8px;">' +
      '<tr>' +
        '<td style="' + kopfZelle + '">#</td>' +
        '<td style="' + kopfZelle + '">Krankenkasse / Modell</td>' +
        '<td style="' + kopfZelle + 'text-align:right;">pro Monat</td>' +
        '<td style="' + kopfZelle + 'text-align:right;">pro Jahr</td>' +
      '</tr>' + zeilen +
    '</table>';

  var fuss = '<div style="font-size:12px;line-height:1.5;color:' + FARBE.grau + ';padding-top:10px;">' +
    'Die Leistungen der Grundversicherung sind bei allen Kassen gesetzlich identisch.' +
    (a.quelle ? ' Quelle: ' + htmlSchuetzen(a.quelle) + '.' : '') + ' Angaben ohne Gewähr.</div>';

  return kopf + kennzahlen + rangliste + fuss;
}

/* Dieselbe Auswertung für Mailprogramme ohne HTML. */
function auswertungAlsText(a) {
  var zeilen = [a.titel, a.ort].filter(String).map(function (z) { return '  ' + z; });
  a.kennzahlen.forEach(function (k) {
    zeilen.push('  ' + k.name + ': ' + k.wert + (k.sub ? ' – ' + k.sub : ''));
  });
  zeilen.push('');
  a.zeilen.forEach(function (z) {
    zeilen.push('  ' + z.rang + '. ' + z.kasse + ' – ' + z.modell + ': ' + z.monat + '/Monat (' + z.jahr + '/Jahr)' +
                (z.heute ? ' ← Ihre heutige Kasse' : ''));
  });
  return zeilen.join('\n');
}

/**
 * Die Lead-Mail an dich. Aufbau von oben nach unten:
 *   Wer – Anrufen – Kontakt – Situation – Berechnung – Weitere Angaben –
 *   Einwilligung – Herkunft.
 * Zuerst, was du zum Anrufen brauchst; die Einwilligung ist der Beleg,
 * den der Vermittler bei einer Rückfrage vorweisen muss.
 */
function leadMelden(daten, zeile) {
  if (!KONFIG.BENACHRICHTIGUNG_EMAIL) return;

  var eingang = new Date();
  var name = [feldWert(daten, 'Vorname'), feldWert(daten, 'Nachname')].filter(String).join(' ') || 'Unbekannt';
  var nameMitAnrede = [feldWert(daten, 'Anrede'), name].filter(String).join(' ');
  var telefon = feldWert(daten, 'Telefon');
  var email = feldWert(daten, 'E-Mail');
  var erreichbar = feldWert(daten, 'Erreichbarkeit');
  var prioritaet = feldWert(daten, 'Priorität') || 'Normal';
  var kampagne = feldWert(daten, 'Kampagne');
  var website = feldWert(daten, 'Website') || 'SwissPremia';
  var berechnung = feldWert(daten, 'Berechnung');
  if (istPlatzhalter(berechnung)) berechnung = '';
  var auswertung = auswertungLesen(daten);
  var einw = einwilligungStatus(daten, eingang);

  var kontakt = [
    { name: 'Telefon', wert: telefonLesbar(telefon),
      html: telefon ? linkHtml('tel:' + telefonLink(telefon), telefonLesbar(telefon)) : '' },
    { name: 'Erreichbar', wert: erreichbar },
    { name: 'E-Mail', wert: email, html: email ? linkHtml('mailto:' + email, email) : '' },
    { name: 'PLZ/Ort', wert: feldWert(daten, 'PLZ/Ort') },
    { name: 'Sprache', wert: feldWert(daten, 'Sprache') }
  ].filter(function (z) { return z.wert; });
  var situation = abschnittZeilen(daten, SITUATION_FELDER);
  var weitere = restZeilen(daten);
  var herkunft = [
    { name: 'Website', wert: website },
    { name: 'Kampagne', wert: kampagne },
    { name: 'Quelle', wert: feldWert(daten, 'Quelle') },
    { name: 'Abgeschickt', wert: feldWert(daten, 'Zeitpunkt') },
    { name: 'Eingang', wert: zeitstempel(eingang) },
    { name: 'Google Sheet', wert: zeile ? 'Zeile ' + zeile : '' }
  ].filter(function (z) { return z.wert; });

  var einwZeile = 'Weitergabe an einen lizenzierten Versicherungsvermittler, Kontakt per Telefon oder E-Mail.';
  var einwWann = 'Erteilt am ' + einw.wann + (einw.seite ? ' auf ' + einw.seite : '') + ' (' + website + ')';
  var einwFehlt = 'Das Kästchen war zum Absenden Pflicht, der Wortlaut fehlt aber: ' +
                  'Diese Website läuft noch mit der alten Formularversion.';

  /* ---------- Klartext – für Programme ohne HTML ---------- */
  function textAbschnitt(titel, zeilen) {
    if (!zeilen.length) return '';
    return '\n' + titel.toUpperCase() + '\n' +
      zeilen.map(function (z) { return '  ' + z.name + ': ' + z.wert; }).join('\n') + '\n';
  }

  var einwText = '\nEINWILLIGUNG\n';
  if (einw.status === 'Ja') {
    einwText += '  ✓ ' + einwWann + '\n  ' + einwZeile + '\n' +
      (einw.wortlaut ? '  Wortlaut: «' + einw.wortlaut + '»\n' : '');
  } else if (einw.status === 'Nein') {
    einwText += '  ✗ NICHT erteilt – nicht kontaktieren, erst klären.\n';
  } else {
    einwText += '  ⚠ Nicht übermittelt. ' + einwFehlt + '\n';
  }

  var text =
    'NEUER LEAD · ' + website + '\n' +
    nameMitAnrede + '\n' +
    'Priorität: ' + prioritaet + ' · Eingang: ' + zeitstempel(eingang) + '\n' +
    textAbschnitt('Kontakt', kontakt) +
    textAbschnitt('Situation', situation) +
    (berechnung ? '\nBERECHNUNG AUF DER WEBSITE\n  ' + berechnung + '\n' : '') +
    (auswertung ? '\nAUSWERTUNG, DIE DIE PERSON GESEHEN HAT\n' + auswertungAlsText(auswertung) + '\n' : '') +
    textAbschnitt('Weitere Angaben', weitere) +
    einwText +
    textAbschnitt('Herkunft', herkunft) +
    '\n➡️ Jetzt anrufen – nicht später. Wer sofort zurückruft, erreicht deutlich mehr Leute.\n';

  /* ---------- HTML ---------- */
  var marken = [];
  if (/^hoch/i.test(prioritaet)) {
    marken.push({ text: '🔥 ' + prioritaet, hintergrund: FARBE.creme, rand: FARBE.gold, farbe: FARBE.goldText });
  } else if (/wiedervorlage/i.test(prioritaet)) {
    marken.push({ text: '📅 ' + prioritaet, hintergrund: FARBE.flaeche, rand: FARBE.linie, farbe: FARBE.text });
  } else {
    marken.push({ text: 'Priorität: ' + prioritaet, hintergrund: FARBE.flaeche, rand: FARBE.linie, farbe: FARBE.text });
  }
  if (erreichbar && !istPlatzhalter(erreichbar)) {
    marken.push({ text: '🕒 ' + erreichbar, hintergrund: '#ffffff', rand: FARBE.petrol, farbe: FARBE.petrol });
  }
  if (kampagne && kampagne !== 'Direkt') {
    marken.push({ text: '📣 ' + kampagne, hintergrund: FARBE.flaeche, rand: FARBE.linie, farbe: FARBE.text });
  }

  var kopf =
    '<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:' + FARBE.grau + ';">' +
      'Neue Anfrage · ' + htmlSchuetzen(website) + '</div>' +
    '<div style="margin-top:6px;font-size:24px;line-height:1.2;font-weight:700;color:' + FARBE.slate + ';">' +
      htmlSchuetzen(nameMitAnrede) + '</div>' +
    markenHtml(marken);

  var knoepfe = [];
  if (telefon) knoepfe.push(knopfHtml('tel:' + telefonLink(telefon), '📞 ' + htmlSchuetzen(telefonLesbar(telefon)) + ' anrufen', true));
  if (email) knoepfe.push(knopfHtml('mailto:' + email, '✉️ E-Mail schreiben', false));
  var aktion = knoepfe.length
    ? '<div style="margin-top:12px;">' + knoepfe.join('') + '</div>' +
      '<div style="font-size:13px;line-height:1.5;color:' + FARBE.grau + ';">' +
        'Jetzt anrufen, nicht später – wer sofort zurückruft, erreicht deutlich mehr Leute.</div>'
    : '';

  var berechnungHtml = berechnung
    ? abschnittHtml('Berechnung auf der Website') +
      hinweisHtml('', htmlSchuetzen(berechnung).replace(/(CHF\s?[\d'.,]+(?:\/Monat)?)/g,
        '<strong style="color:' + FARBE.petrol + ';">$1</strong>'), FARBE.creme, FARBE.gold)
    : '';

  var einwHtml;
  if (einw.status === 'Ja') {
    einwHtml = hinweisHtml('✓ Einwilligung erteilt',
      htmlSchuetzen(einwZeile) + '<br>' +
      '<span style="font-size:13px;color:' + FARBE.grau + ';">' + htmlSchuetzen(einwWann) + '</span>' +
      (einw.wortlaut
        ? '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #cfe5d6;font-size:13px;' +
          'line-height:1.55;font-style:italic;color:' + FARBE.text + ';">«' + htmlSchuetzen(einw.wortlaut) + '»</div>'
        : ''),
      FARBE.gruenHell, FARBE.gruen);
  } else if (einw.status === 'Nein') {
    einwHtml = hinweisHtml('✗ Keine Einwilligung', 'Nicht kontaktieren, bevor das geklärt ist.',
      FARBE.rotHell, FARBE.rot);
  } else {
    einwHtml = hinweisHtml('⚠ Einwilligung nicht übermittelt', htmlSchuetzen(einwFehlt),
      FARBE.amberHell, FARBE.amber);
  }

  var inhalt = kopf + aktion +
    abschnittMitTabelleHtml('Kontakt', kontakt) +
    abschnittMitTabelleHtml('Situation', situation) +
    berechnungHtml +
    (auswertung ? abschnittHtml('Auswertung, die die Person gesehen hat') + auswertungHtml(auswertung) : '') +
    abschnittMitTabelleHtml('Weitere Angaben', weitere) +
    abschnittHtml('Einwilligung') + einwHtml +
    abschnittMitTabelleHtml('Herkunft', herkunft);

  var html = htmlRahmen('Neuer Lead', inhalt,
    'Eine Antwort auf diese E-Mail geht direkt an den Interessenten.');

  // Antworten gehen direkt an den Interessenten
  mailSenden(
    KONFIG.BENACHRICHTIGUNG_EMAIL,
    '🔥 Neuer Lead: ' + name + ' – ' + (telefonLesbar(telefon) || '–'),
    text,
    email || KONFIG.BENACHRICHTIGUNG_EMAIL,
    html
  );
}

/* ======================== Bestätigung an den Kunden ==================== */

function bestaetigungSenden(daten) {
  var englisch = String(daten.Sprache || '').toLowerCase().indexOf('eng') === 0;
  var uebersicht = angabenAuflisten(daten, false);

  /* Auswertung von der Startseite: Sie kommt nur in die Kundenmail, wenn
     die Person «per E-Mail zusenden» angekreuzt hat. Die Startseite gibt es
     nur auf Deutsch, die englische Fassung bleibt deshalb ohne. */
  var gerechnet = !englisch && !!auswertungLesen(daten);
  var auswertung = gerechnet && feldWert(daten, 'Auswertung per E-Mail') === 'Ja' ? auswertungLesen(daten) : null;
  var einstieg = auswertung
    ? 'Vielen Dank für Ihre Anfrage bei SwissPremia. Hier ist Ihre Auswertung, so wie Sie sie auf der Website gesehen haben.'
    : 'Vielen Dank für Ihre Anfrage bei SwissPremia – sie ist bei uns eingegangen.';
  var naechstes = gerechnet
    ? 'Wir leiten Ihre Anfrage zusammen mit der Auswertung an einen lizenzierten Versicherungsvermittler weiter, ' +
      'der sich in Kürze bei Ihnen meldet. Er prüft mit Ihnen Modell und Franchise und übernimmt auf Wunsch ' +
      'Kündigung und Wechsel. '
    : 'Wir stellen Ihren persönlichen Vergleich auf Basis der offiziellen Prämiendaten ' +
      'des Bundes zusammen und leiten Ihre Anfrage an einen lizenzierten Versicherungsvermittler weiter, der sich in Kürze bei Ihnen meldet. ';

  var betreff = englisch
    ? 'Your health insurance comparison – we have received your request'
    : auswertung
      ? 'Ihre Krankenkassen-Auswertung ' + auswertung.jahr + ' – SwissPremia'
      : 'Ihr Krankenkassen-Vergleich – Ihre Anfrage ist eingegangen';

  var text = englisch
    ? 'Hello ' + (daten.Vorname || '') + ',\n\n' +
      'Thank you for your request to SwissPremia – we have received it.\n\n' +
      'YOUR DETAILS\n' + uebersicht + '\n\n' +
      'Something wrong or missing? Simply reply to this email.\n\n' +
      'WHAT HAPPENS NEXT\n' +
      'We prepare your personal comparison based on the official federal premium ' +
      'data and pass your request to a licensed insurance broker, who will contact you shortly. The consultation is free and without obligation.\n\n' +
      'By submitting the form you agreed that we pass your request on to the broker. ' +
      'You can withdraw this consent at any time – a short reply to this email is enough.\n\n' +
      'Kind regards\n' + KONFIG.ABSENDER_NAME + '\n' + (KONFIG.ABSENDER_EMAIL || '')
    : 'Guten Tag ' + (daten.Vorname || '') + '\n\n' +
      einstieg + '\n\n' +
      (auswertung
        ? 'IHRE AUSWERTUNG\n' + auswertungAlsText(auswertung) + '\n\n' +
          '  Die Leistungen der Grundversicherung sind bei allen Kassen gesetzlich identisch.' +
          (auswertung.quelle ? ' Quelle: ' + auswertung.quelle + '.' : '') + ' Angaben ohne Gewähr.\n\n'
        : '') +
      'IHRE ANGABEN\n' + uebersicht + '\n\n' +
      'Stimmt etwas nicht oder fehlt eine Angabe? Antworten Sie einfach auf diese E-Mail.\n\n' +
      'WAS JETZT PASSIERT\n' +
      naechstes +
      'Die Beratung ist für Sie kostenlos und unverbindlich.\n\n' +
      'Mit dem Absenden haben Sie der Weitergabe an den Vermittler zugestimmt. ' +
      'Diese Einwilligung können Sie jederzeit widerrufen – eine kurze Antwort auf diese E-Mail genügt.\n\n' +
      'Freundliche Grüsse\n' + KONFIG.ABSENDER_NAME + '\n' + (KONFIG.ABSENDER_EMAIL || '');

  /* HTML-Fassung mit Kopfband. Der Klartext oben bleibt als Rückfall. */
  var tabelle = angabenTabelleHtml(daten, false);
  var inhalt = englisch
    ? '<p style="margin:0 0 14px 0;font-size:17px;color:' + FARBE.slate + ';">Hello ' +
        htmlSchuetzen(daten.Vorname || '') + ',</p>' +
      '<p style="margin:0;">Thank you for your request to SwissPremia – we have received it.</p>' +
      abschnittHtml('Your details') + tabelle +
      kastenHtml('<strong>Something wrong or missing?</strong> Simply reply to this email – it reaches us directly.') +
      abschnittHtml('What happens next') +
      '<p style="margin:0;">We prepare your personal comparison based on the official federal premium data ' +
      'and pass your request to a licensed insurance broker, who will contact you shortly. The consultation is free and without obligation.</p>' +
      '<p style="margin:14px 0 0 0;font-size:13px;color:' + FARBE.grau + ';">By submitting the form you agreed that we pass your request on to the broker. ' +
      'You can withdraw this consent at any time – a short reply to this email is enough.</p>'
    : '<p style="margin:0 0 14px 0;font-size:17px;color:' + FARBE.slate + ';">Guten Tag ' +
        htmlSchuetzen(daten.Vorname || '') + '</p>' +
      '<p style="margin:0;">' + htmlSchuetzen(einstieg) + '</p>' +
      (auswertung ? abschnittHtml('Ihre Auswertung') + auswertungHtml(auswertung) : '') +
      abschnittHtml('Ihre Angaben') + tabelle +
      kastenHtml('<strong>Stimmt etwas nicht oder fehlt eine Angabe?</strong> Antworten Sie einfach auf diese E-Mail – sie erreicht uns direkt.') +
      abschnittHtml('Was jetzt passiert') +
      '<p style="margin:0;">' + htmlSchuetzen(naechstes) +
      'Die Beratung ist für Sie kostenlos und unverbindlich.</p>' +
      '<p style="margin:14px 0 0 0;font-size:13px;color:' + FARBE.grau + ';">Mit dem Absenden haben Sie der Weitergabe an den Vermittler zugestimmt. ' +
      'Diese Einwilligung können Sie jederzeit widerrufen – eine kurze Antwort auf diese E-Mail genügt.</p>';

  var fuss = englisch
    ? 'SwissPremia · Swiss health insurance comparison<br>' +
      'Premium data: Federal Office of Public Health (FOPH), priminfo.admin.ch<br>' +
      'You are receiving this email because you submitted a request on swisspremia.ch.'
    : 'SwissPremia · Krankenkassen-Vergleich Schweiz<br>' +
      'Prämiendaten: Bundesamt für Gesundheit (BAG), priminfo.admin.ch<br>' +
      'Sie erhalten diese E-Mail, weil Sie auf swisspremia.ch eine Anfrage gestellt haben.';

  var html = htmlRahmen(
    englisch ? 'Health insurance comparison' : 'Krankenkassen-Vergleich',
    inhalt,
    fuss
  );

  mailSenden(daten['E-Mail'], betreff, text, null, html);
}

/* ======================== Nachfass-Erinnerung =========================== */
/**
 * Läuft alle 15 Minuten und meldet dir per E-Mail, welche Leads noch auf
 * "Neu" stehen. Der häufigste Grund für verlorene Abschlüsse ist schlicht
 * zu spätes Zurückrufen.
 */
function erinnerungPruefen() {
  if (!KONFIG.ERINNERUNG_NACH_MINUTEN || !KONFIG.BENACHRICHTIGUNG_EMAIL) return;
  // Ohne Sheet gibt es nichts nachzuschlagen
  if (!KONFIG.SHEET_SPEICHERN) return;

  var blatt = blattHolen();
  if (blatt.getLastRow() < 2) return;

  var werte = blatt.getRange(2, 1, blatt.getLastRow() - 1, SPALTEN.length).getValues();
  var iEingang = SPALTEN.indexOf('Eingang');
  var iStatus = SPALTEN.indexOf('Status');
  var iVorname = SPALTEN.indexOf('Vorname');
  var iNachname = SPALTEN.indexOf('Nachname');
  var iTelefon = SPALTEN.indexOf('Telefon');

  var grenze = KONFIG.ERINNERUNG_NACH_MINUTEN * 60 * 1000;
  var jetzt = new Date().getTime();
  var offen = [];

  werte.forEach(function (zeile, index) {
    if (String(zeile[iStatus]).trim() !== 'Neu') return;
    var eingang = zeile[iEingang];
    if (!(eingang instanceof Date)) return;
    if (jetzt - eingang.getTime() < grenze) return;

    var alterMinuten = Math.round((jetzt - eingang.getTime()) / 60000);
    offen.push('  Zeile ' + (index + 2) + ': ' +
      [zeile[iVorname], zeile[iNachname]].filter(String).join(' ') +
      ' – ' + zeile[iTelefon] + ' (seit ' + alterMinuten + ' Min. offen)');
  });

  if (!offen.length) return;

  mailSenden(
    KONFIG.BENACHRICHTIGUNG_EMAIL,
    '⏰ ' + offen.length + ' unbearbeitete Lead(s)',
    'Diese Anfragen stehen noch auf "Neu":\n\n' + offen.join('\n') +
      '\n\nSetz den Status im Sheet auf "Kontaktiert", sobald erledigt.'
  );
}

/* ======================== Einmalige Einrichtung ========================= */

function einrichten() {
  if (KONFIG.SHEET_SPEICHERN) blattHolen();

  // Alte Trigger entfernen, damit nichts doppelt läuft.
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'erinnerungPruefen') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  if (KONFIG.ERINNERUNG_NACH_MINUTEN && KONFIG.SHEET_SPEICHERN) {
    ScriptApp.newTrigger('erinnerungPruefen').timeBased().everyMinutes(15).create();
  }

  Logger.log('Einrichtung abgeschlossen. Sheet und Erinnerung sind bereit.');
}

/**
 * Probelauf – prüft Sheet, Lead-Mail und Kundenbestätigung in einem Durchgang.
 * Trag bei Bedarf deine eigene Adresse ein, um beide Mails zu sehen.
 */
function testLead() {
  var beispiel = {
    Website: 'SwissPremia',
    Priorität: 'Hoch (hat gerechnet)',
    Kampagne: 'test',
    Quelle: 'manueller Probelauf → index.html',
    Zeitpunkt: new Date().toLocaleString('de-CH'),
    Anrede: 'Frau',
    Vorname: 'Test',
    Nachname: 'Person',
    Telefon: '0790000000',
    'E-Mail': KONFIG.BENACHRICHTIGUNG_EMAIL,
    'PLZ/Ort': '8001 Zürich',
    Grundversicherung: 'CSS',
    Franchise: "CHF 2'500",
    Zusatzversicherung: 'keine',
    Interessen: 'Grundversicherung, Franchise',
    Erreichbarkeit: 'Vormittag (8–12 Uhr)',
    Bemerkung: '',
    Berechnung: 'Offerten-Anfrage Krankenkasse 2026: Agrisano – Telmed, CHF 380.20/Monat ' +
                "(PLZ 8001, Erwachsene (26+), Franchise CHF 2'500, ohne Unfall).",
    Sprache: 'Deutsch',
    /* Auswertung von der Startseite – in der Kundenmail nur bei «Ja». */
    'Auswertung per E-Mail': 'Ja',
    Auswertung: '1. Beispielkasse A – Telmed / digitales Modell: CHF 503.50/Mt.',
    _auswertung: {
      jahr: 2027,
      titel: "Grundversicherung (OKP) 2027, Erwachsene (26+), Franchise CHF 2'500, ohne Unfall, alle Modelle",
      ort: '8001 Zürich (ZH), Prämienregion ZH 1',
      kennzahlen: [
        { name: 'Günstigstes Angebot', wert: 'CHF 503.50 /Mt.', sub: 'Beispielkasse A · Telmed / digitales Modell' },
        { name: 'Ihre heutige Kasse 2027', wert: 'CHF 530.90 /Mt.', sub: 'Beispielkasse C · Hausarzt- / HMO-Modell' },
        { name: 'Sparpotenzial pro Jahr', wert: 'CHF 329', sub: 'günstigstes Angebot gegenüber Beispielkasse C, bei gleicher Franchise' }
      ],
      zeilen: [
        { rang: 1, kasse: 'Beispielkasse A', modell: 'Telmed / digitales Modell', monat: 'CHF 503.50', jahr: "CHF 6'042", heute: false },
        { rang: 2, kasse: 'Beispielkasse B', modell: 'Flexibles Modell', monat: 'CHF 503.60', jahr: "CHF 6'043", heute: false },
        { rang: 14, kasse: 'Beispielkasse C', modell: 'Hausarzt- / HMO-Modell', monat: 'CHF 530.90', jahr: "CHF 6'371", heute: true }
      ],
      quelle: 'Bundesamt für Gesundheit (BAG), opendata.swiss / priminfo.admin.ch, Prämien 2027'
    },
    Einwilligung: 'Ja',
    Einwilligungstext: 'Ich bin einverstanden, dass SwissPremia meine Angaben und meine Auswertung an einen ' +
                       'lizenzierten Versicherungsvermittler weitergibt und dieser mich telefonisch oder per ' +
                       'E-Mail kontaktiert. Mehr dazu in der Datenschutzerklärung.'
  };
  var zeile = KONFIG.SHEET_SPEICHERN ? leadSpeichern(beispiel) : 0;
  leadMelden(beispiel, zeile);
  if (KONFIG.AUTO_ANTWORT) bestaetigungSenden(beispiel);
  Logger.log('Probelauf: Zeile ' + zeile + ' geschrieben, Mails verschickt.');
}
