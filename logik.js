/* Chantis Geburtstage – Rechen-Logik (ohne Oberfläche, auch in Node testbar).
   Countdown, Alter und Sternzeichen werden IMMER frisch aus dem gespeicherten
   Datum berechnet – nichts davon wird zwischengespeichert (keine Datumsfehler).
   Schalttag-Regel: Wer am 29. Februar Geburtstag hat, wird in Jahren ohne
   Schalttag am 28. Februar gefeiert. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  root.GeburtstagLogik = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GRUPPEN = [
    { id: 'familie', name: 'Familie' },
    { id: 'freunde', name: 'Freunde' },
    { id: 'arbeit', name: 'Arbeit' },
    { id: 'sonstiges', name: 'Sonstiges' }
  ];

  var MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
    'August', 'September', 'Oktober', 'November', 'Dezember'];
  var MONAT_KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  var WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  var VORLAUF_STUFEN = [30, 14, 7, 3, 1, 0];

  var zaehler = 0;
  function idNeu(prefix) {
    zaehler += 1;
    return prefix + '-' + Date.now().toString(36) + '-' + zaehler + '-' + Math.floor(Math.random() * 1e6).toString(36);
  }

  function zwei(n) { return (n < 10 ? '0' : '') + n; }

  function datumStr(jahr, monat, tag) { return jahr + '-' + zwei(monat) + '-' + zwei(tag); }

  function heuteStr() {
    var d = new Date();
    return datumStr(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function teileDatum(datum) {
    var t = String(datum).split('-');
    return { jahr: parseInt(t[0], 10), monat: parseInt(t[1], 10), tag: parseInt(t[2], 10) };
  }

  function istSchaltjahr(jahr) {
    return (jahr % 4 === 0 && jahr % 100 !== 0) || jahr % 400 === 0;
  }

  function tageImMonat(jahr, monat) { return new Date(jahr, monat, 0).getDate(); }

  /* Tage zwischen zwei 'YYYY-MM-DD'-Daten (über UTC gerechnet, keine
     Sommerzeit-Fehler). */
  function tageZwischen(von, bis) {
    var a = teileDatum(von), b = teileDatum(bis);
    return Math.round((Date.UTC(b.jahr, b.monat - 1, b.tag) - Date.UTC(a.jahr, a.monat - 1, a.tag)) / 86400000);
  }

  function datumAnzeigen(datum) {
    var t = teileDatum(datum);
    return t.tag + '. ' + MONATSNAMEN[t.monat - 1] + ' ' + t.jahr;
  }

  function datumKurz(datum) {
    var t = teileDatum(datum);
    return t.tag + '. ' + MONAT_KURZ[t.monat - 1] + '.';
  }

  function wochentag(datum) {
    var t = teileDatum(datum);
    return WOCHENTAGE[new Date(t.jahr, t.monat - 1, t.tag).getDay()];
  }

  /* An welchem Tag wird der Geburtstag in einem bestimmten Jahr gefeiert?
     29. Februar -> in Nicht-Schaltjahren am 28. Februar. */
  function feierImJahr(eintrag, jahr) {
    if (eintrag.monat === 2 && eintrag.tag === 29 && !istSchaltjahr(jahr)) {
      return { tag: 28, monat: 2 };
    }
    return { tag: eintrag.tag, monat: eintrag.monat };
  }

  /* Nächste Feier ab heute (einschließlich heute).
     Rückgabe: { datum, feierJahr, tage (Countdown), alter (erreichtes Alter
     oder null ohne Geburtsjahr), istHeute } */
  function naechster(eintrag, heute) {
    heute = heute || heuteStr();
    var hj = teileDatum(heute).jahr;
    var f = feierImJahr(eintrag, hj);
    var kandidat = datumStr(hj, f.monat, f.tag);
    var feierJahr = hj;
    if (kandidat < heute) {
      feierJahr = hj + 1;
      f = feierImJahr(eintrag, feierJahr);
      kandidat = datumStr(feierJahr, f.monat, f.tag);
    }
    return {
      datum: kandidat,
      feierJahr: feierJahr,
      tage: tageZwischen(heute, kandidat),
      alter: eintrag.jahr ? feierJahr - eintrag.jahr : null,
      istHeute: kandidat === heute
    };
  }

  /* Letzte Feier vor oder an heute (für das exakte Alter). */
  function letzter(eintrag, heute) {
    heute = heute || heuteStr();
    var hj = teileDatum(heute).jahr;
    var f = feierImJahr(eintrag, hj);
    var kandidat = datumStr(hj, f.monat, f.tag);
    var feierJahr = hj;
    if (kandidat > heute) {
      feierJahr = hj - 1;
      f = feierImJahr(eintrag, feierJahr);
      kandidat = datumStr(feierJahr, f.monat, f.tag);
    }
    return { datum: kandidat, feierJahr: feierJahr };
  }

  /* Exaktes Alter heute: { jahre, monate, tage } oder null ohne Geburtsjahr. */
  function exaktesAlter(eintrag, heute) {
    if (!eintrag.jahr) { return null; }
    heute = heute || heuteStr();
    var l = letzter(eintrag, heute);
    var von = teileDatum(l.datum), h = teileDatum(heute);
    var monate = (h.jahr - von.jahr) * 12 + (h.monat - von.monat);
    var ankerTag = Math.min(von.tag, tageImMonat(h.jahr, h.monat));
    if (h.tag < ankerTag) { monate -= 1; }
    /* Ankerdatum = letzter Geburtstag + monate Monate */
    var aj = von.jahr + Math.floor((von.monat - 1 + monate) / 12);
    var am = ((von.monat - 1 + monate) % 12) + 1;
    var at = Math.min(von.tag, tageImMonat(aj, am));
    var anker = datumStr(aj, am, at);
    return {
      jahre: l.feierJahr - eintrag.jahr,
      monate: monate,
      tage: tageZwischen(anker, heute)
    };
  }

  /* Westliches Sternzeichen aus Tag/Monat */
  var ZEICHEN_GRENZEN = [
    [1, 20, 'Wassermann'], [2, 19, 'Fische'], [3, 21, 'Widder'], [4, 20, 'Stier'],
    [5, 21, 'Zwillinge'], [6, 21, 'Krebs'], [7, 23, 'Löwe'], [8, 23, 'Jungfrau'],
    [9, 23, 'Waage'], [10, 23, 'Skorpion'], [11, 22, 'Schütze'], [12, 22, 'Steinbock']
  ];
  function sternzeichen(tag, monat) {
    var name = 'Steinbock';
    for (var i = 0; i < ZEICHEN_GRENZEN.length; i++) {
      var g = ZEICHEN_GRENZEN[i];
      if (monat > g[0] || (monat === g[0] && tag >= g[1])) { name = g[2]; }
    }
    return name;
  }

  /* Chinesisches Tierkreiszeichen aus dem Geburtsjahr (nach Kalenderjahr,
     ohne die Feinheiten des chinesischen Neujahrs). */
  var TIERE = ['Ratte', 'Büffel', 'Tiger', 'Hase', 'Drache', 'Schlange',
    'Pferd', 'Ziege', 'Affe', 'Hahn', 'Hund', 'Schwein'];
  function chinesischesZeichen(jahr) {
    if (!jahr) { return null; }
    return TIERE[(((jahr - 4) % 12) + 12) % 12];
  }

  function istRundesAlter(alter) {
    return typeof alter === 'number' && alter > 0 && alter % 10 === 0;
  }

  /* Einträge mit berechneter nächster Feier, aufsteigend nach Countdown
     sortiert (bei Gleichstand nach Name). */
  function mitNaechstem(eintraege, heute) {
    heute = heute || heuteStr();
    return eintraege.map(function (e) {
      return { eintrag: e, n: naechster(e, heute) };
    }).sort(function (a, b) {
      if (a.n.tage !== b.n.tage) { return a.n.tage - b.n.tage; }
      return a.eintrag.name < b.eintrag.name ? -1 : 1;
    });
  }

  function inNaechstenTagen(eintraege, heute, tage) {
    return mitNaechstem(eintraege, heute).filter(function (x) { return x.n.tage <= tage; });
  }

  function heuteListe(eintraege, heute) {
    return mitNaechstem(eintraege, heute).filter(function (x) { return x.n.istHeute; });
  }

  /* „Erledigt“ gilt für die Feier des laufenden Zyklus: Ist der Haken für das
     Feierjahr der nächsten Feier gesetzt, gilt er als erledigt; nach dem
     Geburtstag zeigt die nächste Feier aufs Folgejahr -> Haken automatisch weg. */
  function istErledigt(eintrag, heute) {
    if (!eintrag.erledigtJahr) { return false; }
    return eintrag.erledigtJahr === naechster(eintrag, heute).feierJahr;
  }

  function statistik(eintraege, heute) {
    heute = heute || heuteStr();
    var proMonat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var altersSumme = 0, altersAnzahl = 0;
    eintraege.forEach(function (e) {
      proMonat[e.monat - 1] += 1;
      var a = exaktesAlter(e, heute);
      if (a) { altersSumme += a.jahre; altersAnzahl += 1; }
    });
    var runder = null;
    mitNaechstem(eintraege, heute).forEach(function (x) {
      if (runder === null && istRundesAlter(x.n.alter)) {
        runder = { eintrag: x.eintrag, n: x.n };
      }
    });
    return {
      anzahl: eintraege.length,
      proMonat: proMonat,
      durchschnittsalter: altersAnzahl ? Math.round((altersSumme / altersAnzahl) * 10) / 10 : null,
      naechsterRunder: runder
    };
  }

  function gruppeName(id) {
    for (var i = 0; i < GRUPPEN.length; i++) {
      if (GRUPPEN[i].id === id) { return GRUPPEN[i].name; }
    }
    return 'Sonstiges';
  }

  function initialen(name) {
    var teile = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!teile.length) { return '?'; }
    if (teile.length === 1) { return teile[0].slice(0, 2).toUpperCase(); }
    return (teile[0].charAt(0) + teile[teile.length - 1].charAt(0)).toUpperCase();
  }

  var AVATAR_FARBEN = ['#b3543f', '#3f74a8', '#4a7d4f', '#7d5ba6', '#a86a3f',
    '#3f8a80', '#a83f6e', '#5b7da8', '#8a7a3f', '#4f6d8a'];
  function avatarFarbe(name) {
    var summe = 0;
    var s = String(name || '');
    for (var i = 0; i < s.length; i++) { summe += s.charCodeAt(i) * (i + 1); }
    return AVATAR_FARBEN[summe % AVATAR_FARBEN.length];
  }

  /* Telefonnummer für WhatsApp (wa.me) normalisieren: nur Ziffern,
     deutsche Nummern ohne Ländercode bekommen 49 vorangestellt. */
  function telefonNormalisieren(tel) {
    var z = String(tel || '').replace(/\D/g, '');
    if (!z) { return ''; }
    if (z.indexOf('00') === 0) { return z.slice(2); }
    if (z.charAt(0) === '0') { return '49' + z.slice(1); }
    return z;
  }

  function countdownText(tage) {
    if (tage === 0) { return 'Heute!'; }
    if (tage === 1) { return 'Morgen'; }
    return 'in ' + tage + ' Tagen';
  }

  function neuerStand() {
    return {
      version: 1,
      eintraege: [],
      vorlauf: [7, 0], /* Erinnerungs-Stufen für den Kalender-Export (Tage vorher) */
      gruppenFilter: 'alle',
      startdatenGeladen: false
    };
  }

  function eintragOk(e) {
    return e && typeof e.name === 'string' && e.name.trim() !== '' &&
      parseInt(e.tag, 10) >= 1 && parseInt(e.tag, 10) <= 31 &&
      parseInt(e.monat, 10) >= 1 && parseInt(e.monat, 10) <= 12;
  }

  function eintragSauber(e) {
    var gruppeIds = GRUPPEN.map(function (g) { return g.id; });
    var jahr = parseInt(e.jahr, 10);
    return {
      id: String(e.id || idNeu('p')),
      name: String(e.name).trim(),
      tag: parseInt(e.tag, 10),
      monat: parseInt(e.monat, 10),
      jahr: (jahr >= 1900 && jahr <= 2100) ? jahr : null,
      art: e.art === 'jahrestag' ? 'jahrestag' : 'geburtstag',
      gruppe: gruppeIds.indexOf(e.gruppe) >= 0 ? e.gruppe : 'sonstiges',
      notiz: String(e.notiz || ''),
      telefon: String(e.telefon || ''),
      erledigtJahr: (typeof e.erledigtJahr === 'number' && e.erledigtJahr) ? e.erledigtJahr : null
    };
  }

  function istDuplikat(eintraege, name, tag, monat) {
    var n = String(name || '').trim().toLowerCase();
    return eintraege.some(function (e) {
      return e.name.trim().toLowerCase() === n && e.tag === tag && e.monat === monat;
    });
  }

  function exportJSON(stand) {
    return JSON.stringify(stand, null, 2);
  }

  function importJSON(text) {
    var daten;
    try { daten = JSON.parse(text); } catch (e) { throw new Error('Die Datei ist kein gültiges JSON.'); }
    if (!daten || typeof daten !== 'object' || !Array.isArray(daten.eintraege)) {
      throw new Error('Die Datei enthält keine gültigen Geburtstags-Daten.');
    }
    var stand = neuerStand();
    stand.eintraege = daten.eintraege.filter(eintragOk).map(eintragSauber);
    if (Array.isArray(daten.vorlauf)) {
      stand.vorlauf = daten.vorlauf.filter(function (v) {
        return VORLAUF_STUFEN.indexOf(parseInt(v, 10)) >= 0;
      }).map(function (v) { return parseInt(v, 10); });
    }
    if (typeof daten.gruppenFilter === 'string') { stand.gruppenFilter = daten.gruppenFilter; }
    stand.startdatenGeladen = daten.startdatenGeladen === true;
    return stand;
  }

  /* CSV-Export: Name;Datum;Jahr;Art;Gruppe;Notiz;Telefon */
  function exportCSV(stand) {
    var zeilen = ['Name;Tag;Monat;Jahr;Art;Gruppe;Notiz;Telefon'];
    stand.eintraege.forEach(function (e) {
      zeilen.push([e.name, e.tag, e.monat, e.jahr || '', e.art, gruppeName(e.gruppe),
        e.notiz, e.telefon].map(csvFeld).join(';'));
    });
    return zeilen.join('\r\n');
  }
  function csvFeld(wert) {
    var s = String(wert == null ? '' : wert);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /* Datum aus Text lesen: TT.MM.JJJJ, TT.MM., JJJJ-MM-TT, TT.MM, TT/MM/JJJJ.
     Rückgabe { tag, monat, jahr|null } oder null. */
  function datumAusText(text) {
    var s = String(text || '').trim();
    var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) {
      return pruefeDatum(parseInt(m[3], 10), parseInt(m[2], 10), parseInt(m[1], 10));
    }
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) {
      return pruefeDatum(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    }
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.?$/))) {
      return pruefeDatum(parseInt(m[1], 10), parseInt(m[2], 10), null);
    }
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) {
      return pruefeDatum(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    }
    return null;
  }
  function pruefeDatum(tag, monat, jahr) {
    if (monat < 1 || monat > 12 || tag < 1 || tag > 31) { return null; }
    if (monat === 2 && tag > 29) { return null; }
    if ([4, 6, 9, 11].indexOf(monat) >= 0 && tag > 30) { return null; }
    return { tag: tag, monat: monat, jahr: jahr || null };
  }

  /* CSV-Text in Kandidaten lesen. Kopfzeile mit „Name“ und Datums-Spalte
     (Geburtstag/Datum) wird erkannt; ohne Kopfzeile: Spalte 1 = Name,
     Spalte 2 = Datum. Trennzeichen ; oder , .
     Rückgabe: [{ name, tag, monat, jahr }] */
  function parseCSV(text) {
    var zeilen = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (z) {
      return z.trim() !== '';
    });
    if (!zeilen.length) { return []; }
    var trenner = zeilen[0].indexOf(';') >= 0 ? ';' : ',';
    var kopf = csvZeile(zeilen[0], trenner).map(function (z) { return z.trim().toLowerCase(); });
    var nameIdx = -1, datumIdx = -1, startZeile = 0;
    kopf.forEach(function (z, i) {
      if (z === 'name') { nameIdx = i; }
      if (z === 'geburtstag' || z === 'datum' || z === 'birthday' || z === 'bday') { datumIdx = i; }
    });
    if (nameIdx >= 0 && datumIdx >= 0) { startZeile = 1; } else { nameIdx = 0; datumIdx = 1; }
    var ergebnis = [];
    for (var i = startZeile; i < zeilen.length; i++) {
      var felder = csvZeile(zeilen[i], trenner);
      var name = (felder[nameIdx] || '').trim();
      var d = datumAusText(felder[datumIdx] || '');
      if (name && d) {
        ergebnis.push({ name: name, tag: d.tag, monat: d.monat, jahr: d.jahr });
      }
    }
    return ergebnis;
  }
  function csvZeile(zeile, trenner) {
    var felder = [], aktuell = '', inZitat = false;
    for (var i = 0; i < zeile.length; i++) {
      var c = zeile.charAt(i);
      if (inZitat) {
        if (c === '"') {
          if (zeile.charAt(i + 1) === '"') { aktuell += '"'; i += 1; } else { inZitat = false; }
        } else { aktuell += c; }
      } else if (c === '"') { inZitat = true; }
      else if (c === trenner) { felder.push(aktuell); aktuell = ''; }
      else { aktuell += c; }
    }
    felder.push(aktuell);
    return felder;
  }

  /* vCard-Text (.vcf, z. B. aus Google Kontakte exportiert) in Kandidaten
     lesen: FN = Name, BDAY = Geburtsdatum (JJJJMMTT, JJJJ-MM-TT oder --MMTT).
     Rückgabe: [{ name, tag, monat, jahr }] */
  function parseVCard(text) {
    var roh = String(text || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
    var karten = roh.split(/BEGIN:VCARD/i).slice(1);
    var ergebnis = [];
    karten.forEach(function (karte) {
      var name = null, bday = null;
      karte.split('\n').forEach(function (zeile) {
        var idx = zeile.indexOf(':');
        if (idx < 0) { return; }
        var schluessel = zeile.slice(0, idx).split(';')[0].trim().toUpperCase();
        var wert = zeile.slice(idx + 1).trim();
        if (schluessel === 'FN') { name = wert; }
        if (schluessel === 'BDAY') { bday = wert; }
      });
      if (!name || !bday) { return; }
      var d = bdayAusText(bday);
      if (d) { ergebnis.push({ name: name, tag: d.tag, monat: d.monat, jahr: d.jahr }); }
    });
    return ergebnis;
  }
  function bdayAusText(wert) {
    var s = String(wert || '').trim();
    var m;
    if ((m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/))) {
      return pruefeDatum(parseInt(m[3], 10), parseInt(m[2], 10), parseInt(m[1], 10));
    }
    if ((m = s.match(/^--(\d{2})-?(\d{2})/))) {
      return pruefeDatum(parseInt(m[2], 10), parseInt(m[1], 10), null);
    }
    return datumAusText(s);
  }

  /* ICS-Datei mit jährlich wiederkehrenden Terminen (Start = nächste Feier,
     9:00 Uhr) und je einer Erinnerung pro gewählter Vorlauf-Stufe.
     Die Erinnerungen übernimmt der Kalender, in den die Datei importiert wird. */
  function icsErstellen(eintraege, vorlauf, heute, dtstamp) {
    heute = heute || heuteStr();
    var zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chantis Geburtstage//DE', 'CALSCALE:GREGORIAN'];
    eintraege.forEach(function (e) {
      var n = naechster(e, heute);
      var t = teileDatum(n.datum);
      zeilen.push('BEGIN:VEVENT');
      zeilen.push('UID:' + e.id + '@chantis-geburtstage');
      zeilen.push('DTSTAMP:' + dtstamp);
      zeilen.push('DTSTART:' + t.jahr + zwei(t.monat) + zwei(t.tag) + 'T090000');
      zeilen.push('DTEND:' + t.jahr + zwei(t.monat) + zwei(t.tag) + 'T100000');
      zeilen.push('RRULE:FREQ=YEARLY');
      zeilen.push('SUMMARY:' + icsText((e.art === 'jahrestag' ? 'Jahrestag: ' : 'Geburtstag: ') + e.name));
      if (e.notiz) { zeilen.push('DESCRIPTION:' + icsText(e.notiz)); }
      (vorlauf || []).forEach(function (v) {
        zeilen.push('BEGIN:VALARM');
        zeilen.push('ACTION:DISPLAY');
        zeilen.push('DESCRIPTION:' + icsText((e.art === 'jahrestag' ? 'Jahrestag: ' : 'Geburtstag: ') + e.name));
        zeilen.push('TRIGGER:' + (v === 0 ? 'PT0S' : '-P' + v + 'D'));
        zeilen.push('END:VALARM');
      });
      zeilen.push('END:VEVENT');
    });
    zeilen.push('END:VCALENDAR');
    return zeilen.map(icsFalten).join('\r\n') + '\r\n';
  }
  function icsText(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  function icsFalten(zeile) {
    var ergebnis = '';
    var rest = zeile;
    while (rest.length > 70) {
      ergebnis += rest.slice(0, 70) + '\r\n ';
      rest = rest.slice(70);
    }
    return ergebnis + rest;
  }
  function dtstampJetzt(jetzt) {
    var d = jetzt || new Date();
    return d.getUTCFullYear() + zwei(d.getUTCMonth() + 1) + zwei(d.getUTCDate()) +
      'T' + zwei(d.getUTCHours()) + zwei(d.getUTCMinutes()) + zwei(d.getUTCSeconds()) + 'Z';
  }

  return {
    GRUPPEN: GRUPPEN,
    MONATSNAMEN: MONATSNAMEN,
    MONAT_KURZ: MONAT_KURZ,
    WOCHENTAGE: WOCHENTAGE,
    VORLAUF_STUFEN: VORLAUF_STUFEN,
    idNeu: idNeu,
    heuteStr: heuteStr,
    teileDatum: teileDatum,
    istSchaltjahr: istSchaltjahr,
    tageImMonat: tageImMonat,
    tageZwischen: tageZwischen,
    datumAnzeigen: datumAnzeigen,
    datumKurz: datumKurz,
    wochentag: wochentag,
    feierImJahr: feierImJahr,
    naechster: naechster,
    letzter: letzter,
    exaktesAlter: exaktesAlter,
    sternzeichen: sternzeichen,
    chinesischesZeichen: chinesischesZeichen,
    istRundesAlter: istRundesAlter,
    mitNaechstem: mitNaechstem,
    inNaechstenTagen: inNaechstenTagen,
    heuteListe: heuteListe,
    istErledigt: istErledigt,
    statistik: statistik,
    gruppeName: gruppeName,
    initialen: initialen,
    avatarFarbe: avatarFarbe,
    telefonNormalisieren: telefonNormalisieren,
    countdownText: countdownText,
    neuerStand: neuerStand,
    eintragOk: eintragOk,
    eintragSauber: eintragSauber,
    istDuplikat: istDuplikat,
    exportJSON: exportJSON,
    importJSON: importJSON,
    exportCSV: exportCSV,
    datumAusText: datumAusText,
    parseCSV: parseCSV,
    parseVCard: parseVCard,
    icsErstellen: icsErstellen,
    dtstampJetzt: dtstampJetzt
  };
});
