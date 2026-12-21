/* Stundenplan aus dem iCal-Abo des Schulmanagers.

   Der Browser darf die .ics-Adresse nicht direkt abrufen (CORS); das erledigt
   ein Cloudflare Worker (cloudflare/stundenplan-worker.js). Die Abo-Adresse
   liegt bei den Klassendaten und reist damit verschlüsselt im Sync mit – sie
   ist wie ein Passwort zum Kalender. Der Plan selbst kommt nicht in die
   Datenbank: Er wird auf jedem Gerät frisch geholt und hier nur zwischengelagert.

   Was das Abo liefert: je Stunde ein Termin, die Art steckt in der UID
   („regularLesson_24326369_2026-10-22@…“, ebenso cancelledLesson,
   specialLesson, supervision, cancelledSupervision). Die Zahl bezeichnet den
   festen Platz im Plan. Ein Raumtausch ist nicht eigens gekennzeichnet – er
   fällt erst auf, wenn derselbe Platz sonst in einem anderen Raum liegt. Deshalb
   merkt sich das Tool die Räume der vergangenen Wochen.

   Das Abo reicht nur gut zwei Wochen zurück. Damit gehaltene Stunden nicht mit
   ihm verschwinden, schreibt das Tool jede vergangene Stunde einer School-Tool-
   Klasse ins Stundenbuch der Klasse (cls.stundenbuch), Schlüssel „2026-10-22 09:30“:
     { e: '10:15', f: 'Mu', k: '5a', r: 'H311', x: 1 (entfallen),
       th: [{ id, w }] (Themen mit Schlagwort; ohne id ein eigener Eintrag wie
       „Schulaufgabe“), m: 1 (Thema von Hand gesetzt), s: 'bis Folie 15' (eigener Stand),
       i: 'Geld einsammeln' (Info zu dieser Stunde), z: 'Praxisnote' (Zusatz zum Thema
       nur dieser Stunde – „Musik und Werbung III Praxisnote“),
       b: 'id1,id2' (Folgestunde bestätigt – mit genau diesen Themen),
       g: 1 (ohne Thema, aber geplant – was stattdessen läuft, steht in der Notiz),
       so: 1 (Sonderstunde – bleibt so, auch wenn sie aus dem Abo verschwunden ist) }
   Stunden ohne Klasse im School-Tool (Vertretung in einer fremden Klasse) haben
   ihr eigenes Buch, Classes.data.planStunden – die Klasse steht dort aus dem Abo.
   Die Themen werden am Tag nach der Stunde festgeschrieben; bis dahin folgen sie
   dem Fortschritt im Reiter Stunden. Der Stand gehört zu genau einer Stunde.

   Über das Abo hinaus geht der Plan als Vorschau weiter: Jeder feste Platz hat im
   Abo eine Nummer, auch wenn die Stunde gerade entfällt. Die Plätze der letzten
   Abo-Woche ergeben die Regelwoche (Classes.data.planVorlage). Ferien kennt das
   Abo nicht – freie Tage markiert man selbst (Classes.data.planFrei). */
const Stundenplan = {
  WORKER: 'https://stundenplan.tomgruenig87.workers.dev/',
  CACHE_KEY: 'stundenplan-cache',
  RAEUME_KEY: 'stundenplan-raeume',
  ANSICHT_KEY: 'stundenplan-ansicht',
  THEMEN_KEY: 'stundenplan-themen',
  STAND_KEY: 'stundenplan-stand',
  PLANEN_KEY: 'stundenplan-planen',
  NACHMITTAG_KEY: 'stundenplan-nachmittag',
  GROESSE_KEY: 'stundenplan-groesse',
  GROESSEN: [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.2, 1.3, 1.5, 1.75, 2],
  NEU_HOLEN_MS: 15 * 60 * 1000,

  /* iPad-Koffer im Schulmanager (Ressourcen → Koffer = Kategorie 1682). Die
     Buchungsseite lässt sich über die Adresse auf Koffer und Woche stellen;
     gebucht wird dort mit einem Klick auf die Stunde. Passend sind die Koffer
     im selben Haus und Stockwerk wie der Raum (H311 → H3xx, Mu1-N110 → N1xx). */
  IPAD_SEITE: 'https://login.schulmanager-online.de/#/modules/resources/book/1682/',
  KOFFER: [
    { id: 66893, raum: 'N101', ipads: 20 }, { id: 66895, raum: 'N104', ipads: 16 },
    { id: 66894, raum: 'H104', ipads: 16 }, { id: 100869, raum: 'H202', ipads: 16 },
    { id: 112899, raum: 'H218', ipads: 16 }, { id: 66897, raum: 'H300', ipads: 20 },
    { id: 66898, raum: 'H304', ipads: 16 }, { id: 127145, raum: 'H313', ipads: 20 },
  ],
  RAEUME_TAGE: 120,

  /* Hallenplan Sport, mittwochs (Toms Spalte GT im Belegungsplan 2026/27):
     TH1/TH2 = Turnhalle 1/2, SH = Schwimmhalle. Das Abo kennt die Halle
     nicht; an diesen Tagen setzt das Tool sie bei Sportstunden als Raum. */
  HALLEN: {
    '2026-09-16': 'TH2', '2026-09-23': 'TH2', '2026-09-30': 'TH2',
    '2026-10-07': 'SH', '2026-10-14': 'SH', '2026-10-21': 'SH',
    '2026-10-28': 'TH1', '2026-11-11': 'TH1', '2026-11-25': 'TH1',
    '2026-12-02': 'TH2', '2026-12-09': 'TH2', '2026-12-16': 'TH2',
    '2026-12-23': 'SH', '2027-01-13': 'SH', '2027-01-20': 'SH',
    '2027-01-27': 'TH1', '2027-02-03': 'TH1', '2027-02-17': 'TH1',
  },

  /* Setzt die Halle als Raum (Abo-Raum bleibt in raumAbo) */
  halleSetzen(t) {
    if (!t || t.aufsicht || !/^s[mwp]?$|^sport/i.test(t.fach || '')) return t;
    const halle = this.HALLEN[this.tagSchluessel(t.beginn)];
    if (halle) { t.raumAbo = t.raum; t.raum = halle; t.halle = true; }
    return t;
  },

  termine: [],
  geholt: 0,
  fehler: '',
  laedt: false,
  wochenVersatz: 0,
  tagWahl: null,          // in der Tagesansicht gezeigter Tag; null = heute

  init() {
    this.el = document.getElementById('tab-plan');
    if (!this.el) return;
    this.schalter = document.getElementById('plan-ansicht');
    // Lesezeichen vom Home-Bildschirm (#plan&heute): immer die Tagesansicht von heute
    if (/(?:^|[#&])heute(?:&|$)/.test(location.hash)) localStorage.setItem(this.ANSICHT_KEY, 'heute');
    this.schalter.checked = localStorage.getItem(this.ANSICHT_KEY) === 'woche';
    this.schalter.addEventListener('change', () => this.ansicht(this.schalter.checked ? 'woche' : 'heute'));
    const schalter = (id, key) => {
      const el = document.getElementById(id);
      el.checked = localStorage.getItem(key) !== 'aus';
      el.addEventListener('change', () => {
        localStorage.setItem(key, el.checked ? 'an' : 'aus');
        this.render();
      });
      return el;
    };
    this.themenSchalter = schalter('plan-themen', this.THEMEN_KEY);
    this.standSchalter = schalter('plan-stand-zeigen', this.STAND_KEY);
    // „Planen“ ist anders als die beiden anderen Schalter von Haus aus aus
    this.planenSchalter = document.getElementById('plan-planen');
    this.planenSchalter.checked = localStorage.getItem(this.PLANEN_KEY) === 'an';
    if (this.planenSchalter.checked) this.themenSchalter.checked = true;
    this.planenSchalter.addEventListener('change', () => {
      localStorage.setItem(this.PLANEN_KEY, this.planenSchalter.checked ? 'an' : 'aus');
      // Planen braucht die Themen – also gleich mit einschalten
      if (this.planenSchalter.checked && !this.themenSchalter.checked) {
        this.themenSchalter.checked = true;
        localStorage.setItem(this.THEMEN_KEY, 'an');
      }
      this.render();
    });
    // Nachmittag (ab der 7. Stunde) in der Woche – von Haus aus aus, damit das Raster Platz hat
    this.nachmittagSchalter = document.getElementById('plan-nachmittag');
    this.nachmittagSchalter.checked = localStorage.getItem(this.NACHMITTAG_KEY) === 'an';
    this.nachmittagSchalter.addEventListener('change', () => {
      localStorage.setItem(this.NACHMITTAG_KEY, this.nachmittagSchalter.checked ? 'an' : 'aus');
      this.render();
    });
    this.karte = this.el.querySelector('.plan-card');
    // Größe: − / + (auch Tasten), Klick auf die Zahl = 100 %. Gilt außerhalb des Vollbilds –
    // im Vollbild füllt der Plan wie bisher den Bildschirm.
    let groesse = parseFloat(localStorage.getItem(this.GROESSE_KEY));
    this.groesse = this.GROESSEN.includes(groesse) ? groesse : 1;
    // ⋯-Menü: nach einer Wahl oder einem Klick daneben wieder zu
    document.addEventListener('click', e => {
      for (const d of document.querySelectorAll('details.plan-mehr[open]')) {
        if (!d.contains(e.target) || e.target.closest('.plan-mehr-liste')) d.open = false;
      }
    });
    document.getElementById('plan-kleiner').addEventListener('click', () => this.groesseStellen(-1));
    document.getElementById('plan-groesser').addEventListener('click', () => this.groesseStellen(1));
    document.getElementById('plan-groesse-wert').addEventListener('click', () => this.groesseStellen(0));
    document.addEventListener('keydown', e => {
      if (!['+', '-', '−'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (!this.el.classList.contains('active')) return;
      const ziel = e.target;
      if (ziel && ziel.closest && ziel.closest('textarea, select, dialog, [contenteditable="true"], ' +
        'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button])')) return;
      e.preventDefault();
      this.groesseStellen(e.key === '+' ? 1 : -1);
    });
    this.groesseAnwenden();
    const einpassen = () => requestAnimationFrame(() => this.vollbildEinpassen());
    document.addEventListener('fullscreenchange', einpassen);
    document.addEventListener('webkitfullscreenchange', einpassen);
    window.addEventListener('resize', einpassen);
    // „Als Nächstes“: auf- oder zugeklappt bleibt es auch nach dem Neuzeichnen
    this.el.addEventListener('toggle', e => {
      if (e.target.classList && e.target.classList.contains('plan-naechste-klapp')) this.naechsteOffen = e.target.open;
    }, true);
    // Am Handy: in der Tagesansicht nach links/rechts wischen = Tag vor/zurück
    let wisch = null;
    this.karte.addEventListener('touchstart', e => {
      const f = e.touches[0];
      wisch = e.touches.length === 1 && !this.schalter.checked &&
        !e.target.closest('input, textarea, select, dialog') ? { x: f.clientX, y: f.clientY } : null;
    }, { passive: true });
    this.karte.addEventListener('touchend', e => {
      if (!wisch) return;
      const f = e.changedTouches[0];
      const dx = f.clientX - wisch.x, dy = f.clientY - wisch.y;
      wisch = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) / 2) this.tag(dx < 0 ? 1 : -1);
    }, { passive: true });
    // Klick neben das Bearbeiten-Fenster schließt es – ohne zu speichern, wie „Abbrechen“
    const dlg = document.getElementById('plan-dialog');
    dlg.addEventListener('click', e => {
      if (e.target !== dlg) return;            // Klick auf Inhalt, nicht auf den Rand
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    // Koffer im Bearbeiten-Fenster anhaken und buchen
    document.getElementById('plan-dialog-ipad-links').addEventListener('change', e => {
      if (e.target.matches('.plan-ipad-zwei input')) this.ipadZweiPruefen(e.target.closest('.plan-ipad-zwei'));
    });
    document.getElementById('plan-dialog-ipad-links').addEventListener('click', e => {
      const knopf = e.target.closest('.plan-ipad-zwei-knopf');
      if (knopf) this.ipadZweiBuchen(knopf.closest('.plan-ipad-zwei'));
      const mehr = e.target.closest('[data-ipad-mehr]');
      if (mehr && this._ipadT) {
        this._ipadMehr = Math.max(0, (this._ipadMehr || 0) + Number(mehr.dataset.ipadMehr));
        this.ipadBereich(this._ipadT);
      }
    });
    const lesezeichen = document.getElementById('ipad-lesezeichen');
    if (lesezeichen && typeof IpadBuchen !== 'undefined') lesezeichen.href = IpadBuchen.adresse();
    document.addEventListener('keydown', e => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (!this.el.classList.contains('active') && !document.querySelector('#subtab-klassenbuch.active')) return;
      const ziel = e.target;
      if (ziel && ziel.closest && ziel.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.getElementById('plan-dialog').open) return;
      e.preventDefault();
      this.rueckgaengig();
    });
    // H = Heute (von jedem Reiter aus), W = Woche/Heute hin und her, T = Themen, S oder N = Notiz, P = Planen – solange nicht getippt wird
    document.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (!['h', 'w', 't', 's', 'n', 'p'].includes(k) || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const ziel = e.target;
      // Schalter und Knöpfe behalten nach dem Klicken den Fokus – die sollen H nicht schlucken
      if (ziel && ziel.closest && ziel.closest('textarea, select, dialog, [contenteditable="true"], ' +
        'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button])')) return;
      if (!this.el.classList.contains('active')) {
        if (k !== 'h' || document.documentElement.classList.contains('locked')) return;
        const reiter = document.querySelector('.tab-btn[data-tab="plan"]');
        if (reiter) reiter.click();
      }
      e.preventDefault();
      if (k === 's' || k === 'n') { this.standSchalter.click(); return; }     // S/N: Notiz ein/aus
      if (k === 'p') { this.planenSchalter.click(); return; }
      if (k === 't') { this.themenSchalter.click(); return; }
      if (k === 'w') { this.ansicht(this.schalter.checked ? 'heute' : 'woche'); return; }
      this.ansicht('heute');
    });
    document.getElementById('btn-plan-voll').addEventListener('click', () => this.vollbild());
    // Klassenbuch unter Klassen: drucken, Zeile anklicken zum Bearbeiten
    document.getElementById('btn-klassenbuch-druck').addEventListener('click', () => this.buchDrucken(Classes.currentClass()));
    document.getElementById('klassenbuch-tabelle').addEventListener('click', e => {
      const zeile = e.target.closest('[data-buch]');
      if (zeile && !zeile.classList.contains('entfallen')) this.themaBearbeiten(zeile.dataset.buch);
    });
    document.querySelector('.subtab-btn[data-subtab="klassenbuch"]').addEventListener('click', () => this.klassenbuchZeigen());
    document.getElementById('btn-plan-neu').addEventListener('click', () => this.holen());
    document.getElementById('btn-plan-abo').addEventListener('click', () => this.aboFragen());
    const veroeffentlichen = document.getElementById('btn-katalog-veroeffentlichen');
    veroeffentlichen.hidden = !Lessons.amMac();
    veroeffentlichen.addEventListener('click', () => {
      Lessons.veroeffentlichen();
      this.meldung('Katalog wird veröffentlicht – der Plan holt ihn in ein, zwei Minuten von selbst.');
    });
    document.getElementById('plan-inhalt').addEventListener('click', e => {
      if (e.target.closest('a')) return;     // Links (iPads buchen) öffnen nur sich selbst
      if (e.target.closest('.plan-notiz')) return;      // ins Notizfeld klicken = schreiben
      const trainer = e.target.closest('[data-trainer]');
      if (trainer) { this.trainerOeffnen(trainer.dataset.trainer); return; }
      const link = e.target.closest('[data-klasse]');
      if (link) { this.klasseOeffnen(link.dataset.klasse); return; }
      const bild = e.target.closest('[data-bilder]');
      if (bild) { this.bilderZeigen(bild.dataset.bilder.split(',')); return; }
      const thema = e.target.closest('[data-thema]');
      if (thema) { this.themaBearbeiten(thema.dataset.thema); return; }
      const nehmen = e.target.closest('[data-uebernehmen]');
      if (nehmen) { this.uebernehmen(...nehmen.dataset.uebernehmen.split('|')); return; }
      const ja = e.target.closest('[data-bestaetigen]');
      if (ja) { this.bestaetigen(...ja.dataset.bestaetigen.split('|')); return; }
      const wechsel = e.target.closest('[data-wechseln]');
      if (wechsel) { this.wechseln(...wechsel.dataset.wechseln.split('|')); return; }
      const raus = e.target.closest('[data-rausnehmen]');
      if (raus) { this.rausnehmen(...raus.dataset.rausnehmen.split('|')); return; }
      const weiter = e.target.closest('[data-fortfuehren]');
      if (weiter) { this.fortfuehren(...weiter.dataset.fortfuehren.split('|')); return; }
      const geplant = e.target.closest('[data-ohne-thema]');
      if (geplant) { this.ohneThemaGeplant(...geplant.dataset.ohneThema.split('|')); return; }
      const stand = e.target.closest('[data-stand]');
      if (stand) { this.standAendern(stand.dataset.stand.split('|')[0], stand.dataset.stand.split('|')[1]); return; }
      const kb = e.target.closest('[data-klassenbuch]');
      if (kb) { this.klassenbuchOeffnen(kb); return; }
      const kbTag = e.target.closest('[data-kbtag]');
      if (kbTag) { this.klassenbuchTag(kbTag.dataset.kbtag); return; }
      if (e.target.closest('[data-nachmittag]')) {
        this.nachmittagSchalter.checked = !this.nachmittagSchalter.checked;
        this.nachmittagSchalter.dispatchEvent(new Event('change'));
        return;
      }
      const kbWoche = e.target.closest('[data-kbwoche]');
      if (kbWoche) { this.klassenbuchWoche(kbWoche.dataset.kbwoche); return; }
      const datei = e.target.closest('[data-oeffnen]');
      if (datei) { Lessons.oeffnen(datei.dataset.oeffnen); return; }
      const kopie = e.target.closest('[data-kopieren]');
      if (kopie) Lessons.schlagwortKopieren(kopie, kopie.dataset.kopieren);
      const nav = e.target.closest('[data-woche]');
      if (nav) { this.woche(parseInt(nav.dataset.woche, 10)); return; }
      const tagNav = e.target.closest('[data-tagnav]');
      if (tagNav) { this.tag(parseInt(tagNav.dataset.tagnav, 10)); return; }
      const leer = e.target.closest('[data-leer]');
      if (leer && !e.target.closest('.plan-termin')) { this.neueStunde(leer.dataset.leer); return; }
      const tagNotiz = e.target.closest('[data-tagnotiz]');
      if (tagNotiz) { this.tagNotizBearbeiten(tagNotiz.dataset.tagnotiz); return; }
      // „KL“ im Wochenkopf: Übersicht aller KL-Stunden statt Tagesansicht
      if (e.target.closest('[data-kluebersicht]')) { this.klUebersicht(); return; }
      if (e.target.closest('[data-zur-woche]')) { this.ansicht('woche'); return; }
      const tagKopf = e.target.closest('[data-tag]');
      if (tagKopf) { this.ansicht('heute', tagKopf.dataset.tag); return; }
      const schieben = e.target.closest('[data-verschieben]');
      if (schieben) { this.verschieben(...schieben.dataset.verschieben.split('|')); return; }
      const frei = e.target.closest('[data-frei]');
      if (frei) { this.freiUmschalten(frei.dataset.frei.split(',')); return; }
      const kl = e.target.closest('[data-kl]');
      if (kl) { this.klUmschalten(kl.dataset.kl); return; }
      // Klick irgendwo in die Stunde: bearbeiten
      const stunde = e.target.closest('[data-stunde]');
      if (stunde) this.themaBearbeiten(stunde.dataset.stunde);
    });

    // Maus über einer Stunde: alle Stunden derselben Klasse leuchten auf
    const inhalt = document.getElementById('plan-inhalt');
    const hervorheben = gruppe => {
      inhalt.classList.toggle('hervor', !!gruppe);
      inhalt.querySelectorAll('[data-gruppe]').forEach(el =>
        el.classList.toggle('gleich', !!gruppe && el.dataset.gruppe === gruppe));
    };
    inhalt.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;     // am Handy blieb das beim Scrollen hängen
      const el = e.target.closest('[data-gruppe]');
      hervorheben(el ? el.dataset.gruppe : '');
    });
    inhalt.addEventListener('pointerleave', () => hervorheben(''));

    // Notizfeld: beim Tippen speichern, mitwachsen; nach dem Schreiben nachzeichnen, was liegen blieb
    let notizUhr = null;
    inhalt.addEventListener('input', e => {
      const f = e.target.closest('.plan-notiz');
      if (!f) return;
      if (!f.dataset.geaendert) this.merken('Notiz');
      f.dataset.geaendert = '1';
      this.notizHoehe(f);
      clearTimeout(notizUhr);
      notizUhr = setTimeout(() => this.notizSpeichern(f), 400);
    });
    inhalt.addEventListener('focusout', e => {
      const f = e.target.closest('.plan-notiz');
      if (!f) return;
      clearTimeout(notizUhr);
      this.notizSpeichern(f);
      if (this.spaeterZeichnen) { this.spaeterZeichnen = false; setTimeout(() => this.render(), 0); }
    });

    this.ausCacheLaden();
    // iPad-Buchungen, die das Lesezeichen aus dem Schulmanager mitbringt
    const buchungenLesen = () => {
      if (!/(?:^|[#&])ipads=/.test(location.hash) || typeof IpadBuchen === 'undefined' || IpadBuchen.uebergibt) return;
      const n = IpadBuchen.ankerLesen();
      this.ipadMeldung = n ? `${n} iPad-Buchung${n === 1 ? '' : 'en'} übernommen` : 'Keine eigenen iPad-Buchungen gefunden';
      this.render();
    };
    buchungenLesen();
    window.addEventListener('hashchange', buchungenLesen);
    this.render();

    // Geholt wird, wenn der Reiter offen ist – und dann alle 15 Minuten
    document.querySelector('.tab-btn[data-tab="plan"]').addEventListener('click', () => {
      if (Date.now() - this.geholt > this.NEU_HOLEN_MS) this.holen();
      else this.render();
    });
    /* Das Abo wird auch geholt, wenn der Plan zu ist – sonst füllt sich das
       Stundenbuch nicht, und nach gut zwei Wochen ohne Plan fehlten Stunden.
       Kostet keinen Firebase-Download (das Abo kommt über den Worker). */
    setTimeout(() => {
      if (this.abo() && Date.now() - this.geholt > this.NEU_HOLEN_MS) this.holen();
    }, 3000);
    setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - this.geholt > this.NEU_HOLEN_MS) this.holen();
      else if (this.sichtbar()) this.render();               // „läuft gerade“ weiterrücken
    }, 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - this.geholt > this.NEU_HOLEN_MS) this.holen();
      if (!document.hidden) this.liveZeichnen();
    });
    // Schwebende Anzeige „Jetzt / Als Nächstes“: in jedem Reiter, jede halbe Minute
    setInterval(() => { if (!document.hidden) this.liveZeichnen(); }, 30 * 1000);
    setTimeout(() => this.liveZeichnen(), 500);
  },

  sichtbar() {
    return !document.hidden && this.el.classList.contains('active');
  },

  /* ---------- Abo-Adresse ---------- */
  abo() {
    return (Classes.data && Classes.data.stundenplanAbo) || '';
  },

  aboFragen() {
    const neu = prompt('Adresse des iCal-Abos aus dem Schulmanager\n' +
      '(Schulmanager → Stundenplan → Kalender abonnieren).\n\n' +
      'Sie wird mit deinen Klassendaten verschlüsselt abgeglichen.', this.abo());
    if (neu === null) return;
    const url = neu.trim().replace(/^webcal:/i, 'https:');
    if (url && !/^https:\/\/([\w-]+\.)*schulmanager-online\.de\//.test(url)) {
      alert('Das sieht nicht nach einer Schulmanager-Adresse aus.');
      return;
    }
    Classes.data.stundenplanAbo = url;
    Classes.persist();
    if (!url) {
      localStorage.removeItem(this.CACHE_KEY);
      this.termine = [];
      this.geholt = 0;
      this.render();
      return;
    }
    this.holen();
  },

  /* ---------- Holen und zwischenlagern ---------- */
  ausCacheLaden() {
    try {
      const c = JSON.parse(localStorage.getItem(this.CACHE_KEY));
      if (c && c.text) {
        this.termine = this.parse(c.text);
        this.geholt = c.geholt || 0;
      }
    } catch (e) { /* kaputter Zwischenstand: wird beim nächsten Holen ersetzt */ }
  },

  async holen() {
    const url = this.abo();
    if (!url || this.laedt) { this.render(); return; }
    this.laedt = true;
    this.fehler = '';
    this.render();
    try {
      const r = await fetch(this.WORKER, { method: 'POST', body: url });
      const text = await r.text();
      if (!r.ok) throw new Error(text || 'Fehler ' + r.status);
      if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Keine Kalenderdaten erhalten');
      this.termine = this.parse(text);
      this.geholt = Date.now();
      localStorage.setItem(this.CACHE_KEY, JSON.stringify({ text, geholt: this.geholt }));
      this.raeumeMerken();
      this.vorlageMerken();
      this.buchFuehren();
    } catch (e) {
      this.fehler = e.message || String(e);
    } finally {
      this.laedt = false;
      this.render();
    }
  },

  /* ---------- iCal lesen ---------- */
  parse(text) {
    const zeilen = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const roh = [];
    let cur = null;
    for (const z of zeilen) {
      if (z === 'BEGIN:VEVENT') { cur = {}; continue; }
      if (z === 'END:VEVENT') { if (cur) roh.push(cur); cur = null; continue; }
      if (!cur) continue;
      const i = z.indexOf(':');
      if (i < 0) continue;
      const name = z.slice(0, i).split(';')[0];
      cur[name] = z.slice(i + 1)
        .replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/​/g, '');
    }
    return roh.map(r => this.halleSetzen(this.termin(r))).filter(Boolean).sort((a, b) => a.beginn - b.beginn);
  },

  datum(s) {
    const m = String(s || '').match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?/);
    if (!m) return null;
    const t = [+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)];
    return m[7] ? new Date(Date.UTC(...t)) : new Date(...t);
  },

  termin(r) {
    const beginn = this.datum(r.DTSTART), ende = this.datum(r.DTEND);
    if (!beginn) return null;
    const u = String(r.UID || '').match(/^([a-zA-Z]+)_(\d+)_/);
    const art = u ? u[1] : '';
    const entfaellt = r.STATUS === 'CANCELLED' || /^cancelled/.test(art);
    // „✖︎ Mu (5 A) (entfällt)“ → Fach „Mu“, Klassen „5 A“
    let titel = String(r.SUMMARY || '').replace(/^[^\p{L}\p{N}]+/u, '')
      .replace(/\s*\(entfällt\)\s*$/, '').trim();
    let fach = titel, klassen = [];
    const k = titel.match(/^(.*?)\s*\(([^()]*)\)$/);
    if (k) {
      fach = k[1];
      klassen = k[2].split(',').map(s => s.trim()).filter(Boolean);
    }
    const aufsicht = /supervision/i.test(art) || /^Aufsicht/.test(titel);
    if (aufsicht) fach = 'Aufsicht';
    const raum = String(r.LOCATION || '').replace(/^Raum\s+/, '').trim();
    return {
      uid: r.UID || '', art, platz: u ? u[2] : '', beginn, ende: ende || beginn,
      titel, fach, klassen, raum, entfaellt, aufsicht,
      sonder: art === 'specialLesson',
      ort: aufsicht ? titel.replace(/^Aufsicht:\s*/, '') : '',
    };
  },

  /* ---------- Räume merken, Raumtausch erkennen ---------- */
  raeume() {
    try { return JSON.parse(localStorage.getItem(this.RAEUME_KEY)) || {}; } catch (e) { return {}; }
  },

  raeumeMerken() {
    const liste = this.raeume();
    for (const t of this.termine) {
      if (t.entfaellt || t.aufsicht || !t.raum || !t.platz || t.sonder || t.halle) continue;
      (liste[t.platz] = liste[t.platz] || {})[this.tagSchluessel(t.beginn)] = t.raum;
    }
    const grenze = this.tagSchluessel(new Date(Date.now() - this.RAEUME_TAGE * 864e5));
    for (const platz of Object.keys(liste)) {
      for (const tag of Object.keys(liste[platz])) if (tag < grenze) delete liste[platz][tag];
      if (!Object.keys(liste[platz]).length) delete liste[platz];
    }
    try { localStorage.setItem(this.RAEUME_KEY, JSON.stringify(liste)); } catch (e) { /* voll: ohne Verlauf weiter */ }
    this.ueblicheRaeume = null;
  },

  /* Der Raum, in dem ein Platz meistens liegt – erst ab zwei Belegen, sonst
     wäre jede einmalige Abweichung schon „der übliche Raum“. */
  ueblicherRaum(platz) {
    if (!this.ueblicheRaeume) {
      this.ueblicheRaeume = {};
      for (const [p, tage] of Object.entries(this.raeume())) {
        const zahl = {};
        for (const r of Object.values(tage)) zahl[r] = (zahl[r] || 0) + 1;
        const [raum, n] = Object.entries(zahl).sort((a, b) => b[1] - a[1])[0] || [];
        if (n >= 2) this.ueblicheRaeume[p] = raum;
      }
    }
    return this.ueblicheRaeume[platz] || '';
  },

  raumGetauscht(t) {
    if (t.entfaellt || t.aufsicht || !t.raum || t.vorschau || t.halle) return '';
    const ueblich = this.ueblicherRaum(t.platz);
    return ueblich && ueblich !== t.raum ? ueblich : '';
  },

  /* ---------- Klassen im School-Tool finden ----------
     „5 A“ → „5a“, „5 F_FO“ → „5f“. Gesucht wird in den Klassennamen
     („5a Musik“, „5b/5d Sport“). Passt das Fach nicht zum Namen, gilt die
     Klasse nicht – sonst landete Sport bei der Musikklasse. */
  klassenSchluessel(s) {
    const m = String(s).toLowerCase().match(/(10|[5-9])\s*([a-z])/);
    return m ? m[1] + m[2] : '';
  },

  FAECHER: [
    { re: /^mu/i, name: /mus/i },
    { re: /^s[mwp]?$|^sport/i, name: /sport|\bs[mwp]\b/i, sport: true },
  ],

  /* Klassen im Namen: „5a Musik“ → 5a, „5b/5d Sport“ → 5b, 5d, „5bd Sp“ → 5b, 5d */
  klassenImNamen(name) {
    const erg = new Set();
    for (const m of String(name).toLowerCase().matchAll(/(10|[5-9])\s*([a-z]{1,3})(?![a-zäöüß])/g)) {
      for (const b of m[2]) erg.add(m[1] + b);
    }
    return erg;
  },

  /* Fach einer Klasse aus ihrem Namen – ohne Angabe ist es Musik */
  fachDerKlasse(c) {
    return this.FAECHER.find(f => f.name.test(String((c && c.name) || ''))) || this.FAECHER[0];
  },

  sportKlasse(c) {
    return !!(c && !c.ohne && this.fachDerKlasse(c).sport);
  },

  /* Von Hand gewählte Klasse (Classes.data.planKlassen): je Stunde unter
     „2026-10-22 09:30“ – gilt nicht für Entfall zur selben Zeit – oder für
     alle Wochen unter „p:<Platz>“. Leere Kennung heißt: keine Klasse. */
  klasseVonHand(t) {
    const zuordnung = (Classes.data && Classes.data.planKlassen) || {};
    let id = t.entfaellt ? undefined : zuordnung[this.buchSchluessel(t)];
    if (id === undefined && t.platz) id = zuordnung['p:' + t.platz];
    return id;
  },

  klasseZu(t) {
    if (t.klasseId) return Classes.data.classes.find(c => c.id === t.klasseId) || null;
    if (t.ausBuchOhne) return null;
    const vonHand = this.klasseVonHand(t);
    if (vonHand !== undefined) return vonHand ? Classes.data.classes.find(c => c.id === vonHand) || null : null;
    if (!t.klassen.length || !Classes.data) return null;
    const gesucht = new Set(t.klassen.map(k => this.klassenSchluessel(k)).filter(Boolean));
    if (!gesucht.size) return null;
    const jahr = Classes.currentSchoolYear();
    const fach = this.FAECHER.find(f => f.re.test(t.fach));
    let beste = null, besteWertung = 0;
    for (const c of Classes.data.classes) {
      const name = String(c.name || '');
      const eigene = this.klassenImNamen(name);
      const treffer = [...gesucht].filter(k => eigene.has(k)).length;
      if (!treffer) continue;
      const fachImNamen = this.fachDerKlasse(c);
      if (fach && fachImNamen && fachImNamen !== fach) continue;
      const wertung = treffer * 10 + (fach && fachImNamen === fach ? 5 : 0) +
        (c.year === jahr ? 2 : 0) - Math.abs(eigene.size - gesucht.size);
      if (wertung > besteWertung) { beste = c; besteWertung = wertung; }
    }
    return beste;
  },

  /* Vertretung in einer Klasse, die man sonst nicht hat: keine eigene Klasse
     nötig. Solche Stunden landen in einem Buch ohne Klasse; angezeigt wird die
     Klasse aus dem Abo. Ein festes Objekt, damit Vergleiche mit === greifen. */
  ohneKlasse() {
    if (!Classes.data.planStunden) Classes.data.planStunden = {};
    if (!this._ohne || this._ohne.stundenbuch !== Classes.data.planStunden) {
      this._ohne = { id: '-', name: 'ohne Klasse', ohne: true, stundenbuch: Classes.data.planStunden, lessons: {} };
    }
    return this._ohne;
  },

  /* Wohin Thema, Stand und Info einer Stunde gehören: zur Klasse – oder, ohne
     Klasse, ins Buch ohne Klasse. Aufsichten haben keins. */
  buchKlasse(t) {
    if (t.aufsicht || !Classes.data) return null;
    return this.klasseZu(t) || this.ohneKlasse();
  },

  kofferFuer(raum) {
    const m = String(raum || '').match(/([A-Z])(\d)\d\d/);
    return m ? this.KOFFER.filter(k => k.raum[0] === m[1] && k.raum[1] === m[2]) : [];
  },

  ipadAdresse(datum, kofferId = -1) {
    return this.IPAD_SEITE + kofferId + '?startDate=' + this.tagSchluessel(datum);
  },

  /* Koffer zum Buchen: oben die Koffer im Stockwerk des Raums, darunter alle
     weiteren – je zum Anhaken, belegte (laut letztem Abgleich) durchgestrichen.
     „buchen“ öffnet die Buchungsseite des Schulmanagers mit dem Auftrag im
     Fensternamen (siehe ipad-buchen.js) – dort erledigt das Lesezeichen den Rest.
     Ein Koffer angehakt: Ist er inzwischen belegt, bietet das Lesezeichen den
     nächsten freien im Stockwerk an. Zwei angehakt: beide (Auftrag stserie).
     Ist schon einer gebucht, geht nur noch einer dazu. Ohne Stundennummer
     (Nachmittag ohne Raster) gibt es keinen Auftrag, dann öffnet sich nur die Seite. */
  ipadLinks(t, ohne = [], folge = []) {
    // ohne: schon gebuchte Koffer – für einen zweiten Koffer zur selben Stunde
    // folge: weitere Stunden der Klasse („+1 Stunde“), für die dieselben Koffer mitgebucht werden
    const stockwerk = this.kofferFuer(t.raum).filter(k => !ohne.includes(k.id));
    const weitere = this.KOFFER.filter(k => !ohne.includes(k.id) && !stockwerk.includes(k));
    const nr = parseInt(this.STUNDEN[this.uhr(t.beginn)], 10);
    const was = `${t.fach} ${this.klassenText(t)}, ${t.raum || ''}`.replace(/\|/g, '/');
    const serie = this.ipadSerie([t, ...folge]);
    // Auftrag für genau einen Koffer: ist er belegt, kommen die übrigen im Stockwerk dran
    const einzeln = k => !nr ? 'schulmanager'
      : folge.length ? this.ipadSerieAuftrag(serie, [k.id])
      : ['stbuchen', this.tagSchluessel(t.beginn), nr, [k, ...stockwerk.filter(x => x !== k)].map(x => x.id).join(','), was].join('|');
    const hinweis = ' – im Schulmanager-Tab das Lesezeichen „Schulmanager“ anklicken';
    // Belegung laut letztem Abgleich; null: für diesen Tag unbekannt
    const belegung = nr && typeof IpadBuchen !== 'undefined' ? IpadBuchen.belegung(this.tagSchluessel(t.beginn), nr) : null;
    const belegt = k => !!belegung && belegung.ids.includes(k.id);
    let stand = '';
    if (belegung) {
      const d = new Date(belegung.stand);
      stand = this.tagSchluessel(d) === this.tagSchluessel(new Date()) ? '' : ` (Stand ${d.getDate()}.${d.getMonth() + 1}.)`;
    }
    const laut = belegung ? `Durchgestrichen = belegt laut Abgleich vom ${new Date(belegung.stand).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })} – vor dem Buchen prüft das Lesezeichen noch einmal`
      : 'Welche frei sind, weiß der Plan nach „iPads abgleichen“';
    const max = nr ? Math.max(1, 2 - ohne.length) : 1;
    const haken = k => `<label class="${belegt(k) ? 'belegt' : ''}" title="${this.esc(`${k.raum} · ${k.ipads} iPads${belegt(k) ? ' · belegt laut Abgleich' : ''}`)}">` +
      `<input type="checkbox" value="${k.id}" data-ziel="${this.esc(einzeln(k))}">${this.esc(k.raum)}</label>`;
    const zeile = (text, liste) => liste.length
      ? `<span class="plan-ipad-reihe"><span class="plan-ipad-name" title="${this.esc(laut)}">${text}:</span>${liste.map(haken).join('')}</span>` : '';
    return `<span class="plan-ipad-zwei eigene-zeile" data-max="${max}" data-serie="${this.esc(JSON.stringify(serie))}"
        data-href="${this.esc(this.ipadAdresse(t.beginn))}" title="${this.esc((max > 1 ? 'Einen oder zwei Koffer anhaken, dann buchen' : 'Koffer anhaken, dann buchen') + hinweis)}">` +
      zeile('Im Stockwerk' + stand, stockwerk) + zeile(stockwerk.length ? 'Weitere Koffer' : 'Koffer' + stand, weitere) +
      `<span class="plan-ipad-reihe"><button type="button" class="small plan-ipad-zwei-knopf" disabled>buchen</button>` +
      // Nur die Seite, ohne Auftrag – zum Buchen von Hand
      `<a href="${this.esc(this.ipadAdresse(t.beginn))}" target="schulmanager" rel="noopener" class="plan-ipad-hand"
        title="Nur die Buchungsseite für ${this.esc(this.tagName(t.beginn))} öffnen – selbst buchen, ohne Lesezeichen">von Hand</a></span></span>`;
  },

  /* Häkchen: höchstens so viele wie erlaubt (zwei, oder einer, wenn schon einer
     gebucht ist); der Knopf sagt, wie viele gebucht werden */
  ipadZweiPruefen(box) {
    const max = Number(box.dataset.max) || 2;
    const alle = [...box.querySelectorAll('input')];
    const an = alle.filter(x => x.checked);
    alle.forEach(x => { x.disabled = !x.checked && an.length >= max; });
    const knopf = box.querySelector('.plan-ipad-zwei-knopf');
    knopf.disabled = !an.length;
    knopf.textContent = an.length === 2 ? '2 Koffer buchen' : an.length === 1 ? '1 Koffer buchen' : 'buchen';
  },

  /* Angehakte Koffer buchen: einer wie bisher (mit Ersatz im Stockwerk), zwei als stserie */
  ipadZweiBuchen(box) {
    const an = [...box.querySelectorAll('input:checked')];
    if (!an.length) return;
    const ziel = an.length === 1 ? an[0].dataset.ziel
      : this.ipadSerieAuftrag(JSON.parse(box.dataset.serie), an.slice(0, 2).map(x => Number(x.value)));
    const a = Object.assign(document.createElement('a'), { href: box.dataset.href, target: ziel, rel: 'noopener' });
    box.after(a);
    a.click();
    a.remove();
  },

  /* Mehrere Stunden auf einmal: Auftrag „stserie|{…}“ fürs Lesezeichen.
     s: je Stunde Tag, Stundennummer, Text und die Koffer im Stockwerk ihres
     Raums (Ersatz, falls ein gewählter dort belegt ist); k: die gewählten Koffer. */
  IPAD_SERIE_MAX: 6,

  ipadSerie(stunden) {
    return stunden.map(x => ({ d: this.tagSchluessel(x.beginn), n: parseInt(this.STUNDEN[this.uhr(x.beginn)], 10),
      w: `${x.fach} ${this.klassenText(x)}, ${x.raum || ''}`, a: this.kofferFuer(x.raum).map(k => k.id) }));
  },

  ipadSerieAuftrag(serie, ids) {
    return 'stserie|' + JSON.stringify({ k: ids, s: serie });
  },

  /* Die nächsten Stunden derselben Klasse im selben Fach (mit Stundennummer, ohne Entfall) */
  ipadFolge(t, anzahl) {
    const nr = x => parseInt(this.STUNDEN[this.uhr(x.beginn)], 10);
    const kt = this.klassenText(t);
    return this.alleTermine().filter(x => x.beginn > t.beginn && !x.entfaellt && !x.aufsicht && !x.verschwunden &&
      nr(x) && x.fach === t.fach && this.klassenText(x) === kt).slice(0, anzahl);
  },

  /* iPad-Bereich im Bearbeiten-Fenster: gebuchte Koffer, „+1 Stunde“, Buchungslinks */
  ipadBereich(t) {
    this._ipadT = t;
    const key = this.buchSchluessel(t);
    const gebuchtIds = (Classes.data.planIpads || {})[key] || [];
    const gebucht = gebuchtIds.map(id => (this.KOFFER.find(k => k.id === id) || { raum: id }).raum);
    const nr = parseInt(this.STUNDEN[this.uhr(t.beginn)], 10);
    const moeglich = nr && !gebuchtIds.length ? this.ipadFolge(t, this.IPAD_SERIE_MAX - 1) : [];
    const mehr = Math.min(this._ipadMehr || 0, moeglich.length);
    const folge = moeglich.slice(0, mehr);
    const kurz = x => `${this.tagName(x.beginn)} ${this.STUNDEN[this.uhr(x.beginn)]}`;
    const stunden = moeglich.length ? `<span class="plan-ipad-stunden">iPads buchen für <strong>${this.esc(kurz(t))}</strong>` +
      folge.map(x => ` + <strong>${this.esc(kurz(x))}</strong>`).join('') +
      (mehr < moeglich.length ? ` <button type="button" class="small plan-ipad-mehr" data-ipad-mehr="1"
        title="Auch die nächste Stunde der Klasse mitbuchen: ${this.esc(kurz(moeglich[mehr]))}${moeglich[mehr].vorschau ? ' (Vorschau)' : ''}">+1 Stunde</button>` : '') +
      (mehr ? ` <button type="button" class="small plan-ipad-mehr" data-ipad-mehr="-1" title="Letzte Stunde wieder herausnehmen">−1</button>` : '') +
      `</span>` : '';
    document.getElementById('plan-dialog-ipad-links').innerHTML = gebucht.length
      ? `<span class="plan-dialog-gebucht">✓ iPads gebucht: ${this.esc(gebucht.join(', '))}</span><br>Noch einen Koffer dazu:${this.ipadLinks(t, gebuchtIds)}`
      : (stunden || '<span class="plan-ipad-stunden">iPads buchen</span>') + this.ipadLinks(t, [], folge);
  },

  /* Klassenbuch im Schulmanager: Jede Stunde hat dort eine eigene Seite; die
     lessonId ist die Platznummer aus dem Abo. Der Knopf legt das Thema (nie die
     Notiz) in die Zwischenablage und öffnet die Seite – dort nur noch ins Feld
     „Unterrichtsinhalte“ klicken und einfügen. Die Anwesenheit bleibt Handarbeit. */
  KLASSENBUCH: 'https://login.schulmanager-online.de/#/modules/classbook/enter/my/lesson/',

  /* Sonderstunden („specialLesson“ im Abo) und geänderte Stunden („changedLesson“,
     im Schulmanager mit ⚡) sind dort Vertretungen: ihre Seite heißt
     …?substitutionId=, nicht …?lessonId= – mit lessonId öffnet sich für sie gar
     nichts (bis v471 blieb so am 04.12. die 3. Stunde 6 D_TEC leer) */
  klassenbuchAdresse(t) {
    return this.KLASSENBUCH + this.tagSchluessel(t.beginn) + '?' + this.klassenbuchFrage(t);
  },

  /* Wo der Schulmanager-Tab für einen Auftrag aufgeht: die erste Stunde, ohne
     ID die Wochenübersicht ihres Tags */
  klassenbuchStart(t) {
    return t.platz ? this.klassenbuchAdresse(t)
      : this.KLASSENBUCH.replace(/lesson\/$/, 'overview?start=') + this.tagSchluessel(t.beginn);
  },

  klassenbuchFrage(t) {
    return (t.sonder || t.art === 'changedLesson' || t.art === 'specialLesson' ? 'substitutionId=' : 'lessonId=') + t.platz;
  },

  /* Was ins Feld „Unterrichtsinhalte“ kommt: nur das Thema samt Zusatz, nie
     die Notiz (Toms Wunsch, seit v474 – vorher ging ohne Thema die Notiz). Ohne
     Thema bleibt das Feld leer. Auch Stunden ohne Klasse im
     School-Tool (etwa eine Vertretung in 6e) haben ein Thema – im Buch ohne
     Klasse; bis v402 blieb es hier außen vor und das Feld leer. */
  klassenbuchText(t) {
    const key = this.buchSchluessel(t);
    const buch = this.buchKlasse(t);
    const themen = buch ? this.nummeriert(buch, key, this.themenDerStunde(buch, t).themen) : [];
    const rec = ((buch && buch.stundenbuch) || {})[key] || {};
    const text = themen.length ? themen.map(x => Lessons.ohneReihe(x.wort)).join(' · ') + (rec.z ? ' ' + rec.z : '') : '';
    return { text, themen };
  },

  /* Direkt zum music-trainer der Klasse (Tom, 21.12.2026): nur bei Klassen, die mit dem Trainer verbunden sind */
  trainerKnopf(t, cls, kurz) {
    if (!cls || !cls.musiktrainer || t.aufsicht) return '';
    return `<button type="button" class="small plan-kb plan-trainer" data-trainer="${this.esc(cls.id)}"
      title="music-trainer der Klasse ${this.esc(cls.name)} öffnen">${Icons.raw('music')}${kurz ? '' : 'Trainer'}</button>`;
  },
  trainerOeffnen(id) {
    this.klasseOeffnen(id);
    document.querySelector('.subtab-btn[data-subtab="musiktrainer"]')?.click();
  },

  klassenbuchKnopf(t, cls, kurz) {
    if (!t.platz || t.entfaellt || t.aufsicht || this.tagSchluessel(t.beginn) > this.tagSchluessel(new Date())) return '';
    const { text } = this.klassenbuchText(t);
    const url = this.klassenbuchAdresse(t);
    return `<button type="button" class="small plan-kb" data-klassenbuch="${this.esc(url)}" data-kopie="${this.esc(text)}"
      title="${this.esc(text ? `„${text}“ kopieren und die Stunde im Klassenbuch öffnen – dort ins Feld Unterrichtsinhalte klicken und Cmd+V` : 'Die Stunde im Klassenbuch öffnen')}">${Icons.raw('book')}${kurz ? '' : 'Klassenbuch'}</button>`;
  },

  /* Alle Stunden eines Tags auf einmal ins Klassenbuch: Inhalte eintragen und
     die Anwesenheit bestätigen. Das erledigt das Lesezeichen im Schulmanager-Tab
     (IpadBuchen.lesezeichenCode) – der Auftrag reist wie beim iPad-Buchen im
     Fensternamen: stklassenbuch|{"d":"2026-10-27","s":[{p,q,t,n}]}
     (q: „lessonId=…“ oder bei Sonderstunden „substitutionId=…“; p für ältere
     Lesezeichen, die q noch nicht kennen) */
  /* Alle Stunden des Tags, auch die noch kommenden – Inhalte gehen schon vorher,
     die Anwesenheit lässt der Schulmanager erst ab Stundenbeginn bestätigen */
  klassenbuchStunden(tag) {
    if (tag > this.tagSchluessel(new Date())) return [];
    // Ältere Stunden aus dem Stundenbuch ohne ID: die schlägt das Lesezeichen
    // im Schulmanager nach (Tag + Stunde, Feld h)
    return this.alleTermine().filter(t => (t.platz || (t.ausBuch && t.fach)) && !t.entfaellt && !t.aufsicht && !t.verschwunden && !t.vorschau &&
      this.tagSchluessel(t.beginn) === tag);
  },

  /* Zweite Hälfte einer Doppelstunde (gleiches Fach, gleiche Klasse, direkt
     davor) – der Schulmanager will den Inhalt nur in der ersten. Nur bei
     gleicher Art: Ist eine Hälfte geändert oder Sonderstunde (Vertretung), führt
     der Schulmanager beide getrennt, und die zweite braucht ihren eigenen Inhalt
     (27.11.: 4. Std. 5b geändert, 5. Std. 5b blieb leer und unbestätigt) */
  doppelFolge(t, stunden) {
    const nr = x => parseInt(this.STUNDEN[this.uhr(x.beginn)], 10);
    return !isNaN(nr(t)) && stunden.some(v => v !== t && v.fach === t.fach && v.art === t.art &&
      this.klassenText(v) === this.klassenText(t) && nr(v) === nr(t) - 1);
  },

  /* Eine Stunde im Auftrag; tagesStunden: alle Stunden ihres Tags (für Doppelstunden) */
  klassenbuchEintrag(t, tagesStunden) {
    const folge = this.doppelFolge(t, tagesStunden);
    return { d: this.tagSchluessel(t.beginn), p: t.platz, q: t.platz ? this.klassenbuchFrage(t) : '',
      h: parseInt(this.STUNDEN[this.uhr(t.beginn)], 10) || 0, t: folge ? '' : this.klassenbuchText(t).text,
      n: `${this.STUNDEN[this.uhr(t.beginn)] || this.uhr(t.beginn)} ${t.fach} ${this.klassenText(t)}${folge ? ' (Doppelstunde, Inhalt in der Stunde davor)' : ''}`.trim() };
  },

  klassenbuchTag(tag) {
    const stunden = this.klassenbuchStunden(tag).sort((a, b) => a.beginn - b.beginn);
    if (!stunden.length) return;
    const auftrag = { d: tag, s: stunden.map(t => this.klassenbuchEintrag(t, stunden)) };
    window.open(this.klassenbuchStart(stunden[0]), 'stklassenbuch|' + JSON.stringify(auftrag));
  },

  /* Die ganze Woche (Mo–Fr, bis heute) auf einmal: Auftrag „stklassenwoche|{w, s:[{d,p,q,t,n}]}“.
     Eigener Name, damit ein Lesezeichen von vor v470 ihn nicht als Tagesauftrag
     liest und alles unter einem Tag einträgt. Schon Eingetragenes überspringt
     das Lesezeichen (Inhalt steht, Anwesenheit bestätigt). */
  klassenbuchWocheStunden(montag) {
    const mo = new Date(montag + 'T12:00');
    return [0, 1, 2, 3, 4].flatMap(i => {
      const d = new Date(mo);
      d.setDate(d.getDate() + i);
      return this.klassenbuchStunden(this.tagSchluessel(d)).sort((a, b) => a.beginn - b.beginn);
    });
  },

  klassenbuchWoche(montag) {
    const stunden = this.klassenbuchWocheStunden(montag);
    if (!stunden.length) return;
    const tagVon = t => this.tagSchluessel(t.beginn);
    const auftrag = { w: montag, s: stunden.map(t => this.klassenbuchEintrag(t, stunden.filter(x => tagVon(x) === tagVon(t)))) };
    window.open(this.klassenbuchStart(stunden[0]), 'stklassenwoche|' + JSON.stringify(auftrag));
  },

  /* Erst kopieren (solange dieses Fenster den Fokus hat), dann öffnen – ein
     Tab „klassenbuch“, der beim nächsten Mal wiederverwendet wird */
  klassenbuchOeffnen(knopf) {
    const text = knopf.dataset.kopie;
    const oeffnen = () => window.open(knopf.dataset.klassenbuch, 'klassenbuch');
    if (!text) { oeffnen(); return; }
    const fertig = ok => {
      const alt = knopf.innerHTML;
      knopf.innerHTML = Icons.raw('check') + (ok ? 'kopiert' : 'Kopieren ging nicht');
      setTimeout(() => { knopf.innerHTML = alt; }, 2000);
      oeffnen();
    };
    navigator.clipboard.writeText(text).then(() => fertig(true), () => fertig(Band.kopierenAlt(text)));
  },

  klasseFinden(id) {
    return id === '-' ? this.ohneKlasse() : Classes.data.classes.find(c => c.id === id) || null;
  },

  klasseOeffnen(id) {
    const cls = Classes.data.classes.find(c => c.id === id);
    if (!cls) return;
    document.querySelector('.tab-btn[data-tab="klassen"]').click();
    if (Classes.yearFilter !== 'all' && cls.year && cls.year !== Classes.yearFilter) {
      Classes.yearFilter = cls.year;
    }
    Classes.selectClass(id);
  },

  /* ---------- Stundenbuch: Themen und Stand je Stunde ---------- */
  buchSchluessel(t) {
    return this.tagSchluessel(t.beginn) + ' ' + this.uhr(t.beginn);
  },

  themaAus(cls, id, w) {
    if (!id) return { topic: { id: null, name: w, eigen: true }, wort: w };
    const e = (cls.lessons || {})[id];
    const gefunden = Lessons.topicById(id, e || { t: w });
    const topic = gefunden || { id, name: w || id };
    // Aktuelles Schlagwort, solange das Thema bekannt ist – so wirken spätere
    // Änderungen (eigenes Schlagwort, Reihennummer) auch auf frühere Stunden
    const bekannt = gefunden && !gefunden.fehlt;
    return { topic, wort: bekannt ? Lessons.schlagwort(topic) : (w || Lessons.schlagwort(topic)) };
  },

  /* Welche Themen gehören zu dieser Stunde?
     - festgeschrieben im Stundenbuch: genau die
     - noch nicht vorbei: was gerade läuft; läuft nichts, als Vorschlag das
       nächste offene Thema der Klasse (oder nichts)
     - vorbei, aber noch nicht festgeschrieben: was an dem Tag lief (d1/d2) */
  themenDerStunde(cls, t, jetzt = new Date()) {
    if (!cls || t.entfaellt || typeof Lessons === 'undefined') return { themen: [], vorschlag: false };
    const key = this.buchSchluessel(t);
    const rec = (cls.stundenbuch || {})[key];
    if (rec && rec.th) return { themen: rec.th.map(x => this.themaAus(cls, x.id, x.w)), vorschlag: false, manuell: !!rec.m };
    // Sonderstunden bekommen kein Thema von selbst: Das laufende steht dort nur als
    // Vorschlag („fortführen“) und zählt nicht mit, bis man es übernimmt
    if (this.sonderStunde(cls, t)) {
      const k = t.ende > jetzt && this.kette(cls)[key];
      return k && k.themen.length ? { themen: k.themen, vorschlag: true, sonder: true } : { themen: [], vorschlag: false };
    }
    if (t.ende > jetzt) {
      const k = this.kette(cls)[key];
      return k ? { themen: k.themen, vorschlag: k.art !== 'laeuft' } : { themen: [], vorschlag: false };
    }
    const tag = this.tagSchluessel(t.beginn);
    const ids = Object.entries(Lessons.lessonsOf(cls)).filter(([id, e]) => e && e.d1 && e.d1 <= tag &&
      (e.s === 'progress' || e.s === 'done') && this.giltIn(cls, id, key)).map(([id]) => id);
    return { themen: this.einThema(cls, ids).map(id => this.themaAus(cls, id)), vorschlag: false };
  },

  /* Sonderstunde (statt einer anderen Klasse o. Ä.): Sie führt das Thema der
     Klasse nicht von selbst fort und zählt nicht in die Reihe – das laufende
     Thema steht dort als Vorschlag mit „fortführen“. Was man dort von Hand
     einträgt – fortgeführtes Thema, eines aus dem Katalog oder eigener Text –,
     gilt nur dort; die regulären Stunden machen mit ihrem Thema weiter. */
  sonderStunde(cls, t) {
    return !!t.sonder || !!((cls.stundenbuch || {})[this.buchSchluessel(t)] || {}).so;
  },

  /* Zwischenspeicher für einen Zeichendurchgang – Termine, Stunden je Klasse
     und die Themenkette werden sonst für jede Zelle neu berechnet */
  cache() {
    if (!this._cache) this._cache = { kette: {}, stunden: {}, nummern: {} };
    return this._cache;
  },

  /* Die wievielte Stunde zu einem Thema ist das in dieser Klasse? „Rhythmus
     Praxis I“ beim ersten Mal, „II“ beim zweiten … – so sieht man gleich, ob
     ein Thema neu anfängt oder weiterläuft. Gezählt werden alle Stunden der
     Klasse im Stundenbuch, im Abo und in der Vorschau; Entfall zählt nicht. */
  nummern(cls) {
    const c = this.cache();
    if (cls.ohne) return {};
    if (c.nummern[cls.id]) return c.nummern[cls.id];
    const zaehler = {}, erg = {};
    for (const t of this.klassenStunden(cls)) {
      const key = this.buchSchluessel(t);
      erg[key] = {};
      const roh = this.themenDerStunde(cls, t);
      if (roh.sonder) continue;                         // bloßer Vorschlag in einer Sonderstunde
      for (const { topic } of roh.themen) {
        if (!topic.id) continue;
        zaehler[topic.id] = (zaehler[topic.id] || 0) + 1;
        erg[key][topic.id] = zaehler[topic.id];
      }
    }
    return (c.nummern[cls.id] = erg);
  },

  roemisch(n) {
    const teile = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let text = '';
    for (const [wert, zeichen] of teile) while (n >= wert) { text += zeichen; n -= wert; }
    return text;
  },

  /* Themen einer Stunde mit Folgenummer im Schlagwort */
  nummeriert(cls, key, themen) {
    const nr = this.nummern(cls)[key] || {};
    return themen.map(x => x.topic.id && nr[x.topic.id] ? { ...x, wort: x.wort + ' ' + this.roemisch(nr[x.topic.id]) } : x);
  },

  klassenStunden(cls) {
    const c = this.cache();
    if (!c.stunden[cls.id]) {
      c.stunden[cls.id] = this.alleTermine().filter(t => !t.entfaellt && !t.aufsicht && this.buchKlasse(t) === cls);
    }
    return c.stunden[cls.id];
  },

  /* Themen der kommenden Stunden einer Klasse, der Reihe nach:
     - von Hand gesetzt: genau das; ein gewähltes Thema wird danach fortgeführt
     - sonst Fortführung der vorigen Stunde (ihr Thema, solange es nicht fertig ist),
       sonst das laufende Thema, sonst das nächste offene als Vorschlag.
     Entfallene Stunden zählen nicht – das Thema rückt in die nächste. */
  /* Gilt ein Thema der Klasse in der Stunde „2026-10-28 10:45“? Läuft es ab einer
     bestimmten Stunde bzw. ist es ab einer Stunde fertig (im Fenster gesetzt),
     stehen genaue Stunden in ab/bis – sonst zählen die Tage d1/d2 aus dem Reiter
     Stunden. Fertig heißt: bis einschließlich dieser Stunde, danach nicht mehr. */
  giltIn(cls, id, key) {
    const e = Lessons.lessonsOf(cls)[id];
    if (!e) return true;
    const tag = key.split(' ')[0];
    if (e.s === 'done') return e.bis ? key <= e.bis : !!e.d2 && e.d2 >= tag;
    if (e.s === 'progress') {
      const ab = e.ab && (!e.d1 || e.ab.slice(0, 10) >= e.d1) ? e.ab : null;
      return ab ? key >= ab : !e.d1 || e.d1 <= tag;
    }
    return true;
  },

  /* Automatisch bekommt eine Stunde nur ein Thema. Laufen in der Klasse mehrere
     zugleich, gilt das früher begonnene – es wird erst zu Ende geführt, das
     andere kommt danach. Mehrere Themen in einer Stunde nur von Hand. */
  einThema(cls, ids) {
    if (ids.length < 2) return ids;
    const L = Lessons.lessonsOf(cls);
    const beginn = id => { const e = L[id] || {}; return e.ab || e.d1 || '9999'; };
    return [ids.reduce((a, b) => beginn(b) < beginn(a) ? b : a)];
  },

  kette(cls) {
    const c = this.cache();
    if (cls.ohne) return {};
    if (c.kette[cls.id]) return c.kette[cls.id];
    const jetzt = new Date();
    const stunden = this.klassenStunden(cls);
    const stand = id => Lessons.stateOf(cls, id);
    // Was läuft ohne weitere Angabe: laufende Themen – auch schon beendete, deren
    // Zeitraum (ab … bis) diese Stunde einschließt –, sonst das nächste offene als Vorschlag
    const ersatz = key => {
      const laufend = Object.entries(Lessons.lessonsOf(cls))
        .filter(([id, e]) => e && (e.s === 'progress' || (e.s === 'done' && e.ab && e.bis && e.ab <= key)) &&
          this.giltIn(cls, id, key)).map(([id]) => id);
      if (laufend.length) return { ids: this.einThema(cls, laufend), art: 'laeuft' };
      const offen = Lessons.assignedTopics(cls).find(tp => stand(tp.id) === 'open');
      return { ids: offen ? [offen.id] : [], art: 'vorschlag' };
    };
    // Fortführung: die letzte vergangene Stunde mit einem Thema der Klasse
    let carry = [], art = 'weiter';
    for (const t of stunden.filter(x => x.ende <= jetzt).reverse()) {
      if (this.sonderStunde(cls, t)) continue;
      const ids = this.themenDerStunde(cls, t, jetzt).themen.map(x => x.topic.id)
        .filter(id => id && Lessons.lessonsOf(cls)[id]);        // aus der Klasse genommen: nicht fortführen
      if (ids.length) { carry = ids; break; }
    }
    const erg = {};
    for (const t of stunden) {
      if (t.ende <= jetzt) continue;
      const key = this.buchSchluessel(t);
      const rec = (cls.stundenbuch || {})[key];
      // Sonderstunde: nur als Vorschlag, was gerade liefe – die Kette ändert sie nicht
      if (this.sonderStunde(cls, t)) {
        if (!(rec && rec.th)) {
          const gilt = this.einThema(cls, carry.filter(id => this.giltIn(cls, id, key)));
          erg[key] = { themen: gilt.map(id => this.themaAus(cls, id)), art: 'sonder' };
        }
        continue;
      }
      if (rec && rec.m && rec.th) {
        const ids = rec.th.map(x => x.id).filter(id => id && Lessons.lessonsOf(cls)[id]);
        if (ids.length) { carry = ids; art = 'weiter'; }
        continue;
      }
      // Fortgeführt wird, was in dieser Stunde noch gilt – ein Thema, das vorher
      // fertig wurde oder erst später beginnt, nicht
      let gilt = this.einThema(cls, carry.filter(id => this.giltIn(cls, id, key)));
      let artHier = art;
      if (!gilt.length) {
        const e = ersatz(key);
        gilt = e.ids;
        artHier = e.art;
        if (gilt.length) { carry = gilt; art = e.art; }
      }
      if (artHier === 'weiter' && gilt.every(id => stand(id) !== 'open')) artHier = 'laeuft';
      erg[key] = { themen: gilt.map(id => this.themaAus(cls, id)), art: artHier };
    }
    return (c.kette[cls.id] = erg);
  },

  /* Vorschlag annehmen: die Themen auf „Läuft“, wie im Reiter Stunden. Liegt
     die Stunde in der Zukunft, beginnt das Thema erst an ihrem Tag – sonst
     bekämen heute schon vorbeigegangene Stunden es nachträglich. */
  uebernehmen(klasseId, key, ids) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne) return;
    this.merken('Vorschlag übernommen');
    const tag = key.split(' ')[0];
    for (const id of ids.split(',')) {
      if (Lessons.stateOf(cls, id) === 'progress') continue;
      Lessons.setState(cls, id, 'progress');
      const e = Lessons.lessonsOf(cls)[id];
      if (e && tag > e.d1) e.d1 = tag;
      if (e) { e.ab = key; delete e.bis; }
    }
    // Wird die Stunde damit zur Folgestunde, gilt sie gleich als bestätigt
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    (buch[key] || (buch[key] = {})).b = ids;
    Classes.persist();
    this.render();
  },

  /* Folgestunde bestätigen: Das Thema läuft hier wirklich weiter */
  bestaetigen(klasseId, key, ids) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne) return;
    this.merken('Folgestunde bestätigt');
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    (buch[key] || (buch[key] = {})).b = ids;
    Classes.persist();
    this.render();
  },

  /* Folgestunde rausnehmen (✕): Das bisherige Thema ist mit der Stunde davor
     fertig. Hier steht danach als Vorschlag das nächste offene Thema der Klasse
     (Reihenfolge wie im Reiter Stunden). Gibt es keine Stunde davor, bekommt
     die Stunde wie früher kein Thema und das Thema rückt weiter. */
  rausnehmen(klasseId, key) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne) return;
    this._cache = null;
    const t = this.klassenStunden(cls).find(x => this.buchSchluessel(x) === key);
    const ids = t ? this.themenDerStunde(cls, t).themen.map(x => x.topic.id).filter(Boolean) : [];
    const davor = this.klassenStunden(cls).map(x => this.buchSchluessel(x)).filter(k => k < key).pop();
    this.merken('Thema beendet');
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    if (!davor || !ids.length) {
      const rec = buch[key] || (buch[key] = {});
      rec.th = [];
      rec.m = 1;
      delete rec.z;
      delete rec.b;
    } else {
      this.themaEndet(cls, ids, davor);
      if (buch[key]) { delete buch[key].b; if (!Object.keys(buch[key]).length) delete buch[key]; }
    }
    this._cache = null;
    Classes.persist();
    this.render();
  },

  /* Themen sind mit der Stunde „davor“ (Schlüssel) fertig */
  themaEndet(cls, ids, davor) {
    for (const id of ids) {
      const e = Lessons.lessonsOf(cls)[id];
      if (!e) continue;
      Lessons.setState(cls, id, 'done');
      e.d2 = davor.split(' ')[0];
      e.bis = davor;
    }
  },

  /* „Fertig“ aus dem Reiter Stunden: Das Thema ist mit der letzten Stunde der
     Klasse fertig, die schon begonnen hat (Sonderstunden zählen nicht). Kommende
     Stunden bekommen damit das nächste offene Thema nur als Vorschlag – mit
     „übernehmen“ im Planer wird es fest. Ohne Stundenplan: fertig ab heute. */
  themaFertig(cls, id) {
    const e = cls && Lessons.lessonsOf(cls)[id];
    if (!e) return;
    this._cache = null;
    const jetzt = new Date();
    const gehalten = this.termine && this.termine.length
      ? this.klassenStunden(cls).filter(t => t.beginn <= jetzt && !this.sonderStunde(cls, t)).map(t => this.buchSchluessel(t))
      : [];
    const davor = gehalten.pop();
    this.merken('Thema fertig');
    if (davor) {
      this.themaEndet(cls, [id], davor);
      // Bestätigungen kommender Stunden mit diesem Thema gelten nicht mehr
      for (const [key, rec] of Object.entries(cls.stundenbuch || {})) {
        if (key > davor && rec && rec.b && String(rec.b).split(',').includes(id)) {
          delete rec.b;
          if (!Object.keys(rec).length) delete cls.stundenbuch[key];
        }
      }
    } else {
      Lessons.setState(cls, id, 'done');
    }
    this._cache = null;
    Classes.persist();
    this.render();
  },

  /* Folgestunde: statt weiterzuführen gleich mit dem nächsten Thema beginnen –
     das bisherige ist mit der Stunde davor fertig, die Stunde gilt als bestätigt */
  wechseln(klasseId, key, id) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne || !Lessons.lessonsOf(cls)[id]) return;
    this.merken('Nächstes Thema begonnen');
    this.themaBeginnt(cls, id, key);
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    (buch[key] || (buch[key] = {})).b = id;
    this._cache = null;
    Classes.persist();
    this.render();
  },

  /* Muss diese Stunde noch geplant werden? Für die Knöpfe ✓/✕ und den Schalter
     „Planen“. Folgestunde: das Thema läuft automatisch aus der Stunde davor
     weiter („Rhythmus II“). Sie gilt erst als geplant, wenn sie bestätigt ist –
     und nur mit den Themen von damals; ändert sich die Kette, ist sie wieder offen.
     Offen sind außerdem Stunden ohne Thema und bloße Vorschläge. Vergangene
     Stunden und Stunden ohne Klasse im School-Tool zählen nicht. */
  planung(cls, t) {
    if (!cls || t.entfaellt || t.aufsicht || t.ende <= new Date()) return null;
    if (this.sportKlasse(cls)) return null;        // Sport wird hier nicht geplant
    const key = this.buchSchluessel(t);
    const rec = (cls.stundenbuch || {})[key] || {};
    // Klasse, die man sonst nicht hat (Vertretung): eigene Markierung, geplant ist
    // sie, sobald dort ein Thema, eigener Text oder eine Notiz steht
    if (cls.ohne) return { fremd: true, folge: false, bestaetigt: false, ids: [], offen: !(rec.th && rec.th.length) && !rec.s && !rec.g };
    const roh = this.themenDerStunde(cls, t);
    const ids = roh.themen.map(x => x.topic.id).filter(Boolean);
    const nr = this.nummern(cls)[key] || {};
    const folge = !rec.m && !rec.th && !roh.vorschlag && ids.some(id => nr[id] > 1);
    const bestaetigt = folge && rec.b === ids.join(',');
    return { folge, bestaetigt, ids, offen: (!roh.themen.length && !rec.g) || roh.vorschlag || (folge && !bestaetigt) };
  },

  /* Sonderstunde: das laufende Thema hier doch fortführen – von Hand gesetzt,
     zählt damit in die Reihe */
  fortfuehren(klasseId, key, ids) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne) return;
    this.merken('Thema in der Sonderstunde fortgeführt');
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    const rec = buch[key] || (buch[key] = {});
    rec.th = ids.split(',').map(id => ({ id, w: this.themaAus(cls, id).wort }));
    rec.m = 1;
    delete rec.g;
    this._cache = null;
    Classes.persist();
    this.render();
  },

  /* Stunde ohne Thema als geplant abhaken: Hier läuft bewusst etwas anderes
     (steht in der Notiz). Wird zu „kein Thema“, ein laufendes Thema rückt weiter. */
  ohneThemaGeplant(klasseId, key) {
    const cls = this.klasseFinden(klasseId);
    if (!cls || cls.ohne) return;
    this.merken('Ohne Thema geplant');
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    const rec = buch[key] || (buch[key] = {});
    rec.th = [];
    rec.m = 1;
    rec.g = 1;
    delete rec.z;
    delete rec.b;
    Classes.persist();
    this.render();
  },

  /* Von Hand Geplantes einer entfallenen Stunde auf die nächste Stunde der
     Klasse legen, die noch nichts Eigenes hat */
  verschieben(klasseId, key) {
    const cls = this.klasseFinden(klasseId);
    const buch = cls && cls.stundenbuch;
    const rec = buch && buch[key];
    if (!rec) return;
    this._cache = null;
    const ziel = this.klassenStunden(cls).find(t => {
      const k = this.buchSchluessel(t);
      const r = buch[k];
      if (cls.ohne && rec.k && this.klassenText(t) !== rec.k) return false;
      return k > key && t.ende > new Date() && !(r && (r.m || r.s || r.i));
    });
    if (!ziel) { alert('Keine freie Stunde dieser Klasse mehr im Plan.'); return; }
    this.merken('Verschieben auf die nächste Stunde');
    const k = this.buchSchluessel(ziel);
    const neu = buch[k] || (buch[k] = {});
    for (const feld of ['th', 'm', 'g', 's', 'i', 'bi']) if (rec[feld] !== undefined) { neu[feld] = rec[feld]; delete rec[feld]; }
    if (!Object.keys(rec).length) delete buch[key];
    Classes.persist();
    this.render();
  },

  /* ---------- Regelwoche und Vorschau ---------- */
  vorlageMerken() {
    if (!this.termine.length || !Classes.data) return;
    const letzter = this.termine[this.termine.length - 1].beginn;
    const grenze = this.tagSchluessel(new Date(letzter.getTime() - 7 * 864e5));
    const plaetze = {};
    for (const t of this.termine) {
      if (!t.platz || t.sonder) continue;
      const p = plaetze[t.platz] || (plaetze[t.platz] = {});
      Object.assign(p, { wt: t.beginn.getDay(), z: this.uhr(t.beginn), e: this.uhr(t.ende), f: t.fach,
        k: t.klassen.join(','), a: t.aufsicht ? 1 : 0, o: t.ort || '', zuletzt: this.tagSchluessel(t.beginn) });
      if (!t.entfaellt && t.raum) p.r = t.halle ? t.raumAbo : t.raum;
    }
    /* Plätze, die in der letzten Abo-Woche nicht mehr vorkommen, sind aus dem Plan –
       außer der Tag war frei: Am Buß- und Bettag fehlen alle Mittwochsstunden, deshalb
       fielen sonst sämtliche Mittwoche aus der Vorschau. Gezählt wird also nur, ob der
       Platz an einem Schultag seines Wochentags nach dem letzten Vorkommen fehlte. */
    const letzterTag = this.tagSchluessel(letzter);
    const fehlte = zuletzt => {
      const d = new Date(zuletzt + 'T12:00');
      for (d.setDate(d.getDate() + 7); this.tagSchluessel(d) <= letzterTag; d.setDate(d.getDate() + 7)) {
        if (!this.istFrei(this.tagSchluessel(d))) return true;
      }
      return false;
    };
    for (const [id, p] of Object.entries(plaetze)) {
      if (p.zuletzt < grenze && fehlte(p.zuletzt)) { delete plaetze[id]; continue; }
      delete p.zuletzt;
      if (!p.a) delete p.a;
      if (!p.o) delete p.o;
    }
    if (JSON.stringify(Classes.data.planVorlage || {}) !== JSON.stringify(plaetze)) {
      Classes.data.planVorlage = plaetze;
      Classes.persist();
    }
  },

  /* Die Regelwoche ab dem Tag nach dem Abo bis Schuljahresende */
  vorschauTermine() {
    const plaetze = (Classes.data && Classes.data.planVorlage) || {};
    if (!this.termine.length || !Object.keys(plaetze).length) return [];
    const frei = Classes.data.planFrei || {};
    const d = new Date(this.termine[this.termine.length - 1].beginn);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + 1);
    const ende = new Date(parseInt(Classes.currentSchoolYear(), 10) + 1, 6, 31);
    const liste = [];
    for (; d <= ende; d.setDate(d.getDate() + 1)) {
      const wt = d.getDay();
      const tag = this.tagSchluessel(d);
      if (wt === 0 || wt === 6 || this.istFrei(tag)) continue;
      for (const [platz, p] of Object.entries(plaetze)) {
        if (p.wt !== wt) continue;
        liste.push(this.halleSetzen({
          uid: '', art: p.a ? 'supervision' : 'regularLesson', platz,
          beginn: new Date(tag + 'T' + p.z), ende: new Date(tag + 'T' + p.e),
          titel: p.a ? 'Aufsicht: ' + (p.o || '') : '', fach: p.f, klassen: p.k ? p.k.split(',') : [],
          raum: p.r || '', entfaellt: false, aufsicht: !!p.a, sonder: false, ort: p.o || '', vorschau: true,
        }));
      }
    }
    return liste.sort((a, b) => a.beginn - b.beginn);
  },

  /* Unterrichtsfreie Tage in Bayern (km.bayern.de, Ferienordnung bis 2029/30):
     Ferien als [erster, letzter Tag, Name], dazu Feiertage an Schultagen. Nur für
     die Vorschau nötig – das Abo kennt keine Ferien. Für ein neues Schuljahr hier
     ergänzen. Von Hand lässt sich jeder Tag umstellen (planFrei: 1 frei, 0 Unterricht). */
  FERIEN: [
    ['2026-11-02', '2026-11-06', 'Herbstferien'],
    ['2026-11-18', '2026-11-18', 'Buß- und Bettag'],
    ['2026-12-24', '2027-01-08', 'Weihnachtsferien'],
    ['2027-02-08', '2027-02-12', 'Frühjahrsferien'],
    ['2027-03-22', '2027-04-02', 'Osterferien'],
    ['2027-05-06', '2027-05-06', 'Christi Himmelfahrt'],
    ['2027-05-17', '2027-05-17', 'Pfingstmontag'],
    ['2027-05-18', '2027-05-28', 'Pfingstferien'],
    ['2027-08-02', '2027-09-13', 'Sommerferien'],
  ],

  ferienName(tag) {
    const f = this.FERIEN.find(([von, bis]) => tag >= von && tag <= bis);
    return f ? f[2] : '';
  },

  istFrei(tag) {
    const hand = (Classes.data.planFrei || {})[tag];
    return hand === 1 || (hand !== 0 && !!this.ferienName(tag));
  },

  /* Klassenleiterstunde 11:10–11:40, dafür Kurzstunden. Im Abo steht davon nichts.
     Im Schuljahr 2026/27 gilt die Liste der Schule (KL_TERMINE, Stand 13.11.2026) –
     nicht der Zwei-Wochen-Rhythmus, die Abstände sind unregelmäßig. Dazu, was an
     dem Tag ansteht (Zwischenbericht, Zeugnis). Einzelne Freitage von Hand an/aus:
     planKL.liste { tag: 1|0 }. Außerhalb der Liste wie früher: Rhythmus ab einem
     Start-Freitag, Ausnahmen in planKL.tage. Für ein neues Schuljahr hier ergänzen. */
  KURZ: { '08:00': '08:00–08:40', '08:45': '08:40–09:20', '09:30': '09:20–10:00',
    '10:45': '10:30–11:10', '11:30': '11:40–12:20', '12:15': '12:20–13:00' },

  KL_TERMINE: {
    '2026-09-18': '', '2026-09-25': 'Wandertag',
    '2026-10-02': '', '2026-10-16': '', '2026-10-30': '',
    '2026-11-20': '',
    '2026-12-04': '1. Zwischenbericht', '2026-12-18': '',
    '2027-01-22': '',
    '2027-02-05': '', '2027-02-19': '2. Zwischenbericht / Zwischenzeugnis',
    '2027-03-05': '', '2027-03-19': '',
    '2027-04-09': '', '2027-04-23': '',
    '2027-05-07': '3. Zwischenbericht',
    '2027-06-04': '', '2027-06-18': '',
    '2027-07-02': '', '2027-07-16': '',
  },
  KL_LISTE_VON: '2026-09-14', KL_LISTE_BIS: '2027-08-01',

  klInListe(tag) { return tag >= this.KL_LISTE_VON && tag <= this.KL_LISTE_BIS; },

  // Was laut Liste an diesem KL-Freitag ansteht (leer, wenn nichts)
  klAnlass(tag) { return this.KL_TERMINE[tag] || ''; },

  istKL(tag) {
    if (new Date(tag + 'T12:00').getDay() !== 5) return false;
    const kl = Classes.data.planKL || {};
    if (this.klInListe(tag)) {
      const hand = (kl.liste || {})[tag];
      return hand !== undefined ? hand === 1 : tag in this.KL_TERMINE;
    }
    const hand = (kl.tage || {})[tag];
    if (hand !== undefined) return hand === 1;
    if (!kl.start || tag < kl.start || this.istFrei(tag)) return false;
    const wochen = Math.round((new Date(tag + 'T12:00') - new Date(kl.start + 'T12:00')) / (7 * 864e5));
    return wochen % 2 === 0;
  },

  klUmschalten(tag) {
    const kl = Classes.data.planKL || {};
    const war = this.istKL(tag);
    if (this.klInListe(tag)) {
      // Liste der Schule: nur die Abweichung merken
      this.merken('KL-Stunde');
      const liste = kl.liste || (kl.liste = {});
      if ((tag in this.KL_TERMINE) === !war) delete liste[tag]; else liste[tag] = war ? 0 : 1;
      Classes.data.planKL = kl;
    } else if (!war && !kl.start) {
      // Erster KL-Freitag: gleich den Rhythmus festlegen
      if (!confirm('Ab diesem Freitag alle zwei Wochen eine Klassenleiterstunde?\n\n' +
        'OK: alle zwei Wochen ab hier (einzelne Freitage lassen sich danach ändern).\n' +
        'Abbrechen: nur an diesem Freitag.')) {
        this.merken('KL-Stunde');
        Classes.data.planKL = Object.assign(kl, { tage: Object.assign(kl.tage || {}, { [tag]: 1 }) });
      } else {
        this.merken('KL-Rhythmus');
        Classes.data.planKL = Object.assign(kl, { start: tag, tage: {} });
      }
    } else {
      this.merken('KL-Stunde');
      const tage = kl.tage || (kl.tage = {});
      delete tage[tag];
      Classes.data.planKL = kl;
      if (this.istKL(tag) === war) tage[tag] = war ? 0 : 1;   // der Rhythmus allein passt nicht
    }
    Classes.persist();
    this.render();
  },

  /* Übersicht aller KL-Stunden des Schuljahrs – öffnet sich über „KL“ im Wochenkopf.
     Vergangene ausgegraut, die nächste hervorgehoben; von Hand geänderte Freitage zählen mit. */
  klUebersicht() {
    const heute = this.tagSchluessel(new Date());
    const tage = [];
    for (const d = new Date(this.KL_LISTE_VON + 'T12:00'); this.tagSchluessel(d) <= this.KL_LISTE_BIS; d.setDate(d.getDate() + 1)) {
      const tag = this.tagSchluessel(d);
      if (this.istKL(tag)) tage.push(tag);
    }
    const naechste = tage.find(t => t >= heute);
    const monate = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    let monat = '';
    const zeilen = tage.map(tag => {
      const d = new Date(tag + 'T12:00');
      const m = monate[d.getMonth()] + ' ' + d.getFullYear();
      const kopf = m !== monat ? (monat = m, `<li class="kl-ueb-monat">${m}</li>`) : '';
      const art = tag < heute ? ' vorbei' : tag === naechste ? ' naechste' : '';
      const hand = !(tag in this.KL_TERMINE) ? ' <span class="kl-ueb-hand" title="Von Hand dazugenommen">von Hand</span>' : '';
      return `${kopf}<li class="kl-ueb-tag${art}"><button type="button" data-kltag="${tag}" title="Diesen Tag im Plan zeigen">
        <span class="kl-ueb-datum">${this.tagName(d)}</span>
        <span class="kl-ueb-anlass">${this.esc(this.klAnlass(tag))}${hand}${tag === naechste ? ' <span class="kl-ueb-marke">als Nächstes</span>' : ''}</span></button></li>`;
    }).join('');
    const weg = Object.keys(this.KL_TERMINE).filter(t => !this.istKL(t));
    let dlg = document.getElementById('kl-uebersicht');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'kl-uebersicht';
      dlg.className = 'kl-uebersicht';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => {
        if (e.target === dlg || e.target.closest('.kl-ueb-zu')) return dlg.close();
        const t = e.target.closest('[data-kltag]');
        if (t) { dlg.close(); this.ansicht('heute', t.dataset.kltag); }
      });
    }
    dlg.innerHTML = `<div class="kl-ueb-kopf"><h2>Klassenleiterstunden</h2>
        <button type="button" class="small kl-ueb-zu" title="Schließen (Esc)">${Icons.raw('x')}</button></div>
      <p class="hint">Freitags 11:10–11:40, an diesen Tagen Kurzstunden · ${tage.length} Termine${tage.filter(t => t >= heute).length ? `, davon noch ${tage.filter(t => t >= heute).length}` : ''}</p>
      <ul class="kl-ueb-liste">${zeilen}</ul>
      ${weg.length ? `<p class="hint">Von Hand gestrichen: ${weg.map(t => this.tagName(new Date(t + 'T12:00'))).join(', ')}</p>` : ''}`;
    dlg.showModal();
    const n = dlg.querySelector('.naechste');
    if (n) n.scrollIntoView({ block: 'center' });
  },

  /* Tagesnotiz: ein Eintrag für den ganzen Tag (Bühnenaufbau, Schulfest …) –
     steht in der Tagesansicht oben und im Wochenraster unter dem Tag.
     Classes.data.planTag: { '2026-11-30': 'Bühnenaufbau' } */
  tagNotiz(tag) { return ((Classes.data && Classes.data.planTag) || {})[tag] || ''; },

  tagNotizBearbeiten(tag) {
    const alt = this.tagNotiz(tag);
    const neu = prompt(`Eintrag für ${this.tagName(new Date(tag + 'T12:00'))} (z. B. Bühnenaufbau, Schulfest)\nLeer lassen zum Löschen:`, alt);
    if (neu === null || neu.trim() === alt) return;
    this.merken('Tagesnotiz');
    const d = Classes.data;
    if (!d.planTag) d.planTag = {};
    if (neu.trim()) d.planTag[tag] = neu.trim().slice(0, 200);
    else delete d.planTag[tag];
    Classes.persist();
    this.render();
  },

  freiUmschalten(tage) {
    this.merken('Freie Tage');
    const frei = Classes.data.planFrei || (Classes.data.planFrei = {});
    const alleFrei = tage.every(t => this.istFrei(t));
    for (const t of tage) {
      // Zurück zum Normalfall, wenn er passt – sonst ausdrücklich frei bzw. Unterricht
      const soll = !alleFrei;
      if (soll === !!this.ferienName(t)) delete frei[t]; else frei[t] = soll ? 1 : 0;
    }
    Classes.persist();
    this.render();
  },

  letzterAboTag() {
    return this.termine.length ? this.tagSchluessel(this.termine[this.termine.length - 1].beginn) : '';
  },

  /* Vergangene Stunden ins Stundenbuch schreiben. Läuft nach jedem Holen und
     Zeichnen; was sich nicht geändert hat, wird nicht gespeichert. Gibt es zur
     selben Zeit Entfall und Ersatzstunde derselben Klasse, zählt die Ersatzstunde. */
  /* Gehört eine Stunde inzwischen zu einer anderen Klasse (z. B. Sport, seit
     „5bd Sp“ eigens erkannt wird, lag vorher bei der Musikklasse 5b), zieht ihr
     Eintrag dorthin um – sonst stünde er als „nicht mehr im Plan“ bei der alten.
     Erkannt an Fach und Klassen, die beim Eintrag mitgeschrieben wurden. */
  buchUmziehen() {
    let geaendert = false;
    const buecher = [...Classes.data.classes, this.ohneKlasse()];
    const belegt = new Set();
    for (const t of this.termine) {
      if (t.aufsicht) continue;
      const c = this.buchKlasse(t);
      if (c) belegt.add(c.id + '|' + this.buchSchluessel(t));
    }
    for (const t of this.termine) {
      if (t.aufsicht || !t.fach) continue;
      const ziel = this.buchKlasse(t);
      if (!ziel) continue;
      const key = this.buchSchluessel(t), k = this.klassenText(t);
      for (const c of buecher) {
        if (c === ziel || belegt.has(c.id + '|' + key)) continue;
        const rec = (c.stundenbuch || {})[key];
        if (!rec || rec.f !== t.fach || (rec.k && rec.k !== k)) continue;
        const mit = { ...rec };
        // Von selbst eingetragene Themen stammen aus der alten Klasse – weg damit; von Hand Geplantes bleibt
        if (!mit.m) { delete mit.th; delete mit.z; }
        delete mit.b;
        const buch = ziel.stundenbuch || (ziel.stundenbuch = {});
        buch[key] = { ...mit, ...(buch[key] || {}) };
        delete c.stundenbuch[key];
        geaendert = true;
      }
    }
    return geaendert;
  },

  buchFuehren(heuteMit) {
    if (!Classes.data || typeof Lessons === 'undefined') return;
    const jetzt = new Date(), heute = this.tagSchluessel(jetzt);
    let geaendert = this.buchUmziehen();
    const jeStunde = new Map();
    for (const t of this.termine) {
      if (t.aufsicht || t.ende > jetzt) continue;
      const cls = this.buchKlasse(t);
      if (!cls) continue;
      const id = cls.id + '|' + this.buchSchluessel(t);
      const vorher = jeStunde.get(id);
      if (!vorher || (vorher.t.entfaellt && !t.entfaellt)) jeStunde.set(id, { t, cls });
    }
    for (const { t, cls } of jeStunde.values()) {
      const buch = cls.stundenbuch || (cls.stundenbuch = {});
      const key = this.buchSchluessel(t);
      const rec = buch[key] || (buch[key] = {});
      // p/ch: Stunden-ID und „geändert“ fürs Klassenbuch – das Abo reicht nur
      // rund zwei Wochen zurück, danach kennt sie nur noch das Stundenbuch (seit v475)
      const soll = { e: this.uhr(t.ende), f: t.fach, k: this.klassenText(t), r: t.raum, x: t.entfaellt ? 1 : 0, so: t.sonder ? 1 : 0,
        p: t.platz || rec.p, ch: t.art === 'changedLesson' ? 1 : (t.platz ? 0 : rec.ch) };
      for (const [feld, wert] of Object.entries(soll)) {
        if (wert && rec[feld] !== wert) { rec[feld] = wert; geaendert = true; }
        if (!wert && rec[feld] !== undefined) { delete rec[feld]; geaendert = true; }
      }
      // Festgeschrieben wird am Tag danach – oder gleich, wenn ein Thema aus der Klasse genommen wird
      if (!t.entfaellt && !rec.th && (this.tagSchluessel(t.beginn) < heute || heuteMit)) {
        rec.th = this.themenDerStunde(cls, t, jetzt).themen.map(x => ({ id: x.topic.id, w: x.wort }));
        delete rec.b;                              // festgeschrieben – bestätigt braucht es nicht mehr
        geaendert = true;
      }
    }
    // Stand aus der früheren Fassung (je Thema statt je Stunde): zur letzten
    // begonnenen Stunde der Klasse legen, dort wurde er eingetragen
    for (const cls of Classes.data.classes) {
      for (const e of Object.values(cls.lessons || {})) {
        if (!e || !e.stand) continue;
        const letzte = this.termine.filter(t => !t.entfaellt && !t.aufsicht && t.beginn <= jetzt &&
          this.klasseZu(t) === cls).pop();
        if (!letzte) continue;
        const buch = cls.stundenbuch || (cls.stundenbuch = {});
        const rec = buch[this.buchSchluessel(letzte)] || (buch[this.buchSchluessel(letzte)] = {});
        if (!rec.s) rec.s = e.stand;
        delete e.stand;
        geaendert = true;
      }
    }
    if (geaendert) Classes.persist();
  },

  /* Der zuletzt notierte Stand vor dieser Stunde – als Hinweis, wo es
     weitergeht. Nur wenn jene Stunde dasselbe Thema hatte; nach einem
     Themenwechsel führte der alte Stand in die Irre. */
  letzterStand(cls, key, themen) {
    const ids = new Set(themen.map(x => x.topic.id).filter(Boolean));
    if (!ids.size) return '';
    const frueher = Object.entries(cls.stundenbuch || {})
      .filter(([k, r]) => k < key && r.s && r.e).sort((a, b) => (a[0] < b[0] ? 1 : -1));
    if (!frueher.length) return '';
    const [k, r] = frueher[0];
    const [tag, zeit] = k.split(' ');
    const t = { beginn: new Date(tag + 'T' + zeit), ende: new Date(tag + 'T' + r.e), entfaellt: !!r.x };
    const damals = this.themenDerStunde(cls, t).themen;
    return damals.some(x => ids.has(x.topic.id)) ? r.s : '';
  },

  standAendern(klasseId, key) {
    const cls = this.klasseFinden(klasseId);
    if (!cls) return;
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    const rec = buch[key] || {};
    const [tag, zeit] = key.split(' ');
    const datum = new Date(tag + 'T' + zeit);
    const [tag0, zeit0] = key.split(' ');
    const zuletzt = this.letzterStand(cls, key, this.themenDerStunde(cls,
      { beginn: new Date(tag0 + 'T' + zeit0), ende: new Date(tag0 + 'T' + (rec.e || zeit0)) }).themen);
    const neu = prompt(`Stand in ${cls.name}, ${this.tagName(datum)} ${zeit}\n` +
      '(z. B. „bis Folie 15, AB S. 2 offen“)' + (zuletzt ? `\n\nZuletzt: ${zuletzt}` : ''), rec.s || '');
    if (neu === null) return;
    const text = neu.trim().slice(0, 200);
    if (text) rec.s = text; else delete rec.s;
    if (Object.keys(rec).length) buch[key] = rec; else delete buch[key];
    Classes.persist();
    this.render();
  },

  /* Stunde bearbeiten. Das Thema wird direkt getippt; darunter erscheinen
     Vorschläge – erst die Themen der Klasse, dann der ganze Stundenkatalog.
     Gespeichert wird:
       – leeres Feld: automatisch (Fortführung der vorigen Stunde)
       – Thema der Klasse oder aus dem Katalog: dieses Thema (Katalog: kommt zur Klasse dazu)
       – anderer Text: eigener Eintrag („Schulaufgabe – nur Aufsicht“)
       – Knopf „Kein Thema“
     Den Stand offen/läuft/fertig leitet das Tool daraus ab: Das gewählte Thema
     läuft ab dieser Stunde, das bis dahin laufende ist mit der Stunde davor fertig.
     Unverändertes Thema-Feld lässt das Thema der Stunde in Ruhe. */
  themaBearbeiten(key, neu) {
    this._cache = null;
    // neu: eine Stunde, die es noch nicht gibt (Klick in ein leeres Feld)
    const t = neu || this.alleTermine().find(x => (!x.entfaellt || x.vonHandAus) && !x.aufsicht && this.buchSchluessel(x) === key);
    if (!t) return;
    const alteKlasse = this.klasseZu(t);
    const dlg = document.getElementById('plan-dialog');
    const wahlKlasse = document.getElementById('plan-dialog-klasse');
    const immer = document.getElementById('plan-dialog-immer');
    const feld = document.getElementById('plan-dialog-thema');
    const liste = document.getElementById('plan-dialog-vorschlaege');
    const autoZeile = document.getElementById('plan-dialog-auto');
    const material = document.getElementById('plan-dialog-material');
    const standFeld = document.getElementById('plan-dialog-stand');
    const infoFeld = document.getElementById('plan-dialog-info');
    const nr = this.STUNDEN[this.uhr(t.beginn)];
    const zeit = this.istKL(this.tagSchluessel(t.beginn)) && this.KURZ[this.uhr(t.beginn)] || this.uhr(t.beginn);
    const sonst = this.raumGetauscht(t);
    document.getElementById('plan-dialog-titel').textContent =
      `${t.fach} ${this.klassenText(t)} · ${this.tagName(t.beginn)} · ${nr && nr !== 'Pause' ? nr + ' Stunde, ' + zeit : zeit}` +
      (t.raum ? ` · ${t.raum}${sonst ? ' (sonst ' + sonst + ')' : ''}` : '') +
      (t.vorschau ? ' (Vorschau)' : '');

    // iPads: gebucht zeigen, sonst (bzw. für einen weiteren Koffer) die Buchungslinks
    this._ipadMehr = 0;
    this.ipadBereich(t);

    const jahr = Classes.currentSchoolYear();
    const klassen = [...Classes.data.classes].sort((a, b) => (b.year === jahr) - (a.year === jahr));
    const abo = this.klassenText(t);
    wahlKlasse.innerHTML = `<option value="">${abo ? '– keine, ' + this.esc(abo) + ' aus dem Abo –' : '– keine Klasse –'}</option>` + klassen.map(c =>
      `<option value="${this.esc(c.id)}">${this.esc(c.name)}${c.year && c.year !== jahr ? ' (' + this.esc(c.year) + ')' : ''}</option>`).join('');
    wahlKlasse.value = alteKlasse ? alteKlasse.id : '';
    immer.checked = false;
    immer.closest('label').hidden = !t.platz;

    const ohneNummer = w => String(w).replace(/\s+[IVX]+$/, '').trim();
    let cls, autoThemen = [], basisThemen = [], start = '', gewaehlt = null, markiert = -1, treffer = [];

    // Vorschläge: Themen der Klasse (mit Stand), dann der Katalog (Jahrgangsstufe zuerst)
    const kandidaten = () => {
      const stufe = { progress: 'läuft', open: 'offen', done: 'fertig' };
      const eigene = cls.ohne ? [] : Lessons.assignedTopics(cls).map(tp => ({
        id: tp.id, wort: Lessons.schlagwort(tp), titel: tp.name, quelle: 'klasse',
        info: stufe[Lessons.stateOf(cls, tp.id)] || '', fertig: Lessons.stateOf(cls, tp.id) === 'done' }));
      const schon = new Set(eigene.map(x => x.id));
      const passt = tp => cls.grade && tp.grades && tp.grades.includes(cls.grade);
      const katalog = Lessons.allTopics().filter(tp => !schon.has(tp.id))
        .sort((a, b) => passt(b) - passt(a))
        .map(tp => ({ id: tp.id, wort: Lessons.schlagwort(tp), titel: tp.name, quelle: 'katalog',
          info: [tp.grades && tp.grades.length ? 'Kl. ' + Lessons.gradeLabel(tp.grades) : '', (tp.tags || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') }));
      return { eigene, katalog };
    };
    const vorschlaegeZeigen = () => {
      const q = feld.value.trim().toLowerCase();
      const { eigene, katalog } = kandidaten();
      const passt = x => !q || x.wort.toLowerCase().includes(q) || x.titel.toLowerCase().includes(q) || x.info.toLowerCase().includes(q);
      const e1 = eigene.filter(x => passt(x) && (q || !x.fertig));
      const k1 = q ? katalog.filter(passt).slice(0, 12) : [];
      // „Ei…“ getippt: „Eigenes“ vorschlagen – etwas anderes geplant, was, steht in der Notiz
      const eig = q.length >= 2 && 'eigenes'.startsWith(q)
        ? [{ id: null, wort: 'Eigenes', titel: 'Eigenes', quelle: 'eigen', info: 'eigene Stunde – was, in die Notiz' }] : [];
      treffer = [...eig, ...e1, ...k1];
      markiert = -1;
      const zeile = (x, i) => `<li role="option" data-i="${i}" class="${x.quelle}"><span class="wort">${this.esc(x.wort)}</span>` +
        `<span class="info">${this.esc(x.info)}</span></li>`;
      liste.innerHTML = (eig.length ? zeile(eig[0], 0) : '') +
        (e1.length ? `<li class="kopf">Diese Klasse</li>${e1.map((x, i) => zeile(x, eig.length + i)).join('')}` : '') +
        (k1.length ? `<li class="kopf">Stundenkatalog</li>${k1.map((x, i) => zeile(x, eig.length + e1.length + i)).join('')}` : '') +
        (q && !treffer.length ? '<li class="kopf">Kein Treffer – wird als eigener Eintrag gespeichert</li>' : '');
      liste.hidden = !liste.innerHTML;
    };
    const markieren = i => {
      markiert = i;
      liste.querySelectorAll('[data-i]').forEach(li => li.classList.toggle('aktiv', Number(li.dataset.i) === i));
    };
    const waehlen = i => {
      const x = treffer[i];
      if (!x) return;
      gewaehlt = x.quelle === 'eigen' ? null : x;    // „Eigenes“ ist ein eigener Eintrag, kein Thema
      feld.value = x.wort;
      liste.hidden = true;
      materialZeigen();
    };
    feld.oninput = () => { gewaehlt = null; vorschlaegeZeigen(); materialZeigen(); };
    feld.onfocus = vorschlaegeZeigen;
    feld.onkeydown = e => {
      if (liste.hidden || !treffer.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); markieren(Math.min(treffer.length - 1, markiert + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); markieren(Math.max(0, markiert - 1)); }
      if (e.key === 'Enter' && markiert >= 0) { e.preventDefault(); waehlen(markiert); }
      if (e.key === 'Escape') { e.preventDefault(); liste.hidden = true; }
    };
    liste.onmousedown = e => {               // mousedown: vor dem blur des Felds
      const li = e.target.closest('[data-i]');
      if (li) { e.preventDefault(); waehlen(Number(li.dataset.i)); }
    };
    feld.onblur = () => setTimeout(() => { liste.hidden = true; }, 150);

    /* Präsentation, Arbeitsblatt, Ordner und Klassenbuch zum Thema im Feld */
    const materialZeigen = () => {
      // Unverändert oder nur ein Zusatz dahinter („… III Praxisnote“): das Thema
      // der Stunde, auch wenn es bloß automatisch fortgeführt wird
      const wert = feld.value.trim();
      const themen = gewaehlt ? [this.themaAus(cls, gewaehlt.id)]
        : start && wert.startsWith(start) ? basisThemen
        : !wert ? autoThemen : [];
      const knopf = (icon, text, pfad, titel) =>
        `<button type="button" class="small" data-oeffnen="${this.esc(pfad)}" title="${this.esc(titel + ': ' + pfad)}">${Icons.raw(icon)}${this.esc(text)}</button>`;
      material.innerHTML = themen.filter(x => x.topic).flatMap(({ topic }) => [
        topic.haupt ? knopf('play', /\.pdf$/i.test(topic.haupt) ? 'PDF' : 'Präsentation', topic.haupt, 'Starten') : '',
        topic.ab ? knopf('file', 'Arbeitsblatt', topic.ab, 'Öffnen') : '',
        topic.ordner ? knopf('folder', 'Ordner', topic.ordner, 'Ordner öffnen') : '',
      ]).join('') + this.klassenbuchKnopf(t, cls.ohne ? null : cls);
      material.hidden = !material.innerHTML;
    };
    material.onclick = e => {
      const kb = e.target.closest('[data-klassenbuch]');
      if (kb) { this.klassenbuchOeffnen(kb); return; }
      const b = e.target.closest('[data-oeffnen]');
      if (b) Lessons.oeffnen(b.dataset.oeffnen);
    };

    // Feld für die gewählte Klasse füllen
    const fuellen = () => {
      cls = this.klasseFinden(wahlKlasse.value || '-');
      document.getElementById('plan-dialog-klasse-name').textContent = cls.ohne ? (abo ? abo + ' (aus dem Abo)' : 'keine') : cls.name;
      const buch = cls.stundenbuch || {};
      const rec = buch[key] || {};
      // Was ohne eigenen Eintrag gälte – dafür den Eintrag kurz beiseitelegen
      autoThemen = [];
      if (!cls.ohne) {
        const merk = buch[key];
        if (merk && merk.m) { const ohne = { ...merk }; delete ohne.th; delete ohne.m; buch[key] = ohne; }
        this._cache = null;
        autoThemen = this.themenDerStunde(cls, t).themen;
        if (merk) buch[key] = merk;
        this._cache = null;
      }
      const auto = autoThemen.map(x => x.wort).join(' · ');
      // Vorbelegt mit dem Thema dieser Stunde samt Nummer und Zusatz – dahinter
      // weiterschreiben ergibt einen Zusatz („… III Praxisnote“), Überschreiben ein anderes Thema
      const keinThema = rec.m && rec.th && !rec.th.length;
      basisThemen = keinThema ? [] : rec.m && rec.th ? rec.th.map(x => this.themaAus(cls, x.id, x.w)) : autoThemen;
      start = keinThema ? '' : (this.nummeriert(cls, key, basisThemen).map(x => x.wort).join(' · ') +
        (rec.z && basisThemen.length ? ' ' + rec.z : '')).trim();
      feld.value = start;
      feld.placeholder = rec.m && rec.th && !rec.th.length ? 'Kein Thema – tippen für ein Thema'
        : auto ? auto + ' (automatisch) – tippen für ein anderes Thema' : 'Thema tippen …';
      autoZeile.textContent = auto ? `Leer lassen = automatisch: ${auto}` : 'Leer lassen = kein Thema';
      standFeld.value = rec.s || '';
      infoFeld.value = rec.i || '';
      gewaehlt = null;
      materialZeigen();
    };
    wahlKlasse.onchange = fuellen;
    fuellen();

    /* Bilder zur Stunde: liegen erst beim Speichern in IndexedDB (und damit im
       Sync-Ast „fotos“) – Abbrechen hinterlässt nichts. Im Stundenbuch steht nur
       die Kennung (rec.bi). */
    const bildBox = document.getElementById('plan-dialog-bilder');
    const bildDatei = document.getElementById('plan-dialog-bilddatei');
    const bilder = (((cls.stundenbuch || {})[key] || {}).bi || []).map(id => ({ id }));
    const weg = [];
    const bilderZeichnen = async () => {
      (this._dlgUrls || []).forEach(u => URL.revokeObjectURL(u));
      this._dlgUrls = [];
      bildBox.innerHTML = '';
      for (const b of bilder) {
        if (!b.blob) {
          const e = await Store.getFoto(b.id).catch(() => null);
          if (e && e.blob) b.blob = e.blob;
        }
        const kachel = document.createElement('div');
        kachel.className = 'plan-dialog-bild';
        if (b.blob) {
          const url = URL.createObjectURL(b.blob);
          this._dlgUrls.push(url);
          const img = document.createElement('img');
          img.src = url; img.alt = 'Bild zur Stunde'; img.title = 'Groß zeigen';
          img.onclick = () => this.bilderZeigen(bilder.filter(x => x.blob).map(x => x.blob), bilder.filter(x => x.blob).indexOf(b));
          kachel.appendChild(img);
        } else {
          kachel.textContent = 'Bild fehlt auf diesem Gerät';
        }
        const x = document.createElement('button');
        x.type = 'button'; x.className = 'del'; x.innerHTML = Icons.raw('x'); x.title = 'Bild entfernen';
        x.onclick = () => {
          bilder.splice(bilder.indexOf(b), 1);
          if (b.id) weg.push(b.id);
          bilderZeichnen();
        };
        kachel.appendChild(x);
        bildBox.appendChild(kachel);
      }
      bildBox.hidden = !bilder.length;
    };
    const bilderDazu = async dateien => {
      for (const f of dateien) {
        try { bilder.push({ blob: await this.bildVerkleinern(f) }); }
        catch (e) { alert('Das Bild konnte nicht gelesen werden.'); }
      }
      bilderZeichnen();
    };
    dlg.onpaste = e => {
      const dateien = [...(e.clipboardData ? e.clipboardData.items : [])]
        .filter(i => i.type && i.type.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean);
      if (!dateien.length) return;              // Text einfügen wie immer
      e.preventDefault();
      bilderDazu(dateien);
    };
    bildDatei.value = '';
    bildDatei.onchange = () => bilderDazu([...bildDatei.files]);
    bilderZeichnen();

    // Gespeichert wird beim Absenden (Knopf oder Enter) – das kommt sofort,
    // das close-Ereignis des Fensters nicht in jedem Browser verlässlich
    // Stunde streichen / wieder einsetzen, zusätzliche Stunde löschen
    const ausKnopf = document.getElementById('plan-dialog-aus');
    const loeschKnopf = document.getElementById('plan-dialog-loeschen');
    ausKnopf.hidden = !!neu;
    // Papierkorb: die Stunde fällt weg – bleibt aber wieder einsetzbar
    ausKnopf.innerHTML = t.vonHandAus ? Icons.raw('reset') + 'Wieder einsetzen' : Icons.raw('trash') + 'Löschen';
    loeschKnopf.hidden = !t.extra || !!neu;
    if (neu) dlg.querySelector('.plan-dialog-klasse').open = true;
    ausKnopf.onclick = () => {
      this.merken(t.vonHandAus ? 'Stunde wieder eingesetzt' : 'Stunde gestrichen');
      const buch = cls.stundenbuch || (cls.stundenbuch = {});
      const rec = buch[key] || {};
      if (t.vonHandAus) delete rec.aus; else rec.aus = 1;
      if (Object.keys(rec).length) buch[key] = rec; else delete buch[key];
      Classes.persist();
      dlg.close();
      this.buchFuehren();
      this.render();
      this.klassenbuchZeigen();
    };
    loeschKnopf.onclick = () => {
      if (!confirm('Diese zusätzliche Stunde löschen – samt Thema und Notiz?')) return;
      this.merken('Zusätzliche Stunde gelöscht');
      delete (Classes.data.planExtra || {})[key];
      if (cls.stundenbuch) delete cls.stundenbuch[key];
      Classes.persist();
      dlg.close();
      this.render();
      this.klassenbuchZeigen();
    };
    if (neu) document.getElementById('plan-dialog-titel').textContent = `Neue Stunde · ${this.tagName(t.beginn)} · ${this.STUNDEN[this.uhr(t.beginn)] || this.uhr(t.beginn)}${/\d\./.test(this.STUNDEN[this.uhr(t.beginn)] || '') ? ' Stunde' : ''}`;

    dlg.querySelector('form').onsubmit = ev => {
      const wahl = ev.submitter ? ev.submitter.value : 'speichern';
      if (wahl === 'speichern' || wahl === 'kein') speichern(wahl === 'kein');
    };
    const speichern = kein => {
      this.merken(neu ? 'Neue Stunde' : `${t.fach} ${this.klassenText(t)}, ${this.tagName(t.beginn)}`);
      const neueId = wahlKlasse.value;
      const zuordnung = Classes.data.planKlassen || (Classes.data.planKlassen = {});
      if (t.extra) {
        // Zusätzliche Stunde: Klasse steht bei ihr selbst
        const extra = Classes.data.planExtra || (Classes.data.planExtra = {});
        extra[key] = { ...(extra[key] || {}), k: neueId };
      } else if (neueId !== (alteKlasse ? alteKlasse.id : '') || immer.checked) {
        if (immer.checked && t.platz) { zuordnung['p:' + t.platz] = neueId; delete zuordnung[key]; }
        else zuordnung[key] = neueId;
      }
      const vorher = alteKlasse || this.ohneKlasse();
      let rec = (cls.stundenbuch || {})[key] || {};
      if (vorher !== cls && vorher.stundenbuch && vorher.stundenbuch[key]) {
        const alt = vorher.stundenbuch[key];
        delete vorher.stundenbuch[key];
        rec = { ...alt, ...rec };
        delete rec.th;
        delete rec.m;
      }
      const buch = cls.stundenbuch || (cls.stundenbuch = {});
      const roh = feld.value.trim().slice(0, 120);
      const text = ohneNummer(roh);
      /* Beginnt der Text mit einem Thema (mit oder ohne Nummer), ist der Rest
         ein Zusatz: „Musik und Werbung III Praxisnote“ → Zusatz „Praxisnote“.
         null: Text beginnt nicht mit diesem Thema. */
      const zusatzNach = (wort) => {
        if (!wort || !roh.toLowerCase().startsWith(wort.toLowerCase())) return null;
        const rest = roh.slice(wort.length);
        if (rest && !/^\s/.test(rest)) return null;
        return rest.trim().replace(/^[IVX]+(\s+|$)/, '').trim();
      };
      const zusatzSetzen = z => { if (z) rec.z = z.slice(0, 80); else delete rec.z; };
      let neuesThema = null;                       // gewähltes Thema der Klasse (für den Stand)
      const bisher = basisThemen.map(x => x.wort).join(' · ');
      if (kein) { rec.th = []; rec.m = 1; delete rec.z; }
      else if (roh === start) { /* Thema unverändert */ }
      else if (!text) { delete rec.th; delete rec.m; delete rec.z; delete rec.g; }
      else if (bisher && zusatzNach(bisher) !== null) {
        zusatzSetzen(zusatzNach(bisher));          // gleiches Thema, nur der Zusatz ist neu
      } else {
        // Wahl aus der Liste – oder getippt: beginnt es mit einem Thema der Klasse oder des
        // Katalogs (das längste passende gewinnt), ist der Rest wieder ein Zusatz
        const { eigene, katalog } = kandidaten();
        const passend = [...(gewaehlt ? [gewaehlt] : []), ...eigene, ...katalog]
          .filter(y => zusatzNach(y.wort) !== null || y.titel.toLowerCase() === text.toLowerCase())
          .sort((a, b) => b.wort.length - a.wort.length);
        const x = passend[0] || null;
        if (x) {
          // Aus dem Katalog: kommt zur Klasse dazu – nicht aus einer Sonderstunde, dort gilt es nur einmal
          if (!cls.ohne && x.quelle === 'katalog' && !this.sonderStunde(cls, t)) {
            const l = Lessons.lessonsOf(cls);
            if (!l[x.id]) { l[x.id] = { s: 'open', added: Date.now() }; if (x.id.startsWith('kat:')) l[x.id].t = x.titel; }
          }
          rec.th = [{ id: x.id, w: x.wort }];
          zusatzSetzen(zusatzNach(x.wort) || '');
          if (!cls.ohne) neuesThema = x.id;
        } else {
          rec.th = text.split(/\s+·\s+/).filter(Boolean).map(w => ({ w }));
          delete rec.z;
        }
        rec.m = 1;
      }
      const stand = standFeld.value.trim().slice(0, 200);
      if (stand) rec.s = stand; else delete rec.s;
      const info = infoFeld.value.trim().slice(0, 200);
      if (info) rec.i = info; else delete rec.i;
      for (const b of bilder) if (!b.id) {
        b.id = 'plan-' + Store.uid();
        Store.putFoto(b.id, new File([b.blob], 'Stundenbild.jpg', { type: b.blob.type || 'image/jpeg' }))
          .catch(e => alert('Bild nicht gespeichert: ' + (e.message || e)));
      }
      for (const id of weg) {
        Store.deleteFoto(id).catch(() => {});
        if (window.Tresor && Tresor.dateiEntfernen) Tresor.dateiEntfernen('fotos', id);
      }
      if (bilder.length) rec.bi = bilder.map(b => b.id); else delete rec.bi;
      if (t.extra) {
        // Damit sie im Klassenbuch steht wie eine Stunde aus dem Abo
        rec.e = this.uhr(t.ende);
        rec.k = cls.ohne ? '' : (this.klassenSchluessel(cls.name) || cls.name);
      }
      if (Object.keys(rec).length) buch[key] = rec; else delete buch[key];
      // In einer Sonderstunde gilt das Thema nur dort – das laufende der Klasse bleibt
      if (neuesThema && !this.sonderStunde(cls, t)) this.themaBeginnt(cls, neuesThema, key);
      Classes.persist();
      this.buchFuehren();
      this.render();
      this.klassenbuchZeigen();
    };
    dlg.showModal();
    feld.focus();
    feld.select();
  },

  /* Stand aus dem Plan ableiten: Das Thema läuft ab dieser Stunde; ein anderes
     Thema, das bis hierher lief, ist mit der Stunde davor fertig. */
  themaBeginnt(cls, id, key) {
    this._cache = null;
    const tag = key.split(' ')[0];
    const davor = this.klassenStunden(cls).map(x => this.buchSchluessel(x)).filter(k => k < key).pop();
    for (const [anderes, e] of Object.entries(Lessons.lessonsOf(cls))) {
      if (anderes === id || !e || e.s !== 'progress' || !this.giltIn(cls, anderes, key)) continue;
      if (!davor || !this.giltIn(cls, anderes, davor)) continue;      // lief vorher gar nicht
      Lessons.setState(cls, anderes, 'done');
      e.d2 = davor.split(' ')[0];
      e.bis = davor;
    }
    const e = Lessons.lessonsOf(cls)[id];
    if (e && (e.s !== 'progress' || !this.giltIn(cls, id, key))) {
      Lessons.setState(cls, id, 'progress');
      const neu = Lessons.lessonsOf(cls)[id];
      if (tag > neu.d1) neu.d1 = tag;
      neu.ab = key;
      delete neu.bis;
    }
    this._cache = null;
  },

  /* Klick in ein leeres Feld: neue Stunde – erst beim Speichern angelegt */
  neueStunde(key) {
    const [tag, zeit] = key.split(' ');
    const beginn = new Date(tag + 'T' + zeit);
    this.themaBearbeiten(key, {
      uid: '', art: 'extra', platz: '', beginn, ende: new Date(beginn.getTime() + 45 * 60000), titel: '', fach: '',
      klassen: [], raum: '', entfaellt: false, aufsicht: false, sonder: false, ort: '', extra: true, ausBuchOhne: true,
    });
  },

  /* Stunden aus dem Stundenbuch, die das Abo nicht mehr liefert – damit auch
     ältere Wochen im Plan stehen */
  buchTermine() {
    if (!Classes.data) return [];
    const erster = this.termine.length ? this.tagSchluessel(this.termine[0].beginn) : '9999';
    const liste = [];
    for (const cls of [...Classes.data.classes, this.ohneKlasse()]) {
      for (const [key, rec] of Object.entries(cls.stundenbuch || {})) {
        const [tag, zeit] = key.split(' ');
        if (tag >= erster || !rec.e) continue;   // nur Vergangenes; Geplantes ohne Zeit hat kein e
        liste.push({
          beginn: new Date(tag + 'T' + zeit), ende: new Date(tag + 'T' + rec.e),
          fach: rec.f || '', klassen: rec.k ? rec.k.split(' · ') : [], raum: rec.r || '',
          entfaellt: !!rec.x, aufsicht: false, sonder: false, platz: rec.p || '', klasseId: cls.ohne ? undefined : cls.id,
          art: rec.ch ? 'changedLesson' : rec.so ? 'specialLesson' : 'regularLesson', ausBuch: true,
          ausBuchOhne: !!cls.ohne,
        });
      }
    }
    return liste.sort((a, b) => a.beginn - b.beginn);
  },

  alleTermine() {
    const c = this.cache();
    if (!c.alle) {
      const basis = this.buchTermine().concat(this.termine, this.vorschauTermine(), this.extraTermine());
      // Von Hand gestrichen („Stunde fällt aus“): wie ein Entfall behandeln
      const mitAus = basis.map(t => {
        if (t.entfaellt || t.aufsicht) return t;
        const cls = this.buchKlasse(t);
        const rec = cls && (cls.stundenbuch || {})[this.buchSchluessel(t)];
        return rec && rec.aus ? { ...t, entfaellt: true, vonHandAus: true } : t;
      });
      // Zeitlich sortiert – Zählung und Fortführung gehen der Reihe nach
      c.alle = mitAus.concat(this.verwaisteTermine(mitAus)).sort((a, b) => a.beginn - b.beginn);
    }
    return c.alle;
  },

  /* Zusätzliche Stunden, von Hand in ein leeres Feld gesetzt
     (Classes.data.planExtra: „2026-10-28 13:00“ → { k: Klassen-Kennung }) */
  extraTermine() {
    const extra = (Classes.data && Classes.data.planExtra) || {};
    return Object.entries(extra).map(([key, x]) => {
      const [tag, zeit] = key.split(' ');
      const beginn = new Date(tag + 'T' + zeit);
      const cls = x.k && Classes.data.classes.find(c => c.id === x.k);
      return { uid: '', art: 'extra', platz: '', beginn, ende: new Date(beginn.getTime() + 45 * 60000),
        titel: '', fach: '', klassen: cls ? [cls.name] : [], raum: x.r || '', entfaellt: false, aufsicht: false,
        sonder: false, ort: '', extra: true, klasseId: cls ? cls.id : undefined, ausBuchOhne: !cls };
    });
  },

  /* Geplantes, dessen Stunde aus dem Plan verschwunden ist (vom Schulmanager
     ganz gelöscht statt als Entfall markiert): nicht stillschweigend verstecken,
     sondern als „nicht mehr im Plan“ zeigen – mit „→ nächste Stunde“. */
  verwaisteTermine(alle) {
    if (!this.termine.length || !Classes.data) return [];
    const da = new Set();
    for (const t of alle) {
      if (t.aufsicht) continue;
      const cls = this.buchKlasse(t);
      if (cls) da.add(cls.id + '|' + this.buchSchluessel(t));
    }
    const liste = [];
    for (const cls of [...Classes.data.classes, this.ohneKlasse()]) {
      for (const [key, rec] of Object.entries(cls.stundenbuch || {})) {
        if (!rec || !(rec.m || rec.s || rec.i) || da.has(cls.id + '|' + key)) continue;
        const [tag, zeit] = key.split(' ');
        const beginn = new Date(tag + 'T' + zeit);
        liste.push({ uid: '', art: 'weg', platz: '', beginn, ende: new Date(beginn.getTime() + 45 * 60000),
          titel: '', fach: rec.f || '', klassen: rec.k ? rec.k.split(' · ') : (cls.ohne ? [] : [cls.name]), raum: rec.r || '',
          entfaellt: true, verschwunden: true, aufsicht: false, sonder: false, ort: '',
          klasseId: cls.ohne ? undefined : cls.id, ausBuchOhne: !!cls.ohne });
      }
    }
    return liste;
  },

  /* Themen einer Stunde: Schlagwort (Schalter „Themen“), dazu der eigene
     Stand dieser Stunde und die Knöpfe zu Material und Zwischenablage (Schalter
     „Stand“). Alle Knöpfe nur in der Tagesansicht; im Wochenraster ist nur
     Platz für den Start der Präsentation (mitKnoepfen = 'start'). */
  themenHtml(t, cls, mitKnoepfen) {
    const zeigeWort = this.themenSchalter.checked, zeigeStand = this.standSchalter.checked;
    // Der Start-Knopf im Wochenraster bleibt immer – auch bei ausgeschalteten Schaltern
    if (t.aufsicht || (!zeigeWort && !zeigeStand && mitKnoepfen !== 'start')) return '';
    const key = this.buchSchluessel(t);
    if (t.entfaellt) {
      // Entfallen, aber schon von Hand geplant: zeigen und verschieben lassen
      const rec = cls && (cls.stundenbuch || {})[key];
      // rec.p ist seit v475 die Stunden-ID fürs Klassenbuch, kein Geplantes mehr
      if (!rec || !(rec.m || rec.s || rec.i)) return '';
      const geplant = [rec.m && rec.th ? (rec.th.map(x => x.w).join(' · ') || 'kein Thema') : '', rec.s, rec.i]
        .filter(Boolean).join(' – ');
      return `<span class="plan-thema"><span class="plan-geplant" title="War für diese Stunde geplant">geplant: ${this.esc(geplant)}</span>` +
        `<button type="button" class="small" data-verschieben="${this.esc(cls.id + '|' + key)}" title="Auf die nächste Stunde der Klasse legen, die noch nichts Eigenes hat">→ nächste Stunde</button></span>`;
    }
    if (!cls) {
      return '';
    }
    const rec = (cls.stundenbuch || {})[key] || {};
    const roh = this.themenDerStunde(cls, t);
    const themen = this.nummeriert(cls, key, roh.themen), vorschlag = roh.vorschlag;
    const worte = themen.map(x => x.wort).join(' · ') + (rec.z && themen.length ? ' ' + rec.z : '');
    const ziel = this.esc(key);
    const teile = [];
    // Schalter „Themen“: Thema der Stunde ein/aus – unabhängig von „Stand“
    if (themen.length && zeigeWort) {
      // festgelegt (pink) · läuft automatisch weiter (normal, bestätigt fett) ·
      // Folgestunde, noch nicht bestätigt (dünn) · nur Vorschlag (grau)
      const p = this.planung(cls, t);
      const folge = p && p.folge && !p.bestaetigt;
      const art = vorschlag ? ' vorschlag' : rec.m ? ' manuell' : folge ? ' folge' : p && p.bestaetigt ? ' laeuft bestaetigt' : ' laeuft';
      const titel = roh.sonder ? 'Sonderstunde – das Thema der Klasse läuft hier nicht von selbst weiter: „fortführen“, oder klicken für etwas anderes'
        : vorschlag ? 'Vorschlag: Fortführung der vorigen Stunde bzw. nächstes offenes Thema – klicken zum Ändern'
        : rec.m ? 'Von Hand gesetzt – klicken zum Ändern'
        : folge ? 'Folgestunde – läuft aus der Stunde davor weiter, noch nicht bestätigt. Klicken zum Ändern'
        : 'Thema dieser Stunde – klicken zum Ändern';
      teile.push(`<button type="button" class="plan-thema-wort${art}" data-thema="${ziel}" title="${titel}">${vorschlag ? 'Vorschlag: ' : ''}${this.esc(worte)}</button>`);
      // Vorschlag mit einem Klick annehmen: Thema läuft ab dieser Stunde
      const ids = themen.map(x => x.topic.id).filter(Boolean);
      if (roh.sonder && ids.length && !cls.ohne) {
        teile.push(`<button type="button" class="plan-uebernehmen" data-fortfuehren="${this.esc(cls.id + '|' + key + '|' + ids.join(','))}" title="Das Thema der Klasse in dieser Sonderstunde fortführen – zählt dann in die Reihe">${Icons.raw('check')}fortführen</button>`);
        teile.push(`<button type="button" class="plan-uebernehmen" data-thema="${ziel}" title="Etwas anderes in dieser Sonderstunde – Thema aus dem Katalog oder eigener Text („Ei…“ → Eigenes); die regulären Stunden bleiben davon unberührt">${Icons.raw('pen')}anderes Thema</button>`);
      } else if (vorschlag && ids.length && !cls.ohne) {
        teile.push(`<button type="button" class="plan-uebernehmen" data-uebernehmen="${this.esc(cls.id + '|' + key + '|' + ids.join(','))}" title="Vorschlag übernehmen – das Thema steht danach in der Klasse auf „Läuft“">${Icons.raw('check')}übernehmen</button>`);
      }
      if (folge) {
        // Zur Wahl: weiterführen oder gleich das nächste vorgemerkte Thema der Klasse
        const naechstes = Lessons.naechstesOffenes(cls, p.ids);
        const wahl = naechstes
          ? `<span class="plan-oder">oder</span><button type="button" class="plan-uebernehmen plan-naechstes" data-wechseln="${this.esc(cls.id + '|' + key + '|' + naechstes.id)}" title="Stattdessen mit dem nächsten Thema der Klasse beginnen – das bisherige ist mit der Stunde davor fertig">${Icons.raw('check')}${this.esc(Lessons.schlagwort(naechstes))}</button>`
          : '';
        teile.push(`<span class="plan-folge-knoepfe">` +
          `<button type="button" class="plan-uebernehmen" data-bestaetigen="${this.esc(cls.id + '|' + key + '|' + p.ids.join(','))}" title="Folgestunde bestätigen – das Thema läuft hier weiter">${Icons.raw('check')}bestätigen</button>` +
          wahl +
          `<button type="button" class="plan-rausnehmen" data-rausnehmen="${this.esc(cls.id + '|' + key)}" title="Thema beenden – es ist mit der Stunde davor fertig; hier wird das nächste Thema der Klasse vorgeschlagen">${Icons.raw('x')}</button></span>`);
      }
    } else if (!themen.length && zeigeWort && rec.m) {
      teile.push(rec.g
        ? `<button type="button" class="plan-thema-wort manuell" data-thema="${ziel}" title="Ohne Thema, aber geplant – klicken zum Ändern">${Icons.raw('check')}geplant, kein Thema</button>`
        : `<button type="button" class="plan-thema-wort manuell" data-thema="${ziel}" title="Von Hand: kein Thema – klicken zum Ändern">kein Thema</button>`);
    } else if (!themen.length && zeigeWort) {
      teile.push(`<button type="button" class="plan-thema-plus" data-thema="${ziel}" title="Thema für diese Stunde eintragen">${Icons.raw('plus')}Thema</button>`);
    }
    // Ohne Thema, aber trotzdem geplant (etwas anderes, steht in der Notiz): abhaken
    if (!themen.length && zeigeWort && !rec.g && !cls.ohne && this.planung(cls, t)) {
      teile.push(`<button type="button" class="plan-uebernehmen" data-ohne-thema="${this.esc(cls.id + '|' + key)}" title="Diese Stunde ist auch ohne Thema geplant – was stattdessen läuft, in die Notiz schreiben">${Icons.raw('check')}geplant</button>`);
    }
    if (!teile.length && !(themen.length && (zeigeStand || mitKnoepfen === 'start'))) return '';
    if (mitKnoepfen && themen.length && (zeigeStand || mitKnoepfen === 'start')) {
      const knopf = (icon, text, attr, titel) =>
        `<button type="button" class="small" ${attr} title="${this.esc(titel)}">${Icons.raw(icon)}${this.esc(text)}</button>`;
      const oeffnen = (icon, text, pfad, titel) =>
        knopf(icon, text, `data-oeffnen="${this.esc(pfad)}"`, titel + ': ' + pfad);
      const mehrere = themen.length > 1;
      let knoepfe;
      if (mitKnoepfen === 'start') {
        knoepfe = themen.filter(x => x.topic.haupt)
          .map(x => oeffnen('play', mehrere ? x.wort : 'Start', x.topic.haupt, 'Präsentation starten'));
      } else {
        const alles = Lessons.ohneReihe(rec.s ? `${worte} – ${rec.s}` : worte);
        knoepfe = themen.flatMap(({ topic, wort }) => [
          topic.haupt ? oeffnen('play', (/\.pdf$/i.test(topic.haupt) ? 'PDF' : 'Präsentation') + (mehrere ? ' ' + wort : ''), topic.haupt, 'Starten') : '',
          topic.ab ? oeffnen('file', 'AB', topic.ab, 'Öffnen') : '',
          topic.ordner ? oeffnen('folder', 'Ordner', topic.ordner, 'Ordner öffnen') : '',
        ]).concat([
          knopf('clipboard', 'Thema', `data-kopieren="${this.esc(Lessons.ohneReihe(worte))}"`, 'Schlagwort kopieren: ' + Lessons.ohneReihe(worte)),
          rec.s ? knopf('clipboard', 'Alles', `data-kopieren="${this.esc(alles)}"`, 'Thema und Notiz kopieren: ' + alles) : '',
        ]);
      }
      if (knoepfe.join('')) teile.push(`<span class="plan-material">${knoepfe.join('')}</span>`);
    }
    return teile.length ? `<span class="plan-thema">${teile.join('')}</span>` : '';
  },

  /* ---------- Rückgängig (Strg+Z / Cmd+Z) ----------
     Vor jeder Änderung im Plan wird festgehalten, was der Plan verändern kann:
     je Klasse Stundenbuch und Themen-Fortschritt, dazu Klassen-Zuordnung, freie
     Tage und das Buch ohne Klasse. Nur das wird zurückgesetzt – Schülerlisten,
     Noten oder anderes, was inzwischen anderswo geändert wurde, bleiben. */
  VERLAUF_MAX: 20,
  verlauf: [],

  planStand() {
    const d = Classes.data;
    return JSON.stringify({
      klassen: Object.fromEntries(d.classes.map(c => [c.id, { stundenbuch: c.stundenbuch || null, lessons: c.lessons || {} }])),
      planKlassen: d.planKlassen || null, planFrei: d.planFrei || null, planStunden: d.planStunden || null,
      planKL: d.planKL || null, planTag: d.planTag || null,
    });
  },

  merken(was) {
    this.verlauf.push({ was, stand: this.planStand() });
    if (this.verlauf.length > this.VERLAUF_MAX) this.verlauf.shift();
  },

  rueckgaengig() {
    const schritt = this.verlauf.pop();
    if (!schritt) { this.meldung('Nichts zum Rückgängigmachen'); return; }
    const alt = JSON.parse(schritt.stand);
    const d = Classes.data;
    for (const c of d.classes) {
      const a = alt.klassen[c.id];
      if (!a) continue;
      if (a.stundenbuch) c.stundenbuch = a.stundenbuch; else delete c.stundenbuch;
      c.lessons = a.lessons;
    }
    for (const feld of ['planKlassen', 'planFrei', 'planStunden', 'planKL', 'planTag']) {
      if (alt[feld]) d[feld] = alt[feld]; else delete d[feld];
    }
    this._ohne = null;
    Classes.persist();
    this.render();
    this.klassenbuchZeigen();
    if (Classes.currentClass() && typeof Lessons !== 'undefined') Lessons.render();
    this.meldung('Rückgängig: ' + schritt.was);
  },

  meldung(text) {
    this.hinweis = text;
    this.render();
    clearTimeout(this._hinweisUhr);
    this._hinweisUhr = setTimeout(() => { this.hinweis = ''; this.render(); }, 4000);
  },

  /* Freies Notizfeld je Stunde (der „Stand“): einfach hineinklicken und
     schreiben, mehrzeilig, wächst mit. Gespeichert wird beim Tippen; leer zeigt
     es nur ✎ – oder schwach den letzten Stand zum selben Thema. */
  notizFeld(t, cls) {
    const key = this.buchSchluessel(t);
    const rec = (cls.stundenbuch || {})[key] || {};
    const zuletzt = rec.s ? '' : this.letzterStand(cls, key, this.themenDerStunde(cls, t).themen);
    return `<textarea class="plan-notiz" rows="1" maxlength="500" data-notiz="${this.esc(cls.id + '|' + key)}"
      placeholder="${this.esc(zuletzt ? '✎ zuletzt: ' + zuletzt : '✎')}" title="Notiz zu dieser Stunde – einfach hineinschreiben"
      spellcheck="true">${this.esc(rec.s || '')}</textarea>`;
  },

  notizSpeichern(feld) {
    const [klasseId, key] = feld.dataset.notiz.split('|');
    const cls = this.klasseFinden(klasseId);
    if (!cls) return;
    const buch = cls.stundenbuch || (cls.stundenbuch = {});
    const rec = buch[key] || {};
    const text = feld.value.replace(/\s+$/, '').slice(0, 500);
    if (text.trim()) rec.s = text; else delete rec.s;
    if (Object.keys(rec).length) buch[key] = rec; else delete buch[key];
    delete feld.dataset.geaendert;
    Classes.persist();
  },

  /* ---------- Darstellung ---------- */
  esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
  uhr(d) {
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  },
  tagSchluessel(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  },
  TAGE: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  /* Stundenraster der Schule nach Anfangszeit */
  STUNDEN: { '08:00': '1.', '08:45': '2.', '09:30': '3.', '10:15': 'Pause', '10:45': '4.', '11:30': '5.', '12:15': '6.', '13:45': '7.', '14:30': '8.' },
  stunde(d) {
    const s = this.STUNDEN[this.uhr(d)];
    return s ? `<span class="plan-nr${s === 'Pause' ? ' pause' : ''}">${s}</span>` : '<span class="plan-nr"></span>';
  },
  tagName(d) {
    return this.TAGE[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
  },
  montag(d) {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    return m;
  },

  klassenText(t) {
    return t.klassen.map(k => {
      const s = this.klassenSchluessel(k);
      return s || k;
    }).join(' · ');
  },

  /* Ein Termin als Baustein – in der Tagesliste wie im Wochenraster */
  /* Kurzinfo „Nächste Stunde“ im Kopf einer Klasse (Reiter Klassen): Zeit,
     Raum, Thema, Notiz, Info, iPads, Bilder – wie im Planer. Klick springt in
     den Planer zu diesem Tag. */
  naechsteStundeZeigen(cls = Classes.currentClass()) {
    const box = document.getElementById('naechste-stunde');
    if (!box) return;
    const jetzt = new Date();
    const t = cls && this.abo() && this.termine.length && this.klassenStunden(cls).find(x => x.ende > jetzt);
    if (!t) { box.hidden = true; box.innerHTML = ''; return; }
    const key = this.buchSchluessel(t);
    const rec = (cls.stundenbuch || {})[key] || {};
    const nr = this.STUNDEN[this.uhr(t.beginn)];
    const zeit = this.istKL(this.tagSchluessel(t.beginn)) && this.KURZ[this.uhr(t.beginn)] || this.uhr(t.beginn);
    const heute = this.tagSchluessel(t.beginn) === this.tagSchluessel(jetzt);
    const laeuft = t.beginn <= jetzt;
    const wann = (laeuft ? 'Jetzt' : heute ? 'Heute' : this.tagName(t.beginn)) +
      (nr && nr !== 'Pause' ? ` · ${nr} Std.` : '') + ` · ${zeit}`;
    const sonst = this.raumGetauscht(t);
    const roh = this.themenDerStunde(cls, t);
    const themen = this.nummeriert(cls, key, roh.themen).map(x => x.wort).join(' · ') + (rec.z && roh.themen.length ? ' ' + rec.z : '');
    const ipads = ((Classes.data && Classes.data.planIpads) || {})[key] || [];
    const koffer = id => (this.KOFFER.find(k => k.id === id) || { raum: id }).raum;
    const teile = [];
    teile.push(`<span class="ns-wann">${this.esc(wann)}</span>`);
    if (t.raum) teile.push(`<span class="ns-raum${sonst ? ' getauscht' : ''}"${sonst ? ` title="Sonst ${this.esc(sonst)}"` : ''}>${this.esc(t.raum)}</span>`);
    if (t.sonder) teile.push('<span class="plan-marke sonder">Sonderstunde</span>');
    const zeile2 = [];
    if (rec.g && !themen) zeile2.push('<span class="ns-thema">geplant, kein Thema</span>');
    else zeile2.push(`<span class="ns-thema${roh.vorschlag ? ' vorschlag' : ''}">${themen ? this.esc(themen) + (roh.vorschlag ? ' <small>(Vorschlag)</small>' : '') : '<small>kein Thema</small>'}</span>`);
    if (rec.s) zeile2.push(`<span class="ns-notiz">${this.esc(rec.s)}</span>`);
    const zeile3 = [];
    if (rec.i) zeile3.push(`<span class="plan-info">${Icons.raw('alert')}${this.esc(rec.i)}</span>`);
    if (ipads.length) zeile3.push(`<span class="plan-ipads gebucht">${Icons.raw('check')}iPads: ${this.esc(ipads.map(koffer).join(', '))}</span>`);
    if (rec.bi && rec.bi.length) zeile3.push(`<button type="button" class="plan-bild-knopf" data-bilder="${this.esc(rec.bi.join(','))}" title="Bild zur Stunde groß zeigen">${Icons.raw('image')}${rec.bi.length > 1 ? rec.bi.length : ''}</button>`);
    box.innerHTML = `<span class="ns-titel">${Icons.raw('calendar')}Nächste Stunde</span>` +
      `<span class="ns-zeile">${teile.join('')}</span>` +
      `<span class="ns-zeile">${zeile2.join('')}</span>` +
      (zeile3.length ? `<span class="ns-zeile">${zeile3.join('')}</span>` : '');
    box.title = 'Im Planer öffnen';
    box.hidden = false;
    box.onclick = e => {
      const bild = e.target.closest('[data-bilder]');
      if (bild) { this.bilderZeigen(bild.dataset.bilder.split(',')); return; }
      document.querySelector('.tab-btn[data-tab="plan"]').click();
      this.ansicht('heute', this.tagSchluessel(t.beginn));
    };
  },

  /* Eingefügte Bilder klein machen: lange Seite höchstens 1600 px, JPEG –
     aus einem Bildschirmfoto mit mehreren MB werden so meist 150–300 KB. */
  async bildVerkleinern(datei) {
    const MAX = 1600;
    const bild = await createImageBitmap(datei);
    const f = Math.min(1, MAX / Math.max(bild.width, bild.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);   // Transparentes nicht schwarz
    g.drawImage(bild, 0, 0, c.width, c.height);
    if (bild.close) bild.close();
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    // War das Original schon kleiner (z. B. ein kleines JPEG), das Original nehmen
    return blob && (blob.size < datei.size || !/^image\/(jpeg|png|webp)$/.test(datei.type)) ? blob : datei;
  },

  /* Bilder groß zeigen – Kennungen aus dem Stundenbuch oder schon geladene Blobs.
     texte (wahlweise): je Bild ein Text darunter, etwa aus dem Schüler-Steckbrief.
     ←/→ blättern, Esc oder Klick schließt. */
  async bilderZeigen(quellen, start = 0, texte = null) {
    const dlg = document.getElementById('plan-bild');
    const img = document.getElementById('plan-bild-img');
    const unterschrift = document.getElementById('plan-bild-text');
    const blobs = [], zuTexten = [];
    for (const [n, q] of quellen.entries()) {
      const text = (texte && texte[n]) || '';
      if (q instanceof Blob) { blobs.push(q); zuTexten.push(text); continue; }
      const e = await Store.getFoto(q).catch(() => null);
      if (e && e.blob) { blobs.push(e.blob); zuTexten.push(text); }
    }
    if (!blobs.length) { alert('Das Bild ist auf diesem Gerät (noch) nicht da – erst nach dem nächsten Abgleich.'); return; }
    const urls = blobs.map(b => URL.createObjectURL(b));
    let i = Math.max(0, Math.min(start, urls.length - 1));
    const zeigen = () => {
      img.src = urls[i];
      if (unterschrift) {
        unterschrift.textContent = zuTexten[i];
        unterschrift.hidden = !zuTexten[i];
        dlg.classList.toggle('mit-text', !!zuTexten[i]);
      }
      document.getElementById('plan-bild-zahl').textContent = urls.length > 1 ? `${i + 1} / ${urls.length}` : '';
      document.getElementById('plan-bild-zurueck').hidden = document.getElementById('plan-bild-weiter').hidden = urls.length < 2;
    };
    const blaettern = s => { i = (i + s + urls.length) % urls.length; zeigen(); };
    document.getElementById('plan-bild-zurueck').onclick = () => blaettern(-1);
    document.getElementById('plan-bild-weiter').onclick = () => blaettern(1);
    document.getElementById('plan-bild-zu').onclick = () => dlg.close();
    img.onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
    dlg.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); e.stopPropagation();
        if (urls.length > 1) blaettern(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    dlg.onclose = () => {
      urls.forEach(u => URL.revokeObjectURL(u));
      img.removeAttribute('src');
      if (unterschrift) { unterschrift.textContent = ''; unterschrift.hidden = true; }
      dlg.classList.remove('mit-text');
    };
    zeigen();
    dlg.showModal();
  },

  baustein(t, jetzt, mitKnoepfen) {
    const cls = this.klasseZu(t);
    const getauscht = this.raumGetauscht(t);
    const klassen = this.klassenText(t);
    const wer = t.aufsicht ? `Aufsicht${t.ort ? ` <span class="plan-ort">${this.esc(t.ort)}</span>` : ''}`
      : `${this.esc(t.fach)}${klassen ? ' ' + (cls
        ? `<button type="button" class="plan-klasse" data-klasse="${this.esc(cls.id)}" title="Zur Klasse „${this.esc(cls.name)}“">${this.esc(klassen)}</button>`
        : `<span title="Keine passende Klasse im School-Tool gefunden">${this.esc(klassen)}</span>`) : ''}`;
    const raum = t.aufsicht ? '' : getauscht
      ? `<span class="plan-raum getauscht" title="Sonst ${this.esc(getauscht)}">${this.esc(t.raum)}</span>`
      : (t.raum ? `<span class="plan-raum">${this.esc(t.raum)}</span>` : '');
    const marken = [];
    if (t.entfaellt) {
      marken.push(t.verschwunden ? '<span class="plan-marke entfall" title="Die Stunde steht nicht mehr im Schulmanager">nicht mehr im Plan</span>'
        : t.vonHandAus ? '<span class="plan-marke entfall" title="Von dir gestrichen – anklicken, um sie wieder einzusetzen">fällt aus</span>'
        : '<span class="plan-marke entfall">entfällt</span>');
    }
    if (t.extra) marken.push('<span class="plan-marke sonder" title="Von dir angelegte Stunde">zusätzlich</span>');
    if (t.sonder) {
      // Welche reguläre Stunde entfällt zur selben Zeit? „Sonderstunde · statt 5f“
      const key = this.buchSchluessel(t);
      const statt = [...new Set(this.alleTermine()
        .filter(x => x !== t && x.entfaellt && !x.aufsicht && !x.verschwunden && this.buchSchluessel(x) === key)
        .map(x => this.klassenText(x)).filter(Boolean))].join(', ');
      marken.push(`<span class="plan-marke sonder">Sonderstunde${statt ? ' · statt ' + this.esc(statt) : ''}</span>`);
    }
    if (getauscht) marken.push('<span class="plan-marke raum">Raum geändert</span>');
    const buchCls = this.buchKlasse(t);
    const planung = this.planenSchalter.checked && this.planung(buchCls, t);
    marken.push(this.themenHtml(t, buchCls, mitKnoepfen));
    if (buchCls && !t.entfaellt && this.standSchalter.checked) marken.push(this.notizFeld(t, buchCls));
    // Trainer: immer sichtbar (nicht wie das Klassenbuch erst beim Drüberfahren), in der Tagesansicht direkt unter der Notiz (Tom, 21.12.2026)
    const tr = mitKnoepfen && !t.entfaellt ? this.trainerKnopf(t, buchCls, mitKnoepfen === 'start') : '';
    if (tr) marken.push(`<span class="plan-tr-zeile">${tr}</span>`);
    // Klassenbuch je Stunde nur noch in der Woche (Symbol); im Tag erledigt es „Heute alles eintragen“
    const kb = mitKnoepfen === 'start' ? this.klassenbuchKnopf(t, buchCls, true) : '';
    if (kb) marken.push(`<span class="plan-kb-zeile">${kb}</span>`);
    const info = buchCls && !t.entfaellt && ((buchCls.stundenbuch || {})[this.buchSchluessel(t)] || {}).i;
    if (info) marken.push(`<span class="plan-info" title="Info zu dieser Stunde – klicken zum Ändern">${Icons.raw('alert')}${this.esc(info)}</span>`);
    const bilder = buchCls && !t.entfaellt && ((buchCls.stundenbuch || {})[this.buchSchluessel(t)] || {}).bi;
    let bildKnopf = '';
    if (bilder && bilder.length) {
      bildKnopf = (`<button type="button" class="plan-bild-knopf" data-bilder="${this.esc(bilder.join(','))}" title="${bilder.length > 1 ? bilder.length + ' Bilder' : 'Bild'} zur Stunde groß zeigen">${Icons.raw('image')}${bilder.length > 1 ? bilder.length : ''}</button>`);
    }
    // iPads: gebucht (aus dem Schulmanager abgeglichen) – oder nötig, aber noch nicht gebucht
    const gebucht = !t.aufsicht && ((Classes.data && Classes.data.planIpads) || {})[this.buchSchluessel(t)];
    const koffer = id => (this.KOFFER.find(k => k.id === id) || { raum: id }).raum;
    if (gebucht && gebucht.length) {
      marken.push(t.entfaellt
        ? `<span class="plan-ipads warnung" title="Die Stunde entfällt – Buchung im Schulmanager stornieren?">${Icons.raw('alert')}iPads gebucht (${gebucht.map(koffer).join(', ')}) – Stunde entfällt!</span>`
        : `<span class="plan-ipads gebucht" title="Im Schulmanager gebucht">${Icons.raw('check')}iPads gebucht: ${gebucht.map(koffer).join(', ')}</span>`);
    }
    const klassenName = ['plan-termin',
      t.entfaellt && 'entfaellt', t.sonder && 'sonder', getauscht && 'getauscht', t.aufsicht && 'aufsicht',
      t.vorschau && 'vorschau', planung && (planung.offen ? 'planen-offen' : 'planen-fertig'), planung && planung.fremd && 'planen-fremd', (!t.entfaellt || t.vonHandAus) && !t.aufsicht && 'klickbar',
      jetzt && t.beginn <= jetzt && jetzt < t.ende && !t.entfaellt && 'laeuft'].filter(Boolean).join(' ');
    // Gruppe für das Hervorheben: dieselbe Klasse – ohne Klasse im School-Tool die aus dem Abo
    const gruppe = t.aufsicht ? '' : cls ? cls.id : klassen ? 'abo:' + klassen : '';
    const attr = ((!t.entfaellt || t.vonHandAus) && !t.aufsicht ? ` data-stunde="${this.esc(this.buchSchluessel(t))}"` : '') +
      (gruppe ? ` data-gruppe="${this.esc(gruppe)}"` : '');
    return { klassenName, attr, wer, raum: raum + bildKnopf, marken: marken.join('') };
  },

  /* Höhe nach Inhalt – wo der Browser field-sizing nicht kann */
  notizHoehe(f) {
    if (CSS.supports && CSS.supports('field-sizing', 'content')) return;
    f.style.height = 'auto';
    f.style.height = f.scrollHeight + 'px';
  },

  render() {
    if (!this.el) return;
    try { if (Classes.data && document.getElementById('class-detail') && !document.getElementById('class-detail').hidden) this.naechsteStundeZeigen(); }
    catch (e) { console.error('Nächste Stunde:', e); }
    // Während im Notizfeld geschrieben wird, nicht neu zeichnen – sonst wäre das Getippte weg
    const aktiv = document.activeElement;
    if (aktiv && aktiv.classList && aktiv.classList.contains('plan-notiz') && this.el.contains(aktiv)) {
      this.spaeterZeichnen = true;
      return;
    }
    const inhalt = document.getElementById('plan-inhalt');
    const stand = document.getElementById('plan-stand');
    const abo = this.abo();
    document.getElementById('btn-plan-neu').disabled = !abo || this.laedt;
    this.el.classList.toggle('plan-woche', this.schalter.checked);

    stand.textContent = this.laedt ? 'Wird geholt …'
      : this.geholt ? 'Aktualisiert ' + this.uhr(new Date(this.geholt)) +
        (this.tagSchluessel(new Date(this.geholt)) !== this.tagSchluessel(new Date())
          ? ', ' + this.tagName(new Date(this.geholt)) : '') : '';
    const ipadStand = Classes.data && Classes.data.planIpadsStand;
    if (this.ipadMeldung || ipadStand) {
      stand.textContent += (stand.textContent ? ' · ' : '') + (this.ipadMeldung ||
        'iPads abgeglichen ' + new Date(ipadStand).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }));
    }
    if (this.hinweis) stand.textContent = this.hinweis;
    stand.classList.toggle('fehler', !!this.fehler);
    if (this.fehler) stand.textContent = 'Nicht aktualisiert: ' + this.fehler +
      (this.geholt ? ' – gezeigt wird der Stand von ' + this.uhr(new Date(this.geholt)) : '');
    // Der gewöhnliche Stand („Aktualisiert 10:15 · iPads abgeglichen 3.12.“) steht
    // nur im Hinweis von „Aktualisieren“; sichtbar bleiben Laden, Meldungen und Fehler
    const neuKnopf = document.getElementById('btn-plan-neu');
    neuKnopf.title = 'Jetzt neu vom Schulmanager holen' + (stand.textContent ? '\n\n' + stand.textContent : '');
    if (!this.laedt && !this.hinweis && !this.fehler && !this.ipadMeldung) stand.textContent = '';

    if (!abo) {
      inhalt.innerHTML = `<div class="empty-state">
        <p>Noch kein Stundenplan verbunden.</p>
        <p class="hint">Im Schulmanager unter Stundenplan die Adresse zum Abonnieren kopieren
          und hier über „Abo-Adresse“ eintragen. Vertretungen, Entfall und Raumtausch kommen dann von selbst.</p>
      </div>`;
      return;
    }
    if (!this.termine.length) {
      inhalt.innerHTML = `<p class="hint">${this.laedt ? 'Stundenplan wird geholt …' : 'Keine Termine im Abo.'}</p>`;
      return;
    }
    this.buchFuehren();
    this._cache = null;
    // Was in einem Notizfeld getippt, aber noch nicht gesichert ist, vorher sichern
    inhalt.querySelectorAll('.plan-notiz[data-geaendert]').forEach(f => this.notizSpeichern(f));
    inhalt.innerHTML = this.schalter.checked ? this.wocheHtml() : this.heuteHtml();
    inhalt.querySelectorAll('.plan-notiz').forEach(f => this.notizHoehe(f));
    this.vollbildEinpassen();
    this.liveZeichnen();
  },

  /* ---------- Schwebende Anzeige: Jetzt und Als Nächstes ----------
     Ein kleiner Kasten rechts unten, in jedem Reiter: was gerade läuft (mit
     Restzeit und Balken) und was als Nächstes kommt (mit Countdown) – mit
     Raum, Thema, Notiz, Info, iPads, Start und Bildern. Ein Klick auf eine
     Stunde öffnet den heutigen Tag im Plan, ein Klick auf die Klasse die Klasse. Frischt sich jede halbe Minute
     auf. Am KL-Freitag zählen die Kurzstunden und die Klassenleiterstunde.
     Einklappbar zu einem kleinen Knopf, gemerkt je Gerät. */
  LIVE_KEY: 'schooltool-plan-live',

  /* Wirkliche Zeiten einer Stunde – am KL-Freitag die Kurzstunden */
  echteZeit(t) {
    const kurz = this.istKL(this.tagSchluessel(t.beginn)) && this.KURZ[this.uhr(t.beginn)];
    if (!kurz) return { von: t.beginn, bis: t.ende };
    const [v, b] = kurz.split('–');
    const um = hm => { const d = new Date(t.beginn); const [h, m] = hm.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
    return { von: um(v), bis: um(b) };
  },

  dauerText(ms) {
    const min = Math.max(0, Math.round(ms / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
  },

  /* Eine Stunde knapp: Fach, Klasse, Raum – darunter Thema, Notiz, Info, iPads, Knöpfe */
  liveStunde(t) {
    const cls = this.buchKlasse(t);
    const key = this.buchSchluessel(t);
    const rec = (cls && (cls.stundenbuch || {})[key]) || {};
    const getauscht = this.raumGetauscht(t);
    const klasse = this.klasseZu(t);
    const kText = this.klassenText(t);
    const kopf = t.aufsicht
      ? `<strong>Aufsicht</strong>${t.ort ? ' ' + this.esc(t.ort) : ''}`
      : `<strong>${this.esc(t.fach)} ${klasse && kText
          ? `<button type="button" class="plan-klasse" data-klasse="${this.esc(klasse.id)}" title="Zur Klasse „${this.esc(klasse.name)}“">${this.esc(kText)}</button>`
          : this.esc(kText)}</strong>` +
        (t.raum ? ` <span class="live-raum${getauscht ? ' getauscht' : ''}"${getauscht ? ` title="Sonst ${this.esc(getauscht)}"` : ''}>${this.esc(t.raum)}</span>` : '') +
        (t.sonder ? ' <span class="plan-marke sonder">Sonderstunde</span>' : '');
    const zeilen = [];
    let knoepfe = '';
    if (cls && !t.aufsicht) {
      const roh = this.themenDerStunde(cls, t);
      const themen = this.nummeriert(cls, key, roh.themen);
      const worte = themen.map(x => x.wort).join(' · ') + (rec.z && themen.length ? ' ' + rec.z : '');
      if (worte) zeilen.push(`<span class="live-thema${roh.vorschlag ? ' vorschlag' : ''}">${roh.vorschlag ? 'Vorschlag: ' : ''}${this.esc(worte)}</span>`);
      if (rec.s) zeilen.push(`<span class="live-notiz">${Icons.raw('pen')}${this.esc(rec.s)}</span>`);
      else {
        const zuletzt = this.letzterStand(cls, key, roh.themen);
        if (zuletzt) zeilen.push(`<span class="live-notiz zuletzt">zuletzt: ${this.esc(zuletzt)}</span>`);
      }
      if (rec.i) zeilen.push(`<span class="live-info">${Icons.raw('alert')}${this.esc(rec.i)}</span>`);
      const ipads = ((Classes.data && Classes.data.planIpads) || {})[key] || [];
      const koffer = id => (this.KOFFER.find(k => k.id === id) || { raum: id }).raum;
      if (ipads.length) zeilen.push(`<span class="live-ipads">${Icons.raw('check')}iPads: ${this.esc(ipads.map(koffer).join(', '))}</span>`);
      const start = themen.filter(x => x.topic && x.topic.haupt)
        .map(x => `<button type="button" class="small" data-oeffnen="${this.esc(x.topic.haupt)}" title="Starten: ${this.esc(x.topic.haupt)}">${Icons.raw('play')}${themen.length > 1 ? this.esc(x.wort) : 'Start'}</button>`).join('');
      const bilder = rec.bi && rec.bi.length
        ? `<button type="button" class="small" data-bilder="${this.esc(rec.bi.join(','))}" title="Bild zur Stunde groß zeigen">${Icons.raw('image')}${rec.bi.length > 1 ? rec.bi.length : ''}</button>` : '';
      knoepfe = start + bilder + this.trainerKnopf(t, cls);
    }
    return `<div class="live-stunde" data-livetag="${this.esc(this.tagSchluessel(t.beginn))}" title="Im Plan öffnen">
      <div class="live-wer">${kopf}</div>
      ${zeilen.length ? `<div class="live-zeilen">${zeilen.join('')}</div>` : ''}
      ${knoepfe ? `<div class="live-knoepfe">${knoepfe}</div>` : ''}
    </div>`;
  },

  liveZeichnen() {
    let box = document.getElementById('live-anzeige');
    if (!box) {
      box = document.createElement('aside');
      box.id = 'live-anzeige';
      box.className = 'live-anzeige';
      box.setAttribute('aria-label', 'Jetzt und als Nächstes');
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        const umschalten = e.target.closest('[data-live]');
        if (umschalten) {
          try { localStorage.setItem(this.LIVE_KEY, umschalten.dataset.live); } catch (err) { /* egal */ }
          this.liveZeichnen();
          return;
        }
        const bild = e.target.closest('[data-bilder]');
        if (bild) { this.bilderZeigen(bild.dataset.bilder.split(',')); return; }
        const datei = e.target.closest('[data-oeffnen]');
        if (datei) { Lessons.oeffnen(datei.dataset.oeffnen); return; }
        const zumTrainer = e.target.closest('[data-trainer]');
        if (zumTrainer) { this.trainerOeffnen(zumTrainer.dataset.trainer); return; }
        const zurKlasse = e.target.closest('[data-klasse]');
        if (zurKlasse) { this.klasseOeffnen(zurKlasse.dataset.klasse); return; }
        const stunde = e.target.closest('[data-livetag]');
        if (stunde) {
          document.querySelector('.tab-btn[data-tab="plan"]').click();
          this.ansicht('heute', stunde.dataset.livetag);
        }
      });
    }
    if (!this.abo() || !this.termine.length || !Classes.data) { box.hidden = true; return; }
    let zu = false;
    try { zu = localStorage.getItem(this.LIVE_KEY) === 'zu'; } catch (e) { /* egal */ }

    const jetzt = new Date();
    const heute = this.tagSchluessel(jetzt);
    const termine = this.alleTermine().filter(t => !t.entfaellt && t.ende > new Date(jetzt.getTime() - 3 * 3600e3))
      .map(t => ({ t, ...this.echteZeit(t) }));
    const laufend = termine.filter(x => x.von <= jetzt && x.bis > jetzt);
    const kommend = termine.filter(x => x.von > jetzt).sort((a, b) => a.von - b.von);
    const zuerst = kommend[0];
    const danach = zuerst ? kommend.filter(x => x.von.getTime() === zuerst.von.getTime()) : [];
    const kl = this.istKL(heute) ? { von: new Date(heute + 'T11:10'), bis: new Date(heute + 'T11:40') } : null;
    const klJetzt = kl && kl.von <= jetzt && kl.bis > jetzt;
    const klDanach = kl && kl.von > jetzt && (!zuerst || kl.von < zuerst.von);
    const klHtml = `<div class="live-stunde"><div class="live-wer"><strong>KL</strong> Klassenleiterstunde${this.klAnlass(heute) ? ' · ' + this.esc(this.klAnlass(heute)) : ''}</div></div>`;
    const nr = d => { const s = this.STUNDEN[this.uhr(d)]; return s && s !== 'Pause' ? s + ' · ' : ''; };

    // Jetzt
    let jetztHtml, kurzText;
    if (laufend.length || klJetzt) {
      const x = klJetzt ? kl : laufend[0];
      const anteil = Math.min(100, Math.max(0, (jetzt - x.von) / (x.bis - x.von) * 100));
      const rest = this.dauerText(x.bis - jetzt);
      kurzText = `${klJetzt ? 'KL' : this.esc(x.t.aufsicht ? 'Aufsicht' : this.klassenText(x.t) || x.t.fach)} · noch ${rest}`;
      jetztHtml = `<div class="live-teil jetzt">
        <div class="live-kopf"><span class="live-label">Jetzt</span><span class="live-zeit">${klJetzt ? '' : nr(x.t.beginn)}bis ${this.uhr(x.bis)} · noch <strong>${rest}</strong></span></div>
        <div class="live-balken"><span style="width:${anteil.toFixed(1)}%"></span></div>
        ${klJetzt ? klHtml : laufend.map(y => this.liveStunde(y.t)).join('')}
      </div>`;
    } else {
      const heuteNoch = (zuerst && this.tagSchluessel(zuerst.von) === heute) || klDanach;
      const bis = klDanach ? kl.von : zuerst && zuerst.von;
      const vorher = termine.some(x => x.bis <= jetzt && this.tagSchluessel(x.von) === heute);
      const text = !heuteNoch ? (vorher ? 'Für heute fertig' : 'Heute kein Unterricht')
        : vorher ? `Pause bis ${this.uhr(bis)}` : `Frei bis ${this.uhr(bis)}`;
      kurzText = heuteNoch ? `${vorher ? 'Pause' : 'Frei'} · noch ${this.dauerText(bis - jetzt)}` : text;
      jetztHtml = `<div class="live-teil jetzt frei">
        <div class="live-kopf"><span class="live-label">Jetzt</span>${heuteNoch ? `<span class="live-zeit">noch <strong>${this.dauerText(bis - jetzt)}</strong></span>` : ''}</div>
        <div class="live-frei">${this.esc(text)}</div>
      </div>`;
    }

    // Als Nächstes
    let danachHtml = '';
    if (klDanach) {
      danachHtml = `<div class="live-teil danach">
        <div class="live-kopf"><span class="live-label">Als Nächstes</span><span class="live-zeit">11:10 · in <strong>${this.dauerText(kl.von - jetzt)}</strong></span></div>
        ${klHtml}</div>`;
    } else if (danach.length) {
      const x = danach[0];
      const tag = this.tagSchluessel(x.von);
      const morgen = this.tagSchluessel(new Date(jetzt.getTime() + 864e5));
      const wann = tag === heute ? `in <strong>${this.dauerText(x.von - jetzt)}</strong>` : tag === morgen ? 'morgen' : this.tagName(x.von);
      danachHtml = `<div class="live-teil danach">
        <div class="live-kopf"><span class="live-label">Als Nächstes</span><span class="live-zeit">${nr(x.t.beginn)}${this.uhr(x.von)} · ${wann}</span></div>
        ${danach.map(y => this.liveStunde(y.t)).join('')}
      </div>`;
    }

    box.hidden = false;
    box.classList.toggle('zu', zu);
    box.innerHTML = zu
      ? `<button type="button" class="live-pille" data-live="auf" title="Jetzt &amp; als Nächstes aufklappen">${Icons.raw('timer')}<span>${kurzText}</span></button>`
      : `<button type="button" class="live-einklappen" data-live="zu" title="Einklappen" aria-label="Einklappen">${Icons.raw('chevronDown')}</button>${jetztHtml}${danachHtml}`;
  },

  /* Heute/Woche umschalten. Heute ohne Tag = der aktuelle Tag (Taste H);
     mit Tag = genau dieser Tag (Klick auf den Tag im Wochenkopf). Die Woche
     öffnet dort, wo der gezeigte Tag liegt. */
  ansicht(art, tag) {
    if (art === 'heute') {
      this.tagWahl = tag && tag !== this.tagSchluessel(new Date()) ? tag : null;
    } else {
      const basis = this.wochenBasis();
      this.wochenVersatz = this.tagWahl
        ? Math.round((this.montag(new Date(this.tagWahl + 'T12:00')) - basis) / (7 * 864e5)) : 0;
    }
    this.schalter.checked = art === 'woche';
    localStorage.setItem(this.ANSICHT_KEY, art);
    this.render();
  },

  wochenBasis() {
    const jetzt = new Date();
    // Am Wochenende gleich die kommende Woche zeigen
    return this.montag(new Date(jetzt.getTime() + ([0, 6].includes(jetzt.getDay()) ? 2 * 864e5 : 0)));
  },

  /* Tagesansicht: zum vorigen/nächsten Tag mit Stunden */
  tag(schritt) {
    const tage = [...new Set(this.alleTermine().map(t => this.tagSchluessel(t.beginn)))].sort();
    const jetzt = this.gezeigterTag || this.tagSchluessel(new Date());
    const ziel = schritt > 0 ? tage.find(d => d > jetzt) : tage.filter(d => d < jetzt).pop();
    if (!ziel) return;
    this.tagWahl = ziel === this.tagSchluessel(new Date()) ? null : ziel;
    this.render();
  },

  woche(schritt) {
    const g = this.wochenGrenzen || {};
    if (schritt < 0 && !g.zurueck) return;
    if (schritt > 0 && !g.vor) return;
    this.wochenVersatz += schritt;
    this.render();
  },

  /* ←/→ blättern Wochen bzw. Tage – auch im Vollbild. Ist man gerade oben
     mit den Pfeilen über die Reiter unterwegs (Markierung sichtbar), geht es
     dort weiter; ↓ holt die Pfeile in den Plan, Esc gibt sie zurück. */
  pfeilTaste(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(e.key)) return false;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
    if (!this.el || !this.el.classList.contains('active')) return false;
    if (document.getElementById('plan-bild').open) return false;
    const ziel = e.target;
    if (ziel && ziel.closest && ziel.closest('input, textarea, select, [contenteditable="true"]')) return false;
    const html = document.documentElement;
    if (html.classList.contains('locked')) return false;
    let voll = document.fullscreenElement || document.webkitFullscreenElement;
    if (voll === document.documentElement) voll = null;     // ganze Seite: wie ohne Vollbild
    if (voll && voll !== this.karte) return false;
    const obenUnterwegs = !voll && typeof Tasten !== 'undefined' && Tasten.ebene === 'oben' &&
      html.classList.contains('tasten-oben');
    if (e.key === 'ArrowDown') {
      if (!obenUnterwegs) return false;
      Tasten.setzen('unten', false);
    } else {
      if (obenUnterwegs) return false;
      const schritt = e.key === 'ArrowRight' ? 1 : -1;
      if (this.schalter.checked) this.woche(schritt); else this.tag(schritt);
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  },

  /* Im Vollbild passt der ganze Plan auf den Bildschirm: zu groß → verkleinern,
     statt scrollen zu müssen. Außerhalb des Vollbilds normale Größe. */
  /* schritt −1/+1: eine Stufe kleiner/größer, 0: zurück auf 100 % */
  groesseStellen(schritt) {
    const i = this.GROESSEN.indexOf(this.groesse);
    const neu = schritt === 0 ? 1 : this.GROESSEN[Math.max(0, Math.min(this.GROESSEN.length - 1, (i < 0 ? this.GROESSEN.indexOf(1) : i) + schritt))];
    this.groesse = neu;
    try { localStorage.setItem(this.GROESSE_KEY, String(neu)); } catch (e) { /* egal */ }
    this.groesseAnwenden();
  },

  groesseAnwenden() {
    const inhalt = document.getElementById('plan-inhalt');
    const voll = this.karte && (document.fullscreenElement || document.webkitFullscreenElement) === this.karte;
    if (inhalt) inhalt.style.zoom = !voll && this.groesse !== 1 ? String(this.groesse) : '';
    const wert = document.getElementById('plan-groesse-wert');
    if (wert) wert.textContent = Math.round(this.groesse * 100) + ' %';
    const kl = document.getElementById('plan-kleiner'), gr = document.getElementById('plan-groesser');
    if (kl) kl.disabled = this.groesse <= this.GROESSEN[0];
    if (gr) gr.disabled = this.groesse >= this.GROESSEN[this.GROESSEN.length - 1];
  },

  vollbildEinpassen() {
    const k = this.karte;
    if (!k) return;
    const voll = (document.fullscreenElement || document.webkitFullscreenElement) === k;
    k.style.zoom = '';
    this.groesseAnwenden();
    if (!voll) return;
    // „Planen“ soll das Raster nicht verschieben: den Zoom so rechnen wie ohne Planen
    const inhalt = document.getElementById('plan-inhalt');
    let mitPlanen = null;
    if (this.planenSchalter.checked) {
      mitPlanen = inhalt.innerHTML;
      this.planenSchalter.checked = false;
      this._cache = null;
      inhalt.innerHTML = this.schalter.checked ? this.wocheHtml() : this.heuteHtml();
      inhalt.querySelectorAll('.plan-notiz').forEach(f => this.notizHoehe(f));
      this.planenSchalter.checked = true;
      this._cache = null;
    }
    /* Größter Zoom, bei dem alles ohne Rollen passt – auch größer als 1, damit
       auf einem großen Bildschirm nicht alles winzig in der oberen Hälfte steht.
       Das Raster ist flüssig, die Höhe hängt also vom Zoom ab: darum ausprobieren. */
    const passt = z => {
      k.style.zoom = z;
      return k.scrollHeight <= k.clientHeight + 1 && k.scrollWidth <= k.clientWidth + 1;
    };
    let lo = 0.4, hi = 2.2;
    if (!passt(hi)) {
      for (let i = 0; i < 9; i++) { const mitte = (lo + hi) / 2; if (passt(mitte)) lo = mitte; else hi = mitte; }
      k.style.zoom = lo.toFixed(3);
    }
    if (mitPlanen !== null) {
      inhalt.innerHTML = mitPlanen;
      inhalt.querySelectorAll('.plan-notiz').forEach(f => this.notizHoehe(f));
    }
  },

  vollbild() {
    if ((document.fullscreenElement || document.webkitFullscreenElement) === this.karte) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    const rein = this.karte.requestFullscreen || this.karte.webkitRequestFullscreen;
    if (!rein) { alert('Dieser Browser kann den Vollbildmodus hier nicht anzeigen.'); return; }
    const p = rein.call(this.karte);
    if (p && p.catch) p.catch(err => alert('Vollbild nicht möglich: ' + err.message));
  },

  /* ---------- Klassenbuch: jede erfasste Stunde einer Klasse ----------
     Unter Klassen → Klassenbuch als Tabelle, dort auch zum Drucken bzw. als PDF. */
  buchZeilen(cls) {
    this.buchFuehren();
    this._cache = null;
    const jetzt = new Date();
    let gehalten = 0, entfallen = 0;
    const zeilen = Object.entries(cls.stundenbuch || {})
      .filter(([, r]) => r.e).sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([key, r]) => {
        const [tag, zeit] = key.split(' ');
        const datum = new Date(tag + 'T' + zeit);
        const t = { beginn: datum, ende: new Date(tag + 'T' + r.e), entfaellt: !!r.x };
        const roh = r.th ? r.th.map(x => this.themaAus(cls, x.id, x.w)) : this.themenDerStunde(cls, t, jetzt).themen;
        const themen = this.nummeriert(cls, key, roh).map(x => x.wort);
        if (r.z && themen.length) themen[themen.length - 1] += ' ' + r.z;
        if (r.x) entfallen++; else gehalten++;
        const nr = this.STUNDEN[zeit];
        return {
          key, entfallen: !!r.x, nr: r.x ? '' : gehalten,
          datum: datum.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }),
          stunde: nr && nr !== 'Pause' ? nr : zeit,
          thema: themen.join(' · '), stand: r.s || '', info: r.i || '', raum: r.r || '',
        };
      });
    return { zeilen, gehalten, entfallen };
  },

  klassenbuchZeigen() {
    const ziel = document.getElementById('klassenbuch-tabelle');
    const cls = Classes.currentClass();
    if (!ziel || !cls) return;
    const { zeilen, gehalten, entfallen } = this.buchZeilen(cls);
    document.getElementById('klassenbuch-summe').textContent = zeilen.length
      ? `${gehalten} Stunden gehalten` + (entfallen ? ` · ${entfallen} entfallen` : '') : '';
    document.getElementById('btn-klassenbuch-druck').disabled = !zeilen.length;
    if (!zeilen.length) {
      ziel.innerHTML = `<p class="hint">Noch keine Stunden erfasst. Das Klassenbuch füllt sich aus dem
        Stundenplan (Reiter Plan): Jede vergangene Stunde dieser Klasse kommt von selbst hinein.</p>`;
      return;
    }
    const mitInfo = zeilen.some(z => z.info);
    ziel.innerHTML = `<table class="klassenbuch">
      <thead><tr><th class="num">Nr.</th><th>Datum</th><th>Std.</th><th>Thema</th><th>Notiz</th>${mitInfo ? '<th>Info</th>' : ''}<th>Raum</th></tr></thead>
      <tbody>${zeilen.map(z => `<tr class="${z.entfallen ? 'entfallen' : ''}" data-buch="${this.esc(z.key)}" title="Klicken zum Bearbeiten">
        <td class="num">${z.nr}</td><td>${this.esc(z.datum)}</td><td>${this.esc(z.stunde)}</td>
        <td>${z.entfallen ? '<em>entfallen</em>' : this.esc(z.thema) || '<span class="hint">–</span>'}</td>
        <td>${z.entfallen ? '' : this.esc(z.stand)}</td>${mitInfo ? `<td>${this.esc(z.info)}</td>` : ''}<td>${this.esc(z.raum)}</td>
      </tr>`).join('')}</tbody></table>`;
  },

  buchDrucken(cls) {
    if (!cls) return;
    const { zeilen, gehalten, entfallen } = this.buchZeilen(cls);
    if (!zeilen.length) { alert('Für diese Klasse sind noch keine Stunden erfasst.'); return; }
    const mitInfo = zeilen.some(z => z.info);
    const spalten = [{ titel: 'Nr.', cls: 'num' }, { titel: 'Datum' }, { titel: 'Std.' }, { titel: 'Thema' }, { titel: 'Notiz' }];
    if (mitInfo) spalten.push({ titel: 'Info' });
    spalten.push({ titel: 'Raum' });
    Band.printHtml(`Klassenbuch ${cls.name}`, Band.printTable(spalten, zeilen.map(z => [
      z.nr, Band.esc(z.datum), Band.esc(z.stunde),
      z.entfallen ? '<em>entfallen</em>' : Band.esc(z.thema),
      z.entfallen ? '' : Band.esc(z.stand),
      ...(mitInfo ? [Band.esc(z.info)] : []),
      Band.esc(z.raum),
    ]), 'kompakt'),
      `${gehalten} Stunden gehalten` + (entfallen ? ` · ${entfallen} entfallen` : '') +
      (cls.year ? ` · Schuljahr ${cls.year}` : ''));
  },

  heuteHtml() {
    const jetzt = new Date();
    const heute = this.tagSchluessel(jetzt);
    const alle = this.alleTermine();
    const tage = [...new Set(alle.map(t => this.tagSchluessel(t.beginn)))].sort();
    // Heute – oder, wenn heute nichts mehr ist (Wochenende, nach Schulschluss),
    // der nächste Schultag. Aus der Wochenansicht gewählt: genau dieser Tag.
    const offenHeute = this.termine.some(t => this.tagSchluessel(t.beginn) === heute && t.ende > jetzt);
    const tag = this.tagWahl || (offenHeute ? heute : tage.find(d => d > heute));
    this.gezeigterTag = tag;
    if (!tag) return '<p class="hint">Im Abo stehen keine kommenden Stunden.</p>';
    const liste = alle.filter(t => this.tagSchluessel(t.beginn) === tag);
    const davor = tage.some(d => d < tag), danach = tage.some(d => d > tag);

    // „Jetzt / Als Nächstes“ steht seit v400 als schwebende Anzeige rechts unten (alle Reiter)
    const kopf = '';

    const datum = this.datum(tag.replace(/-/g, ''));
    // KL-Freitag: Kurzstunden-Zeiten, die KL-Stunde zwischen 4. und 5. Stunde
    const kl = this.istKL(tag);
    const anlass = kl ? this.klAnlass(tag) : '';
    const klZeile = `<li class="plan-kl"><span class="plan-nr">KL</span><span class="plan-zeit">11:10–11:40</span>
        <span class="plan-wer">Klassenleiterstunde${anlass ? ` · <span class="plan-kl-anlass">${this.esc(anlass)}</span>` : ''}</span></li>`;
    let klDrin = !kl;
    const zeilen = liste.map(t => {
      const b = this.baustein(t, jetzt, true);
      const vorbei = t.ende <= jetzt ? ' vorbei' : '';
      const zeit = kl && this.KURZ[this.uhr(t.beginn)] || `${this.uhr(t.beginn)}–${this.uhr(t.ende)}`;
      const vor = !klDrin && this.uhr(t.beginn) >= '11:30' ? (klDrin = true, klZeile) : '';
      return `${vor}<li class="${b.klassenName}${vorbei}"${b.attr}>
        ${this.stunde(t.beginn)}<span class="plan-zeit">${zeit}</span>
        <span class="plan-wer">${b.wer}</span>${b.raum}${b.marken}
      </li>`;
    }).join('') + (klDrin ? '' : klZeile);

    // Änderungen der kommenden Tage, damit nichts überrascht
    const spaeter = this.tagWahl ? [] : this.termine.filter(t => this.tagSchluessel(t.beginn) > tag &&
      (t.entfaellt || t.sonder || this.raumGetauscht(t)));
    const aenderungen = spaeter.length ? `<h3 class="plan-zwischen">Änderungen der nächsten Tage</h3>
      <ul class="plan-liste">${spaeter.map(t => {
        const b = this.baustein(t);
        return `<li class="${b.klassenName}">
          <span class="plan-zeit">${this.tagName(t.beginn)} ${this.uhr(t.beginn)}</span>
          <span class="plan-wer">${b.wer}</span>${b.raum}${b.marken}
        </li>`;
      }).join('')}</ul>` : '';

    const name = tag === heute ? 'Heute' : this.tagWahl ? '' : 'Nächster Schultag';
    const aboEnde = this.letzterAboTag();
    const vorschau = aboEnde && tag > aboEnde;
    const istFrei = this.istFrei(tag);
    // Nach Schulschluss zeigt „Heute“ schon den nächsten Tag – der Knopf gilt dann für heute
    const kbTag = this.klassenbuchStunden(tag).length ? tag
      : !this.tagWahl && this.klassenbuchStunden(heute).length ? heute : null;
    const tagKopf = `<div class="plan-wochen-nav plan-tag-nav">
      <button type="button" class="small" data-tagnav="-1" ${davor ? '' : 'disabled'} aria-label="Tag zurück">‹</button>
      <button type="button" class="small" data-tagnav="1" ${danach ? '' : 'disabled'} aria-label="Tag vor">›</button>
      <button type="button" class="small plan-ansicht-knopf" data-zur-woche title="Zur Woche dieses Tags (Taste W)">Woche</button>
      <h3 class="plan-zwischen plan-nav-titel">${name ? name + ', ' : ''}${this.tagName(datum)}</h3>
      ${this.tagWahl ? '<button type="button" class="small" data-tag="" title="Zurück zum heutigen Tag (Taste H)">Heute</button>' : ''}
      ${this.tagNotiz(tag) ? '' : `<button type="button" class="small plan-tagnotiz-plus" data-tagnotiz="${tag}" title="Eintrag für den ganzen Tag (Bühnenaufbau, Schulfest …)" aria-label="Eintrag für den Tag">${Icons.raw('plus')}</button>`}
      ${kbTag ? `<button type="button" class="small" data-kbtag="${kbTag}" title="Alle Stunden ${kbTag === heute ? 'von heute' : 'dieses Tags'} ins Klassenbuch: Thema eintragen (nie die Notiz) und Anwesenheit bestätigen (geht erst ab Stundenbeginn) – im Schulmanager-Tab dann das Lesezeichen anklicken">${Icons.raw('book')}${kbTag === heute ? 'Heute alles eintragen' : 'Klassenbuch eintragen'}</button>` : ''}
      ${datum.getDay() === 5 && !istFrei ? `<button type="button" class="small${kl ? ' plan-kl-an' : ''}" data-kl="${tag}" title="${kl ? 'Kurzstunden mit Klassenleiterstunde 11:10–11:40 – anklicken: an diesem Freitag doch nicht' : 'An diesem Freitag ist Klassenleiterstunde (Kurzstunden)'}">${kl ? 'KL-Freitag ✓' : 'KL-Stunde?'}</button>` : ''}
      ${vorschau ? `<span class="plan-vorschau-hinweis" title="Noch nicht im Schulmanager-Abo – aus der Regelwoche">Vorschau</span>
      <button type="button" class="small" data-frei="${tag}" title="Ferien oder Feiertag: an diesem Tag keine Stunden vorsehen">${istFrei ? 'Doch Unterricht' : 'Tag frei'}</button>` : ''}
    </div>`;
    const notiz = this.tagNotiz(tag);
    const tagNotiz = notiz
      ? `<button type="button" class="plan-tagnotiz" data-tagnotiz="${tag}" title="Eintrag für den ganzen Tag – klicken zum Ändern">${Icons.raw('alert')}${this.esc(notiz)}</button>`
      : '';
    return `${kopf}${tagKopf}${tagNotiz}
      <ul class="plan-liste">${zeilen.length ? zeilen : `<li class="hint">${istFrei ? this.esc(this.ferienName(tag) || 'Als unterrichtsfrei markiert.') : 'Keine Stunden an diesem Tag.'}</li>`}</ul>${aenderungen}`;
  },

  wocheHtml() {
    const jetzt = new Date();
    const mo = new Date(this.wochenBasis());
    mo.setDate(mo.getDate() + 7 * this.wochenVersatz);
    const sa = new Date(mo);
    sa.setDate(sa.getDate() + 5);
    const alle = this.alleTermine();
    const woche = alle.filter(t => t.beginn >= mo && t.beginn < sa);

    const erster = this.montag(alle[0].beginn);
    const letzter = this.montag(alle[alle.length - 1].beginn);
    const zurueck = mo > erster, vor = mo < letzter;
    this.wochenGrenzen = { zurueck, vor };
    const fr = new Date(mo);
    fr.setDate(fr.getDate() + 4);
    const titel = this.wochenVersatz === 0 ? 'Diese Woche'
      : this.wochenVersatz === 1 ? 'Nächste Woche'
      : this.wochenVersatz === -1 ? 'Letzte Woche' : 'Woche';
    // Tage nach dem Abo kommen aus der Regelwoche; Ferien markiert man hier
    const aboEnde = this.letzterAboTag();
    const vorschauTage = [0, 1, 2, 3, 4].map(i => { const d = new Date(mo); d.setDate(d.getDate() + i); return this.tagSchluessel(d); })
      .filter(tag => aboEnde && tag > aboEnde);
    const alleFrei = vorschauTage.length && vorschauTage.every(tag => this.istFrei(tag));
    const nav = `<div class="plan-wochen-nav">
      <button type="button" class="small" data-woche="-1" ${zurueck ? '' : 'disabled'} aria-label="Woche zurück">‹</button>
      <button type="button" class="small" data-woche="1" ${vor ? '' : 'disabled'} aria-label="Woche vor">›</button>
      <button type="button" class="small plan-ansicht-knopf" data-tag="" title="Heute als Tagesansicht (Taste H)">Heute</button>
      <span class="plan-nav-titel"><strong>${titel}</strong> <span class="hint">${mo.getDate()}.${mo.getMonth() + 1}. – ${fr.getDate()}.${fr.getMonth() + 1}.</span></span>
      ${this.klassenbuchWocheStunden(this.tagSchluessel(mo)).length ? `<button type="button" class="small" data-kbwoche="${this.tagSchluessel(mo)}" title="Alle Stunden dieser Woche bis heute ins Klassenbuch: Thema eintragen (nie die Notiz) und Anwesenheit bestätigen – schon Eingetragenes bleibt, wie es ist. Im Schulmanager-Tab dann das Lesezeichen anklicken (ab v470 neu in die Leiste ziehen).">${Icons.raw('book')}Woche eintragen</button>` : ''}
      ${vorschauTage.length ? `<span class="plan-vorschau-hinweis" title="Noch nicht im Schulmanager-Abo – aus der Regelwoche. Entfall und Vertretung kommen, sobald das Abo die Woche enthält.">Vorschau</span>
      <button type="button" class="small" data-frei="${vorschauTage.join(',')}" title="Ferien oder Feiertage: an diesen Tagen keine Stunden vorsehen">${alleFrei ? 'Doch Unterricht' : 'Woche frei'}</button>` : ''}
    </div>`;
    // Ganz ohne Stunden und ohne freie Tage: nichts zu zeigen. Ferienwochen bekommen das Raster
    // mit den markierten Tagen, damit man die Ferien im Kalender sieht.
    const tageDerWoche = [0, 1, 2, 3, 4].map(i => { const d = new Date(mo); d.setDate(d.getDate() + i); return this.tagSchluessel(d); });
    if (!woche.length && !tageDerWoche.some(tag => this.istFrei(tag))) return nav + '<p class="hint">Für diese Woche stehen keine Stunden im Plan.</p>';

    // Nachmittag zugeklappt: Aufsicht, Vertretung, Sonder- und geänderte Stunden
    // stehen trotzdem da – die darf man nicht verpassen
    const besonders = t => !t.entfaellt && (t.aufsicht || t.sonder || t.extra ||
      t.art === 'changedLesson' || t.art === 'specialLesson' || /supervision|substitution/i.test(t.art || ''));
    const nachmittagWichtig = z => woche.some(t => this.uhr(t.beginn) === z && besonders(t));
    const zugeklappt = this.nachmittagSchalter.checked ? 0
      : woche.filter(t => this.uhr(t.beginn) >= '13:00' && !t.entfaellt && !nachmittagWichtig(this.uhr(t.beginn))).length;
    // Alle Stunden 1–6 als Zeilen – auch leere, damit man dort eine Stunde anlegen kann
    const regulaer = Object.entries(this.STUNDEN).filter(([z, n]) => /^[1-6]\./.test(n)).map(([z]) => z);
    const zeiten = [...new Set([...woche.map(t => this.uhr(t.beginn)), ...regulaer])].sort()
      .filter(z => this.nachmittagSchalter.checked || z < '13:00' || nachmittagWichtig(z));
    const heute = this.tagSchluessel(jetzt);
    const tage = [0, 1, 2, 3, 4].map(i => { const d = new Date(mo); d.setDate(d.getDate() + i); return d; });
    const kopf = '<div class="plan-ecke"></div>' + tage.map(d =>
      `<button type="button" class="plan-tagkopf${this.tagSchluessel(d) === heute ? ' heute' : ''}" data-tag="${this.tagSchluessel(d)}" title="Diesen Tag als Tagesansicht">${this.tagName(d)}${this.istKL(this.tagSchluessel(d)) ? ` <span class="plan-kl-marke" data-kluebersicht title="Klassenleiterstunde 11:10–11:40, Kurzstunden${this.klAnlass(this.tagSchluessel(d)) ? ' – ' + this.esc(this.klAnlass(this.tagSchluessel(d))) : ''} – anklicken: alle KL-Stunden">KL${this.klAnlass(this.tagSchluessel(d)) ? ' ★' : ''}</span>` : ''}${this.istFrei(this.tagSchluessel(d)) ? ` <span class="plan-frei">${this.esc(this.ferienName(this.tagSchluessel(d)) || 'frei')}</span>` : ''}${this.tagNotiz(this.tagSchluessel(d)) ? `<span class="plan-tagnotiz-klein" data-tagnotiz="${this.tagSchluessel(d)}" title="Eintrag für den Tag – klicken zum Ändern">${this.esc(this.tagNotiz(this.tagSchluessel(d)))}</span>` : ''}</button>`).join('');
    const zellen = zeiten.map(z => {
      const zeile = tage.map(d => {
        const tag = this.tagSchluessel(d);
        const hier = woche.filter(t => this.tagSchluessel(t.beginn) === tag && this.uhr(t.beginn) === z);
        // Leeres Feld einer Unterrichtsstunde: hier lässt sich eine Stunde anlegen
        const leer = !hier.length && /\d\./.test(this.STUNDEN[z] || '') && !this.istFrei(tag)
          ? ` data-leer="${tag} ${z}" title="Zusätzliche Stunde anlegen"` : '';
        // Ferien und Feiertage: Spalte markiert, in der ersten Zeile der Name
        const frei = this.istFrei(tag) && !hier.length;
        const name = frei && z === zeiten[0] ? `<div class="plan-ferien">${this.esc(this.ferienName(tag) || 'unterrichtsfrei')}</div>` : '';
        // KL-Freitag: die Klassenleiterstunde liegt zwischen 4. und 5. Stunde – als Kasten unter der 4.
        const kl = z === '10:45' && this.istKL(tag)
          ? `<div class="plan-kl-kasten" title="Klassenleiterstunde nach der 4. Stunde, an diesem Tag Kurzstunden"><strong>KL</strong> 11:10–11:40 Klassenleiterstunde${this.klAnlass(tag) ? `<span class="plan-kl-anlass">${this.esc(this.klAnlass(tag))}</span>` : ''}</div>` : '';
        // KL-Freitag: Kurzstunden – die echte Anfangszeit steht an jeder Stunde
        const kurz = this.istKL(tag) && this.KURZ[z];
        const ab = kurz ? `<span class="plan-kurz-zeit" title="Kurzstunde ${kurz}">${kurz.split('–')[0]}</span>` : '';
        return `<div class="plan-zelle${tag === heute ? ' heute' : ''}${frei ? ' frei' : ''}"${leer}>${name}${hier.map(t => {
          const b = this.baustein(t, jetzt, 'start');
          return `<div class="${b.klassenName}"${b.attr}>${t.aufsicht ? '' : ab}<span class="plan-wer">${b.wer}</span>${b.raum}${b.marken}</div>`;
        }).join('')}${kl}</div>`;
      }).join('');
      const nr = this.STUNDEN[z];
      return `<div class="plan-uhr">${nr ? `<strong class="plan-nr${nr === 'Pause' ? ' pause' : ''}">${nr}</strong>` : ''}${z}</div>${zeile}`;
    }).join('');
    const nm = this.nachmittagSchalter.checked;
    const nachmittag = `<button type="button" class="small plan-nachmittag-knopf" data-nachmittag
      title="${nm ? 'Nachmittag (ab der 7. Stunde) wieder zuklappen' : 'Nachmittag (ab der 7. Stunde) aufklappen'}">${nm ? '−' : '＋'} 7.–8. Stunde${zugeklappt ? ` (${zugeklappt})` : ''}</button>`;
    return `${nav}<div class="plan-raster-huelle"><div class="plan-raster">${kopf}${zellen}</div></div>${nachmittag}`;
  },
};
