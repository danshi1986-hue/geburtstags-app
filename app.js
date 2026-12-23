/* Chantis Geburtstage – Oberfläche. Alle Daten lokal (localStorage), kein Konto. */
(function () {
  'use strict';
  var L = window.GeburtstagLogik;
  var SCHLUESSEL = 'chantis-geburtstage-v1';

  /* App-Version: einzige Pflegestelle für die Versionsnummer. Muss zur
     Cache-Version in sw.js passen (chantis-geburtstage-v1 ↔ Anzeige
     „App-Version: 1“ in den Einstellungen, Element #ein-version). */
  var APP_VERSION = 1;

  var stand = laden();

  var ui = {
    ansicht: 'uebersicht',
    suche: '',
    kalenderMonat: aktuellesMonat()
  };
  var formular = { id: null, art: 'geburtstag', gruppe: 'sonstiges' };
  var detailId = null;
  var importKandidaten = [];
  var frageAktion = null;
  var letzterTag = L.heuteStr();

  function aktuellesMonat() {
    var h = L.heuteStr();
    return h.slice(0, 7);
  }

  function laden() {
    try {
      var roh = localStorage.getItem(SCHLUESSEL);
      if (roh) { return L.importJSON(roh); }
    } catch (e) { /* defekte Daten -> Neustart mit leerem Stand */ }
    return L.neuerStand();
  }

  function speichern() {
    localStorage.setItem(SCHLUESSEL, L.exportJSON(stand));
  }

  /* Startdaten: Beim allerersten Start (noch keine gespeicherten Daten)
     wird startdaten.json gelesen und gültige Einträge übernommen – so kann
     Specter später Geburtstage zentral einpflegen. Danach nie wieder,
     gelöschte Einträge kommen nicht zurück. */
  function ladeStartdaten() {
    if (stand.startdatenGeladen) { return; }
    if (typeof fetch !== 'function') { return; }
    fetch('startdaten.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      if (d && Array.isArray(d.eintraege)) {
        d.eintraege.filter(L.eintragOk).forEach(function (e) {
          var s = L.eintragSauber(e);
          if (!L.istDuplikat(stand.eintraege, s.name, s.tag, s.monat)) {
            stand.eintraege.push(s);
          }
        });
      }
      stand.startdatenGeladen = true;
      speichern();
      zeichne();
    }).catch(function () { /* offline o.ä. – beim nächsten Start erneut versuchen */ });
  }

  function el(id) { return document.getElementById(id); }

  /* Null-sicher: Fehlt ein Element in einer veralteten App-Hülle, darf das
     Setzen eines Werts nichts abbrechen. */
  function text(id, wert) {
    var e = el(id);
    if (e) { e.textContent = wert; }
  }

  function eintragZu(id) {
    for (var i = 0; i < stand.eintraege.length; i++) {
      if (stand.eintraege[i].id === id) { return stand.eintraege[i]; }
    }
    return null;
  }

  /* ---------- Navigation ---------- */
  var ANSICHTEN = ['uebersicht', 'liste', 'kalender', 'einstellungen'];

  function zeigeAnsicht(name) {
    ui.ansicht = name;
    ANSICHTEN.forEach(function (a) {
      el('ansicht-' + a).classList.toggle('versteckt', a !== name);
    });
    document.querySelectorAll('.fussnav-knopf').forEach(function (k) {
      k.classList.toggle('aktiv', k.getAttribute('data-ansicht') === name);
    });
    zeichne();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.fussnav-knopf').forEach(function (k) {
    k.addEventListener('click', function () { zeigeAnsicht(k.getAttribute('data-ansicht')); });
  });

  function zeichne() {
    if (ui.ansicht === 'uebersicht') { zeichneUebersicht(); }
    if (ui.ansicht === 'liste') { zeichneListe(); }
    if (ui.ansicht === 'kalender') { zeichneKalender(); }
    if (ui.ansicht === 'einstellungen') { zeichneEinstellungen(); }
  }

  /* ---------- Personen-Zeile (Übersicht + Liste) ---------- */
  function personZeile(x, heute) {
    var e = x.eintrag, n = x.n;
    var knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'person-zeile' + (n.istHeute ? ' heute' : '');
    var avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.style.background = L.avatarFarbe(e.name);
    avatar.textContent = L.initialen(e.name);
    var mitte = document.createElement('span');
    mitte.className = 'person-mitte';
    var nameZ = document.createElement('span');
    nameZ.className = 'person-name';
    nameZ.textContent = (e.art === 'jahrestag' ? '💍 ' : '') + e.name;
    if (L.istRundesAlter(n.alter)) {
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'wird ' + n.alter + '!';
      nameZ.appendChild(badge);
    }
    var datumZ = document.createElement('span');
    datumZ.className = 'person-datum';
    datumZ.textContent = L.datumAnzeigen(n.datum) + ' · ' + L.wochentag(n.datum) +
      ' · ' + L.gruppeName(e.gruppe) +
      (L.istErledigt(e, heute) ? ' · ✓ erledigt' : '');
    mitte.appendChild(nameZ);
    mitte.appendChild(datumZ);
    var rechts = document.createElement('span');
    rechts.className = 'person-rechts';
    var cd = document.createElement('span');
    cd.className = 'person-countdown';
    cd.textContent = L.countdownText(n.tage);
    var alter = document.createElement('span');
    alter.className = 'person-alter';
    alter.textContent = n.alter !== null
      ? (e.art === 'jahrestag' ? n.alter + '. Jahrestag' : 'wird ' + n.alter + ' Jahre alt')
      : (e.jahr ? '' : 'Geburtsjahr unbekannt');
    rechts.appendChild(cd);
    rechts.appendChild(alter);
    knopf.appendChild(avatar);
    knopf.appendChild(mitte);
    knopf.appendChild(rechts);
    knopf.addEventListener('click', function () { oeffneDetail(e.id); });
    return knopf;
  }

  /* ---------- Übersicht ---------- */
  function zeichneUebersicht() {
    var heute = L.heuteStr();
    var leer = stand.eintraege.length === 0;
    el('ue-leer-karte').classList.toggle('versteckt', !leer);
    el('ue-naechste-karte').classList.toggle('versteckt', leer);
    el('ue-30-karte').classList.toggle('versteckt', leer);
    el('ue-blick-karte').classList.toggle('versteckt', leer);

    var heuteTreffer = L.heuteListe(stand.eintraege, heute);
    el('ue-heute-karte').classList.toggle('versteckt', heuteTreffer.length === 0);
    var heuteBox = el('ue-heute-liste');
    heuteBox.innerHTML = '';
    heuteTreffer.forEach(function (x) { heuteBox.appendChild(personZeile(x, heute)); });

    if (leer) { return; }

    var sortiert = L.mitNaechstem(stand.eintraege, heute);
    var naechsteBox = el('ue-naechste');
    naechsteBox.innerHTML = '';
    naechsteBox.appendChild(personZeile(sortiert[0], heute));

    var box30 = el('ue-30-liste');
    box30.innerHTML = '';
    var in30 = sortiert.filter(function (x) { return x.n.tage <= 30; });
    if (!in30.length) {
      box30.innerHTML = '<p class="hinweis">In den nächsten 30 Tagen steht nichts an.</p>';
    }
    in30.forEach(function (x) { box30.appendChild(personZeile(x, heute)); });

    var st = L.statistik(stand.eintraege, heute);
    text('ue-blick-anzahl', 'Einträge gesamt: ' + st.anzahl);
    text('ue-blick-runder', st.naechsterRunder
      ? 'Nächster runder Geburtstag: ' + st.naechsterRunder.eintrag.name +
        ' wird ' + st.naechsterRunder.n.alter + ' (' + L.countdownText(st.naechsterRunder.n.tage) + ')'
      : 'Nächster runder Geburtstag: keiner in Sicht');
    text('ue-blick-schnitt', st.durchschnittsalter !== null
      ? 'Durchschnittsalter (mit bekanntem Jahr): ' + String(st.durchschnittsalter).replace('.', ',') + ' Jahre'
      : 'Durchschnittsalter: noch keine Geburtsjahre eingetragen');
  }

  el('ue-neu').addEventListener('click', function () { oeffneFormular(null); });

  /* ---------- Liste ---------- */
  function baueGruppenChips(container, aktivId, callback) {
    container.innerHTML = '';
    var alle = [{ id: 'alle', name: 'Alle' }].concat(L.GRUPPEN);
    alle.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (g.id === aktivId ? ' aktiv' : '');
      b.textContent = g.name;
      b.addEventListener('click', function () { callback(g.id); });
      container.appendChild(b);
    });
  }

  function zeichneListe() {
    baueGruppenChips(el('li-gruppen'), stand.gruppenFilter, function (id) {
      stand.gruppenFilter = id;
      speichern();
      zeichneListe();
    });
    var heute = L.heuteStr();
    var suche = ui.suche.trim().toLowerCase();
    var liste = L.mitNaechstem(stand.eintraege, heute).filter(function (x) {
      if (stand.gruppenFilter !== 'alle' && x.eintrag.gruppe !== stand.gruppenFilter) { return false; }
      if (suche && x.eintrag.name.toLowerCase().indexOf(suche) < 0) { return false; }
      return true;
    });
    var box = el('li-liste');
    box.innerHTML = '';
    liste.forEach(function (x) { box.appendChild(personZeile(x, heute)); });
    el('li-leer').classList.toggle('versteckt', liste.length > 0);
  }

  el('li-suche').addEventListener('input', function () {
    ui.suche = el('li-suche').value;
    zeichneListe();
  });
  el('li-neu').addEventListener('click', function () { oeffneFormular(null); });

  /* ---------- Kalender ---------- */
  function monatVerschieben(monat, n) {
    var t = monat.split('-');
    var j = parseInt(t[0], 10), m = parseInt(t[1], 10) - 1 + n;
    j += Math.floor(m / 12);
    m = ((m % 12) + 12) % 12;
    return j + '-' + (m < 9 ? '0' : '') + (m + 1);
  }

  function zeichneKalender() {
    var teile = ui.kalenderMonat.split('-');
    var jahr = parseInt(teile[0], 10), monat = parseInt(teile[1], 10);
    text('ka-monat', L.MONATSNAMEN[monat - 1] + ' ' + jahr);

    /* Einträge dieses Monats (Feiertag-Regel beachten, z. B. 29.2. -> 28.2.) */
    var imMonat = stand.eintraege.filter(function (e) { return e.monat === monat; })
      .map(function (e) {
        return { eintrag: e, feierTag: L.feierImJahr(e, jahr).tag };
      })
      .sort(function (a, b) { return a.feierTag - b.feierTag; });

    var raster = el('ka-raster');
    raster.innerHTML = '';
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(function (t) {
      var z = document.createElement('div');
      z.className = 'kalender-kopfzelle';
      z.textContent = t;
      raster.appendChild(z);
    });
    var erster = new Date(jahr, monat - 1, 1);
    var startLeer = (erster.getDay() + 6) % 7; /* Montag = 0 */
    var anzahlTage = L.tageImMonat(jahr, monat);
    var heute = L.heuteStr();
    var i, tag;
    for (i = 0; i < startLeer; i++) {
      var leerZ = document.createElement('div');
      leerZ.className = 'kalender-zelle leer';
      raster.appendChild(leerZ);
    }
    for (tag = 1; tag <= anzahlTage; tag++) {
      (function (tag) {
        var z = document.createElement('div');
        var datum = jahr + '-' + (monat < 10 ? '0' : '') + monat + '-' + (tag < 10 ? '0' : '') + tag;
        z.className = 'kalender-zelle' + (datum === heute ? ' heute' : '');
        var tz = document.createElement('span');
        tz.className = 'kalender-tag';
        tz.textContent = tag;
        z.appendChild(tz);
        imMonat.filter(function (x) { return x.feierTag === tag; }).forEach(function (x) {
          var nz = document.createElement('span');
          nz.className = 'kalender-name';
          nz.textContent = x.eintrag.name;
          z.appendChild(nz);
        });
        raster.appendChild(z);
      })(tag);
    }

    text('ka-monat-liste-titel', 'Geburtstage im ' + L.MONATSNAMEN[monat - 1]);
    var listeBox = el('ka-monat-liste');
    listeBox.innerHTML = '';
    if (!imMonat.length) {
      listeBox.innerHTML = '<p class="hinweis">Keine Einträge in diesem Monat.</p>';
    }
    imMonat.forEach(function (x) {
      var p = document.createElement('p');
      p.className = 'jahr-zeile';
      var alterText = '';
      if (x.eintrag.jahr) {
        var alter = jahr - x.eintrag.jahr;
        alterText = x.eintrag.art === 'jahrestag' ? ' · ' + alter + '. Jahrestag' : ' · wird ' + alter;
      }
      p.textContent = x.feierTag + '. ' + L.MONATSNAMEN[monat - 1] + ' – ' + x.eintrag.name + alterText;
      listeBox.appendChild(p);
    });

    /* Jahresübersicht */
    var jahrBox = el('ka-jahr');
    jahrBox.innerHTML = '';
    var aktuellesJahr = parseInt(L.heuteStr().slice(0, 4), 10);
    for (var m = 1; m <= 12; m++) {
      (function (m) {
        var block = document.createElement('div');
        block.className = 'jahr-monat karte';
        var h = document.createElement('h3');
        h.textContent = L.MONATSNAMEN[m - 1];
        block.appendChild(h);
        var eintraege = stand.eintraege.filter(function (e) { return e.monat === m; })
          .sort(function (a, b) {
            return L.feierImJahr(a, aktuellesJahr).tag - L.feierImJahr(b, aktuellesJahr).tag;
          });
        if (!eintraege.length) {
          var lp = document.createElement('p');
          lp.className = 'jahr-leer';
          lp.textContent = 'Keine Einträge';
          block.appendChild(lp);
        }
        eintraege.forEach(function (e) {
          var p = document.createElement('p');
          p.className = 'jahr-zeile';
          var alterText = '';
          if (e.jahr) {
            var alter = aktuellesJahr - e.jahr;
            alterText = e.art === 'jahrestag' ? ' · ' + alter + '. Jahrestag' : ' · wird ' + alter;
          }
          p.textContent = L.feierImJahr(e, aktuellesJahr).tag + '. – ' + e.name + alterText;
          block.appendChild(p);
        });
        jahrBox.appendChild(block);
      })(m);
    }
  }

  el('ka-zurueck').addEventListener('click', function () {
    ui.kalenderMonat = monatVerschieben(ui.kalenderMonat, -1);
    zeichneKalender();
  });
  el('ka-vor').addEventListener('click', function () {
    ui.kalenderMonat = monatVerschieben(ui.kalenderMonat, 1);
    zeichneKalender();
  });
  el('ka-heute').addEventListener('click', function () {
    ui.kalenderMonat = aktuellesMonat();
    zeichneKalender();
  });

  /* ---------- Einstellungen ---------- */
  function zeichneEinstellungen() {
    text('ein-version', String(APP_VERSION));
    var box = el('ein-vorlauf');
    box.innerHTML = '';
    L.VORLAUF_STUFEN.forEach(function (stufe) {
      var label = document.createElement('label');
      label.className = 'pruef-zeile';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = stand.vorlauf.indexOf(stufe) >= 0;
      cb.addEventListener('change', function () {
        if (cb.checked) {
          if (stand.vorlauf.indexOf(stufe) < 0) { stand.vorlauf.push(stufe); }
        } else {
          stand.vorlauf = stand.vorlauf.filter(function (v) { return v !== stufe; });
        }
        stand.vorlauf.sort(function (a, b) { return b - a; });
        speichern();
      });
      label.appendChild(cb);
      label.appendChild(document.createTextNode(
        stufe === 0 ? 'Am Tag selbst (9:00 Uhr)' : stufe + (stufe === 1 ? ' Tag' : ' Tage') + ' vorher (9:00 Uhr)'));
      box.appendChild(label);
    });
  }

  function einMeldung(nachricht) {
    text('ein-meldung', nachricht);
  }

  function dateiDownload(name, inhalt, typ) {
    var blob = new Blob([inhalt], { type: typ || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  el('ein-ics').addEventListener('click', function () {
    if (!stand.eintraege.length) {
      einMeldung('Noch keine Einträge – es gibt nichts zu exportieren.');
      return;
    }
    var ics = L.icsErstellen(stand.eintraege, stand.vorlauf, L.heuteStr(), L.dtstampJetzt());
    dateiDownload('chantis-geburtstage.ics', ics, 'text/calendar;charset=utf-8');
    einMeldung('Kalender-Datei erstellt. Importiere sie in deinen Google Kalender – er übernimmt dann die Erinnerungen.');
  });

  el('ein-export-json').addEventListener('click', function () {
    dateiDownload('chantis-geburtstage-sicherung.json', L.exportJSON(stand), 'application/json');
    einMeldung('Sicherung als JSON-Datei heruntergeladen.');
  });

  el('ein-export-csv').addEventListener('click', function () {
    if (!stand.eintraege.length) {
      einMeldung('Noch keine Einträge – es gibt nichts zu exportieren.');
      return;
    }
    dateiDownload('chantis-geburtstage.csv', L.exportCSV(stand), 'text/csv;charset=utf-8');
    einMeldung('Liste als CSV-Datei heruntergeladen.');
  });

  el('ein-import-datei').addEventListener('change', function () {
    var datei = el('ein-import-datei').files[0];
    if (!datei) { return; }
    var leser = new FileReader();
    leser.onload = function () {
      try {
        stand = L.importJSON(String(leser.result));
        speichern();
        zeichne();
        einMeldung('Daten geladen: ' + stand.eintraege.length + ' Einträge übernommen.');
      } catch (fehler) {
        einMeldung(fehler.message);
      }
      el('ein-import-datei').value = '';
    };
    leser.readAsText(datei);
  });

  el('ein-alles-loeschen').addEventListener('click', function () {
    frage('Alle Daten löschen?', 'Alle ' + stand.eintraege.length + ' Einträge werden von diesem Gerät entfernt. Das kann nicht rückgängig gemacht werden.', function () {
      stand = L.neuerStand();
      stand.startdatenGeladen = true;
      speichern();
      zeigeAnsicht('uebersicht');
    });
  });

  /* Kontakt-Import (vCard/CSV) mit Vorschau */
  el('ein-kontakt-datei').addEventListener('change', function () {
    var datei = el('ein-kontakt-datei').files[0];
    if (!datei) { return; }
    var leser = new FileReader();
    leser.onload = function () {
      var inhalt = String(leser.result);
      var kandidaten = /BEGIN:VCARD/i.test(inhalt) ? L.parseVCard(inhalt) : L.parseCSV(inhalt);
      if (!kandidaten.length) {
        einMeldung('In der Datei wurden keine Geburtstage gefunden.');
        el('ein-kontakt-datei').value = '';
        return;
      }
      importKandidaten = kandidaten.map(function (k) {
        return {
          name: k.name, tag: k.tag, monat: k.monat, jahr: k.jahr,
          duplikat: L.istDuplikat(stand.eintraege, k.name, k.tag, k.monat),
          aktiv: !L.istDuplikat(stand.eintraege, k.name, k.tag, k.monat)
        };
      });
      oeffneImportVorschau();
      el('ein-kontakt-datei').value = '';
    };
    leser.readAsText(datei);
  });

  function oeffneImportVorschau() {
    var neuAnzahl = importKandidaten.filter(function (k) { return !k.duplikat; }).length;
    text('import-info', importKandidaten.length + ' Geburtstage in der Datei gefunden, ' +
      neuAnzahl + ' davon neu. Bereits vorhandene sind abgewählt.');
    var box = el('import-liste');
    box.innerHTML = '';
    importKandidaten.forEach(function (k, i) {
      var zeile = document.createElement('label');
      zeile.className = 'import-zeile';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = k.aktiv;
      cb.disabled = k.duplikat;
      cb.addEventListener('change', function () { importKandidaten[i].aktiv = cb.checked; });
      var span = document.createElement('span');
      span.textContent = k.name + ' – ' + k.tag + '. ' + L.MONATSNAMEN[k.monat - 1] +
        (k.jahr ? ' ' + k.jahr : ' (ohne Jahr)');
      if (k.duplikat) {
        var warn = document.createElement('span');
        warn.className = 'duplikat';
        warn.textContent = 'Schon in der Liste vorhanden.';
        span.appendChild(warn);
      }
      zeile.appendChild(cb);
      zeile.appendChild(span);
      box.appendChild(zeile);
    });
    el('blatt-import').classList.remove('versteckt');
  }

  el('import-uebernehmen').addEventListener('click', function () {
    var anzahl = 0;
    importKandidaten.forEach(function (k) {
      if (!k.aktiv || k.duplikat) { return; }
      stand.eintraege.push(L.eintragSauber({
        name: k.name, tag: k.tag, monat: k.monat, jahr: k.jahr,
        art: 'geburtstag', gruppe: 'sonstiges', notiz: '', telefon: ''
      }));
      anzahl += 1;
    });
    speichern();
    el('blatt-import').classList.add('versteckt');
    zeichne();
    einMeldung(anzahl + ' Einträge aus der Datei übernommen.');
  });
  el('import-abbrechen').addEventListener('click', function () {
    el('blatt-import').classList.add('versteckt');
  });

  /* ---------- Detailansicht ---------- */
  function grussTexte(e) {
    var anlass = e.art === 'jahrestag' ? 'zum Jahrestag' : 'zum Geburtstag';
    return [
      'Alles Gute ' + anlass + ', ' + e.name + '! Ich wünsche dir Gesundheit, Glück und einen wunderschönen Tag. 🎂',
      'Herzlichen Glückwunsch ' + anlass + ', ' + e.name + '! 🎉',
      'Hey ' + e.name + ', alles Gute ' + anlass + '! Lass dich feiern! 🥳'
    ];
  }

  function faktZeile(name, wert) {
    if (wert === null || wert === '' || wert === undefined) { return; }
    var z = document.createElement('div');
    z.className = 'fakt-zeile';
    var n = document.createElement('span');
    n.className = 'fakt-name';
    n.textContent = name;
    var w = document.createElement('span');
    w.className = 'fakt-wert';
    w.textContent = wert;
    z.appendChild(n);
    z.appendChild(w);
    el('detail-fakten').appendChild(z);
  }

  function oeffneDetail(id) {
    var e = eintragZu(id);
    if (!e) { return; }
    detailId = id;
    var heute = L.heuteStr();
    var n = L.naechster(e, heute);
    var avatar = el('detail-avatar');
    avatar.style.background = L.avatarFarbe(e.name);
    avatar.textContent = L.initialen(e.name);
    text('detail-name', (e.art === 'jahrestag' ? '💍 ' : '🎂 ') + e.name);
    text('detail-datum', e.tag + '. ' + L.MONATSNAMEN[e.monat - 1] +
      (e.jahr ? ' ' + e.jahr : ' (Jahr unbekannt)') + ' · ' + L.gruppeName(e.gruppe));
    text('detail-countdown', L.countdownText(n.tage) + ' – ' + L.datumAnzeigen(n.datum));

    var fakten = el('detail-fakten');
    fakten.innerHTML = '';
    faktZeile('Nächster Termin', L.wochentag(n.datum) + ', ' + L.datumAnzeigen(n.datum));
    faktZeile(e.art === 'jahrestag' ? 'Jahrestag Nummer' : 'Wird alt', n.alter !== null ? String(n.alter) : null);
    var exakt = L.exaktesAlter(e, heute);
    faktZeile('Exaktes Alter heute', exakt
      ? exakt.jahre + ' Jahre, ' + exakt.monate + ' Monate, ' + exakt.tage + (exakt.tage === 1 ? ' Tag' : ' Tage')
      : null);
    faktZeile('Sternzeichen', L.sternzeichen(e.tag, e.monat));
    faktZeile('Chinesisches Zeichen', L.chinesischesZeichen(e.jahr));
    faktZeile('Telefon', e.telefon || null);
    faktZeile('Notiz / Geschenkidee', e.notiz || null);
    faktZeile('Erledigt', L.istErledigt(e, heute) ? '✓ Für dieses Jahr abgehakt' : null);

    var gruss = el('detail-gruss');
    gruss.innerHTML = '';
    grussTexte(e).forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t;
      gruss.appendChild(opt);
    });
    text('detail-erledigt', L.istErledigt(e, heute)
      ? '✓ Erledigt – Haken entfernen'
      : 'Als erledigt abhaken (gratuliert / Geschenk besorgt)');
    el('blatt-detail').classList.remove('versteckt');
  }

  el('detail-schliessen').addEventListener('click', function () {
    el('blatt-detail').classList.add('versteckt');
    detailId = null;
  });

  el('detail-whatsapp').addEventListener('click', function () {
    var e = eintragZu(detailId);
    if (!e) { return; }
    var nummer = L.telefonNormalisieren(e.telefon);
    var url = 'https://wa.me/' + nummer + '?text=' + encodeURIComponent(el('detail-gruss').value);
    window.open(url, '_blank');
  });

  el('detail-erledigt').addEventListener('click', function () {
    var e = eintragZu(detailId);
    if (!e) { return; }
    var heute = L.heuteStr();
    e.erledigtJahr = L.istErledigt(e, heute) ? null : L.naechster(e, heute).feierJahr;
    speichern();
    oeffneDetail(detailId);
    zeichne();
  });

  el('detail-bearbeiten').addEventListener('click', function () {
    var id = detailId;
    el('blatt-detail').classList.add('versteckt');
    oeffneFormular(id);
  });

  el('detail-loeschen').addEventListener('click', function () {
    var e = eintragZu(detailId);
    if (!e) { return; }
    frage('Eintrag löschen?', e.name + ' wird aus der Liste entfernt.', function () {
      stand.eintraege = stand.eintraege.filter(function (x) { return x.id !== detailId; });
      detailId = null;
      speichern();
      el('blatt-detail').classList.add('versteckt');
      zeichne();
    });
  });

  /* ---------- Personen-Formular ---------- */
  function baueFormularGruppen() {
    var container = el('p-gruppen');
    container.innerHTML = '';
    L.GRUPPEN.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (g.id === formular.gruppe ? ' aktiv' : '');
      b.textContent = g.name;
      b.addEventListener('click', function () {
        formular.gruppe = g.id;
        baueFormularGruppen();
      });
      container.appendChild(b);
    });
  }

  function setzeArt(art) {
    formular.art = art;
    el('p-art-geburtstag').classList.toggle('aktiv', art === 'geburtstag');
    el('p-art-jahrestag').classList.toggle('aktiv', art === 'jahrestag');
  }
  el('p-art-geburtstag').addEventListener('click', function () { setzeArt('geburtstag'); });
  el('p-art-jahrestag').addEventListener('click', function () { setzeArt('jahrestag'); });

  el('p-jahr-unbekannt').addEventListener('change', function () {
    el('p-jahr').disabled = el('p-jahr-unbekannt').checked;
    if (el('p-jahr-unbekannt').checked) { el('p-jahr').value = ''; }
  });

  function oeffneFormular(id) {
    var e = id ? eintragZu(id) : null;
    formular.id = id;
    formular.gruppe = e ? e.gruppe : 'sonstiges';
    setzeArt(e ? e.art : 'geburtstag');
    text('person-titel', e ? 'Eintrag bearbeiten' : 'Neue Person');
    el('p-name').value = e ? e.name : '';
    el('p-tag').value = e ? e.tag : '';
    el('p-monat').value = e ? String(e.monat) : '1';
    el('p-jahr').value = e && e.jahr ? e.jahr : '';
    el('p-jahr-unbekannt').checked = e ? !e.jahr : false;
    el('p-jahr').disabled = el('p-jahr-unbekannt').checked;
    el('p-telefon').value = e ? e.telefon : '';
    el('p-notiz').value = e ? e.notiz : '';
    el('p-loeschen').classList.toggle('versteckt', !e);
    el('p-fehler').classList.add('versteckt');
    baueFormularGruppen();
    el('blatt-person').classList.remove('versteckt');
  }

  function formularFehler(nachricht) {
    var f = el('p-fehler');
    f.textContent = nachricht;
    f.classList.remove('versteckt');
  }

  el('p-speichern').addEventListener('click', function () {
    var name = el('p-name').value.trim();
    var tag = parseInt(el('p-tag').value, 10);
    var monat = parseInt(el('p-monat').value, 10);
    var jahrUnbekannt = el('p-jahr-unbekannt').checked;
    var jahr = jahrUnbekannt ? null : parseInt(el('p-jahr').value, 10);
    if (!name) { formularFehler('Bitte einen Namen eintragen.'); return; }
    if (!(tag >= 1 && tag <= 31)) { formularFehler('Bitte einen Tag zwischen 1 und 31 eintragen.'); return; }
    var maxTag = monat === 2 ? 29 : ([4, 6, 9, 11].indexOf(monat) >= 0 ? 30 : 31);
    if (tag > maxTag) { formularFehler('Der ' + L.MONATSNAMEN[monat - 1] + ' hat nur ' + maxTag + ' Tage.'); return; }
    if (!jahrUnbekannt && el('p-jahr').value.trim() !== '' && !(jahr >= 1900 && jahr <= 2100)) {
      formularFehler('Das Jahr muss zwischen 1900 und 2100 liegen – oder „Geburtsjahr unbekannt“ anhaken.');
      return;
    }
    if (!jahrUnbekannt && el('p-jahr').value.trim() === '') { jahr = null; }
    var daten = {
      id: formular.id || undefined,
      name: name, tag: tag, monat: monat, jahr: jahr,
      art: formular.art, gruppe: formular.gruppe,
      telefon: el('p-telefon').value.trim(),
      notiz: el('p-notiz').value.trim()
    };
    if (formular.id) {
      var alt = eintragZu(formular.id);
      daten.erledigtJahr = alt ? alt.erledigtJahr : null;
      var sauber = L.eintragSauber(daten);
      stand.eintraege = stand.eintraege.map(function (x) {
        return x.id === formular.id ? sauber : x;
      });
    } else {
      stand.eintraege.push(L.eintragSauber(daten));
    }
    speichern();
    el('blatt-person').classList.add('versteckt');
    zeichne();
  });

  el('p-loeschen').addEventListener('click', function () {
    var e = eintragZu(formular.id);
    if (!e) { return; }
    frage('Eintrag löschen?', e.name + ' wird aus der Liste entfernt.', function () {
      stand.eintraege = stand.eintraege.filter(function (x) { return x.id !== formular.id; });
      speichern();
      el('blatt-person').classList.add('versteckt');
      zeichne();
    });
  });
  el('p-abbrechen').addEventListener('click', function () {
    el('blatt-person').classList.add('versteckt');
  });

  /* ---------- Rückfrage ---------- */
  function frage(titel, detail, aktion) {
    text('frage-text', titel);
    text('frage-detail', detail);
    frageAktion = aktion;
    el('blatt-frage').classList.remove('versteckt');
  }
  el('frage-ja').addEventListener('click', function () {
    el('blatt-frage').classList.add('versteckt');
    if (frageAktion) { frageAktion(); }
    frageAktion = null;
  });
  el('frage-nein').addEventListener('click', function () {
    el('blatt-frage').classList.add('versteckt');
    frageAktion = null;
  });

  /* ---------- Tageswechsel: Anzeige frisch rechnen ----------
     Countdown und „Heute“ hängen am Datum. Kommt die App aus dem Hintergrund
     zurück und der Tag hat gewechselt, wird neu gezeichnet. */
  function pruefeTageswechsel() {
    var heute = L.heuteStr();
    if (heute !== letzterTag) {
      letzterTag = heute;
      zeichne();
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { pruefeTageswechsel(); }
  });
  window.addEventListener('pageshow', pruefeTageswechsel);
  window.addEventListener('focus', pruefeTageswechsel);

  /* ---------- Start ---------- */
  text('ein-version', String(APP_VERSION));
  zeichne();
  ladeStartdaten();

  /* ---------- Service Worker: Offline-Kopie + Auto-Update ---------- */
  if ('serviceWorker' in navigator) {
    /* Update-Neuladen: Übernimmt ein NEUER Service Worker die Kontrolle
       (skipWaiting + clients.claim), lädt eine bereits geöffnete Seite sich
       bisher nicht selbst neu – wer die App nur aus den letzten Apps wieder
       in den Vordergrund holte, sah weiter die alte App-Hülle. Deshalb: Bei
       controllerchange genau EINMAL automatisch neu laden. Der Merker in der
       sessionStorage verhindert eine Neulade-Schleife; bei der
       Erstinstallation (noch kein Controller) wird nicht neu geladen. */
    var hatteController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hatteController) { return; }
      var schonGeladen = false;
      try { schonGeladen = sessionStorage.getItem('cg-update-neugeladen') === '1'; } catch (e) { schonGeladen = true; }
      if (schonGeladen) { return; }
      try { sessionStorage.setItem('cg-update-neugeladen', '1'); } catch (e) { return; }
      window.location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline-Kopie optional */ });
    });
  }
})();
