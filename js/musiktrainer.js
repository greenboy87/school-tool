/* music-trainer (Reiter Klassen → music-trainer, dazu eine Karte unter Extras).

   Die Kinder spielen auf greenboy87.github.io/music-trainer unter einem
   Pseudonym wie „PandaGeige42“. Auf dem Server (Cloudflare-Worker, siehe
   music-trainer/ANLEITUNG.md) liegen nur Pseudonym, Klasse und Ergebnisse –
   keine Namen. Wer hinter welchem Pseudonym steckt, steht nur hier:
     cls.musiktrainer = { id, passwort }      Klasse auf dem Server
     schueler.mt      = { id, name }          Pseudonym des Kindes
   Das reist mit den Klassendaten verschlüsselt im Sync. Geht es verloren,
   bleiben die Sterne auf dem Server, lassen sich aber niemandem mehr zuordnen.

   Eigene Zugänge (etwa für die eigenen Kinder) liegen in
     data.musiktrainer.gruppen = [{ id, name, passwort, kinder: [{ id, name }] }]

   Gelesen wird nur auf Knopfdruck bzw. beim Öffnen des Reiters, je Klasse
   wenige Kilobyte; Firebase ist nicht beteiligt. */

/* Muss zur Spielliste in music-trainer/js/spiele.js und notenspiele.js passen. Neue Stufen
   hängen hinten an, weil Ergebnisse und „benotung“ an der Stufennummer hängen; „reihe“
   gibt wie im music-trainer die Reihenfolge zum Anzeigen. */
const MT_SPIELE = (() => {
  const vier = { stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi'] };
  // Stammtöne: Junior 2 und Anfänger 2 kamen im November 2026 dazu
  const sechs = { stufen: ['Junior 1', 'Anfänger 1', 'Fortgeschritten', 'Profi', 'Junior 2', 'Anfänger 2'], reihe: [0, 4, 1, 5, 2, 3] };
  const noten = (art, bereich, stufen) => [
    ['lesen', 'Noten lesen'], ['blitz', 'Blitzlesen'], ['taste', 'Note → Taste'],
    ['schreiben', 'Noten schreiben'], ['kette', 'Notenkette'],
  ].map(([id, titel]) => ({ id: `${art}-${id}`, bereich, titel, ...stufen }));
  return [
    ...noten('stamm', 'Stammtöne', sechs),
    ...noten('vz', 'Vorzeichen', vier),
    // Klasse 6 „Tonhöhen, Oktavlagen & Bassschlüssel“ (November 2026)
    ...noten('bass', 'Bassschlüssel', vier),
    ...noten('bassvz', 'Bassschlüssel Vorzeichen', vier),
    // Klaviersystem: Violin- und Bassschlüssel zusammen (Dezember 2026)
    ...noten('ksys', 'Klaviersystem', { stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi', 'Profi 2'] }),
    ...[['etage', 'Welche Etage?'], ['name', 'Name mit Oktave'], ['taste', 'Note → Taste'], ['schreiben', 'Noten schreiben'],
      ['detektiv', 'Oktav-Detektiv'], ['platz', 'Gleicher Platz – anderer Ton']]
      .map(([id, titel]) => ({ id: `okt-${id}`, bereich: 'Oktavlagen', titel, ...vier })),
    { id: 'hoch-tief', bereich: 'Hören', titel: 'Hoch oder tief?', stufen: ['Große Sprünge', 'Kleine Schritte', 'Ganz knapp'] },
    { id: 'intervall', bereich: 'Hören', titel: 'Intervall-Ohr', stufen: ['Prime, Quinte, Oktave', 'Dazu Terz und Quarte', 'Alle Intervalle', 'In Noten: Sekunde bis Quinte', 'In Noten: bis zur Oktave'] },
    { id: 'dur-moll', bereich: 'Hören', titel: 'Akkorde hören', stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi', 'Profi 2', 'Profi 3'] },
    { id: 'hoerdiktat', bereich: 'Hören', titel: 'Hördiktat', stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi'] },
    // Welche Melodie? (Dezember 2026): Melodie hören, aus drei Notenzeilen die richtige wählen
    { id: 'melodie-wahl', bereich: 'Hören', titel: 'Welche Melodie?', stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi'] },
    { id: 'instrumente', bereich: 'Hören', titel: 'Instrumente erkennen', stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi'] },
    { id: 'stilrichtungen', bereich: 'Hören', titel: 'Stilrichtungen', stufen: ['Junior', 'Anfänger', 'Fortgeschritten', 'Profi'] },
    { id: 'spielweisen', bereich: 'Hören', titel: 'Wie entsteht der Ton?', stufen: ['Junior', 'Anfänger', 'Fortgeschritten'] },
    // Rhythmus-Detektiv: seit November 2026 je sechs Stufen für Klasse 5, Klasse 6 und Profi (die ersten drei gab es schon)
    { id: 'rhythmus-detektiv', bereich: 'Rhythmus', titel: 'Rhythmus-Detektiv', stufen: [1, 2, 3, 4, 5, 7].map(n => `Klasse 5 · ${n}`).concat([1, 2, 3, 4, 5, 6].map(n => `Klasse 6 · ${n}`), [1, 2, 3, 4, 5, 6].map(n => `Profi · ${n}`), ['Klasse 5 · 6', 'Profi · 7']),
      reihe: [0, 1, 2, 3, 4, 18, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19] },
    { id: 'rhythmus-bauen', bereich: 'Rhythmus', titel: 'Rhythmus nachbauen', stufen: ['Eine Lücke', 'Zwei Lücken', 'Ein halber Takt', 'Ein ganzer Takt', 'Zwei ganze Takte', 'Ohne Hilfe: ein Takt', 'Ohne Hilfe: zwei Takte', 'Ohne Hilfe: drei Takte'] },
    { id: 'rhythmus-echo', bereich: 'Rhythmus', titel: 'Rhythmus-Echo', stufen: ['Halbe und Viertel', 'Dazu Achtel', 'Nur nach Gehör'] },
    { id: 'taktfuehler', bereich: 'Rhythmus', titel: 'Taktgefühl', stufen: ['Mit Betonung', 'Mit Begleitung', 'Schnell'] },
    // Rhythmus Prüfung (music-trainer js/pruefung.js), zwei getrennte Einträge:
    // „Sterne sammeln“ – beste Runde je Zeile, Stufe 0–4 = Klasse 5 Note 5–1, 5–9 = Klasse 6 Note 5–1;
    // „Prüfung“ – Endnote jeder abgelegten Prüfung (Sterne = 7 − Note), Stufe 0 = Klasse 5, 1 = Klasse 6
    { id: 'rhythmus-pruefung', bereich: 'Rhythmus', titel: 'Rhythmus Prüfung · Sterne sammeln',
      stufen: [5, 6].flatMap(k => [5, 4, 3, 2, 1].map(n => `Klasse ${k} · Note ${n}`)) },
    { id: 'rhythmus-pruefung-note', bereich: 'Rhythmus', titel: 'Rhythmus Prüfung · Prüfung', stufen: ['Klasse 5', 'Klasse 6'] },
    // Klavier-Prüfung (music-trainer js/klavierpruefung.js), „Mitspielen“ gewertet:
    // Stufe 0 = rechte Hand, 1 = linke Hand, 2 = beide
    { id: 'klavier-pruefung', bereich: 'Piano', titel: 'In the End', stufen: ['Rechte Hand', 'Linke Hand', 'Beide Hände'] },
    // Jingle Bells (Weihnachten, im music-trainer nur Nov–Jan sichtbar): Stufe 0 = Melodie (rechte Hand)
    { id: 'klavier-jingle-bells', bereich: 'Piano', titel: 'Jingle Bells', stufen: ['Melodie'] },
    // Yellow Submarine (Noten nur für angemeldete Kinder) und Leise rieselt der Schnee (Weihnachten): Stufe 0 = Melodie
    { id: 'klavier-yellow-submarine', bereich: 'Piano', titel: 'Yellow Submarine', stufen: ['Melodie'] },
    { id: 'klavier-leise-rieselt', bereich: 'Piano', titel: 'Leise rieselt der Schnee', stufen: ['Melodie'] },
    { id: 'klavier-last-christmas', bereich: 'Piano', titel: 'Last Christmas', stufen: ['Melodie'] },
    // Drumgrooves (music-trainer js/drumgrooves.js, Stunde „Der Drumgroove“): Groove-Trainer
    // „Sterne sammeln“ je Groove (Stufe 0–4 = Groove 1–5 = Note 5–1) und Hör-Quiz; alles im Bereich „Drums“
    { id: 'drumgrooves', bereich: 'Drums', titel: 'Drumgrooves · Sterne sammeln', stufen: [1, 2, 3, 4, 5].map(g => `Groove ${g} · Note ${6 - g}`) },
    // Drumgrooves Part II (Klasse 9): Stufe 0–4 = Level 1–5 = Note 5–1
    { id: 'drumgrooves-2', bereich: 'Drums', titel: 'Drumgrooves Part II · Sterne sammeln', stufen: [1, 2, 3, 4, 5].map(l => `Level ${l} · Note ${6 - l}`) },
    { id: 'groove-hoeren', bereich: 'Drums', titel: 'Welcher Groove?', stufen: ['Groove 1 bis 3', 'Alle fünf Grooves', 'Bassdrum auf …'] },
    // Groove + Fill: Trainer „Sterne sammeln“ je Fill (Stufe 0–7 = Fill 1–8) und Hör-Quiz
    { id: 'groove-fill', bereich: 'Drums', titel: 'Groove + Fill · Sterne sammeln', stufen: ['1 2+ 3 4+', '1+ 2 3+ 4+', '1 2+ 3+ 4+', '1+ 2+ 3 4'].flatMap(r => [`${r} · Snare`, `${r} · Toms`]) },
    { id: 'fill-hoeren', bereich: 'Drums', titel: 'Welcher Fill?', stufen: ['Nur Snare', 'Snare und Toms', 'Alle Fills'] },
    // End of Beginning (Tiny Band, Klasse 8; im music-trainer nur mit Anmeldung): Drumstimme mitspielen
    { id: 'end-of-beginning', bereich: 'Drums', titel: 'End of Beginning · Sterne sammeln', stufen: ['Groove 4× · Tempo 60', 'Vers · Tempo 60', 'Ganzer Song · Tempo 60', 'Ganzer Song · Tempo 80'] },
  ];
})();

const Musiktrainer = {
  /* Adresse des Workers – dieselbe wie in music-trainer/js/konto.js. Leer = Reiter zeigt nur einen Hinweis. */
  API: 'https://music-trainer.tomgruenig87.workers.dev',
  SPIEL_URL: 'https://greenboy87.github.io/music-trainer/',
  // Kurzlink zum Abschreiben (is.gd, leitet fest auf SPIEL_URL weiter, ohne Zwischenseite).
  // Vorsicht: Vertippt als „s.gd“ landet man auf einer fremden Seite.
  KURZ_URL: 'is.gd/rsamusik',
  TOKEN_KEY: 'schooltool-musiktrainer-lehrer',

  TIERE: ['Panda', 'Fuchs', 'Tiger', 'Otter', 'Biber', 'Eule', 'Igel', 'Koala', 'Luchs', 'Wal', 'Adler', 'Dachs', 'Lama', 'Robbe', 'Zebra', 'Falke'],
  INSTRUMENTE: ['Geige', 'Tuba', 'Harfe', 'Cello', 'Pauke', 'Banjo', 'Oboe', 'Horn', 'Gitarre', 'Bass', 'Trommel', 'Kazoo'],

  ergebnis: null,          // { klasseId, daten } – zuletzt geladene Auswertung (Verlauf eines Jahres)
  filter: { zeitraum: '0', sortierung: 'name', umgekehrt: false },
  detail: null,            // Einzelansicht: { ids (Reihenfolge der Tabelle), i }
  score: false,            // Schalter Noten ⟷ Score
  scoreArt: 'sterne',      // Score: 'sterne' (5/6), 'prozent' (richtig), 'richtige' (beste Runde) oder 'punkte'
  STERNE: 6,               // 6 Sterne = Note 1 … 1 Stern = Note 6

  init() {
    this.score = localStorage.getItem('schooltool-mt-score') === 'an';
    this.scoreArt = localStorage.getItem('schooltool-mt-score-art') || 'sterne';
    this.el = document.getElementById('subtab-musiktrainer');
    this.eigeneEl = document.getElementById('mt-eigene');
    if (this.el) {
      document.querySelector('.subtab-btn[data-subtab="musiktrainer"]').addEventListener('click', () => this.render());
      this.el.addEventListener('click', e => this.klick(e));
      this.el.addEventListener('change', e => this.aenderung(e));
      try { this.seite = localStorage.getItem('schooltool-mt-seite') || null; } catch { /* egal */ }
      // Auf-/Zuklappen der Prüfungen merken, damit das Neuzeichnen (alle 15 s) nichts zuklappt
      this.el.addEventListener('toggle', e => {
        const d = e.target;
        if (d.matches?.('[data-mt-pf-klappe]')) this.pfOffen = d.open;
        else if (d.dataset?.pfAuf) { this.pfAuf ||= new Set(); d.open ? this.pfAuf.add(+d.dataset.pfAuf) : this.pfAuf.delete(+d.dataset.pfAuf); }
      }, true);
    }
    if (this.eigeneEl) {
      this.eigeneEl.addEventListener('click', e => this.klickEigene(e));
      this.renderEigene();
    }
    // Ergebnisse einer eigenen Gruppe: dieselbe Ansicht wie bei einer Klasse, nur an anderer Stelle
    this.gruppeEl = document.getElementById('mt-eigene-auswertung');
    if (this.gruppeEl) {
      this.gruppeEl.addEventListener('click', e => this.klick(e));
      this.gruppeEl.addEventListener('change', e => this.aenderung(e));
    }
    // Unten in „Meine Klassen“: öffnet die eigenen Zugänge rechts anstelle einer Klasse
    document.getElementById('btn-mt-eigene')?.addEventListener('click', () => this.eigeneZeigen());
  },

  eigeneZeigen() {
    Classes.selectClass(null);
    Classes.mtEigeneOffen = true;
    Classes.renderDetail();
    this.renderEigene();
    const ansicht = document.getElementById('mt-eigene-ansicht');
    if (ansicht && window.innerWidth <= 800) ansicht.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },

  esc(s) { return Band.esc(s).replace(/"/g, '&quot;'); },
  /* Passwort zum Ablesen: Bindestrich sichtbar kurz (Kinder tippten sonst den langen
     Strich „–“ unten links auf der iPad-Tastatur) und kein Abstand vor dem „!“ (sonst
     tippten sie ein Leerzeichen). Nur die Anzeige – kopiert wird weiter das echte Passwort. */
  pw(s) {
    return this.esc(s).replace(/-/g, '<i class="pw-strich">-</i>').replace(/!/g, '<i class="pw-ausruf">!</i>');
  },
  /* Die gerade gezeigte Klasse – oder, in den eigenen Zugängen, eine Gruppe als „Klasse“: Kinder =
     Zugänge (Vorname = Benutzername), musiktrainer = die Gruppe selbst (id, passwort; die Auswahl
     der Spiele wird dort gemerkt). So zeigen Gruppen dieselbe Auswertung wie Klassen. */
  klasse() {
    if (this.gruppe && !Classes.currentClassId && Classes.mtEigeneOffen) return this.gruppenKlasse;
    this.gruppe = null;
    return Classes.currentClass();
  },
  gruppeOeffnen(g) {
    this.gruppe = g;
    this.gruppenKlasse = {
      id: 'mtgruppe-' + g.id, name: g.name, gruppe: true, musiktrainer: g,
      students: g.kinder.map(k => ({ id: 'mtk-' + k.id, first: k.name, last: '', mt: { id: k.id, name: k.name } })),
    };
    this.ergebnis = null;
    if (this.el) this.el.innerHTML = '';   // keine doppelten IDs mit dem Klassenreiter
    this.render();
  },
  /* Wohin die Auswertung gezeichnet wird */
  ansicht() { return this.gruppe && this.klasse()?.gruppe ? this.gruppeEl : this.el; },
  name(s) { return `${s.first || ''} ${s.last || ''}`.trim(); },
  /* Für Tabelle und Einzelansicht: „Nachname, Vorname“, sortiert nach Nachnamen */
  nachname(s) { return s.first ? `${s.last || ''}, ${s.first}`.replace(/^, /, '') : (s.last || ''); },
  nachNachname(a, b) {
    return (a.last || '').localeCompare(b.last || '', 'de', { sensitivity: 'base' })
      || (a.first || '').localeCompare(b.first || '', 'de', { sensitivity: 'base' });
  },

  /* Kleines Gesicht aus dem Sitzplan (liegt nur lokal in IndexedDB, kein Firebase);
     ohne Foto die Initialen. Eingesetzt wird es nach dem Zeichnen von gesichterEinsetzen(). */
  gesichtHtml(s, extra = '') {
    const ini = ((s.first || '')[0] || '') + ((s.last || '')[0] || '');
    return `<span class="mini-gesicht ohne${extra}" data-mt-gesicht="${this.esc(s.id)}" data-initialen="${this.esc(ini)}"></span>`;
  },
  gesichterEinsetzen(cls, ziel, kante = 96) {
    if (typeof Schueler === 'undefined' || typeof Sitzplan === 'undefined') return;
    ziel.querySelectorAll('[data-mt-gesicht]').forEach(el => {
      const s = cls.students.find(x => String(x.id) === el.dataset.mtGesicht);
      const quelle = s && Schueler.fotoQuelle({ cls, s });
      if (quelle) Schueler.gesichtEinsetzen(el, quelle.cls, quelle.s, kante);
    });
  },

  /* ---------- Verbindung zum Worker ---------- */
  token() {
    try {
      const t = localStorage.getItem(this.TOKEN_KEY);
      const exp = t && JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).exp;
      return exp > Date.now() / 1000 + 60 ? t : null;
    } catch { return null; }
  },

  async api(pfad, { methode = 'GET', body } = {}) {
    const token = this.token();
    if (!token && !pfad.endsWith('/anmelden')) { const e = new Error('Bitte beim music-trainer anmelden.'); e.status = 401; throw e; }
    const r = await fetch(this.API + pfad, {
      method: methode,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.fehler || `Fehler ${r.status}`); e.status = r.status; throw e; }
    return d;
  },

  /* Anmeldeformular für die Lehrkraft; nach Erfolg läuft weiter() */
  anmeldeFormular(ziel, weiter) {
    ziel.innerHTML = `
      <form class="inline-form mt-anmelden">
        <input type="password" placeholder="Passwort für den music-trainer" autocomplete="current-password" required>
        <button type="submit" class="primary" data-icon="lock">Anmelden</button>
        <span class="hint mt-fehler"></span>
      </form>
      <div class="inline-form mt-notiz">
        <input type="text" placeholder="Kürzel der Textersetzung tippen, dann Enter" autocomplete="off" name="mt-notiz">
        <span class="hint mt-notiz-info"></span>
      </div>
      <p class="hint">Das Lehrer-Passwort aus dem Cloudflare-Worker (LEHRER_PASSWORT). Die Anmeldung gilt 12 Stunden auf diesem Gerät.</p>`;
    Icons.hydrate(ziel);
    const form = ziel.querySelector('form');
    /* Notizfeld für die Textersetzung des Mac: In Passwortfeldern ersetzt macOS nichts, in einem
       normalen Textfeld schon – aber nur, wenn Autokorrektur und Rechtschreibprüfung dort nicht
       abgeschaltet sind (autocorrect="off" / spellcheck="false" verhinderten es bis v412).
       Kürzel tippen, Enter: macOS ersetzt beim Enter, darum wird erst beim Loslassen der Taste
       gelesen. Der Text wandert ins Passwortfeld, wird kopiert und das Notizfeld geleert
       (nichts wird gespeichert). Ein zweites Enter meldet an. */
    const notiz = ziel.querySelector('.mt-notiz input'), info = ziel.querySelector('.mt-notiz-info');
    notiz.focus();
    notiz.addEventListener('input', e => {
      if (e.inputType === 'insertReplacementText') info.textContent = 'Ersetzt – Enter übernimmt.';
    });
    notiz.addEventListener('keyup', async e => {
      if (e.key !== 'Enter') return;
      const text = notiz.value.trim();
      if (!text) return;
      let kopiert = false;
      try { await navigator.clipboard.writeText(text); kopiert = true; }
      catch { notiz.select(); kopiert = document.execCommand && document.execCommand('copy'); }
      const pw = form.querySelector('input');
      pw.value = text;
      notiz.value = '';
      pw.focus();
      info.textContent = (kopiert ? 'Kopiert und ' : '') + 'ins Passwortfeld gesetzt – Enter meldet an.';
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const d = await this.api('/api/lehrer/anmelden', { methode: 'POST', body: { passwort: form.querySelector('input').value } });
        localStorage.setItem(this.TOKEN_KEY, d.token);
        weiter();
      } catch (err) {
        form.querySelector('.mt-fehler').textContent = err.status ? err.message : 'Keine Verbindung zum Server.';
      }
    });
  },

  fehler(err, ziel, weiter) {
    if (err.status === 401 && ziel) return this.anmeldeFormular(ziel, weiter);
    alert(err.status ? err.message : 'Keine Verbindung zum music-trainer-Server.');
  },

  /* ---------- Pseudonyme und Passwort ---------- */
  pseudonym(belegt) {
    for (let v = 0; v < 500; v++) {
      const p = this.TIERE[Math.floor(Math.random() * this.TIERE.length)] +
        this.INSTRUMENTE[Math.floor(Math.random() * this.INSTRUMENTE.length)] + (10 + Math.floor(Math.random() * 90));
      if (!belegt.has(p.toLowerCase())) { belegt.add(p.toLowerCase()); return p; }
    }
    throw new Error('Kein freies Pseudonym');
  },

  /* Klassenpasswort nach dem Muster RSA-Klasse5a! */
  passwortFuer(name) {
    const k = (String(name || '').match(/\d{1,2}\s?[a-z]?/i)?.[0] || '').replace(/\s/g, '').toLowerCase();
    return `RSA-Klasse${k}!`;
  },

  alleBelegten() {
    const belegt = new Set();
    Classes.data.classes.forEach(c => c.students.forEach(s => s.mt && belegt.add(s.mt.name.toLowerCase())));
    return belegt;
  },

  /* ---------- Reiter einer Klasse ---------- */
  render() {
    const cls = this.klasse();
    const el = this.ansicht();
    if (!el) return;
    if (!cls) { el.innerHTML = ''; return; }
    if (!this.API) {
      el.innerHTML = `<h3 data-icon="music">music-trainer</h3>
        <p class="hint">Noch nicht eingerichtet: In <code>js/musiktrainer.js</code> fehlt die Adresse des Workers
        (<code>API</code>). Die Schritte stehen in music-trainer/ANLEITUNG.md.</p>`;
      Icons.hydrate(el);
      return;
    }
    const mt = cls.musiktrainer;
    const ohne = cls.students.filter(s => !s.mt);
    if (!mt) {
      el.innerHTML = `
        <div class="projekt-header"><h3 data-icon="music">music-trainer</h3></div>
        <p class="hint">Die Kinder spielen auf <a href="${this.SPIEL_URL}" target="_blank" rel="noopener">${this.SPIEL_URL.replace(/^https:\/\//, '')}</a>
          unter einem Pseudonym wie „PandaGeige42“. Zum Server gehen nur Pseudonyme, das Klassenpasswort und
          der Klassenname – keine Namen. Wer wer ist, steht nur hier und reist verschlüsselt im Sync mit.</p>
        <div class="inline-form">
          <label>Klassenpasswort <input type="text" id="mt-pw-neu" value="${this.esc(this.passwortFuer(cls.name))}" maxlength="30" spellcheck="false"></label>
          <button class="primary" data-mt="einrichten" data-icon="plus" ${cls.students.length ? '' : 'disabled'}>${cls.students.length} Kinder einrichten</button>
        </div>
        ${cls.students.length ? '' : '<p class="hint">Erst Schüler eintragen.</p>'}
        ${cls.students.length ? `<div class="mt-retten">
          ${this.verloren().has(cls.id) ? `<p class="mt-warnung"><b>Diese Klasse war schon eingerichtet</b> (Sicherung vom
            ${new Date(this.verloren().get(cls.id)).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}).
            Die Zugänge der Kinder gibt es noch – hol unten die Zuordnung zurück.</p>` : ''}
          <p class="hint"><b>War die Klasse schon eingerichtet?</b> Dann nicht neu einrichten – sonst bekommen alle neue Zugänge.
            Hol stattdessen die Zuordnung (welches Pseudonym zu welchem Kind gehört) aus einem früheren Stand zurück.
            Nur diese Klasse wird geändert, alles andere bleibt.</p>
          <div class="btn-row">
            <button data-mt="retten" data-icon="reset">Zugänge aus früherem Stand zurückholen</button>
          </div>
          <div id="mt-retten-ergebnis"></div>
        </div>` : ''}
        <div class="btn-row mt-ohne-login">
          <button data-mt="nurqr" data-icon="expand" title="Großer QR-Code zum music-trainer am Beamer – die Kinder spielen ohne Anmeldung">QR</button>
        </div>
        <div id="mt-login"></div>`;
      Icons.hydrate(el);
      return;
    }
    el.innerHTML = `
      ${cls.gruppe ? `<div class="projekt-header">
        <h3 data-icon="list">Ergebnisse: ${this.esc(cls.name)}</h3>
        <div class="btn-row"><button class="small" data-mt="gruppe-zu" data-icon="x">Schließen</button></div>
      </div>` : `<div class="mt-kopf">
        <h3 data-icon="music">music-trainer</h3>
        <div class="btn-row mt-kopf-knoepfe">
          <button class="primary" data-mt="namen" data-icon="list" title="Namensliste mit Passwort groß am Beamer">Liste</button>
          <button data-mt="qr" data-icon="expand" title="QR-Anmeldung am Beamer: ein QR-Code je Kind – als Notlösung, wenn das Eintippen nicht klappt">QR-Anmeldung</button>
          <button data-mt="nurqr" data-icon="expand" title="Großer QR-Code zum music-trainer am Beamer – zum Spielen ohne Anmeldung">QR</button>
          <button data-mt="liste" data-icon="printer" title="Namensliste drucken">Drucken</button>
          <button data-mt="drucken" data-icon="printer" title="Kärtchen mit Benutzername und Passwort drucken">Kärtchen</button>
          ${ohne.length ? `<button class="small" data-mt="nachtragen" data-icon="plus">${ohne.length} neue Kinder einrichten</button>` : ''}
          <span class="mt-zugang">${this.zugangHtml(mt)}</span>
        </div>
      </div>`}
      <div id="mt-login"></div>
      ${this.kategorienHtml(mt)}
      <div class="mt-filter inline-form">
        <label class="schalter mt-score-schalter" title="Statt der Note einen Score zeigen: Sterne, Prozent richtig oder Punkte">
          <span>Noten</span>
          <input type="checkbox" role="switch" data-mt-score ${this.score ? 'checked' : ''}>
          <span class="schalter-bahn" aria-hidden="true"></span>
          <span>Score</span>
        </label>
        ${this.score ? `<label>Score <select data-score-art>
          ${[['sterne', 'Sterne (z. B. 5/6)'], ['prozent', 'Prozent richtig'], ['richtige', 'Richtige (beste Runde)'], ['punkte', 'Punkte']]
            .map(([v, t]) => `<option value="${v}" ${this.scoreArt === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label>` : ''}
        <label>Zeitraum <select data-filter="zeitraum">
          ${[['0', 'Gesamt'], ['7', 'Letzte 7 Tage'], ['14', 'Letzte 14 Tage'], ['30', 'Letzte 30 Tage'], ['90', 'Letzte 90 Tage']]
            .map(([v, t]) => `<option value="${v}" ${this.filter.zeitraum === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label>
        <label>Sortieren <select data-filter="sortierung">
          ${[['name', 'Nachname'], ['ergebnis', this.score ? 'Score' : 'Note'], ['runden', 'Runden'], ['tage', 'Übungstage'], ['zeit', 'Übungszeit'], ['zuletzt', 'Zuletzt aktiv']]
            .map(([v, t]) => `<option value="${v}" ${this.filter.sortierung === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label>
        <label class="mt-haken"><input type="checkbox" data-mt-option="fehltAls6" ${mt.fehltAls6 ? 'checked' : ''}> Nicht gespielt zählt als 6</label>
      </div>
      <div class="btn-row mt-knoepfe">
        <button class="small" data-mt="scoreboard" data-icon="podest" title="Die Tabelle als Rangliste im Vollbild – zum Zeigen am Beamer">Scoreboard</button>
        <button class="small" data-mt="statistik" data-icon="gauge" title="Wie viel, wann und was geübt wird – ohne Namen, auch für den Beamer">Statistik</button>
        <button class="small" data-mt="klasse" data-icon="stufen" title="Notenschlüssel, was zählt und Notenspiegel – ohne Namen, für den Beamer">Notenschlüssel</button>
        ${cls.gruppe ? '' : `<button class="small" data-mt="uebertragen" data-icon="pen" title="Die Noten der rechten Spalte als Spalte unter „Projekte & Noten“ eintragen">Noten in Klassenliste</button>`}
        <button class="small" data-mt="pdf" data-icon="download" title="Die angezeigte Tabelle als PDF (quer, alle Spalten auf einer Seitenbreite) – im Druckdialog „Als PDF sichern“">PDF</button>
        <button class="small mt-nur-icon" data-mt="kopieren" data-icon="clipboard" aria-label="Kopieren" title="Kopieren – die angezeigte Tabelle zum Einfügen in Excel, Numbers oder Word"></button>
        <button class="small mt-nur-icon" data-mt="laden" data-icon="reset" title="Aktualisieren" aria-label="Aktualisieren"></button>
      </div>
      <div id="mt-auswertung"><p class="hint">Lade Ergebnisse …</p></div>`;
    Icons.hydrate(el);
    // Nur holen, wenn der Reiter offen ist – nicht bei jedem Klassenwechsel
    if (cls.gruppe || el.classList.contains('active')) this.laden();
  },

  zugangHtml(mt) {
    return `<button class="mt-pw-klappe" data-mt="pw-klappe" aria-expanded="${!!this.pwOffen}" aria-label="Passwort"
        title="Klassenpasswort zeigen, ändern oder die Klasse vom Server löschen">${Icons.raw('lock')}</button>
      ${this.pwOffen ? `<code>${this.pw(mt.passwort)}</code>
        <button class="small" data-mt="pw" data-icon="reset">ändern</button>
        <button class="small danger" data-mt="loeschen" data-icon="trash" title="Klasse samt Ergebnissen vom Server löschen – etwa am Schuljahresende">Vom Server löschen</button>` : ''}`;
  },

  /* ---------- Kategorien: welche Spiele und Stufen die Tabelle zeigt und benotet ---------- */
  /* Je Klasse gemerkt: { bereiche, ohne (abgewählte Spiele), stufenJe: { Bereich: [Stufennummern] } };
     ein Bereich ohne eigene Wahl nimmt „stufen“ (bis November 2026 galt das für alle). Ohne
     gespeicherte Wahl: aus der bisherigen Auswahl für die Note, sonst Stammtöne Junior 1 und Anfänger 1. */
  kategorien(mt) {
    if (!mt.kategorien) {
      const alt = (mt.benotung || []).map(w => w.split('|')).filter(([id]) => MT_SPIELE.some(sp => sp.id === id));
      const spiele = new Set(alt.map(([id]) => id));
      const bereiche = [...new Set(MT_SPIELE.filter(sp => spiele.has(sp.id)).map(sp => sp.bereich))];
      const bereichVon = id => MT_SPIELE.find(sp => sp.id === id).bereich;
      mt.kategorien = alt.length
        ? {
          bereiche,
          ohne: MT_SPIELE.filter(sp => bereiche.includes(sp.bereich) && !spiele.has(sp.id)).map(sp => sp.id),
          stufen: [0, 1],
          stufenJe: Object.fromEntries(bereiche.map(b =>
            [b, [...new Set(alt.filter(([id]) => bereichVon(id) === b).map(([, i]) => Number(i)))]])),
        }
        : { bereiche: ['Stammtöne'], ohne: [], stufen: [0, 1] };
      mt.kategorien.gesehen = MT_SPIELE.map(sp => sp.id);
    }
    // Neue Spiele (z. B. die Rhythmus Prüfung, 11.2026) kommen bei schon eingerichteten Klassen
    // erst abgewählt dazu – sonst änderte sich die Notenspalte (etwa mit „Nicht gespielt zählt als 6“)
    const k = mt.kategorien;
    if (!k.gesehen) k.gesehen = MT_SPIELE.map(sp => sp.id).filter(id => !id.startsWith('rhythmus-pruefung') && !id.startsWith('klavier-'));
    const neu = MT_SPIELE.map(sp => sp.id).filter(id => !k.gesehen.includes(id));
    if (neu.length) {
      k.ohne = [...new Set([...(k.ohne || []), ...neu])];
      k.gesehen = [...k.gesehen, ...neu];
    }
    return k;
  },

  /* Die gewählten Stufen eines Bereichs – oder eines Spiels: Haben die Spiele eines Bereichs
     verschieden benannte Stufen (Rhythmus, Hören), wählt man sie je Spiel, gemerkt unter
     stufenJe['spiel:<id>']. Ohne eigene Wahl gilt die des Bereichs wie bisher – alte Auswahlen
     und alle Ergebnisse (sie hängen an Spiel und Stufennummer) bleiben, wie sie waren. */
  stufenVon(k, bereich, sp) {
    if (sp && k.stufenJe?.['spiel:' + sp.id]) return k.stufenJe['spiel:' + sp.id];
    return k.stufenJe?.[bereich] || k.stufen || [];
  },

  /* Stufen je Spiel wählen? Ja, wenn die Spiele eines Bereichs ihre Stufen verschieden nennen */
  jeSpiel(spiele) {
    const zahl = Math.max(0, ...spiele.map(sp => sp.stufen.length));
    return Array.from({ length: zahl }, (_, i) => new Set(spiele.map(sp => sp.stufen[i]).filter(Boolean)).size > 1).some(Boolean);
  },

  /* Die Spalten: gewählte Bereiche × Spiele × Stufen, in der Reihenfolge der Spielliste und der Stufen */
  spalten(mt) {
    const k = this.kategorien(mt);
    return MT_SPIELE.filter(sp => k.bereiche.includes(sp.bereich) && !k.ohne.includes(sp.id))
      .flatMap(sp => this.reihe(sp).filter(i => this.stufenVon(k, sp.bereich, sp).includes(i))
        .map(i => ({ spiel: sp, stufe: i, schluessel: `${sp.id}|${i}` })));
  },

  /* Stufennummern eines Spiels in der Reihenfolge zum Spielen */
  reihe(sp) { return sp.reihe || sp.stufen.map((_, i) => i); },

  /* Die Stufen der Spiele eines Bereichs als Liste [{ i, name, titel }]: beim Namen, wenn die Spiele
     ihre Stufen gleich nennen, in der Reihenfolge zum Spielen; sonst „Stufe 1, 2 …“ (Namen im Tooltip) */
  stufenListe(spiele) {
    const zahl = Math.max(0, ...spiele.map(sp => sp.stufen.length));
    const namen = i => [...new Set(spiele.map(sp => sp.stufen[i]).filter(Boolean))];
    const nummern = Array.from({ length: zahl }, (_, i) => i);
    if (nummern.some(i => namen(i).length > 1))
      return nummern.map(i => ({ i, name: `Stufe ${i + 1}`, titel: namen(i).join(' · ') }));
    const lang = [...spiele].sort((a, b) => b.stufen.length - a.stufen.length);
    return [...new Set(lang.flatMap(sp => this.reihe(sp)))].map(i => ({ i, name: namen(i)[0], titel: '' }));
  },

  /* Knopf mit zwei Beschriftungen: beide liegen übereinander, nur eine ist sichtbar – so ist der Knopf immer
     so breit wie die längere und rückt beim Umschalten nicht unter der Maus weg (Tom, 19.12.2026: „einfach
     durchklicken können, ohne die Maus wieder bewegen zu müssen“) */
  zweiText(ersteZeigen, erste, zweite) {
    return `<span class="mt-zwei"><span${ersteZeigen ? '' : ' class="weg" aria-hidden="true"'}>${erste}</span><span${ersteZeigen ? ' class="weg" aria-hidden="true"' : ''}>${zweite}</span></span>`;
  },

  kategorienHtml(mt) {
    const k = this.kategorien(mt);
    const bereiche = [...new Set(MT_SPIELE.map(sp => sp.bereich))];
    const chip = (art, wert, an, text, titel = '', bereich = '', spiel = '') => `<label class="mt-chip"${titel ? ` title="${this.esc(titel)}"` : ''}>
      <input type="checkbox" data-kat="${art}" value="${this.esc(wert)}"${bereich ? ` data-bereich="${this.esc(bereich)}"` : ''}${spiel ? ` data-spiel="${this.esc(spiel)}"` : ''} ${an ? 'checked' : ''}>${text}</label>`;
    // Zeilentitel als Knopf: wählt die ganze Zeile an – oder ab, wenn schon alles an ist
    // data-b/data-zeile/data-spiel machen den Knopf eindeutig – katNeu() findet ihn danach wieder
    // Zeilentitel („Spiele“, „Stufen“, „Groove 1“): antippen wählt die ganze Zeile an – oder ab, wenn schon
    // alles an ist. Sieht aus wie eine Überschrift, nie wie gewählt (Tom, 7.12.2026). data-b/data-zeile/data-spiel
    // machen den Knopf eindeutig, damit katNeu() ihn nach dem Neuzeichnen wiederfindet.
    const titel = (text, b = '', spiel = '') => `<button type="button" class="mt-kat-titel mt-kat-ueberschrift" data-mt="kat-alle" data-b="${this.esc(b)}"
      data-zeile="${this.esc(text)}"${spiel ? ` data-spiel="${this.esc(spiel)}"` : ''} title="Ganze Zeile an- oder abwählen">${this.esc(text)} <span class="mt-kat-alle-hinweis">alle</span></button>`;
    // Stufen nach Gruppe teilen: „Klasse 5 · 3“ → Gruppe „Klasse 5“, Chip „3“
    const gruppen = liste => {
      const g = new Map();
      for (const st of liste) {
        const m = /^(.*\S)\s*·\s*(.+)$/.exec(st.name);
        const name = m ? m[1] : 'Stufe';
        if (!g.has(name)) g.set(name, []);
        g.get(name).push({ ...st, kurz: m ? m[2] : st.name, titel: st.titel || st.name });
      }
      return [...g];
    };
    const vorher = mt.kategorienVorher;
    return `
      <div class="mt-kategorien">
        <div class="mt-kat-zeile">
          <span class="mt-ansicht-wahl" role="group" aria-label="Auswahl für die Note">
            <button type="button" data-mt="lp-ansicht" data-wert="pfad" aria-pressed="${!!this.lpAnsicht}"
              title="Nach Etappen wählen wie im Lernpfad der Kinder">Lernpfad</button>
            <button type="button" data-mt="lp-ansicht" data-wert="einzeln" aria-pressed="${!this.lpAnsicht}"
              title="Einzeln nach Bereich, Spiel und Stufe wählen">Einzeln</button>
          </span>
        </div>
        <div class="mt-kat-knoepfe">
          <button type="button" class="small mt-kat-klappe" data-mt="kat-klappe" aria-expanded="${!this.katZu}"
            aria-label="${this.katZu ? 'Auswahl aufklappen' : 'Auswahl einklappen'}"
            title="${this.katZu ? 'Auswahl aufklappen' : 'Auswahl einklappen'}">${this.katZu ? '▸' : '▾'}</button>
          ${this.lpAnsicht && !this.katZu ? `<button type="button" class="small mt-lp-schalter mt-lp-lv" data-mt="lp-lv" aria-pressed="${this.lpLevel}"
            title="Levelnummern (Lv. 1–5 …) neben den Etappen ein- oder ausblenden. Etappe antippen wählt sie an oder ab, halb gefüllt = nur ein Teil gewählt.">Level zeigen</button>` : ''}
        </div>
        <div class="mt-kat-links">
        ${this.katZu ? `<p class="hint mt-kat-kurz">Gewählt: ${this.esc(this.kategorienText(mt))}</p>` : this.lpAnsicht ? this.lernpfadHtml(k, vorher) : `
        <div class="mt-ez-alle">${this.alleZeile(k, vorher)}</div>
        <div class="mt-ez">${bereiche.map(b => this.katKarte(k, b, chip, titel, gruppen)).join('')}</div>`}
        </div>
        ${this.klasse()?.gruppe ? '' : `<div class="mt-kat-zeile mt-seite-zeile">
          <span class="mt-seite-wahl" role="group" aria-label="Aus der Auswahl machen">
            <button type="button" class="small" data-mt="seite" data-wert="frist" aria-pressed="${this.seite === 'frist'}"
              title="Aufgaben mit Frist: aus der Auswahl eine Aufgabe für die Kinder machen">${Icons.raw('calendar')}Frist</button>
            <button type="button" class="small" data-mt="seite" data-wert="pruefung" aria-pressed="${this.seite === 'pruefung'}"
              title="Prüfung: aus der Auswahl eine Prüfung machen, öffnen und auswerten">${Icons.raw('check')}Prüfung</button>
          </span>
        </div>
        ${this.seite ? `<div class="mt-seite" id="mt-seite">${this.seiteHtml(this.klasse())}</div>` : ''}`}
      </div>`;
  },

  /* Eine Kategorie als Karte: immer alle Spiele und Stufen, auch wenn die Kategorie aus ist –
     so verschiebt sich beim An- und Abwählen nichts (Tom, 7.12.2026: „da springt alles rum“).
     Gleich benannte Stufen: eine Stufenzeile für alle Spiele; sonst je Spiel seine Stufen. */
  katKarte(k, b, chip, titel, gruppen) {
    /* Einzelwahl, neu (Tom, 20.12.2026: „kompakter und schöner aufgeteilt“): eine Zeile je Kategorie wie im
       Lernpfad – Pfeil klappt auf, Name wählt alles, rechts Anzahl und kurz, was gewählt ist. Aufgeklappt
       darunter die Spiele und Stufen, Beschriftung links in fester Spalte. Die Chips sind weiter Checkboxen
       (data-kat, dieselbe Logik wie bisher), nur ohne sichtbares Kästchen: an = farbig hinterlegt. */
    const alle = MT_SPIELE.filter(sp => sp.bereich === b);
    const an = k.bereiche.includes(b);
    const spielAn = sp => an && !k.ohne.includes(sp.id);
    const name = sp => sp.titel.replace(/ · Sterne sammeln$/, '');
    const kurz = t => this.etappeKurz(t);
    const spielChip = sp => chip('spiel', sp.id, spielAn(sp), this.esc(name(sp)), `${b}: ${sp.titel}`, b);
    const je = this.jeSpiel(alle);
    const offen = this.katOffen.has(b);
    const gesamt = alle.reduce((n, sp) => n + this.reihe(sp).length, 0);
    const gewaehlt = an ? alle.filter(spielAn).reduce((n, sp) => n + this.reihe(sp).filter(i => this.stufenVon(k, b, je ? sp : undefined).includes(i)).length, 0) : 0;
    // Kurzfassung für die zugeklappte Zeile
    let kurzText = '';
    if (gewaehlt === gesamt) kurzText = 'alles';
    else if (gewaehlt) {
      const sp = alle.filter(spielAn);
      kurzText = je ? sp.filter(x => this.reihe(x).some(i => this.stufenVon(k, b, x).includes(i))).map(name).join(', ')
        : `${sp.length === alle.length ? 'alle Spiele' : sp.map(name).join(', ')} · ${this.stufenListe(alle).filter(st => this.stufenVon(k, b).includes(st.i)).map(st => kurz(st.name)).join(', ')}`;
    }
    let inhalt = '';
    if (offen) {
      const stufenChips = (liste, sp) => liste.map(st => chip('stufe', st.i, sp ? spielAn(sp) && this.stufenVon(k, b, sp).includes(st.i) : an && this.stufenVon(k, b).includes(st.i),
        this.esc(kurz(st.kurz)), sp ? `${sp.titel}: ${st.titel}` : st.titel, b, sp ? sp.id : '')).join('');
      if (!je) {
        inhalt = `<div class="mt-kat-zeile mt-ez-zeile">${titel('Spiele', b)}<span class="mt-kat-chips">${alle.map(spielChip).join('')}</span></div>` +
          gruppen(this.stufenListe(alle)).map(([g, liste]) => `<div class="mt-kat-zeile mt-ez-zeile">${titel(g === 'Stufe' ? 'Stufen' : g, b)}
            <span class="mt-kat-chips">${stufenChips(liste)}</span></div>`).join('');
      } else {
        inhalt = alle.map(sp => `<div class="mt-ez-zeile mt-ez-spiel"><span class="mt-ez-spielname">${spielChip(sp)}</span><span class="mt-ez-stufen">${
          gruppen(this.reihe(sp).map(i => ({ i, name: sp.stufen[i], titel: '' }))).map(([g, liste]) =>
            `<span class="mt-kat-zeile mt-ez-gruppe">${g === 'Stufe' ? '' : titel(g, b, sp.id)}<span class="mt-kat-chips">${stufenChips(liste, sp)}</span></span>`).join('')
        }</span></div>`).join('');
      }
    }
    const zustand = !gewaehlt ? 'false' : gewaehlt === gesamt ? 'true' : 'mixed';
    return `<section class="mt-ez-bereich${offen ? ' offen' : ''}${gewaehlt ? ' an' : ''}">
      <div class="mt-ez-kopf">
        <button type="button" class="mt-ez-pfeil" data-mt="kat-auf" data-b="${this.esc(b)}" aria-expanded="${offen}"
          title="${offen ? 'Zuklappen' : 'Spiele und Stufen zeigen'}" aria-label="${this.esc(b)} ${offen ? 'zuklappen' : 'aufklappen'}">${offen ? '▾' : '▸'}</button>
        <button type="button" class="mt-kat-titel mt-lp-bereich mt-ez-name" data-mt="kat-bereich-alle" data-b="${this.esc(b)}" aria-pressed="${zustand}"
          title="Alle Spiele und Stufen von ${this.esc(b)} an- oder abwählen">${this.esc(b)}</button>
        <button type="button" class="mt-ez-stand" data-mt="kat-auf" data-b="${this.esc(b)}" data-ort="stand" tabindex="-1" title="${offen ? 'Zuklappen' : 'Spiele und Stufen zeigen'}">
          <span class="mt-ez-zahl">${gewaehlt ? `${gewaehlt}/${gesamt}` : `–/${gesamt}`}</span>
          <span class="mt-ez-kurz">${this.esc(kurzText || 'nicht gewählt')}</span></button>
      </div>
      ${offen ? `<div class="mt-ez-inhalt">${inhalt}</div>` : ''}
    </section>`;
  },

  /* ---------- Auswahl nach Lernpfad ----------
     Die Levels je Kategorie in der Reihenfolge, in der die Kinder sie im Lernpfad spielen
     (music-trainer js/lernpfad.js, schritte() und etappen() – muss dazu passen): alle ersten
     Stufen, dann nach dem Anteil im Spiel; Rhythmus endet mit den Prüfungen, Drums und Piano
     haben eigene Seiten (ein Level = alle Stufen dieses Eintrags). Etappen: gleiche Stufennamen
     in allen Spielen (Notenspiele: Junior, Anfänger …), sonst je 5 Levels. Gespeichert wird
     nichts Neues – eine Etappe an- oder abwählen setzt dieselbe Auswahl wie die Einzelwahl. */
  LP_ETAPPE: 5,
  lpAnsicht: localStorage.getItem('schooltool-mt-lernpfad') === 'an',
  katZu: localStorage.getItem('schooltool-mt-auswahl-zu') === 'ja',
  leereZeigen: localStorage.getItem('schooltool-mt-leere-spalten') === 'an',
  katOffen: new Set((() => { try { return JSON.parse(localStorage.getItem('schooltool-mt-kat-offen')) || []; } catch { return []; } })()),
  // Aufgeklappte Spalten der Notentabelle: 'b:<Bereich>' und 's:<Spiel-ID>' (Tom, 19.12.2026)
  spaltenAuf: new Set((() => { try { return JSON.parse(localStorage.getItem('schooltool-mt-spalten-auf')) || []; } catch { return []; } })()),

  lernpfad(bereich) {
    const spiele = MT_SPIELE.filter(sp => sp.bereich === bereich);
    const finde = id => spiele.find(sp => sp.id === id);
    const stufenLevel = sp => this.reihe(sp).map(i => ({ titel: `${sp.titel} · ${sp.stufen[i]}`, teile: [[sp.id, i]], gruppe: sp.stufen[i] }));
    const seite = (sp, titel) => (sp ? [{ titel: titel || sp.titel.replace(/ · Sterne sammeln$/, ''), teile: this.reihe(sp).map(i => [sp.id, i]) }] : []);
    let levels;
    if (bereich === 'Piano') levels = spiele.flatMap(sp => seite(sp));
    else if (bereich === 'Drums') {
      const eigen = ['drumgrooves', 'groove-hoeren', 'groove-fill', 'fill-hoeren', 'drumgrooves-2', 'end-of-beginning'];
      const sl = id => (finde(id) ? stufenLevel(finde(id)) : []);
      levels = [...seite(finde('drumgrooves')), ...sl('groove-hoeren'), ...seite(finde('groove-fill')), ...sl('fill-hoeren'),
        ...seite(finde('drumgrooves-2')), ...seite(finde('end-of-beginning')), ...spiele.filter(sp => !eigen.includes(sp.id)).flatMap(stufenLevel)];
    } else {
      // verzahnt: nach Anteil im Spiel, bei Gleichstand in der Reihenfolge der Spiele
      const normal = spiele.filter(sp => !sp.id.startsWith('rhythmus-pruefung'));
      levels = normal.flatMap((sp, nr) => this.reihe(sp).map((i, platz, r) => ({ l: stufenLevel(sp)[platz], anteil: platz / r.length, nr })))
        .sort((a, b) => a.anteil - b.anteil || a.nr - b.nr).map(x => x.l);
      // Prüfungen = Sterne sammeln und die Endnote der Prüfung (rhythmus-pruefung-note). Die Endnote fehlte hier:
      // Sie blieb dann gewählt, obwohl alle Rhythmus-Etappen ab waren (Tom, 11.12.2026: „wieso ist die Rhythmusprüfung dabei?“)
      if (bereich === 'Rhythmus') {
        const pr = seite(finde('rhythmus-pruefung'), 'Prüfungen'), note = finde('rhythmus-pruefung-note');
        if (pr[0] && note) pr[0].teile.push(...this.reihe(note).map(i => [note.id, i]));
        levels.push(...pr);
      }
    }
    // Etappen wie bei den Kindern
    const nurSpiele = levels.every(l => l.gruppe);
    const gleich = spiele.length > 1 && nurSpiele && new Set(spiele.filter(sp => !sp.id.startsWith('rhythmus-pruefung'))
      .map(sp => this.reihe(sp).map(i => sp.stufen[i]).join('|'))).size === 1;
    const etappen = [];
    levels.forEach((l, i) => {
      const name = gleich ? l.gruppe : `Etappe ${Math.floor(i / this.LP_ETAPPE) + 1}`;
      const letzte = etappen[etappen.length - 1];
      if (letzte?.name === name) { letzte.bis = i + 1; letzte.levels.push(l); }
      else etappen.push({ name, von: i + 1, bis: i + 1, levels: [l] });
    });
    return etappen;
  },

  /* Ist [spiel, stufe] gerade für die Note gewählt? */
  lpAn(k, [id, i]) {
    const sp = MT_SPIELE.find(x => x.id === id);
    return k.bereiche.includes(sp.bereich) && !k.ohne.includes(id) && this.stufenVon(k, sp.bereich, sp).includes(i);
  },

  /* Teile ([spiel, stufe]) einer Kategorie an- oder abwählen – in derselben Form wie die Einzelwahl:
     gleich benannte Stufen über die Stufen des Bereichs, sonst je Spiel */
  lpSetzen(k, bereich, teile, an) {
    const alle = MT_SPIELE.filter(sp => sp.bereich === bereich);
    const ids = alle.map(sp => sp.id);
    k.stufenJe = { ...(k.stufenJe || {}) };
    const bereichWeg = () => {
      k.bereiche = k.bereiche.filter(b => b !== bereich);
      k.ohne = k.ohne.filter(id => !ids.includes(id));
      ids.forEach(id => delete k.stufenJe['spiel:' + id]);
      delete k.stufenJe[bereich];
    };
    if (!this.jeSpiel(alle)) {
      const neu = new Set(k.bereiche.includes(bereich) ? this.stufenVon(k, bereich) : []);
      if (an && !k.bereiche.includes(bereich)) { k.bereiche = [...k.bereiche, bereich]; k.ohne = k.ohne.filter(id => !ids.includes(id)); }
      teile.forEach(([, i]) => (an ? neu.add(i) : neu.delete(i)));
      // Anwählen schaltet auch die Spiele dieser Teile an – sonst blieben abgewählte Spiele aus, „Alle anwählen“
      // tat nichts und „Alle abwählen“ kam nie (Tom, 8.12.2026)
      if (an) k.ohne = k.ohne.filter(id => !teile.some(([tid]) => tid === id));
      k.stufenJe[bereich] = [...neu].sort((a, b) => a - b);
      if (!neu.size) bereichWeg();
      return;
    }
    if (an && !k.bereiche.includes(bereich)) {
      // Neu dazu: erst alle Spiele des Bereichs leer, dann nur die gewählten Levels
      k.bereiche = [...k.bereiche, bereich];
      k.ohne = [...new Set([...k.ohne, ...ids])];
      ids.forEach(id => { k.stufenJe['spiel:' + id] = []; });
    }
    if (!k.bereiche.includes(bereich)) return;
    teile.forEach(([id, i]) => {
      const sp = alle.find(x => x.id === id);
      const liste = new Set(k.ohne.includes(id) ? [] : this.stufenVon(k, bereich, sp));
      if (an) liste.add(i); else liste.delete(i);
      k.stufenJe['spiel:' + id] = [...liste].sort((a, b) => a - b);
      k.ohne = liste.size ? k.ohne.filter(x => x !== id) : [...new Set([...k.ohne, id])];
    });
    if (ids.every(id => k.ohne.includes(id))) bereichWeg();
  },

  /* Kurze Etappen-Namen, damit jede Kategorie in eine Zeile passt (Tom, 19.12.2026); der volle Name steht im title */
  etappeKurz(name) {
    return String(name).replace(/^Junior\b/, 'Jun.').replace(/^Anfänger\b/, 'Anf.')
      .replace(/^Fortgeschritten\b/, 'Fortg.').replace(/^Etappe\b/, 'Et.');
  },
  /* Levelnummern neben den Etappen: standardmäßig aus, Schalter „Level zeigen“ (auf diesem Gerät gemerkt) */
  lpLevel: (() => { try { return localStorage.getItem('schooltool-mt-lp-level') === 'an'; } catch { return false; } })(),

  /* „Alle“ als erste Zeile der Auswahl statt eines eigenen Knopfs oben (Tom, 19.12.2026): antippen wählt alle
     Kategorien, Spiele und Stufen an, nochmal tippen alles ab; „Vorige Auswahl“ holt die Wahl davor zurück */
  alleZeile(k, vorher) {
    const alle = this.allesGewaehlt(k);
    const etwas = (k.bereiche || []).length > 0;
    return `<div class="mt-kat-zeile mt-lp-zeile mt-alle-zeile">
      <button type="button" class="mt-kat-titel mt-lp-bereich" data-mt="kat-alles" aria-pressed="${alle ? 'true' : etwas ? 'mixed' : 'false'}"
        title="${alle ? 'Nochmal tippen: alles abwählen' : 'Alle Kategorien, Spiele und Stufen anwählen – zeigt, wer schon wo war'}">Alle</button>
      <span class="mt-kat-chips"><span class="hint">${alle ? 'Alles gewählt – nochmal tippen wählt alles ab' : 'Alle Spiele und Stufen wählen'}</span>
        ${vorher ? `<button type="button" class="small" data-mt="kat-zurueck" title="Die Auswahl von vor „Alle“ wiederherstellen">Vorige Auswahl</button>` : ''}</span>
    </div>`;
  },

  /* ---------- Aufgaben mit Frist: ein Editor für Neu und Bearbeiten (Tom, 21.12.2026) ----------
     Unabhängig von der Auswahl für die Note oben: „Neue Aufgabe“ oder „Bearbeiten“ öffnet afEdit
     { id (null = neu), liste: ['spiel|stufe'], titel, ziel, bis }. Etappen antippen wählt an/ab (Raster wie im
     Lernpfad, ohne Piano, Drums und Prüfungen); beim Bearbeiten ist Entferntes durchgestrichen, Neues umrandet.
     „Aufgabe stellen“ bzw. „Speichern“ schickt es los. „seit“ bleibt beim Bearbeiten, Gespieltes zählt weiter. */
  aufgabeTeileVon(a) { return a.liste || [`${a.spiel}|${a.stufe}`]; },
  afBereiche() {
    const erlaubt = new Set(this.aufgabenSpiele().map(sp => sp.id));
    return [...new Set(MT_SPIELE.map(sp => sp.bereich))].map(b => ({
      b, etappen: this.lernpfad(b).map(e => ({ ...e, teile: e.levels.flatMap(l => l.teile).filter(([id]) => erlaubt.has(id)).map(t => t.join('|')) }))
        .filter(e => e.teile.length),
    })).filter(x => x.etappen.length);
  },
  /* Raster: bearbeitbar (im Editor) oder nur zum Ansehen (gestellte Aufgabe) */
  afRaster(menge, orig, bearbeitbar, id) {
    const zustand = teile => {
      const n = teile.filter(t => menge.has(t)).length;
      return n === teile.length ? 'true' : n ? 'mixed' : 'false';
    };
    const tag = 'button', idAttr = id ? ` data-id="${this.esc(id)}"` : '';
    return `<div class="mt-lp mt-aufgabe-raster${bearbeitbar ? ' bearbeitbar' : ''}">${this.afBereiche().map(({ b, etappen }, nr) => {
      const alle = etappen.flatMap(e => e.teile);
      if (!alle.some(t => menge.has(t) || orig?.has(t))) return '';
      return `<div class="mt-kat-zeile mt-lp-zeile">
        <${tag} type="button" data-mt="afe-bereich" data-b="${nr}"${idAttr} title="Alle Etappen von ${this.esc(b)} entfernen oder dazunehmen" class="mt-kat-titel mt-lp-bereich" aria-pressed="${zustand(alle)}">${this.esc(b)}</${tag}>
        <span class="mt-kat-chips">${etappen.map((e, j) => {
          const weg = orig && e.teile.some(t => orig.has(t) && !menge.has(t));
          const neu = orig && e.teile.some(t => !orig.has(t) && menge.has(t));
          return `<${tag} type="button" data-mt="afe-etappe" data-b="${nr}" data-e="${j}"${idAttr} class="mt-chip mt-lp-etappe${weg ? ' weg' : ''}${neu ? ' neu' : ''}"
            aria-pressed="${zustand(e.teile)}" title="${this.esc((weg ? 'Wird entfernt\n' : neu ? 'Kommt dazu\n' : '') + e.levels.map((l, x) => `${e.von + x}. ${l.titel}`).join('\n'))}">
            <span>${this.esc(this.etappeKurz(e.name))}</span><span class="hint">${e.von === e.bis ? `Lv. ${e.von}` : `Lv. ${e.von}–${e.bis}`}</span></${tag}>`;
        }).join('')}</span>
      </div>`;
    }).join('') || '<p class="hint">Noch nichts gewählt – oben im Lernpfad oder in der Einzelwahl antippen, es erscheint hier.</p>'}</div>`;
  },
  afEditorHtml(cls) {
    const f = this.afEdit, menge = new Set(f.liste);
    const a = f.id && (cls.musiktrainer.aufgaben || []).find(x => x.id === f.id);
    const orig = a ? new Set(this.aufgabeTeileVon(a)) : null;
    const geaendert = !a || f.liste.length !== orig.size || f.liste.some(t => !orig.has(t)) || f.titel !== (a.titel || '') || f.ziel !== a.ziel || f.bis !== a.bis
      || this.afSeit(f) !== a.seit;
    return `<div class="mt-af-editor">
      <h4>${a ? 'Aufgabe bearbeiten' : 'Neue Aufgabe mit Frist'}</h4>
      <p class="hint">Oben antippen, was dazukommen soll – es erscheint hier umrandet. Hier antippen streicht durch (wird entfernt).
        <button type="button" class="small" data-mt="afe-auswahl" title="Alles, was oben für die Note gewählt ist, hier dazunehmen">Ganze Auswahl oben dazunehmen</button></p>
      ${this.afRaster(menge, orig, true, f.id)}
      <div class="mt-seite-form">
        <label>Titel <input type="text" data-afe="titel" maxlength="60" placeholder="${this.esc(this.teileTitel(f.liste) || 'z. B. Stammtöne bis Anfänger')}" value="${this.esc(f.titel || '')}"></label>
        <label>Ziel <select data-afe="ziel">${[[0, 'einmal spielen'], [3, 'mind. 3 Sterne (Note 4)'], [4, 'mind. 4 Sterne (Note 3)'], [5, 'mind. 5 Sterne (Note 2)'], [6, '6 Sterne (Note 1)']]
          .map(([v, t]) => `<option value="${v}" ${v === f.ziel ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>bis <input type="date" data-afe="bis" value="${this.esc(f.bis)}"></label>
        <label title="Welche Runden für die Aufgabe zählen. Bei „alles bisher Gespielte“ sind Kinder, die es schon geschafft haben, gleich fertig.">Zählt ab
          <select data-afe="ab">${[...(a ? [] : [['jetzt', 'jetzt (nur neu Gespieltes)']]), ['datum', 'ab Datum …'], ['alles', 'alles bisher Gespielte']]
            .map(([v, t]) => `<option value="${v}" ${v === f.ab ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${f.ab === 'datum' ? `<label>ab <input type="date" data-afe="abDatum" value="${this.esc(f.abDatum || '')}" max="${this.esc(this.tagText(Date.now() / 1000))}"></label>` : ''}
      </div>
      <div class="mt-aufgabe-entwurf">
        <button type="button" class="primary small" data-mt="afe-speichern" data-icon="check" ${f.liste.length && geaendert ? '' : 'disabled'}>${a ? 'Speichern' : 'Aufgabe stellen'}</button>
        <button type="button" class="small" data-mt="afe-abbrechen">Abbrechen</button>
        <span class="hint">${f.liste.length} ${f.liste.length === 1 ? 'Stufe' : 'Stufen'} gewählt</span>
      </div></div>`;
  },
  /* „Zählt ab“ (Tom, 21.12.2026): seit in Sekunden. jetzt = Zeitpunkt des Stellens, alles = 1 (der Worker braucht > 0),
     Datum = Tagesbeginn; ist es der Tag des bisherigen seit, bleibt dieses genau erhalten */
  tagText(sek) {
    const d = new Date(sek * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  afSeit(f) {
    if (f.ab === 'alles') return 1;
    if (f.ab === 'datum' && /^\d{4}-\d{2}-\d{2}$/.test(f.abDatum || '')) {
      if (f.seitAlt > 1 && this.tagText(f.seitAlt) === f.abDatum) return f.seitAlt;
      return Math.floor(new Date(f.abDatum + 'T00:00').getTime() / 1000);
    }
    return f.seitAlt || Math.floor(Date.now() / 1000);
  },
  afOeffnen(cls, id) {
    const a = id && (cls.musiktrainer.aufgaben || []).find(x => x.id === id);
    this.afEdit = a
      ? { id: a.id, liste: [...this.aufgabeTeileVon(a)], titel: a.titel || this.aufgabeText(a), ziel: a.ziel, bis: a.bis,
          seitAlt: a.seit, ab: a.seit > 1 ? 'datum' : 'alles', abDatum: a.seit > 1 ? this.tagText(a.seit) : '' }
      : { id: null, liste: [], titel: '', ziel: 4, bis: this.naechsterFreitag(), ab: 'jetzt', abDatum: '' };
    // Neue Aufgabe startet mit dem, was oben gerade gewählt ist
    if (!a) this.afUmschalten(this.auswahlTeile(cls, this.aufgabenSpiele()).map(t => t.w));
  },
  afUmschalten(teile) {
    // Teilweise Gewähltes (gestrichelt) wird beim Antippen entfernt, erst nochmal tippen nimmt alles dazu (Tom, 21.12.2026)
    const f = this.afEdit, menge = new Set(f.liste), an = !teile.some(t => menge.has(t));
    teile.forEach(t => (an ? menge.add(t) : menge.delete(t)));
    // Reihenfolge des Lernpfads
    const reihe = this.afBereiche().flatMap(x => x.etappen.flatMap(e => e.teile));
    f.liste = [...reihe.filter(t => menge.has(t)), ...[...menge].filter(t => !reihe.includes(t))];
  },
  /* Auswahl oben geändert, während eine Aufgabe bearbeitet wird: Neu Angewähltes kommt in die Aufgabe (umrandet),
     oben wieder Abgewähltes geht raus, sofern es nur neu dazugekommen war */
  afAbgleich(cls) {
    const vorher = this.afVorher;
    this.afVorher = null;
    if (!vorher || !this.afEdit || !cls?.musiktrainer) return;
    const nachher = new Set(this.auswahlTeile(cls, this.aufgabenSpiele()).map(t => t.w));
    const a = this.afEdit.id && (cls.musiktrainer.aufgaben || []).find(x => x.id === this.afEdit.id);
    const orig = new Set(a ? this.aufgabeTeileVon(a) : []);
    const dazu = [...nachher].filter(t => !vorher.has(t) && !this.afEdit.liste.includes(t));
    const weg = [...vorher].filter(t => !nachher.has(t) && !orig.has(t) && this.afEdit.liste.includes(t));
    if (dazu.length) this.afUmschalten(dazu);
    if (weg.length) this.afUmschalten(weg);
  },
  afSpeichern(cls) {
    const mt = cls.musiktrainer, f = this.afEdit;
    if (!f?.liste.length) return alert('Erst Etappen antippen, die zur Aufgabe gehören.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.bis || '')) return alert('Bitte ein Datum für die Frist wählen.');
    const titel = (f.titel || '').trim() || this.teileTitel(f.liste);
    if (f.id) {
      const a = (mt.aufgaben || []).find(x => x.id === f.id);
      if (!a) return;
      const orig = this.aufgabeTeileVon(a), weg = orig.filter(t => !f.liste.includes(t)), dazu = f.liste.filter(t => !orig.includes(t));
      if ((weg.length || dazu.length) && !confirm(`„${this.aufgabeText(a)}“ ändern?\n` + (weg.length ? `\nEntfernt: ${this.teileText(weg)}` : '') +
        (dazu.length ? `\nDazu: ${this.teileText(dazu)}` : '') + '\n\nWas die Kinder schon gespielt haben, zählt weiter.')) return;
      delete a.spiel; delete a.stufe;
      Object.assign(a, { titel, liste: f.liste.slice(0, 150), ziel: f.ziel, bis: f.bis, seit: this.afSeit(f) });
    } else {
      if ((mt.aufgaben || []).length >= this.AUFGABEN_MAX) return alert(`Höchstens ${this.AUFGABEN_MAX} Aufgaben – erst eine löschen.`);
      mt.aufgaben = [...(mt.aufgaben || []), { id: Date.now().toString(36).slice(-8), titel, liste: f.liste.slice(0, 150),
        ziel: f.ziel, bis: f.bis, seit: this.afSeit(f) }];
    }
    this.afEdit = null;
    Classes.persist();
    this.aufgabenSenden(cls, true);
  },

  lernpfadHtml(k, vorher) {
    const bereiche = [...new Set(MT_SPIELE.map(sp => sp.bereich))];
    const zustand = teile => {
      const n = teile.filter(t => this.lpAn(k, t)).length;
      return n === teile.length ? 'true' : n ? 'mixed' : 'false';
    };
    return `<div class="mt-lp">
      ${this.alleZeile(k, vorher)}
      ${bereiche.map((b, nr) => {
        const etappen = this.lernpfad(b);
        const alle = etappen.flatMap(e => e.levels.flatMap(l => l.teile));
        return `<div class="mt-kat-zeile mt-lp-zeile">
          <button type="button" class="mt-kat-titel mt-lp-bereich" data-mt="lp-bereich" data-b="${nr}" aria-pressed="${zustand(alle)}"
            title="Alle Etappen von ${this.esc(b)} an- oder abwählen">${this.esc(b)}</button>
          <span class="mt-kat-chips">${etappen.map((e, j) => `<button type="button" class="mt-chip mt-lp-etappe" data-mt="lp-etappe" data-b="${nr}" data-e="${j}"
            aria-pressed="${zustand(e.levels.flatMap(l => l.teile))}" title="${this.esc(e.levels.map((l, x) => `${e.von + x}. ${l.titel}`).join('\n'))}">
            <span title="${this.esc(e.name)}">${this.esc(this.etappeKurz(e.name))}</span>${this.lpLevel ? `<span class="hint">${e.von === e.bis ? `Lv. ${e.von}` : `Lv. ${e.von}–${e.bis}`}</span>` : ''}</button>`).join('')}</span>
        </div>`;
      }).join('')}
    </div>`;
  },

  /* Kurzbeschreibung der Wahl, z. B. „Stammtöne · Junior 1, Junior 2“ – für Scoreboard und Notenspalte;
     kurz: ohne die Liste abgewählter Spiele (Überschrift am Beamer) */
  /* Nach einer Änderung an der Auswahl nur die Auswahl und die Tabelle neu zeichnen – nicht den ganzen
     Reiter: der stand sonst kurz auf „Lade Ergebnisse …“, wurde niedriger und die Seite ruckelte (Tom, 7.12.2026) */
  /* Das Angetippte bleibt an seiner Stelle auf dem Bildschirm (Tom: „die Seite springt hoch und runter“,
     8.12.2026: „an/aus-Knöpfe nicht versetzen, alles bleibt an seiner Stelle“). Merkt Ort und Merkmale des
     Knopfs; die zurückgegebene Funktion scrollt nach dem Neuzeichnen so, dass er wieder dort steht.
     Nur ein eindeutiger Treffer taugt als Anker; kein focus() – der Fokusrahmen sah aus wie „gewählt“. */
  ankerMerken(anker) {
    const attr = ['data-mt', 'data-id', 'data-wert', 'data-ort', 'data-sort', 'data-b', 'data-e', 'data-zeile', 'data-kat', 'value', 'data-bereich', 'data-spiel', 'data-g',
      'data-mt-score', 'data-score-art', 'data-mt-option', 'data-filter'];
    const sel = anker?.closest ? attr.filter(a => anker.hasAttribute(a))
      .map(a => `[${a}="${CSS.escape(anker.getAttribute(a))}"]`).join('') : '';
    if (!sel || !anker.isConnected) return () => {};
    const { top: oben, left: links } = anker.getBoundingClientRect();
    return (wurzel = document) => {
      const treffer = wurzel.querySelectorAll(sel);
      if (treffer.length !== 1) return;
      // Waagrecht: Die Tabelle scrollt in ihrem Rahmen; nach dem Neuzeichnen stand sie wieder am Anfang
      // und der Spaltenkopf rückte unter der Maus weg (Tom, 19.12.2026)
      const rahmen = treffer[0].closest('.mt-tabelle-rahmen');
      const dx = treffer[0].getBoundingClientRect().left - links;
      if (rahmen && Math.abs(dx) > 0.5) rahmen.scrollLeft += dx;
      const d = treffer[0].getBoundingClientRect().top - oben;
      if (Math.abs(d) > 0.5) window.scrollBy(0, d);
    };
  },

  katNeu(anker) {
    const cls = this.klasse(), el = this.ansicht();
    this.afAbgleich(cls);
    const alt = el?.querySelector('.mt-kategorien');
    if (!cls?.musiktrainer || !alt) return this.render();
    const zurueck = this.ankerMerken(anker);
    // Die Tabelle darunter schrumpft beim Umwählen nicht (sonst rutscht die Seite, wenn kurz nichts gewählt ist)
    const ziel0 = document.getElementById('mt-auswertung');
    if (ziel0) ziel0.style.minHeight = `${Math.max(ziel0.offsetHeight, parseFloat(ziel0.style.minHeight) || 0)}px`;
    const t = document.createElement('template');
    t.innerHTML = this.kategorienHtml(cls.musiktrainer).trim();
    const neu = t.content.firstElementChild;
    alt.replaceWith(neu);
    Icons.hydrate(neu);
    const ziel = document.getElementById('mt-auswertung');
    if (ziel && this.ergebnis?.klasseId === cls.musiktrainer.id) { this.benotungSenden(cls); this.tabelle(cls, ziel); }
    else this.laden();
    zurueck(neu);
  },

  /* Sind alle Bereiche, Spiele und Stufen gewählt? (Dann wird „Alle Spiele zeigen“ zu „Keine Spiele zeigen“.) */
  allesGewaehlt(k) {
    return [...new Set(MT_SPIELE.map(sp => sp.bereich))].every(b => {
      if (!k.bereiche.includes(b)) return false;
      const alle = MT_SPIELE.filter(sp => sp.bereich === b);
      return alle.every(sp => !k.ohne.includes(sp.id) && this.reihe(sp).every(i => this.stufenVon(k, b, this.jeSpiel(alle) ? sp : undefined).includes(i)));
    });
  },

  kategorienText(mt, kurz) {
    const k = this.kategorien(mt);
    const spalten = this.spalten(mt);
    const teile = [...new Set(spalten.map(s => s.spiel.bereich))].map(b => {
      const spiele = [...new Set(spalten.filter(s => s.spiel.bereich === b).map(s => s.spiel))];
      if (this.jeSpiel(MT_SPIELE.filter(sp => sp.bereich === b)))
        return `${b} · ${spiele.map(sp => `${sp.titel} ${spalten.filter(s => s.spiel === sp).map(s => sp.stufen[s.stufe]).join(', ')}`).join('; ')}`;
      return `${b} · ${this.stufenListe(spiele).filter(s => this.stufenVon(k, b).includes(s.i)).map(s => s.name).join(', ')}`;
    });
    const ohne = MT_SPIELE.filter(sp => k.bereiche.includes(sp.bereich) && k.ohne.includes(sp.id)).map(sp => sp.titel);
    return `${teile.join(' + ') || k.bereiche.join(' + ')}${ohne.length && !kurz ? ` (ohne ${ohne.join(', ')})` : ''}`;
  },

  // Umschalter, nach denen neu gezeichnet wird: Der Knopf bleibt, wo er war
  HALTEN: ['kat-auf', 'kat-bereich-alle', 'kat-alle', 'kat-alles', 'spalte-auf', 'alle-spalten', 'leere-spalten', 'lp-ansicht', 'kat-klappe', 'kat-zurueck', 'lp-etappe', 'lp-bereich', 'lp-lv', 'seite', 'pw-klappe'],

  async klick(e) {
    const k = e.target.closest?.('[data-sort], [data-mt]');
    if (this.afEdit) this.afVorher = new Set(this.auswahlTeile(this.klasse(), this.aufgabenSpiele()).map(t => t.w));
    const zurueck = k && (k.dataset.sort || this.HALTEN.includes(k.dataset.mt)) ? this.ankerMerken(k) : null;
    await this.klickInnen(e);
    this.afVorher = null;
    zurueck?.();
  },

  async klickInnen(e) {
    const kopf = e.target.closest('[data-sort]');
    if (kopf) {
      // Spaltenkopf: nach dieser Spalte sortieren, nochmal geklickt andersherum
      const art = kopf.dataset.sort;
      this.filter.umgekehrt = this.filter.sortierung === art ? !this.filter.umgekehrt : false;
      this.filter.sortierung = art;
      return this.render();
    }
    const zeile = e.target.closest('tr[data-kind]');
    if (zeile && !e.target.closest('button')) return this.detailZeigen(zeile.dataset.kind);
    const b = e.target.closest('[data-mt]');
    if (!b) return;
    const aktion = b.dataset.mt;
    const cls = this.klasse();
    if (aktion === 'gruppe-zu') { this.gruppe = null; this.gruppeEl.innerHTML = ''; return; }
    if (aktion === 'kat-alle') {
      // Ganze Zeile: ist schon alles an, alles ab – sonst alles an
      const felder = [...b.closest('.mt-kat-zeile').querySelectorAll('input[data-kat]')];
      const an = !felder.every(f => f.checked);
      const k = this.kategorien(cls.musiktrainer);
      felder.forEach(f => this.katSetzen(k, f, an));
      Classes.persist();
      return this.katNeu(b);
    }
    if (aktion === 'kat-alles') {
      // Alles anwählen; die bisherige Wahl wird gemerkt und lässt sich zurückholen
      const mt = cls.musiktrainer, k = this.kategorien(mt);
      const bereiche = [...new Set(MT_SPIELE.map(sp => sp.bereich))];
      if (this.allesGewaehlt(k)) {
        // Schon alles an: nochmal gedrückt = alles ab
        mt.kategorien = { bereiche: [], ohne: [], stufen: k.stufen || [], gesehen: MT_SPIELE.map(sp => sp.id), stufenJe: {} };
        Classes.persist();
        return this.katNeu(b);
      }
      const alles = {
        bereiche, ohne: [], stufen: k.stufen || [], gesehen: MT_SPIELE.map(sp => sp.id),
        stufenJe: Object.fromEntries(bereiche.map(bb => [bb, [...new Set(MT_SPIELE.filter(sp => sp.bereich === bb).flatMap(sp => this.reihe(sp)))]])),
      };
      if (JSON.stringify(k) !== JSON.stringify(alles)) mt.kategorienVorher = JSON.parse(JSON.stringify(k));
      mt.kategorien = alles;
      Classes.persist();
      return this.katNeu(b);
    }
    if (aktion === 'kat-bereich-alle') {
      // Ganze Kategorie aufgeklappt: ist schon alles an, alles ab – sonst alles an
      const bereich = b.dataset.b;
      const teile = MT_SPIELE.filter(sp => sp.bereich === bereich).flatMap(sp => this.reihe(sp).map(i => [sp.id, i]));
      const k = this.kategorien(cls.musiktrainer);
      this.lpSetzen(k, bereich, teile, !teile.every(t => this.lpAn(k, t)));
      Classes.persist();
      return this.katNeu(b);
    }
    if (aktion === 'pruef-auswerten') return this.pruefAuswerten(+b.dataset.id);
    if (aktion?.startsWith('pruef-')) return aktion === 'pruef-laden' ? (this.pruef = null, this.pruefLaden(cls)) : this.pruefAktion(cls, aktion, b);
    if (aktion === 'afe-neu' || aktion === 'afe-bearbeiten') { this.afOeffnen(cls, b.dataset.id); return this.katNeu(b); }
    if (aktion === 'afe-abbrechen') { this.afEdit = null; return this.katNeu(b); }
    if (aktion === 'afe-speichern') return this.afSpeichern(cls);
    if (aktion === 'afe-etappe' || aktion === 'afe-bereich') {
      if (b.dataset.id && this.afEdit?.id !== b.dataset.id) this.afOeffnen(cls, b.dataset.id);
      const x = this.afBereiche()[+b.dataset.b];
      this.afUmschalten(aktion === 'afe-bereich' ? x.etappen.flatMap(e => e.teile) : x.etappen[+b.dataset.e].teile);
      return this.katNeu(b);
    }
    if (aktion === 'afe-auswahl') {
      const oben = this.auswahlTeile(cls, this.aufgabenSpiele()).map(t => t.w);
      if (!oben.length) return alert('Oben ist für die Note nichts gewählt.');
      this.afUmschalten(oben.filter(t => !this.afEdit.liste.includes(t)).length ? oben.filter(t => !this.afEdit.liste.includes(t)) : []);
      return this.katNeu(b);
    }
    if (aktion === 'aufgabe-weg') {
      const mt = cls.musiktrainer;
      const a = (mt.aufgaben || []).find(x => x.id === b.dataset.id);
      if (!a || !confirm(`Aufgabe „${this.aufgabeText(a)}“ löschen? Die Kinder sehen sie dann nicht mehr.`)) return;
      mt.aufgaben = mt.aufgaben.filter(x => x !== a);
      Classes.persist();
      return this.aufgabenSenden(cls, true);
    }
    if (aktion === 'spalte-auf' || aktion === 'alle-spalten') {
      if (aktion === 'alle-spalten') {
        // data-richtung statt data-g: der Anker (ankerMerken) findet den Knopf so nach dem Umschalten wieder
        if (b.dataset.richtung === 'zu') this.spaltenAuf.clear();
        else this.spalten(cls.musiktrainer).forEach(a => { this.spaltenAuf.add('b:' + a.spiel.bereich); this.spaltenAuf.add('s:' + a.spiel.id); });
      } else if (this.spaltenAuf.has(b.dataset.g)) this.spaltenAuf.delete(b.dataset.g);
      else this.spaltenAuf.add(b.dataset.g);
      try { localStorage.setItem('schooltool-mt-spalten-auf', JSON.stringify([...this.spaltenAuf])); } catch { /* egal */ }
      const ziel = document.getElementById('mt-auswertung');
      return ziel && this.ergebnis ? this.tabelle(cls, ziel) : this.laden();
    }
    if (aktion === 'leere-spalten') {
      this.leereZeigen = !this.leereZeigen;
      localStorage.setItem('schooltool-mt-leere-spalten', this.leereZeigen ? 'an' : 'aus');
      const ziel = document.getElementById('mt-auswertung');
      return ziel && this.ergebnis ? this.tabelle(cls, ziel) : this.laden();
    }
    if (aktion === 'kat-auf') {
      const bb = b.dataset.b;
      if (this.katOffen.has(bb)) this.katOffen.delete(bb); else this.katOffen.add(bb);
      try { localStorage.setItem('schooltool-mt-kat-offen', JSON.stringify([...this.katOffen])); } catch { /* egal */ }
      return this.katNeu(b);
    }
    if (aktion === 'kat-klappe') {
      this.katZu = !this.katZu;
      localStorage.setItem('schooltool-mt-auswahl-zu', this.katZu ? 'ja' : 'nein');
      return this.katNeu(b);
    }
    if (aktion === 'lp-lv') {
      this.lpLevel = !this.lpLevel;
      try { localStorage.setItem('schooltool-mt-lp-level', this.lpLevel ? 'an' : 'aus'); } catch { /* egal */ }
      return this.katNeu(b);
    }
    if (aktion === 'seite') {
      // Frist / Prüfung: Spalte rechts neben der Auswahl; nochmal klicken schließt (an derselben Stelle)
      this.seite = this.seite === b.dataset.wert ? null : b.dataset.wert;
      try { localStorage.setItem('schooltool-mt-seite', this.seite || ''); } catch { /* egal */ }
      return this.katNeu(b);
    }
    if (aktion === 'lp-ansicht') {
      // Jeder Klick schaltet um, auch auf die gewählte Hälfte – so kann man an derselben Stelle hin- und
      // zurückklicken (Tom, 19.12.2026)
      this.lpAnsicht = !this.lpAnsicht;
      localStorage.setItem('schooltool-mt-lernpfad', this.lpAnsicht ? 'an' : 'aus');
      return this.katNeu(b);
    }
    if (aktion === 'lp-etappe' || aktion === 'lp-bereich') {
      // Etappe oder ganze Kategorie: ist schon alles an, alles ab – sonst alles an
      const bereich = [...new Set(MT_SPIELE.map(sp => sp.bereich))][+b.dataset.b];
      const etappen = this.lernpfad(bereich);
      const teile = (aktion === 'lp-etappe' ? [etappen[+b.dataset.e]] : etappen).flatMap(e => e.levels.flatMap(l => l.teile));
      const k = this.kategorien(cls.musiktrainer);
      this.lpSetzen(k, bereich, teile, !teile.every(t => this.lpAn(k, t)));
      Classes.persist();
      return this.katNeu(b);
    }
    if (aktion === 'kat-zurueck') {
      const mt = cls.musiktrainer;
      if (mt.kategorienVorher) { mt.kategorien = mt.kategorienVorher; delete mt.kategorienVorher; }
      Classes.persist();
      return this.katNeu(b);
    }
    if (aktion === 'nurqr') return this.nurQrZeigen(cls ? cls.name : '');
    if (aktion === 'einrichten') {
      if (!confirm(`${cls.students.length} neue Zugänge für „${cls.name}“ anlegen?\n\nWar die Klasse schon eingerichtet, bekommen alle Kinder damit NEUE Benutzernamen – ` +
        'die alten Zugänge bleiben auf dem Server, sind hier aber nicht mehr zugeordnet. Dann lieber „Zugänge aus früherem Stand zurückholen“.')) return;
      return this.einrichten(cls);
    }
    if (aktion === 'retten') return this.rettenSuchen(cls);
    if (aktion === 'retten-uebernehmen') return this.rettenUebernehmen(cls, +b.dataset.nr);
    if (aktion === 'nachtragen') return this.nachtragen(cls);
    if (aktion === 'laden') { this.ergebnis = null; this.statCache = {}; return this.laden(); }
    if (aktion === 'kopieren') return this.kopieren(cls);
    if (aktion === 'pdf') return this.pdf(cls);
    if (aktion === 'klasse') return this.klasseZeigen(cls);
    if (aktion === 'scoreboard') return this.scoreboardZeigen(cls);
    if (aktion === 'statistik') { this.statOptionen().ansicht = 'klasse'; return this.statistikZeigen(cls); }
    if (aktion === 'uebertragen') return this.uebertragen(cls);
    if (aktion === 'meine') return this.meineNoteSetzen(cls);
    if (aktion === 'qr') {
      // Am Beamer nur Vornamen; bei gleichen Vornamen den Anfangsbuchstaben des Nachnamens dazu
      // Alphabetisch, damit jedes Kind seine Seite schnell findet
      const mit = cls.students.filter(s => s.mt).sort((a, c) => this.name(a).localeCompare(this.name(c), 'de'));
      const doppelt = n => mit.filter(x => x.first === n).length > 1;
      return this.qrZeigen(cls.name, cls.musiktrainer.passwort, mit.map(s => ({
        name: this.name(s), benutzer: s.mt.name,
        vorname: doppelt(s.first) && s.last ? `${s.first} ${s.last[0]}.` : s.first,
      })));
    }
    // Reihenfolge wie in der Klassenliste: nach Nachnamen, angezeigt „Vorname Nachname“
    const zugaenge = () => cls.students.filter(s => s.mt).sort((a, c) => this.nachNachname(a, c))
      .map(s => ({ name: this.name(s), benutzer: s.mt.name }));
    if (aktion === 'namen') return this.namenslisteZeigen(cls.name, cls.musiktrainer.passwort, zugaenge());
    if (aktion === 'liste') return this.listeDrucken(cls.name, cls.musiktrainer.passwort, zugaenge());
    if (aktion === 'drucken') return this.drucken(cls.name, cls.musiktrainer.passwort, zugaenge());
    if (aktion === 'pw-klappe') {
      // Passwort und Klassen-Funktionen auf- und zuklappen; nur die Zeile neu, der Knopf bleibt an seinem Platz
      this.pwOffen = !this.pwOffen;
      const z = b.closest('.mt-zugang');
      if (z) { z.innerHTML = this.zugangHtml(cls.musiktrainer); Icons.hydrate(z); z.querySelector('[data-mt="pw-klappe"]')?.focus(); }
      return;
    }
    if (aktion === 'pw') {
      const neu = prompt('Neues Klassenpasswort (4 bis 30 Zeichen). Alle Kinder brauchen dann das neue.', cls.musiktrainer.passwort);
      if (!neu || neu === cls.musiktrainer.passwort) return;
      try {
        await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}`, { methode: 'PATCH', body: { passwort: neu } });
        cls.musiktrainer.passwort = neu.trim();
        Classes.persist();
        this.render();
      } catch (err) { this.fehler(err, document.getElementById('mt-login'), () => this.render()); }
    }
    if (aktion === 'loeschen') {
      if (!confirm(`„${cls.name}“ mit allen Pseudonymen und Ergebnissen vom music-trainer-Server löschen?\n\nDie Kinder können sich danach nicht mehr anmelden. Das lässt sich nicht rückgängig machen.`)) return;
      try {
        await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}`, { methode: 'DELETE' });
      } catch (err) {
        if (err.status !== 404) return this.fehler(err, document.getElementById('mt-login'), () => this.render());
      }
      delete cls.musiktrainer;
      cls.students.forEach(s => delete s.mt);
      cls.mtGeloescht = Date.now();   // bewusst gelöscht – Store.mtSchuetzen holt es nicht zurück
      Classes.persist();
      this.ergebnis = null;
      this.render();
    }
    if (aktion === 'entsperren') return this.entsperren(+b.dataset.id, b);
    if (aktion === 'kind-loeschen') {
      if (!confirm(`Pseudonym ${b.dataset.name} samt Ergebnissen vom Server löschen?`)) return;
      try { await this.api(`/api/lehrer/schueler/${b.dataset.id}`, { methode: 'DELETE' }); this.ergebnis = null; this.laden(); }
      catch (err) { this.fehler(err, document.getElementById('mt-login'), () => this.render()); }
    }
  },

  /* Ein Häkchen bei Bereich, Spiel oder Stufe übernehmen */
  katSetzen(k, feld, an) {
    const kat = feld.dataset.kat, wert = feld.value;
    const b = kat === 'bereich' ? wert : feld.dataset.bereich;
    const alle = MT_SPIELE.filter(sp => sp.bereich === b);
    k.stufenJe = { ...(k.stufenJe || {}) };
    // Ein Spiel ohne gewählte Stufen bekommt beim Anschalten wieder alle
    const stufenAuffuellen = spiele => {
      if (!this.jeSpiel(alle)) { if (!this.stufenVon(k, b).length) k.stufenJe[b] = [...new Set(alle.flatMap(sp => this.reihe(sp)))]; return; }
      spiele.forEach(sp => { if (!this.stufenVon(k, b, sp).length) k.stufenJe['spiel:' + sp.id] = this.reihe(sp); });
    };
    if (kat === 'bereich') {
      k.bereiche = an ? [...new Set([...k.bereiche, wert])] : k.bereiche.filter(x => x !== wert);
      if (an) stufenAuffuellen(alle.filter(sp => !k.ohne.includes(sp.id)));
    }
    if (kat === 'spiel') {
      if (an && !k.bereiche.includes(b)) {
        // Kategorie war aus: nur dieses Spiel an
        k.bereiche = [...k.bereiche, b];
        k.ohne = [...new Set([...k.ohne, ...alle.map(sp => sp.id)])];
      }
      k.ohne = an ? k.ohne.filter(x => x !== wert) : [...new Set([...k.ohne, wert])];
      if (an) stufenAuffuellen(alle.filter(sp => sp.id === wert));
      if (!an && alle.every(sp => k.ohne.includes(sp.id))) {
        k.bereiche = k.bereiche.filter(x => x !== b);
        k.ohne = k.ohne.filter(id => !alle.some(sp => sp.id === id));
      }
    }
    if (kat === 'stufe' && !this.jeSpiel(alle)) {
      // Gemeinsame Stufenzeile: nur die Stufe – welche Spiele, wählt man selbst. War die Kategorie aus,
      // sind erst alle Spiele aus (vorher gingen dabei alle Spiele an, Tom, 7.12.2026)
      const neu = new Set(k.bereiche.includes(b) ? this.stufenVon(k, b) : []);
      if (an && !k.bereiche.includes(b)) { k.bereiche = [...k.bereiche, b]; k.ohne = [...new Set([...k.ohne, ...alle.map(sp => sp.id)])]; }
      if (an) neu.add(Number(wert)); else neu.delete(Number(wert));
      k.stufenJe[b] = [...neu].sort((x, y) => x - y);
      if (!neu.size) {
        k.bereiche = k.bereiche.filter(x => x !== b);
        k.ohne = k.ohne.filter(id => !alle.some(sp => sp.id === id));
        delete k.stufenJe[b];
      }
      return;
    }
    if (kat === 'stufe') this.lpSetzen(k, b, [[feld.dataset.spiel || alle[0].id, Number(wert)]], an);
  },

  async aenderung(e) {
    if (this.afEdit) this.afVorher = new Set(this.auswahlTeile(this.klasse(), this.aufgabenSpiele()).map(t => t.w));
    if (e.target.dataset.kat) return this.aenderungInnen(e);
    const zurueck = this.ankerMerken(e.target);
    await this.aenderungInnen(e);
    zurueck();
  },

  aenderungInnen(e) {
    const cls = this.klasse();
    const pf = e.target.dataset.pf;
    if (pf) {
      const f = this.pfForm;
      f[pf] = pf === 'titel' ? e.target.value : +e.target.value;
      if (pf === 'je') {
        const n = this.auswahlTeile(cls, this.pruefSpiele()).length;
        const u = document.getElementById('mt-pf-umfang');
        if (u && n) u.textContent = `= ${n * f.je} Aufgaben, etwa ${Math.max(1, Math.round(n * f.je * 20 / 60))} Minuten`;
      }
      return;
    }
    const afe = e.target.dataset.afe;
    if (afe && this.afEdit) {
      this.afEdit[afe] = afe === 'ziel' ? +e.target.value : e.target.value;
      if (afe === 'ab' && this.afEdit.ab === 'datum' && !this.afEdit.abDatum) this.afEdit.abDatum = this.tagText(this.afEdit.seitAlt || Date.now() / 1000);
      if (afe !== 'titel') return this.katNeu(e.target);
      // Speichern-Knopf an/aus, ohne neu zu zeichnen (sonst springt der Cursor aus dem Titel)
      const knopf = e.target.closest('.mt-af-editor')?.querySelector('[data-mt="afe-speichern"]');
      if (knopf) knopf.disabled = !this.afEdit.liste.length;
      return;
    }
    const af = e.target.dataset.af;
    if (af) {
      // Formular „Aufgabe stellen“: gemerkt in afForm; ein anderes Spiel füllt die Stufen neu (ohne alles neu zu zeichnen)
      const f = this.afForm;
      f[af] = ['bis', 'spiel', 'titel'].includes(af) ? e.target.value : +e.target.value;
      if (af === 'spiel') {
        const sp = MT_SPIELE.find(s => s.id === f.spiel);
        f.stufe = this.reihe(sp)[0];
        const wahl = e.target.closest('.mt-aufgabe-neu').querySelector('[data-af="stufe"]');
        wahl.innerHTML = this.reihe(sp).map(i => `<option value="${i}">${this.esc(sp.stufen[i])}</option>`).join('');
      }
      return;
    }
    if (e.target.dataset.kat) {
      // Bereich, Spiel oder Stufe an- oder abwählen; Spiele und Stufen hängen an den Bereichen
      this.katSetzen(this.kategorien(cls.musiktrainer), e.target, e.target.checked);
      Classes.persist();
      return this.katNeu(e.target);
    }
    if (e.target.dataset.mtScore !== undefined) {
      this.score = e.target.checked;
      localStorage.setItem('schooltool-mt-score', this.score ? 'an' : 'aus');
      return this.render();
    }
    if (e.target.dataset.scoreArt !== undefined) {
      this.scoreArt = e.target.value;
      localStorage.setItem('schooltool-mt-score-art', this.scoreArt);
      return this.render();
    }
    if (e.target.dataset.mtOption) {
      cls.musiktrainer[e.target.dataset.mtOption] = e.target.checked;
      Classes.persist();
      return this.laden();
    }
    const f = e.target.dataset.filter;
    if (!f) return;
    this.filter[f] = e.target.value;
    if (f === 'sortierung') this.filter.umgekehrt = false;
    this.render();
  },

  async einrichten(cls) {
    const pw = document.getElementById('mt-pw-neu').value.trim();
    const belegt = this.alleBelegten();
    const kinder = cls.students.map(s => ({ s, wunsch: this.pseudonym(belegt) }));
    try {
      const d = await this.api('/api/lehrer/klassen', {
        methode: 'POST',
        body: { name: cls.name, passwort: pw, schueler: kinder.map(k => ({ benutzername: k.wunsch })) },
      });
      cls.musiktrainer = { id: d.id, passwort: d.passwort };
      delete cls.mtGeloescht;
      d.schueler.forEach((r, i) => { kinder[i].s.mt = { id: r.id, name: r.benutzername }; });
      Classes.persist();
      this.render();
    } catch (err) { this.fehler(err, document.getElementById('mt-login'), () => this.einrichten(cls)); }
  },

  /* ---------- Sperre nach falschen Passwörtern ----------
     Nach 10 falschen Passwörtern ist ein Zugang 10 Minuten gesperrt. Der Server meldet
     beim Laden, wer gerade gesperrt ist (gesperrtBis); die Lehrkraft kann entsperren. */
  gesperrte(schueler) {
    const t = Date.now() / 1000;
    return (schueler || []).filter(k => k.gesperrtBis > t);
  },
  sperrenHinweis(schueler, nameVon, extra = () => '') {
    const g = this.gesperrte(schueler);
    if (!g.length) return '';
    const t = Date.now() / 1000;
    return `<div class="mt-warnung mt-sperren"><b>🔒 Gesperrt nach zu vielen falschen Passwörtern:</b>
      ${g.map(k => `<span class="mt-gesperrt">${this.esc(nameVon(k.id) || k.benutzername)} <code>${this.esc(k.benutzername)}</code>${extra(k)}
        <span class="hint">noch ${Math.max(1, Math.ceil((k.gesperrtBis - t) / 60))} min</span>
        <button class="small primary" data-mt="entsperren" data-tr="entsperren" data-id="${k.id}">Entsperren</button></span>`).join('')}
      <span class="hint">Stand beim Laden – „Aktualisieren“ holt den neuesten.</span></div>`;
  },
  async entsperren(id, knopf) {
    try {
      if (knopf) { knopf.disabled = true; knopf.textContent = '…'; }
      await this.api(`/api/lehrer/schueler/${id}/sperre`, { methode: 'DELETE' });
      // Überall, wo dieses Kind schon geladen ist, die Sperre vergessen
      const weg = d => d?.schueler?.forEach(k => { if (k.id === id) delete k.gesperrtBis; });
      weg(this.ergebnis?.daten);
      Object.values(this.statCache || {}).forEach(weg);
      Object.values(typeof TrainerUebersicht !== 'undefined' ? TrainerUebersicht.daten || {} : {}).forEach(weg);
      if (knopf) {
        const zeile = knopf.closest('.mt-gesperrt');
        zeile.innerHTML = `${zeile.querySelector('code')?.outerHTML || ''} ist entsperrt ✓`;
      }
    } catch (err) {
      if (knopf) { knopf.disabled = false; knopf.textContent = 'Entsperren'; }
      alert(err.message === 'Unbekannte Adresse' ? 'Diese Funktion kennt der Worker noch nicht – bitte den neuen worker.js im Cloudflare-Dashboard einfügen.' : `Entsperren ging nicht: ${err.message || err}`);
    }
  },

  /* ---------- Verlorene Zuordnung zurückholen ----------
     Fehlt bei einer Klasse cls.musiktrainer (etwa nach einem Sync-Fehler), liegt die Klasse
     samt Zugängen noch auf dem Server – nur die Zuordnung Pseudonym → Kind fehlt hier.
     Gesucht wird in den Sicherungen dieses Geräts (Sync → 4), dann im Server-Verlauf
     (Sync → 5). Übernommen wird nur cls.musiktrainer und s.mt dieser einen Klasse. */
  /* Klassen ohne Einrichtung, die in einer Sicherung dieses Geräts eingerichtet waren:
     id → Zeit der neuesten solchen Sicherung. Nur lokal, ohne Server; gemerkt, bis sich
     die Sicherungen ändern. */
  verloren() {
    const liste = Store.sicherungen();
    const merker = `${liste.length}|${liste[0]?.zeit}`;
    if (this._verloren?.merker !== merker) {
      const war = new Map();
      liste.forEach(x => {
        let d = null;
        try { d = JSON.parse(x.daten); } catch { return; }
        (d.classes || []).forEach(c => { if (c.musiktrainer?.id && !(war.get(c.id) > x.zeit)) war.set(c.id, x.zeit); });
      });
      this._verloren = { merker, war };
    }
    const out = new Map();
    Classes.data.classes.forEach(c => {
      if (!c.musiktrainer && !c.mtGeloescht && this._verloren.war.has(c.id)) out.set(c.id, this._verloren.war.get(c.id));
    });
    return out;
  },

  rettenKandidat(daten, cls, quelle, zeit) {
    const alt = (daten?.classes || []).find(c => c.id === cls.id && c.musiktrainer?.id)
      || (daten?.classes || []).find(c => (c.name || '').trim().toLowerCase() === (cls.name || '').trim().toLowerCase() && c.musiktrainer?.id);
    if (!alt) return null;
    // Namen vergleichen ohne Akzente und Schreibweise: „Mešanović“ kann je nach Quelle als š oder als s + Häkchen
    // gespeichert sein (NFC/NFD) – sonst fände die Rettung das Kind nicht wieder
    const glatt = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const schluessel = s => `${glatt(s.first)}|${glatt(s.last)}`;
    const zuordnung = [];
    cls.students.forEach(s => {
      const a = alt.students.find(x => x.id === s.id && x.mt) || alt.students.find(x => x.mt && schluessel(x) === schluessel(s));
      if (a) zuordnung.push({ sid: s.id, mt: a.mt });
    });
    const ohne = alt.students.filter(x => x.mt && !zuordnung.some(z => z.mt.id === x.mt.id));
    return { quelle, zeit, musiktrainer: alt.musiktrainer, zuordnung, ohne: ohne.map(x => `${x.first || ''} ${x.last || ''}`.trim()) };
  },

  async rettenSuchen(cls) {
    const ziel = document.getElementById('mt-retten-ergebnis');
    ziel.innerHTML = '<p class="hint">Suche in den Sicherungen dieses Geräts …</p>';
    // Je music-trainer-Klasse (id) der neueste Fund – war die Klasse schon einmal doppelt
    // eingerichtet, stehen beide zur Wahl
    const funde = new Map();
    const merken = f => { if (f && (!funde.has(f.musiktrainer.id) || funde.get(f.musiktrainer.id).zeit < f.zeit)) funde.set(f.musiktrainer.id, f); };
    for (const x of Store.sicherungen()) {
      let d = null;
      try { d = JSON.parse(x.daten); } catch { /* kaputt */ }
      merken(this.rettenKandidat(d, cls, `Sicherung dieses Geräts (${x.grund})`, x.zeit));
    }
    // Dazu der Server-Verlauf (Sync → 5): erst nur die kleinen Felder „stand“, dann Stand für Stand
    if (typeof Tresor !== 'undefined' && Tresor.aktiv() && window.FB) {
      try {
        const { db, ref, get } = window.FB;
        const basis = `schoolTool/tresor/${Tresor.id}/verlauf`;
        const faecher = [...Array(48).keys()].map(i => 'h' + i).concat([...Array(14).keys()].map(i => 't' + i));
        const koepfe = await Promise.all(faecher.map(f => get(ref(db, `${basis}/${f}/stand`)).then(s => ({ f, stand: s.val() })).catch(() => ({ f }))));
        const gesehen = new Set();
        const liste = koepfe.filter(k => k.stand && !gesehen.has(k.stand) && gesehen.add(k.stand)).sort((a, b) => b.stand - a.stand);
        for (const [i, k] of liste.entries()) {
          ziel.innerHTML = `<p class="hint">Suche im Server-Verlauf … ${i + 1} von ${liste.length}${funde.size ? ` · ${funde.size} gefunden` : ''}</p>`;
          const [chiffre, iv] = await Promise.all(['chiffre', 'iv'].map(f => get(ref(db, `${basis}/${k.f}/${f}`)).then(s => s.val())));
          try {
            const d = await Tresor.entschluesseln({ chiffre, iv, salz: Tresor.nachB64(Tresor.salz) });
            merken(this.rettenKandidat(d, cls, 'Server-Verlauf', k.stand));
          } catch { /* dieses Fach nicht lesbar */ }
        }
      } catch (e) { console.warn('Server-Verlauf nicht lesbar', e); }
    }
    this.rettenFunde = [...funde.values()].sort((a, b) => b.zeit - a.zeit);
    if (!this.rettenFunde.length) {
      ziel.innerHTML = `<p class="hint">In keinem früheren Stand gefunden. Die Zugänge gibt es auf dem Server trotzdem noch –
        sag Bescheid, dann lassen sie sich von Hand den Kindern zuordnen (die Kinder haben sie ja aufgeschrieben).</p>`;
      return;
    }
    const wann = z => new Date(z).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
    const name = sid => { const k = cls.students.find(x => x.id === sid); return k ? `${k.first || ''} ${k.last || ''}`.trim() : ''; };
    ziel.innerHTML = `
      ${this.rettenFunde.length > 1 ? `<p><b>Die Klasse war ${this.rettenFunde.length}-mal eingerichtet.</b> Vergleiche mit dem, was die Kinder aufgeschrieben haben:</p>` : ''}
      ${this.rettenFunde.map((f, i) => `<div class="mt-retten-fund">
        <p><b>${i === 0 ? 'Neuester Stand' : 'Älterer Stand'}:</b> ${this.esc(f.quelle)} vom ${wann(f.zeit)} · Passwort <code>${this.pw(f.musiktrainer.passwort)}</code> ·
          ${f.zuordnung.length} von ${cls.students.length} Kindern</p>
        <p class="hint">z. B. ${f.zuordnung.slice(0, 4).map(z => `${this.esc(name(z.sid))} = <code>${this.esc(z.mt.name)}</code>`).join(', ')}</p>
        <details><summary class="hint">Alle ${f.zuordnung.length} anzeigen</summary>
          <p class="hint">${f.zuordnung.map(z => `${this.esc(name(z.sid))} = <code>${this.esc(z.mt.name)}</code>`).join('<br>')}</p></details>
        ${f.ohne.length ? `<p class="hint">Damals mit Zugang, jetzt nicht in der Klasse gefunden: ${this.esc(f.ohne.join(', '))}</p>` : ''}
        <div class="btn-row"><button class="${i === 0 ? 'primary' : ''}" data-mt="retten-uebernehmen" data-nr="${i}" data-icon="check">Diese Zuordnung übernehmen</button></div>
      </div>`).join('')}`;
    Icons.hydrate(ziel);
  },

  rettenUebernehmen(cls, nr) {
    const f = (this.rettenFunde || [])[nr];
    if (!f || cls.musiktrainer) return;
    cls.musiktrainer = JSON.parse(JSON.stringify(f.musiktrainer));
    delete cls.mtGeloescht;
    f.zuordnung.forEach(z => { const s = cls.students.find(x => x.id === z.sid); if (s) s.mt = { ...z.mt }; });
    this.rettenFunde = null;
    Classes.persist();
    this.ergebnis = null;
    this.render();
  },

  async nachtragen(cls) {
    const belegt = this.alleBelegten();
    const kinder = cls.students.filter(s => !s.mt).map(s => ({ s, wunsch: this.pseudonym(belegt) }));
    try {
      const d = await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}/schueler`, {
        methode: 'POST', body: { schueler: kinder.map(k => ({ benutzername: k.wunsch })) },
      });
      d.schueler.forEach((r, i) => { kinder[i].s.mt = { id: r.id, name: r.benutzername }; });
      Classes.persist();
      this.ergebnis = null;
      this.render();
    } catch (err) { this.fehler(err, document.getElementById('mt-login'), () => this.nachtragen(cls)); }
  },

  /* ---------- Auswertung ---------- */
  /* Geholt wird der Verlauf eines ganzen Jahres (so lange hebt der Server ihn auf): Daraus
     rechnen alle Zeiträume, der Schnitt der besten 3 Runden, Übungstage und -zeit. */
  async laden() {
    const cls = this.klasse();
    const ziel = document.getElementById('mt-auswertung');
    if (!cls?.musiktrainer || !ziel) return;
    if (!this.ergebnis || this.ergebnis.klasseId !== cls.musiktrainer.id) {
      try {
        const daten = await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}?seit=${Math.floor(Date.now() / 1000) - 366 * 86400}`);
        this.ergebnis = { klasseId: cls.musiktrainer.id, daten };
        this.sbStand = new Date();
      } catch (err) {
        if (err.status === 404) { ziel.innerHTML = '<p class="hint">Diese Klasse gibt es auf dem Server nicht mehr.</p>'; return; }
        return this.fehler(err, document.getElementById('mt-login'), () => this.render());
      }
    }
    this.benotungSenden(cls);
    this.aufgabenSenden(cls);
    this.tabelle(cls, ziel);
  },

  /* Bei der Rhythmus-Prüfung (Endnote) zählt nur die beste Prüfung, sonst die besten 3 Runden.
     Muss zu Fortschritt.wievieleZaehlen() im music-trainer (js/app.js) passen. */
  wievieleZaehlen(spiel) { return spiel === 'rhythmus-pruefung-note' ? 1 : 3; },

  /* Je Kind und „spiel|stufe“ aus den Runden im Zeitraum: Sterne als Schnitt der drei besten
     Runden (wer weniger gespielt hat: der gespielten), ebenso Prozent richtig; Punkte = Rekord */
  werte(tage) {
    const seit = tage ? Date.now() / 1000 - tage * 86400 : 0;
    const runden = {};
    this.ergebnis.daten.verlauf.forEach(v => {
      if (v.zeit >= seit) ((runden[v.schueler_id] ||= {})[`${v.spiel}|${v.stufe}`] ||= []).push(v);
    });
    const schnitt3 = (zahlen, n = 3) => {
      const top = [...zahlen].sort((x, y) => y - x).slice(0, n);
      return top.length ? top.reduce((x, n) => x + n, 0) / top.length : null;
    };
    const werte = {};
    Object.entries(runden).forEach(([id, stufen]) => {
      const w = werte[id] = {};
      Object.entries(stufen).forEach(([schluessel, liste]) => {
        const mitAnteil = liste.filter(v => v.von);
        const n = this.wievieleZaehlen(schluessel.split('|')[0]);
        w[schluessel] = {
          sterne: schnitt3(liste.map(v => v.sterne), n),
          beste: liste.map(v => v.sterne).sort((x, y) => y - x).slice(0, n),
          prozent: mitAnteil.length ? schnitt3(mitAnteil.map(v => Math.min(100, 100 * v.richtig / v.von)), n) : null,
          punkte: Math.max(...liste.map(v => v.punkte)),
          // Richtige der besten Runde; Blitzlesen gibt 10 Punkte je Note, das geht auch für ältere Runden
          richtig: Math.max(-1, ...liste.map(v => v.richtig ?? (v.spiel.endsWith('-blitz') ? Math.round(v.punkte / 10) : -1))),
          runden: liste.length,
        };
      });
    });
    return werte;
  },

  /* Übung je Kind im Zeitraum, über alle Spiele: Runden, Tage (angemeldet geöffnet oder
     gespielt) und Zeit (Dauer der Runden, gespeichert seit 01.11.2026) */
  uebung(tage) {
    const seit = tage ? Date.now() / 1000 - tage * 86400 : 0;
    const tag = t => Math.floor((t + 3600) / 86400);       // wie im Worker: grob deutsche Zeit
    const u = {};
    const kind = id => (u[id] ||= { runden: 0, tage: new Set(), sekunden: 0, zuhause: 0, zuhauseRunden: 0 });
    this.ergebnis.daten.verlauf.forEach(v => {
      if (v.zeit < seit) return;
      const k = kind(v.schueler_id);
      k.runden++;
      k.tage.add(tag(v.zeit));
      k.sekunden += v.dauer || 0;
      if (!this.schulzeit(v.zeit)) { k.zuhause += v.dauer || 0; k.zuhauseRunden++; }
    });
    (this.ergebnis.daten.besuche || []).forEach(b => { if (b.tag >= tag(seit)) kind(b.schueler_id).tage.add(b.tag); });
    return u;
  },

  /* Schulzeit: Mo–Fr 7:30–13:30 (Ferien und Feiertage zählen nicht als Schulzeit-Ausnahme) */
  schulzeit(t) {
    const dt = new Date(t * 1000);
    const wt = (dt.getDay() + 6) % 7, m = dt.getHours() * 60 + dt.getMinutes();
    return wt < 5 && m >= 450 && m < 810;
  },

  /* Runden außerhalb der Schulzeit zu Sitzungen bündeln: Liegen zwischen zwei Runden mehr
     als 15 Minuten Pause, beginnt eine neue. zeit ist das Ende der Runde, dauer ihre Länge. */
  sitzungen(runden) {
    const liste = [];
    runden.filter(v => !this.schulzeit(v.zeit)).sort((a, b) => a.zeit - b.zeit).forEach(v => {
      const d = v.dauer || 0, von = v.zeit - d;
      const l = liste[liste.length - 1];
      if (l && von - l.bis <= 15 * 60) { l.bis = Math.max(l.bis, v.zeit); l.sek += d; l.runden++; }
      else liste.push({ von, bis: v.zeit, sek: d, runden: 1 });
    });
    return liste;
  },

  zeit(sekunden) {
    if (!sekunden) return '–';
    const min = Math.round(sekunden / 60);
    return min < 60 ? `${min}&nbsp;min` : `${Math.floor(min / 60)}&nbsp;h&nbsp;${min % 60}&nbsp;min`;
  },

  /* ---------- Notentabelle: je Spiel und Stufe ein Feld ---------- */
  STUFE_KURZ: {
    Junior: 'J', 'Junior 1': 'J1', 'Junior 2': 'J2', Anfänger: 'A', 'Anfänger 1': 'A1', 'Anfänger 2': 'A2',
    Fortgeschritten: 'F', Profi: 'P', 'Profi 2': 'P2', 'Profi 3': 'P3',
    ...Object.fromEntries([5, 6].flatMap(k => [1, 2, 3, 4, 5, 6, 7].map(n => [`Klasse ${k} · ${n}`, `${k}.${n}`]))),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(n => [`Profi · ${n}`, `P${n}`])),
  },

  /* Zusammengefasste Spalten (Tom, 19.12.2026: „kompakter, strukturierter“): Ein Bereich mit mehreren
     Aufgaben zeigt zuerst nur eine Spalte mit dem Durchschnitt (▸). Klick auf den Kopf klappt ihn in
     seine Spiele auf, ein Spiel mit mehreren Stufen zeigt wieder erst den Durchschnitt; Klick darauf
     zeigt die Stufen. Die Note rechts zählt weiter jede Aufgabe einzeln – das Zusammenfassen ändert
     nur die Ansicht. Kopfzeilen: Bereich, Spiel, Stufe – so viele, wie gerade gebraucht werden. */
  /* Kopf-Beschriftung auf höchstens zwei Zeilen, umbrochen an dem Leerzeichen, das die Zeilen am gleichsten
     lang macht – zugeklappt und aufgeklappt gleich, damit der Name beim Umschalten nicht unter der Maus
     wegrutscht, und die Spalten schmaler werden (Tom, 20.12.2026) */
  zweiZeilen(text) {
    const w = String(text).split(' ');
    if (w.length < 2) return this.esc(text);
    let best = 1, bestLen = Infinity;
    for (let i = 1; i < w.length; i++) {
      const l = Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length);
      if (l < bestLen) { bestLen = l; best = i; }
    }
    return `${this.esc(w.slice(0, best).join(' '))}<br>${this.esc(w.slice(best).join(' '))}`;
  },

  spaltenSicht(auswahl, zeigen) {
    const bereiche = [];
    auswahl.forEach((a, i) => {
      let b = bereiche.find(x => x.name === a.spiel.bereich);
      if (!b) bereiche.push(b = { name: a.spiel.bereich, key: 'b:' + a.spiel.bereich, spiele: [], idx: [] });
      let sp = b.spiele.find(x => x.spiel === a.spiel);
      if (!sp) b.spiele.push(sp = { spiel: a.spiel, key: 's:' + a.spiel.id, idx: [] });
      b.idx.push(i); sp.idx.push(i);
    });
    const sichtbar = idx => idx.some(zeigen);
    const sicht = [];
    let zuklappbar = false, aufklappbar = false;
    // Jede Spalte mit Ebene: 1 = Bereich (zu), 2 = Spiel (zu), 3 = Stufe
    bereiche.filter(b => sichtbar(b.idx)).forEach(b => {
      b.zu = b.idx.length > 1 && !this.spaltenAuf.has(b.key);
      if (b.zu) { aufklappbar = true; return sicht.push({ art: 'bereich', ebene: 1, idx: b.idx, b }); }
      if (b.idx.length > 1) zuklappbar = true;
      b.spiele.filter(sp => sichtbar(sp.idx)).forEach(sp => {
        sp.zu = sp.idx.length > 1 && !this.spaltenAuf.has(sp.key);
        if (sp.zu) { aufklappbar = true; return sicht.push({ art: 'spiel', ebene: 2, idx: sp.idx, b, sp }); }
        if (sp.idx.length > 1) zuklappbar = true;
        sp.idx.filter(zeigen).forEach(i => sicht.push({ art: 'stufe', ebene: 3, idx: [i], a: auswahl[i], b, sp }));
      });
    });
    const tiefe = Math.max(1, ...sicht.map(c => c.ebene));
    // Pfeil und Name stehen zu und offen an derselben Stelle (oben links, eine Zeile), damit man mit der Maus
    // an derselben Stelle wieder zuklappen kann (Tom, 19.12.2026); „Ø aus n“ steht im Tooltip
    const pfeil = zu => `<span class="mt-klapp" aria-hidden="true">${zu ? '▸' : '▾'}</span>`;
    const klappKopf = (key, zu, n, rowspan, colspan, inhalt, titel, extra = '') =>
      `<th${rowspan > 1 ? ` rowspan="${rowspan}"` : ''}${colspan > 1 ? ` colspan="${colspan}"` : ''} class="mt-gruppenkopf ${extra}${zu ? ' zu' : ''}"
        data-mt="spalte-auf" data-g="${this.esc(key)}" aria-expanded="${!zu}"
        title="${this.esc(`${titel} – ${zu ? `Ø aus ${n} Aufgaben, klicken zum Aufklappen` : 'klicken zum Zuklappen'}`)}">${pfeil(zu)}${inhalt}${zu ? '<span class="mt-schnitt" aria-hidden="true"> Ø</span>' : ''}</th>`;
    const zeilen = Array.from({ length: tiefe }, () => []);
    const gruppen = [];
    sicht.forEach(c => { const g = gruppen[gruppen.length - 1]; if (g?.b === c.b) g.spalten.push(c); else gruppen.push({ b: c.b, spalten: [c] }); });
    gruppen.forEach(({ b, spalten }) => {
      if (b.zu) return zeilen[0].push(klappKopf(b.key, true, b.idx.length, tiefe, 1, this.zweiZeilen(b.name), b.name, 'bereich'));
      // Bereich offen: oben der Bereich über seinen Spalten …
      zeilen[0].push(b.idx.length > 1
        ? klappKopf(b.key, false, b.idx.length, 1, spalten.length, this.zweiZeilen(b.name), b.name, 'bereich')
        : `<th${spalten.length > 1 ? ` colspan="${spalten.length}"` : ''} class="mt-gruppenkopf bereich ohne-klapp">${this.zweiZeilen(b.name)}</th>`);
      // … darunter die Spiele, darunter die Stufen
      const spiele = [];
      spalten.forEach(c => { const g = spiele[spiele.length - 1]; if (g?.sp === c.sp) g.n++; else spiele.push({ sp: c.sp, n: 1 }); });
      spiele.forEach(({ sp, n }) => {
        if (sp.zu) return zeilen[1].push(klappKopf(sp.key, true, sp.idx.length, tiefe - 1, 1, this.zweiZeilen(sp.spiel.titel), `${b.name}: ${sp.spiel.titel}`, 'mt-spielkopf'));
        zeilen[1].push(sp.idx.length > 1
          ? klappKopf(sp.key, false, sp.idx.length, 1, n, this.zweiZeilen(sp.spiel.titel), `${b.name}: ${sp.spiel.titel}`, 'mt-spielkopf')
          : `<th${n > 1 ? ` colspan="${n}"` : ''} class="mt-spielkopf" title="${this.esc(`${b.name}: ${sp.spiel.titel}`)}">${this.zweiZeilen(sp.spiel.titel)}</th>`);
      });
      spalten.filter(c => c.art === 'stufe').forEach(c => zeilen[2].push(
        `<th class="mt-stufenkopf" title="${this.esc(c.a.spiel.stufen[c.a.stufe])}">${this.STUFE_KURZ[c.a.spiel.stufen[c.a.stufe]] || this.reihe(c.a.spiel).indexOf(c.a.stufe) + 1}</th>`));
    });
    return { sicht, koepfe: zeilen.map(z => z.join('')), tiefe, zuklappbar, aufklappbar };
  },

  /* Ein Feld der Tabelle: eine Stufe wie bisher, ein zugeklappter Bereich oder ein zugeklapptes Spiel
     als Durchschnitt seiner Aufgaben (Note; Sterne und Prozent im Schnitt; Richtige und Punkte zusammen).
     Nicht alles gespielt: grauer Ring außen, im Tooltip wie viel offen ist. */
  spaltenZelle(bestwerte, c, mt, leer = 'offen') {
    if (c.art === 'stufe') return this.zelle(bestwerte[c.idx[0]], c.a.spiel, c.a.stufe, leer);
    const name = c.art === 'bereich' ? c.b.name : `${c.b.name}: ${c.sp.spiel.titel}`;
    const liste = c.idx.map(i => bestwerte[i]);
    const gespielt = liste.filter(v => v?.sterne);
    if (!gespielt.length) return leer === 'offen' ? this.leerKreis(`${name}: noch nichts gespielt`) : '<span class="hint">·</span>';
    const offen = liste.length - gespielt.length;
    const teil = offen ? ' teil' : '';
    const titel = this.esc(`${name}: ${gespielt.length} von ${liste.length} Aufgaben gespielt${offen ? ` (${offen} offen${mt.fehltAls6 ? ', zählen als 6' : ''})` : ''}`);
    const schnitt = zahlen => zahlen.reduce((a, x) => a + x, 0) / zahlen.length;
    const modus = this.modus();
    if (modus === 'note') {
      const noten = liste.map(v => (v?.sterne ? Math.min(6, 7 - v.sterne) : mt.fehltAls6 ? 6 : null)).filter(n => n !== null);
      const n = schnitt(noten);
      return `<span class="mt-kreis n${Math.round(n)}${Number.isInteger(n) ? '' : ' dezimal'}${teil}" title="${titel} → Ø ${this.komma(n)}">${this.kurz(n)}</span>`;
    }
    if (modus === 'sterne') {
      const st = schnitt(gespielt.map(v => v.sterne));
      return `<span class="mt-wert n${Math.round(7 - st)}${teil}" title="${titel}">${this.kurz(st)}/${this.STERNE}</span>`;
    }
    if (modus === 'prozent') {
      const p = gespielt.map(v => v.prozent).filter(x => x !== null);
      return p.length ? `<span class="mt-wert n${this.noteAusProzent(Math.round(schnitt(p)))}${teil}" title="${titel}">${Math.round(schnitt(p))}&nbsp;%</span>` : '<span class="hint">–</span>';
    }
    const summe = modus === 'punkte' ? gespielt.reduce((a, v) => a + v.punkte, 0) : gespielt.reduce((a, v) => a + Math.max(0, v.richtig), 0);
    return `<span class="mt-wert${teil}" title="${titel}">${summe}</span>`;
  },

  /* Zwei Kopfzeilen: oben das Spiel über seinen Stufen, darunter die Stufe kurz
     (J1, J2, A1 …; sonst die Nummer, der Name steht im Tooltip). spalten = [{ spiel, stufe }] */
  kopf(spalten) {
    const gruppen = [];
    spalten.forEach(s => {
      const g = gruppen[gruppen.length - 1];
      if (g?.spiel === s.spiel) g.n++;
      else gruppen.push({ spiel: s.spiel, n: 1 });
    });
    return {
      oben: gruppen.map(g => `<th colspan="${g.n}" class="mt-spielkopf" title="${this.esc(`${g.spiel.bereich}: ${g.spiel.titel}`)}">
        <span class="mt-kurz">${this.esc(g.spiel.bereich)}</span>${this.esc(g.spiel.titel)}</th>`).join(''),
      unten: spalten.map(s => `<th class="mt-stufenkopf" title="${this.esc(s.spiel.stufen[s.stufe])}">${this.STUFE_KURZ[s.spiel.stufen[s.stufe]] || this.reihe(s.spiel).indexOf(s.stufe) + 1}</th>`).join(''),
    };
  },

  /* Was in den Feldern steht: die Note oder ein Score */
  modus() { return this.score ? this.scoreArt : 'note'; },

  /* Zahl mit Komma, ohne „,0“ */
  kurz(x) { return this.komma(x).replace(',0', ''); },

  /* Ein Feld: Note (Schnitt der 3 besten Runden) als farbiger Kreis oder der Score (Sterne,
     Prozent richtig, Punkte-Rekord); nicht gespielt: „offen“ (gestrichelt) oder nur ein Punkt */
  /* Nicht gespielt: leerer gestrichelter Kreis – oder, wenn „Nicht gespielt zählt als 6“ an ist und Noten
     angezeigt werden, eine 6 in roter Schrift mit rotem Rand ohne Füllung (Tom, 20.12.2026), damit man sie
     von einer erspielten 6 unterscheidet. Kopieren und PDF übernehmen die 6. */
  leerKreis(titel) {
    if (this.fehlt6 && this.modus() === 'note') return `<span class="mt-kreis fehlt6" title="${this.esc(`${titel} – zählt als 6`)}">6</span>`;
    return `<span class="mt-kreis offen" title="${this.esc(titel)}"></span>`;
  },
  zelle(v, spiel, stufe, leer = 'offen') {
    const was = `${spiel.titel} – ${spiel.stufen[stufe]}`;
    if (!v?.sterne) return leer === 'offen' ? this.leerKreis(`${was}: noch nicht gespielt`) : '<span class="hint">·</span>';
    const note = Math.min(6, 7 - v.sterne);
    const titel = this.esc(`${was}: beste Runden ${v.beste.join(', ')} Sterne → Note ${this.kurz(note)}${
      v.prozent !== null ? `, ${Math.round(v.prozent)} % richtig` : ''}${v.richtig >= 0 ? `, beste Runde ${v.richtig} richtig` : ''}, Rekord ${v.punkte} Punkte, ${v.runden}× gespielt`);
    const modus = this.modus();
    if (modus === 'sterne') return `<span class="mt-wert n${Math.round(note)}" title="${titel}">${this.kurz(v.sterne)}/${this.STERNE}</span>`;
    if (modus === 'punkte') return `<span class="mt-wert" title="${titel}">${v.punkte}</span>`;
    if (modus === 'richtige') {
      if (v.richtig < 0) return `<span class="hint" title="${this.esc(`${was}: vor dem Update am 01.11.2026 gespielt`)}">–</span>`;
      const blitz = spiel.id.endsWith('-blitz');
      return `<span class="mt-wert" title="${titel}">${v.richtig}${blitz ? '' : '/10'}</span>`;
    }
    if (modus === 'prozent') {
      return v.prozent === null
        ? `<span class="hint" title="${this.esc(`${was}: vor dem Update am 01.11.2026 gespielt – da wurden die richtigen Antworten noch nicht gespeichert`)}">–</span>`
        : `<span class="mt-wert n${this.noteAusProzent(Math.round(v.prozent), spiel)}" title="${titel}">${Math.round(v.prozent)}&nbsp;%</span>`;
    }
    return `<span class="mt-kreis n${Math.round(note)}${Number.isInteger(note) ? '' : ' dezimal'}" title="${titel}">${this.kurz(note)}</span>`;
  },

  /* Farbe zum Prozentwert nach dem Schlüssel des music-trainers (Blitzlesen: 85 % reichen für die 2) */
  noteAusProzent(p, spiel) {
    return [100, spiel?.id.endsWith('-blitz') ? 85 : 90, 70, 50, 30].findIndex(g => p >= g) + 1 || 6;
  },

  gesamtNote(x) { return x === null ? '<span class="hint">–</span>' : `<span class="mt-gesamtnote n${Math.round(x)}">${this.komma(x)}</span>`; },

  /* Rechte Spalte: Gesamtnote oder Score über alle Spalten; zahl zum Sortieren */
  gesamt(z, spalten, mt) {
    const modus = this.modus();
    if (modus === 'note') return { html: this.gesamtNote(z.schnitt), zahl: z.schnitt };
    if (modus === 'sterne') {
      const st = z.bestwerte.reduce((a, v) => a + (v?.sterne || 0), 0);
      return { html: `<span class="mt-wert gesamt">${this.kurz(st)}/${spalten.length * this.STERNE}</span>`, zahl: z.gespielt ? st : null };
    }
    if (modus === 'richtige') {
      const n = z.bestwerte.reduce((a, v) => a + (v?.sterne && v.richtig > 0 ? v.richtig : 0), 0);
      return { html: z.gespielt ? `<span class="mt-wert gesamt">${n}</span>` : '<span class="hint">–</span>', zahl: z.gespielt ? n : null };
    }
    if (modus === 'punkte') {
      const pk = z.bestwerte.reduce((a, v) => a + (v?.sterne ? v.punkte : 0), 0);
      return { html: z.gespielt ? `<span class="mt-wert gesamt">${pk}</span>` : '<span class="hint">–</span>', zahl: z.gespielt ? pk : null };
    }
    const liste = z.bestwerte.map(v => (v?.sterne ? v.prozent : mt.fehltAls6 ? 0 : null)).filter(p => p !== null);
    const p = liste.length ? Math.round(liste.reduce((a, x) => a + x, 0) / liste.length) : null;
    return { html: p === null ? '<span class="hint">–</span>' : `<span class="mt-wert gesamt n${this.noteAusProzent(p)}">${p}&nbsp;%</span>`, zahl: p };
  },

  legende(spalten) {
    const namen = [...new Set(spalten.map(s => s.spiel.stufen[s.stufe]))];
    const kurz = namen.filter(n => this.STUFE_KURZ[n]).map(n => `${this.STUFE_KURZ[n]} = ${n}`);
    const nummer = namen.some(n => !this.STUFE_KURZ[n]);
    const text = {
      note: `Note je Aufgabe aus dem Schnitt der 3 besten Runden (wer weniger gespielt hat: der gespielten; bei der Rhythmus-Prüfung nur die beste Prüfung);
        6&nbsp;Sterne = 1 · 5 = 2 · 4 = 3 · 3 = 4 · 2 = 5 · 1&nbsp;Stern = 6. Rechts der Durchschnitt.`,
      sterne: 'Sterne im Schnitt der 3 besten Runden (6/6 = Note 1 … 1/6 = Note 6). Rechts alle zusammen von den möglichen.',
      prozent: `Richtig beantwortet im Schnitt der 3 besten Runden, von 10 Aufgaben (Blitzlesen: richtige Noten vom Ziel für
        die 1, höchstens 100&nbsp;%). Gespeichert erst seit dem Update vom 01.11.2026 – ältere Runden zeigen –. Rechts der Durchschnitt.`,
      richtige: `Richtige Antworten der besten Runde, von 10 (Blitzlesen: Noten in 60 Sekunden – auch für ältere Runden,
        aus den Punkten). Rechts alle zusammen.`,
      punkte: `Punkte-Rekord: die beste Runde, 10 je richtige Antwort und ein Bonus für Serien, höchstens 170 (Blitzlesen:
        10 je Note). Rechts alle zusammen.`,
    }[this.modus()];
    return `<p class="hint mt-legende">${text}
      ${kurz.length ? `${kurz.join(', ')}.` : ''} ${nummer ? 'Zahlen = Stufe 1, 2, 3 …' : ''}
      Runden, Tage und Zeit zählen alle Spiele im Zeitraum; Tage = an wie vielen Tagen angemeldet im music-trainer,
      Zeit = Dauer der Runden (gemessen seit 01.11.2026). Fahre über ein Feld für die Einzelheiten.</p>`;
  },

  zuletzt(t) {
    if (!t) return 'noch nie';
    const d = Math.floor((Date.now() / 1000 - t) / 86400);
    return d <= 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`;
  },

  /* Zeilen je Kind der Klasse: Werte je Spalte, Note je Aufgabe (7 − Schnitt der 3 besten
     Runden) und deren Durchschnitt – für Tabelle, Scoreboard, Klassenliste und Kopieren */
  notenZeilen(cls) {
    const mt = cls.musiktrainer;
    const auswahl = this.spalten(mt);
    const werte = this.werte(Number(this.filter.zeitraum));
    const nachId = new Map(cls.students.filter(s => s.mt).map(s => [s.mt.id, s]));
    const zeilen = this.ergebnis.daten.schueler.filter(k => nachId.has(k.id)).map(k => {
      const s = nachId.get(k.id);
      const bestwerte = auswahl.map(a => werte[k.id]?.[a.schluessel]);
      const noten = bestwerte.map(v => (v?.sterne ? Math.min(6, 7 - v.sterne) : null));
      const zaehlen = noten.map(n => (n === null && mt.fehltAls6 ? 6 : n)).filter(n => n !== null);
      return {
        k, s, name: this.nachname(s), noten, bestwerte,
        gespielt: noten.filter(n => n !== null).length,
        schnitt: zaehlen.length ? zaehlen.reduce((a, n) => a + n, 0) / zaehlen.length : null,
      };
    });
    zeilen.sort((a, b) => this.nachNachname(a.s, b.s));
    return { auswahl, zeilen, werte };
  },

  komma(x) { return x === null ? '–' : x.toFixed(1).replace('.', ','); },

  tabelle(cls, ziel) {
    this.fehlt6 = !!cls.musiktrainer?.fehltAls6;
    const mt = cls.musiktrainer;
    const { auswahl, zeilen, werte } = this.notenZeilen(cls);
    const tage = Number(this.filter.zeitraum);
    const uebung = this.uebung(tage);
    const modus = this.modus();
    // Pseudonyme auf dem Server, die es in der Klasse nicht mehr gibt – zum Löschen am Ende
    const fremd = this.ergebnis.daten.schueler.filter(k => !zeilen.some(z => z.k === k));
    const reihen = zeilen.map(z => ({ ...z, gesamt: this.gesamt(z, auswahl, mt), u: uebung[z.k.id] }));
    // Jede Spalte sortiert zuerst mit dem Besten oben (Name: A–Z); umgekehrt dreht das um.
    // Wer keinen Wert hat, bleibt unten; bei Gleichstand nach Nachnamen.
    const art = this.filter.sortierung;
    const zahl = {
      name: () => 0,
      ergebnis: z => z.gesamt.zahl === null ? null : (modus === 'note' ? -z.gesamt.zahl : z.gesamt.zahl),
      runden: z => z.u?.runden || 0,
      tage: z => z.u?.tage.size || 0,
      zeit: z => z.u?.sekunden || 0,
      zuhause: z => z.u?.zuhause || 0,
      zuletzt: z => z.k.zuletzt || null,
    }[art] || (() => 0);
    const dreh = this.filter.umgekehrt ? -1 : 1;
    reihen.sort((a, b) => {
      const x = zahl(a), y = zahl(b);
      return (x === null) - (y === null) || (x !== null && y !== null ? dreh * (y - x) : 0)
        || (art === 'name' ? dreh : 1) * this.nachNachname(a.s, b.s);
    });
    this.reihenfolge = reihen.map(z => String(z.s.id));
    const pfeil = a => (art === a ? `<span class="mt-sortpfeil">${this.filter.umgekehrt ? '▲' : '▼'}</span>` : '');
    const sortKopf = (a, text, titel = '') => `<th rowspan="${tiefe}" data-sort="${a}" class="mt-sortierbar${art === a ? ' aktiv' : ''}"
      title="${this.esc(titel ? `${titel} – klicken zum Sortieren` : 'Klicken zum Sortieren')}">${text}${pfeil(a)}</th>`;
    const offen = zeilen.filter(z => z.gespielt < auswahl.length).length;
    // Spalten, in denen noch niemand etwas hat (alles „offen“), standardmäßig ausblenden – mit Knopf zum
    // Einblenden. Sie zählen für die Note trotzdem mit (Tom, 7.12.2026).
    const voll = auswahl.map((a, i) => zeilen.some(z => z.bestwerte[i]?.sterne) || fremd.some(k => werte[k.id]?.[a.schluessel]?.sterne));
    const leer = voll.filter(v => !v).length;
    const zeigen = i => this.leereZeigen || voll[i];
    const { sicht, koepfe, tiefe, zuklappbar, aufklappbar } = this.spaltenSicht(auswahl, zeigen);
    const uebungZellen = (k, u) => `<td>${u?.runden || 0}</td><td>${u?.tage.size || 0}</td><td class="hint">${this.zeit(u?.sekunden)}</td>
      <td class="hint" title="${u?.zuhauseRunden || 0} Runden außerhalb der Schulzeit">${this.zeit(u?.zuhause)}</td>
      <td class="hint">${this.zuletzt(k.zuletzt)}</td>`;
    queueMicrotask(() => this.seiteZeichnen(cls));
    ziel.innerHTML = `
      ${this.sperrenHinweis(this.ergebnis.daten.schueler, id => {
        const s = cls.students?.find(x => x.mt?.id === id);
        return s ? this.name(s) : '';
      })}
      ${this.meineNoteHinweis(cls)}
      ${!auswahl.length ? `<p class="hint">Noch nichts für die Note gewählt – oben Kategorien oder Etappen antippen. Runden, Tage und Übungszeit stehen trotzdem da.</p>` : ''}
      <p class="hint"${auswahl.length ? '' : ' hidden'}>${this.score ? 'Score' : 'Note'} je Aufgabe ${tage ? `aus den letzten ${tage} Tagen` : 'insgesamt'}.
        ${mt.fehltAls6 ? 'Nicht Gespieltes zählt als 6.' : 'Nicht Gespieltes zählt nicht mit.'}
        ${offen ? `<strong>${offen}</strong> ${offen === 1 ? 'Kind hat' : 'Kinder haben'} noch offene Aufgaben (gelb).` : ''}</p>
      <!-- Eigene, dezente Leiste direkt über der Tabelle: nicht mehr im Satz darüber, wo die Knöpfe je nach
           Textlänge umbrachen und beim Umschalten sprangen (Tom, 20.12.2026). Feste Reihenfolge, feste Breite. -->
      ${aufklappbar || zuklappbar || leer ? `<div class="mt-tabellen-leiste">
        ${aufklappbar || zuklappbar ? `<button type="button" class="mt-leise" data-mt="alle-spalten" data-richtung="${aufklappbar ? 'auf' : 'zu'}"
          title="Bereiche und Spiele mit ▸ zeigen den Durchschnitt ihrer Aufgaben – ein Klick auf den Kopf klappt sie auf">${this.zweiText(aufklappbar, '▸ Alle aufklappen', '▾ Alle zuklappen')}</button>` : ''}
        ${leer ? `<button type="button" class="mt-leise" data-mt="leere-spalten" aria-pressed="${!!this.leereZeigen}"
          title="Spalten, in denen noch kein Kind ein Ergebnis hat">${this.zweiText(this.leereZeigen, `${leer} leere ${leer === 1 ? 'Spalte' : 'Spalten'} ausblenden`, `${leer} leere ${leer === 1 ? 'Spalte' : 'Spalten'} einblenden`)}</button>` : ''}
      </div>` : ''}
      <div class="mt-tabelle-rahmen">
      <table class="mt-tabelle mt-notentabelle">
        <thead>
          <tr>${sortKopf('name', 'Name')}${koepfe[0]}
            ${sortKopf('ergebnis', { note: 'Note', sterne: 'Sterne', prozent: 'Ø %', richtige: 'Richtige', punkte: 'Punkte' }[modus]).replace('class="', 'class="mt-gesamtkopf ')}
            ${sortKopf('runden', 'Runden', 'Runden in allen Spielen')}${sortKopf('tage', 'Tage', 'Tage, an denen das Kind angemeldet im music-trainer war')}
            ${sortKopf('zeit', 'Zeit', 'Übungszeit (gemessen seit 01.11.2026)')}${sortKopf('zuhause', 'Zuhause', 'Übungszeit außerhalb der Schulzeit (Mo–Fr 7:30–13:30 zählt als Schule)')}${sortKopf('zuletzt', 'Zuletzt')}</tr>
          ${koepfe.slice(1).map(r => `<tr>${r}</tr>`).join('')}
        </thead>
        <tbody>
          ${reihen.map(z => `<tr class="mt-kindzeile${z.gespielt < auswahl.length ? ' mt-ohne' : ''}" data-kind="${this.esc(z.s.id)}" title="Klicken für die Statistik">
            <td class="mt-name-zelle">${this.gesichtHtml(z.s)}<span>${this.esc(z.name)}</span></td>
            ${sicht.map(c => `<td${c.art === 'stufe' ? '' : ' class="mt-gruppenzelle"'}>${this.spaltenZelle(z.bestwerte, c, mt)}</td>`).join('')}
            <td>${z.gesamt.html}</td>${uebungZellen(z.k, z.u)}
          </tr>`).join('')}
          ${fremd.map(k => `<tr class="mt-fremd">
            <td><span class="hint">${this.esc(k.benutzername)} – nicht mehr in der Klasse</span>
              <button class="small danger" data-mt="kind-loeschen" data-id="${k.id}" data-name="${this.esc(k.benutzername)}" title="Vom Server löschen">${Icons.raw('trash')}</button></td>
            ${sicht.map(c => `<td>${this.spaltenZelle(auswahl.map(a => werte[k.id]?.[a.schluessel]), c, mt, 'punkt')}</td>`).join('')}
            <td></td>${uebungZellen(k, uebung[k.id])}
          </tr>`).join('')}
        </tbody>
      </table>
      </div>
      ${this.legende(auswahl)}`;
    this.gesichterEinsetzen(cls, ziel);
    // Ist die Einzelansicht offen (etwa nach „Aktualisieren“), zeigt sie die neuen Zahlen
    if (document.getElementById('mt-detail')?.open) this.detailZeichnen();
  },

  /* ---------- Aufgaben mit Frist (Tom, 12.2026) ----------
     cls.musiktrainer.aufgaben = [{ id, spiel, stufe, ziel (Sterne, 0 = einmal spielen), bis: 'JJJJ-MM-TT', seit (Sekunden) }]
     Maßgeblich ist die Liste hier (reist im Sync); der Worker bekommt sie (aufgabenSenden) und zeigt jedem Kind
     im music-trainer „Deine Aufgaben“. Erledigt rechnet der Worker aus dem Verlauf: eine Runde des Spiels und der
     Stufe mit genug Sternen seit „seit“ (klasse.aufgabenStand: { id: { schuelerId: zeit } }).
     Nur normale Spiele – keine Prüfungen, kein Piano, keine Drums (die sind nicht zum Bewerten, Tom 19.12.2026). */
  AUFGABEN_MAX: 12,
  aufgabenSpiele() {
    return MT_SPIELE.filter(sp => !['Piano', 'Drums'].includes(sp.bereich) && !sp.id.startsWith('rhythmus-pruefung'));
  },
  naechsterFreitag() {
    const d = new Date();
    d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
    return d.toISOString().slice(0, 10);
  },
  aufgabeText(a) {
    if (a.liste) return `${a.titel || 'Auswahl'} · ${a.liste.length} ${a.liste.length === 1 ? 'Stufe' : 'Stufen'}`;
    const sp = MT_SPIELE.find(s => s.id === a.spiel);
    return sp ? `${sp.titel} · ${sp.bereich} · ${sp.stufen[a.stufe] ?? `Stufe ${a.stufe + 1}`}` : a.spiel;
  },
  /* Was oben gewählt ist (Lernpfad oder Einzeln) als „spiel|stufe“, nur Spiele aus „erlaubt“ */
  auswahlTeile(cls, erlaubt) {
    const ids = new Set(erlaubt.map(s => s.id));
    return this.spalten(cls.musiktrainer).filter(a => ids.has(a.spiel.id)).map(a => ({ w: `${a.spiel.id}|${a.stufe}`, a }));
  },
  aufgabenStandTeile(klasse) { return klasse?.aufgabenTeile || {}; },
  /* „Stammtöne: Noten lesen (Jun. 1, Anf. 1), Blitzlesen (…) · Oktavlagen: …“ */
  teileText(liste) {
    const je = new Map();
    liste.forEach(w => {
      const [id, st] = w.split('|');
      const sp = MT_SPIELE.find(s => s.id === id);
      if (!sp) return;
      if (!je.has(sp.bereich)) je.set(sp.bereich, new Map());
      const m = je.get(sp.bereich);
      if (!m.has(sp)) m.set(sp, []);
      m.get(sp).push(this.etappeKurz(sp.stufen[+st] ?? `Stufe ${+st + 1}`));
    });
    return [...je].map(([b, m]) => `${b}: ${[...m].map(([sp, l]) => `${sp.titel.replace(/ · Sterne sammeln$/, '')} (${l.join(', ')})`).join(', ')}`).join(' · ');
  },
  teileTitel(liste) {
    return [...new Set(liste.map(w => MT_SPIELE.find(s => s.id === w.split('|')[0])?.bereich).filter(Boolean))].join(', ');
  },

  aufgabenHtml(cls) {
    const mt = cls.musiktrainer;
    const klasse = this.ergebnis?.daten?.klasse;
    const liste = mt.aufgaben || [];
    if (klasse && !('aufgaben' in klasse))
      return '<p class="hint mt-aufgaben-hinweis">Für Aufgaben mit Frist einmal den neuen Worker einfügen (music-trainer/ANLEITUNG.md).</p>';
    const stand = klasse?.aufgabenStand || {};
    const kinder = cls.students.filter(s => s.mt);
    const teileAll = this.aufgabenStandTeile(klasse);
    const datum = bis => new Date(bis + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    const ende = bis => new Date(bis + 'T23:59:59').getTime() / 1000;
    const zielText = z => (z ? `mind. ${z} ${z === 1 ? 'Stern' : 'Sterne'}` : 'einmal spielen');
    if (!klasse) return '<h4>Aufgaben mit Frist</h4><p class="hint">Lade …</p>';
    const neu = this.afEdit && !this.afEdit.id;
    return `<div class="mt-seite-neu">${neu ? this.afEditorHtml(cls) : `<h4>Aufgaben mit Frist</h4>
      <p class="hint">Die Kinder sehen sie im music-trainer auf der Startseite.</p>
      ${liste.length < this.AUFGABEN_MAX ? `<button type="button" class="primary small" data-mt="afe-neu" data-icon="plus">Neue Aufgabe</button>`
        : `<p class="hint">Höchstens ${this.AUFGABEN_MAX} Aufgaben – erst eine löschen.</p>`}`}
      </div><div class="mt-seite-liste">
      ${liste.length ? `<h5 class="mt-seite-unter">Gestellt (${liste.length})</h5><ul class="mt-aufgaben-liste">${liste.map(a => {
        const erledigt = stand[a.id] || {};
        const fertig = kinder.filter(s => erledigt[s.mt.id]);
        const offen = kinder.filter(s => !erledigt[s.mt.id]);
        const spaet = fertig.filter(s => erledigt[s.mt.id] > ende(a.bis));
        const vorbei = Date.now() / 1000 > ende(a.bis);
        return `<li>
          <div class="mt-aufgabe-zeile">
            <span class="mt-aufgabe-name"><b>${this.esc(this.aufgabeText(a))}</b>
              <span class="hint">${zielText(a.ziel)} · bis ${datum(a.bis)}${vorbei ? ' (vorbei)' : ''} · zählt ${a.seit > 1 ? 'ab ' + datum(this.tagText(a.seit)) : 'alles bisher Gespielte'}</span></span>
            <span class="mt-aufgabe-stand${klasse && !offen.length ? ' fertig' : ''}" title="Erledigt von so vielen Kindern">${klasse ? `${fertig.length}/${kinder.length}` : '…'}</span>
            ${this.afEdit?.id === a.id ? '' : `<button class="small" data-mt="afe-bearbeiten" data-id="${this.esc(a.id)}" data-icon="pen" title="Etappen, Ziel und Frist ändern">Bearbeiten</button>`}
            <button class="small danger" data-mt="aufgabe-weg" data-id="${this.esc(a.id)}" title="Aufgabe löschen – die Kinder sehen sie dann nicht mehr">${Icons.raw('trash')}</button>
          </div>
          ${this.afEdit?.id === a.id ? this.afEditorHtml(cls) : this.afRaster(new Set(this.aufgabeTeileVon(a)), null, false, a.id)}
          ${klasse && kinder.length ? `<details class="mt-aufgabe-wer" data-auf="${this.esc(a.id)}"><summary class="hint">Wer hat es erledigt?</summary>
            <p>${offen.length ? `<b>Noch offen:</b> ${offen.map(s => this.esc(this.name(s)) + (a.liste ? ` (${(teileAll[a.id]?.[s.mt.id] || []).length}/${a.liste.length})` : '')).join(', ')}` : '<b>Alle haben es erledigt.</b>'}</p>
            ${fertig.length ? `<p class="hint"><b>Erledigt:</b> ${fertig.map(s => this.esc(this.name(s)) + (spaet.includes(s) ? ' (verspätet)' : '')).join(', ')}</p>` : ''}
          </details>` : ''}
        </li>`;
      }).join('')}</ul>` : '<p class="hint">Noch keine Aufgabe gestellt.</p>'}</div>`;
  },
  /* ---------- Prüfungen (Tom, 20.12.2026) ----------
     Aus der Auswahl oben wird eine Prüfung: je Stufe „je“ Aufgaben, alle gleich viel wert. Die Lehrkraft öffnet sie
     in der Stunde für ein paar Minuten; angemeldete Kinder der Klasse sehen dann im music-trainer „Prüfung“ und haben
     einen Versuch. Ohne Richtig/Falsch während der Prüfung, Hörbeispiele höchstens zweimal. Ergebnis (Punkte, Note)
     sehen die Kinder erst nach „Ergebnis freigeben“. Nachschreiben: Abgabe löschen und nochmal öffnen.
     Liegt nur im Worker (Tabellen pruefungen, pruefung_abgaben), nicht im Sync. */
  PRUEF_NOTEN: [92, 81, 67, 50, 30],   // ab so viel % richtig: Note 1, 2, 3, 4, 5 – darunter 6 (wie js/pruefen.js im music-trainer)
  pruefNote(punkte, von, grenzen) {
    if (Array.isArray(grenzen) && grenzen.length === 5) {
      const j = grenzen.findIndex(g => punkte >= g);
      return j < 0 ? 6 : j + 1;
    }
    const p = von ? punkte * 100 / von : 0;
    const i = this.PRUEF_NOTEN.findIndex(g => p >= g);
    return i < 0 ? 6 : i + 1;
  },
  pruefSpiele() { return MT_SPIELE.filter(sp => !['Piano', 'Drums'].includes(sp.bereich) && !sp.id.startsWith('rhythmus-pruefung') && sp.id !== 'rhythmus-echo'); },
  pruefHtml(cls) {
    const mt = cls.musiktrainer;
    if (!mt?.id) return '';
    const st = this.pruef;
    if (!st || st.klasseId !== mt.id) { this.pruefLaden(cls); return '<h4>Prüfungen</h4><p class="hint">Lade …</p>'; }
    if (st.fehlt) return '<h4>Prüfungen</h4><p class="hint">Für Prüfungen einmal den neuen Worker einfügen (music-trainer/ANLEITUNG.md).</p>';
    if (st.fehler) return `<h4>Prüfungen</h4><p class="hint">${this.esc(st.fehler)} <button class="small" data-mt="pruef-laden">Nochmal</button></p>`;
    const liste = st.pruefungen;
    const kinder = cls.students.filter(s => s.mt);
    const form = this.pfForm ||= { titel: '', je: 3, min: 20 };
    const teile = this.auswahlTeile(cls, this.pruefSpiele());
    const werte = this.werte(0);
    const keiner = teile.filter(t => !kinder.some(s => werte[s.mt.id]?.[t.a.schluessel]?.sterne));
    const jetzt = Date.now() / 1000 + (st.versatz || 0);
    const uhr = t => new Date((t - (st.versatz || 0)) * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const datum = t => new Date(t * 1000).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' });
    const minWahl = [5, 10, 15, 20, 25, 30, 40, 45, 60, 90];
    const zeile = p => {
      const n = p.aufgaben.length * p.je;
      const offen = p.offenBis > jetzt;
      const fertig = p.abgaben.filter(a => a.ende);
      const laeuft = p.abgaben.filter(a => !a.ende).length;
      const noten = fertig.map(a => this.pruefNote(a.punkte, a.von, p.grenzen));
      const schnitt = noten.length ? noten.reduce((x, y) => x + y, 0) / noten.length : null;
      return `<li class="mt-pruef${offen ? ' offen' : ''}">
        <div class="mt-aufgabe-zeile">
          <span class="mt-aufgabe-name"><b>${this.esc(p.titel)}</b>
            <span class="hint">${n} Aufgaben · ${datum(p.erstellt)}${schnitt ? ` · Ø ${this.komma(schnitt)}` : ''}</span></span>
          <span class="mt-aufgabe-stand${offen ? ' fertig' : ''}" title="Abgegeben von so vielen Kindern">${fertig.length}/${kinder.length}${laeuft ? ` · ${laeuft} läuft` : ''}</span>
        </div>
        <div class="btn-row mt-pruef-knoepfe">
          ${offen ? `<span class="mt-pruef-offen">Offen bis ${uhr(p.offenBis)}</span>
            <button class="small" data-mt="pruef-zu" data-id="${p.id}">Schließen</button>`
            : `<select data-pf="min" aria-label="Wie lange offen">${minWahl.map(m => `<option value="${m}" ${m === form.min ? 'selected' : ''}>${m} min</option>`).join('')}</select>
            <button class="small primary" data-mt="pruef-auf" data-id="${p.id}">Öffnen</button>`}
          <button class="small" data-mt="pruef-auswerten" data-id="${p.id}" data-icon="gauge" title="Ergebnisse, Notenschlüssel verschieben, Notenbild">Auswerten</button>
          <button class="small${p.frei ? ' primary' : ''}" data-mt="pruef-frei" data-id="${p.id}" title="Erst nach der Freigabe sehen die Kinder Punkte und Note im music-trainer">${p.frei ? 'Freigegeben ✓' : 'Freigeben'}</button>
          <button class="small danger" data-mt="pruef-weg" data-id="${p.id}" title="Prüfung mit allen Abgaben löschen">${Icons.raw('trash')}</button>
        </div>
      </li>`;
    };
    return `<div class="mt-seite-neu"><h4>Neue Prüfung</h4>
      <p class="hint">In der Stunde öffnen – die Kinder schreiben sie im music-trainer, ein Versuch.</p>
      <p class="mt-aus-auswahl">${teile.length
        ? `<b>Neu aus der Auswahl links:</b> <span title="${this.esc(this.teileText(teile.map(t => t.w)))}">${teile.length} ${teile.length === 1 ? 'Stufe' : 'Stufen'} aus ${this.esc(this.teileTitel(teile.map(t => t.w)))}</span>`
        : '<span class="hint">Links auswählen, was drankommt (ohne Drums, Piano und Rhythmus-Echo).</span>'}</p>
      ${keiner.length ? `<p class="mt-pruef-warnung">Noch von niemandem gespielt: ${this.esc(this.teileText(keiner.map(t => t.w)))}</p>` : ''}
      <div class="mt-seite-form">
        <label>Titel <input type="text" data-pf="titel" maxlength="60" placeholder="${this.esc(this.teileTitel(teile.map(t => t.w)) || 'Prüfung')}" value="${this.esc(form.titel)}"></label>
        <label>Aufgaben je Stufe <select data-pf="je">${[1, 2, 3, 4, 5, 6].map(j => `<option value="${j}" ${j === form.je ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
        <span class="hint" id="mt-pf-umfang">${teile.length ? `= ${teile.length * form.je} Aufgaben, etwa ${Math.max(1, Math.round(teile.length * form.je * 20 / 60))} Minuten` : ''}</span>
        <button class="primary small" data-mt="pruef-neu" data-icon="plus" ${teile.length ? '' : 'disabled'}>Prüfung anlegen</button>
      </div>
      </div><div class="mt-seite-liste">
      ${liste.length ? `<h5 class="mt-seite-unter">Angelegt (${liste.length})
        <button class="small mt-nur-icon" data-mt="pruef-laden" data-icon="reset" aria-label="Aktualisieren" title="Aktualisieren – wer hat abgegeben? (läuft bei offener Prüfung alle 15 s von selbst)"></button></h5>
        <ul class="mt-aufgaben-liste">${liste.map(zeile).join('')}</ul>` : '<p class="hint">Noch keine Prüfung angelegt.</p>'}</div>`;
  },

  /* ---------- Auswerten: Notenschlüssel wie bei der Ex (Balken mit Griffen), Notenbild, Liste ----------
     Grenzen in ganzen Punkten (jede Aufgabe 1 Punkt). Ohne eigene Grenzen gelten PRUEF_NOTEN in %.
     Gespeichert wird beim Loslassen im Worker (PATCH grenzen) – die Kinder sehen nach der Freigabe dieselbe Note. */
  pruefStandardGrenzen(von) { return this.PRUEF_NOTEN.map(g => Math.max(1, Math.ceil(von * g / 100))); },
  pruefGrenzen(p) {
    const von = p.aufgaben.length * p.je;
    const g = p.grenzen || this.pruefStandardGrenzen(von);
    // streng fallend halten (bei sehr kleinen Prüfungen können Standardgrenzen zusammenfallen)
    const r = [];
    g.forEach((x, i) => r.push(Math.max(5 - i, Math.min(i ? r[i - 1] - 1 : von, x))));
    return r;
  },
  pruefAuswerten(id) {
    const p = this.pruef?.pruefungen.find(x => x.id === id);
    if (!p) return;
    this.pfAus = { id };
    let dlg = document.getElementById('mt-pruef-dlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'mt-pruef-dlg';
      dlg.className = 'mt-detail mt-pruef-dlg';
      dlg.setAttribute('aria-label', 'Prüfung auswerten');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => {
        if (e.target === dlg) return dlg.close();
        const b = e.target.closest('[data-mt]');
        if (!b) return;
        const cls = this.klasse();
        if (b.dataset.mt === 'pruef-dlg-zu') return dlg.close();
        if (b.dataset.mt === 'pruef-standard') return this.pruefGrenzenSpeichern(null);
        if (b.dataset.mt === 'pruef-liste') return this.pruefUebertragen(cls);
        if (b.dataset.mt === 'pruef-nach' || b.dataset.mt === 'pruef-frei') return this.pruefAktion(cls, b.dataset.mt, b);
      });
    }
    this.pruefDlgZeichnen();
    if (!dlg.open) dlg.showModal();
  },
  pruefDlgZeichnen() {
    const dlg = document.getElementById('mt-pruef-dlg');
    const p = this.pruef?.pruefungen.find(x => x.id === this.pfAus?.id);
    if (!dlg || !p) return;
    const cls = this.klasse();
    const von = p.aufgaben.length * p.je;
    const kinder = cls.students.filter(s => s.mt);
    const nachId = new Map(p.abgaben.map(a => [a.schueler_id, a]));
    const uhr = t => new Date((t - (this.pruef.versatz || 0)) * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    dlg.innerHTML = `
      <div class="mt-detail-kopf"><div class="mt-detail-titel"><h2>${this.esc(p.titel)}</h2>
        <p class="hint">${von} Aufgaben (${p.je} je Stufe) · ${this.esc(this.teileText(p.aufgaben))}</p></div>
        <button class="small" data-mt="pruef-liste" data-icon="pen" title="Die Noten (mit diesem Notenschlüssel) als Spalte unter „Projekte & Noten“ eintragen">Noten in Klassenliste</button>
        <button class="small${p.frei ? ' primary' : ''}" data-mt="pruef-frei" data-id="${p.id}">${p.frei ? 'Ergebnis freigegeben ✓' : 'Ergebnis freigeben'}</button>
        <button class="small" data-mt="pruef-dlg-zu" data-icon="x">Schließen</button></div>
      <div class="ex-notenschluessel mt-pruef-schluessel">
        <div>
          <h4>Notenschlüssel <span class="hint">(${von} Punkte)</span></h4>
          <p class="hint">Griffe ziehen oder anklicken und mit ↑ ↓ verschieben.${p.grenzen ? ' <button class="small" data-mt="pruef-standard">Standard</button>' : ''}</p>
          <div class="ex-ns-balken" id="mt-pf-balken"></div>
        </div>
        <div class="ex-notenbild" id="mt-pf-notenbild"></div>
      </div>
      <table class="mt-tabelle mt-pruef-tabelle"><thead><tr><th>Name</th><th>Stand</th><th>Punkte</th><th>%</th><th>Note</th><th></th></tr></thead><tbody id="mt-pf-liste"></tbody></table>`;
    Icons.hydrate(dlg);
    this.pfBalkenBauen(p);
    this.pfNotenAktualisieren(p);
  },
  pfBalkenBauen(p) {
    const box = document.getElementById('mt-pf-balken');
    const von = p.aufgaben.length * p.je;
    box.innerHTML = `
      <div class="ex-nsb-spur">
        ${[1, 2, 3, 4, 5, 6].map(n => `<div class="ex-nsb-abschnitt n${n}" data-note="${n}"><span class="ex-nsb-note">${n}</span><span class="ex-nsb-zahl"></span></div>`).join('')}
        <div class="ex-nsb-schueler"></div>
        <div class="ex-nsb-griff fest" style="top:0%"><span class="ex-nsb-wert">${von} P</span><span class="ex-nsb-knopf"></span></div>
        ${[1, 2, 3, 4, 5].map(n => `<div class="ex-nsb-griff" data-grenze="${n}" tabindex="0" role="slider" aria-label="Beginn der Note ${n}" aria-valuemin="0" aria-valuemax="${von}">
          <span class="ex-nsb-wert"></span><span class="ex-nsb-knopf"></span></div>`).join('')}
      </div>`;
    const spur = box.querySelector('.ex-nsb-spur');
    box.querySelectorAll('.ex-nsb-griff[data-grenze]').forEach(griff => {
      const n = +griff.dataset.grenze;
      griff.addEventListener('pointerdown', e => {
        e.preventDefault();
        griff.setPointerCapture(e.pointerId);
        griff.classList.add('zieht');
        const r = spur.getBoundingClientRect();
        const bewegen = ev => {
          const anteil = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
          if (this.pfGrenzeSetzen(p, n, Math.round(von * (1 - anteil)))) this.pfNotenAktualisieren(p);
        };
        const ende = () => {
          griff.classList.remove('zieht');
          griff.removeEventListener('pointermove', bewegen);
          griff.removeEventListener('pointerup', ende);
          griff.removeEventListener('pointercancel', ende);
          this.pruefGrenzenSpeichern(p.grenzen);
        };
        griff.addEventListener('pointermove', bewegen);
        griff.addEventListener('pointerup', ende);
        griff.addEventListener('pointercancel', ende);
      });
      griff.addEventListener('keydown', e => {
        const schritt = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key];
        if (!schritt) return;
        e.preventDefault();
        if (this.pfGrenzeSetzen(p, n, this.pruefGrenzen(p)[n - 1] + schritt)) {
          this.pfNotenAktualisieren(p);
          clearTimeout(this.pfSpeichernUhr);
          this.pfSpeichernUhr = setTimeout(() => this.pruefGrenzenSpeichern(p.grenzen), 600);
        }
      });
    });
  },
  /* Prüfungsnoten als Spalte unter „Projekte & Noten“ – nochmal übertragen aktualisiert dieselbe Spalte
     (Merker mt.pruefProjekte[Prüfungs-ID] = Projekt-ID), z. B. nach Nachschreiben oder verschobenem Notenschlüssel. */
  pruefUebertragen(cls) {
    const p = this.pruef?.pruefungen.find(x => x.id === this.pfAus?.id);
    if (!p || !cls?.musiktrainer) return;
    const mt = cls.musiktrainer;
    const g = this.pruefGrenzen(p);
    const nachId = new Map(p.abgaben.filter(a => a.ende).map(a => [a.schueler_id, a]));
    const kinder = cls.students.filter(s => s.mt && nachId.has(s.mt.id));
    if (!kinder.length) return alert('Noch hat niemand abgegeben.');
    const ohne = cls.students.filter(s => s.mt).length - kinder.length;
    const name = `music-trainer-Prüfung: ${p.titel}`;
    mt.pruefProjekte ||= {};
    let proj = cls.projects.find(x => x.id === mt.pruefProjekte[p.id] && !x.entered);
    if (!confirm(`Prüfungsnoten in die Klassenliste übertragen?\n\n„${name}“\n${kinder.length} Kinder bekommen ihre Note` +
      (ohne ? `, ${ohne} ${ohne === 1 ? 'Kind hat' : 'Kinder haben'} nicht abgegeben und ${ohne === 1 ? 'bleibt' : 'bleiben'} leer` : '') + '.\n' +
      (proj ? 'Die Spalte dieser Prüfung wird aktualisiert.' : 'Unter „Projekte & Noten“ kommt eine neue Spalte dazu.'))) return;
    const datum = new Date(p.erstellt * 1000).toISOString().slice(0, 10);
    if (proj) { proj.name = name; proj.grades = {}; }
    else proj = Classes.createProject(name, datum, null);
    kinder.forEach(s => { const a = nachId.get(s.mt.id); proj.grades[s.id] = String(this.pruefNote(a.punkte, a.von, g)); });
    mt.pruefProjekte[p.id] = proj.id;
    Classes.currentProjectId = proj.id;
    Classes.persist();
    Classes.renderProjects();
    document.getElementById('mt-pruef-dlg')?.close();
    document.querySelector('.subtab-btn[data-subtab="projekte"]').click();
  },

  /* Eine Grenze setzen – ganze Punkte, ohne die Nachbarn zu überholen */
  pfGrenzeSetzen(p, n, wert) {
    const von = p.aufgaben.length * p.je;
    const g = [...this.pruefGrenzen(p)];
    const oben = n === 1 ? von : g[n - 2] - 1;
    const unten = n === 5 ? 1 : g[n] + 1;
    const v = Math.min(oben, Math.max(unten, Math.round(wert)));
    if (v === g[n - 1]) return false;
    g[n - 1] = v;
    p.grenzen = g;
    return true;
  },
  async pruefGrenzenSpeichern(grenzen) {
    const p = this.pruef?.pruefungen.find(x => x.id === this.pfAus?.id);
    if (!p) return;
    try {
      await this.api(`/api/lehrer/pruefungen/${p.id}`, { methode: 'PATCH', body: { grenzen } });
      p.grenzen = grenzen;
    } catch (e) {
      alert('Der Notenschlüssel konnte nicht gespeichert werden: ' + e.message);
    }
    if (grenzen === null) this.pruefDlgZeichnen();
    else this.pfNotenAktualisieren(p);
    this.seiteZeichnen(this.klasse());
  },
  pfNotenAktualisieren(p) {
    const von = p.aufgaben.length * p.je;
    const g = this.pruefGrenzen(p);
    const cls = this.klasse();
    const kinder = cls.students.filter(s => s.mt);
    const nachId = new Map(p.abgaben.map(a => [a.schueler_id, a]));
    const fertig = kinder.map(s => ({ s, a: nachId.get(s.mt.id) })).filter(x => x.a?.ende)
      .map(x => ({ ...x, note: this.pruefNote(x.a.punkte, x.a.von, g) }));
    const pz = x => 100 * (1 - x / von);
    const oben = [von, ...g], unten = [...g, 0];
    const vert = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    fertig.forEach(x => vert[x.note].push(x));
    const bereich = n => n === 1 ? `${g[0]}–${von}` : n === 6 ? (g[4] > 1 ? `0–${g[4] - 1}` : '0') : `${g[n - 1]}–${g[n - 2] - 1}`;
    const box = document.getElementById('mt-pf-balken');
    if (box) {
      box.querySelectorAll('.ex-nsb-abschnitt').forEach(el => {
        const n = +el.dataset.note;
        el.style.top = pz(oben[n - 1]) + '%';
        el.style.height = (pz(unten[n - 1]) - pz(oben[n - 1])) + '%';
        el.querySelector('.ex-nsb-zahl').textContent = vert[n].length ? `${vert[n].length}×` : '';
        el.title = `Note ${n}: ${bereich(n)} Punkte`;
      });
      const hoehe = box.querySelector('.ex-nsb-spur').clientHeight;
      let vorige = 0;
      box.querySelectorAll('.ex-nsb-griff[data-grenze]').forEach(griff => {
        const n = +griff.dataset.grenze;
        griff.style.top = pz(g[n - 1]) + '%';
        const wert = griff.querySelector('.ex-nsb-wert');
        wert.textContent = `${n} ab ${g[n - 1]} P (${Math.round(g[n - 1] * 100 / von)} %)`;
        const y = pz(g[n - 1]) * hoehe / 100;
        const b = Math.max(y, vorige + 16);
        wert.style.transform = b > y ? `translateY(${b - y}px)` : '';
        vorige = b;
        griff.setAttribute('aria-valuenow', g[n - 1]);
      });
      const zaehler = {};
      box.querySelector('.ex-nsb-schueler').innerHTML = fertig.map(x => {
        const k = x.a.punkte;
        const v = zaehler[k] = (zaehler[k] || 0) + 1;
        return `<span class="ex-nsb-punkt" style="top:${pz(k)}%;right:${v * 9 - 4}px" title="${this.esc(this.name(x.s))}: ${k} P → ${x.note}"></span>`;
      }).join('');
    }
    const schnitt = fertig.length ? this.komma(fertig.reduce((n, x) => n + x.note, 0) / fertig.length) : '–';
    const hoechst = Math.max(1, ...Object.values(vert).map(v => v.length));
    const bild = document.getElementById('mt-pf-notenbild');
    if (bild) bild.innerHTML = `<h4>Notenbild <span class="hint">Schnitt ${schnitt} · ${fertig.length} von ${kinder.length} abgegeben</span></h4>
      ${[1, 2, 3, 4, 5, 6].map(n => `<div class="ex-stufe"><span class="ex-stufe-note">${n}</span>
        <span class="hint ex-stufe-bereich">${bereich(n)} P</span>
        <span class="ex-stufe-balken"><span class="n${n}" style="width:${Math.round(100 * vert[n].length / hoechst)}%"></span></span>
        <span class="ex-stufe-zahl">${vert[n].length}</span>
        <span class="ex-stufe-wer">${vert[n].sort((x, y) => y.a.punkte - x.a.punkte).map(x => `${this.esc(this.name(x.s))} <span class="hint">${x.a.punkte}</span>`).join(' · ')}</span></div>`).join('')}`;
    const uhr = t => new Date((t - (this.pruef.versatz || 0)) * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const liste = document.getElementById('mt-pf-liste');
    if (liste) liste.innerHTML = [...kinder].sort((x, y) => this.nachname(x).localeCompare(this.nachname(y), 'de')).map(s => {
      const a = nachId.get(s.mt.id);
      const note = a?.ende ? this.pruefNote(a.punkte, a.von, g) : null;
      return `<tr><td>${this.esc(this.name(s))}</td>
        <td class="hint">${!a ? '–' : a.ende ? `abgegeben ${uhr(a.ende)}` : `läuft seit ${uhr(a.start)}`}</td>
        <td>${a?.ende ? `${a.punkte}/${a.von}` : ''}</td><td>${a?.ende ? Math.round(a.punkte * 100 / a.von) : ''}</td>
        <td>${note ? `<span class="mt-kreis n${note}">${note}</span>` : ''}</td>
        <td>${a ? `<button class="small" data-mt="pruef-nach" data-id="${p.id}" data-sid="${s.mt.id}" title="Abgabe löschen – das Kind kann die Prüfung neu schreiben, sobald sie offen ist">Neu schreiben lassen</button>` : ''}</td></tr>`;
    }).join('');
  },
  async pruefLaden(cls) {
    const mt = cls.musiktrainer;
    if (this.pruefLaedt === mt.id) return;
    this.pruefLaedt = mt.id;
    try {
      const d = await this.api(`/api/lehrer/klassen/${mt.id}/pruefungen`);
      this.pruef = { klasseId: mt.id, pruefungen: d.pruefungen || [], versatz: d.jetzt - Date.now() / 1000 };
    } catch (e) {
      this.pruef = { klasseId: mt.id, pruefungen: [], ...(e.status === 404 ? { fehlt: true } : { fehler: e.message }) };
    } finally {
      this.pruefLaedt = null;
    }
    this.pruefZeichnen(cls);
    // Solange eine Prüfung offen ist, alle 15 Sekunden nachsehen, wer abgegeben hat
    clearTimeout(this.pruefUhr);
    const jetzt = Date.now() / 1000 + (this.pruef.versatz || 0);
    if (this.pruef.pruefungen.some(p => p.offenBis > jetzt - 60)) this.pruefUhr = setTimeout(() => {
      if (document.getElementById('mt-pruef-box') && this.klasse()?.musiktrainer?.id === mt.id) this.pruefLaden(this.klasse());
    }, 15000);
  },
  pruefZeichnen(cls) {
    if (cls.musiktrainer?.id !== this.pruef?.klasseId) return;
    if (this.seite === 'pruefung') this.seiteZeichnen(cls);
    if (document.getElementById('mt-pruef-dlg')?.open) this.pruefDlgZeichnen();
  },
  /* Spalte rechts neben der Auswahl: Frist oder Prüfung */
  seiteHtml(cls) {
    if (!cls?.musiktrainer) return '';
    return this.seite === 'frist' ? this.aufgabenHtml(cls) : this.seite === 'pruefung' ? this.pruefHtml(cls) : '';
  },
  seiteZeichnen(cls) {
    const box = document.getElementById('mt-seite');
    if (!box || !cls?.musiktrainer) return;
    // Eingabe mit Fokus nicht wegzeichnen (Titel tippen, während die Liste alle 15 s neu kommt)
    if (box.contains(document.activeElement) && document.activeElement.matches('input[type=text], select')) return;
    const offen = new Set([...box.querySelectorAll('details[open][data-auf]')].map(d => d.dataset.auf));
    box.innerHTML = this.seiteHtml(cls);
    box.querySelectorAll('details[data-auf]').forEach(d => { if (offen.has(d.dataset.auf)) d.open = true; });
    Icons.hydrate(box);
  },
  async pruefAktion(cls, aktion, b) {
    const id = +b.dataset.id;
    const p = this.pruef?.pruefungen.find(x => x.id === id);
    try {
      if (aktion === 'pruef-neu') {
        const teile = this.auswahlTeile(cls, this.pruefSpiele()).map(t => t.w);
        if (!teile.length) return alert('Oben erst auswählen, was in der Prüfung drankommt.');
        const f = this.pfForm;
        await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}/pruefungen`, { methode: 'POST',
          body: { titel: (f.titel || '').trim() || this.teileTitel(teile) || 'Prüfung', aufgaben: teile, je: f.je } });
        f.titel = '';
        this.pfOffen = true;
      } else if (aktion === 'pruef-auf') {
        await this.api(`/api/lehrer/pruefungen/${id}`, { methode: 'PATCH', body: { minuten: this.pfForm?.min || 20 } });
        this.pfAuf = (this.pfAuf || new Set()).add(id);
      } else if (aktion === 'pruef-zu') {
        if (!confirm('Prüfung schließen? Wer noch schreibt, gibt automatisch ab (Offenes zählt als falsch).')) return;
        await this.api(`/api/lehrer/pruefungen/${id}`, { methode: 'PATCH', body: { minuten: 0 } });
      } else if (aktion === 'pruef-frei') {
        await this.api(`/api/lehrer/pruefungen/${id}`, { methode: 'PATCH', body: { frei: !p?.frei } });
      } else if (aktion === 'pruef-weg') {
        if (!confirm(`Prüfung „${p?.titel}“ mit allen Abgaben löschen?`)) return;
        await this.api(`/api/lehrer/pruefungen/${id}`, { methode: 'DELETE' });
      } else if (aktion === 'pruef-nach') {
        if (!confirm('Abgabe dieses Kindes löschen? Es kann die Prüfung dann neu schreiben, sobald sie offen ist.')) return;
        await this.api(`/api/lehrer/pruefungen/${id}/abgaben/${+b.dataset.sid}`, { methode: 'DELETE' });
      }
    } catch (e) {
      return alert('Das ging nicht: ' + e.message);
    }
    this.pruef = null;
    this.pruefLaden(cls);
  },

  /* Wie benotungSenden: Weicht der Server von der Liste hier ab, geht sie hin. neu = danach den Stand neu holen */
  async aufgabenSenden(cls, neu = false) {
    const mt = cls?.musiktrainer;
    const klasse = mt && this.ergebnis?.klasseId === mt.id && this.ergebnis.daten.klasse;
    const ziel = () => document.getElementById('mt-auswertung');
    if (!klasse || !('aufgaben' in klasse)) return ziel() && this.ergebnis && this.tabelle(cls, ziel());
    const soll = mt.aufgaben || [];
    if (JSON.stringify(soll) === JSON.stringify(klasse.aufgaben || [])) return neu && ziel() && this.tabelle(cls, ziel());
    try {
      await this.api(`/api/lehrer/klassen/${mt.id}`, { methode: 'PATCH', body: { aufgaben: soll } });
      if (neu) { this.ergebnis = null; return this.laden(); }
      klasse.aufgaben = soll;
    } catch (err) {
      alert('Die Aufgaben konnten nicht gespeichert werden: ' + err.message);
    }
  },

  /* ---------- Einzelansicht: Statistik eines Kindes, Pfeiltasten blättern ---------- */
  detailZeigen(id) {
    const ids = this.reihenfolge || [];
    const i = ids.indexOf(String(id));
    if (i < 0) return;
    this.detail = { ids, i };
    let dlg = document.getElementById('mt-detail');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'mt-detail';
      dlg.className = 'mt-detail';
      dlg.setAttribute('aria-label', 'Statistik eines Kindes');
      document.body.appendChild(dlg);
      dlg.addEventListener('keydown', e => {
        if (e.target.matches('input, select, textarea')) return;
        const r = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
        if (r) { e.preventDefault(); this.detailBlaettern(r); }
      });
      dlg.addEventListener('click', e => {
        if (e.target === dlg || e.target.closest('.mt-detail-zu')) return dlg.close();
        const b = e.target.closest('[data-detail]');
        if (b) this.detailBlaettern(+b.dataset.detail);
      });
    }
    this.detailZeichnen();
    if (!dlg.open) dlg.showModal();
    dlg.focus();
  },

  detailBlaettern(r) {
    const d = this.detail;
    if (!d) return;
    const neu = Math.max(0, Math.min(d.ids.length - 1, d.i + r));
    if (neu === d.i) return;
    d.i = neu;
    this.detailZeichnen();
  },

  detailZeichnen() {
    const dlg = document.getElementById('mt-detail');
    const cls = this.klasse();
    const d = this.detail;
    if (!dlg || !d || !cls?.musiktrainer || !this.ergebnis) return;
    const mt = cls.musiktrainer;
    const { auswahl, zeilen } = this.notenZeilen(cls);
    const z = zeilen.find(x => String(x.s.id) === d.ids[d.i]);
    if (!z) { dlg.close(); return; }
    const tage = Number(this.filter.zeitraum);
    const seit = tage ? Date.now() / 1000 - tage * 86400 : 0;
    const u = this.uebung(tage)[z.k.id];
    const w = this.werte(tage)[z.k.id] || {};
    const gesamt = this.gesamt(z, auswahl, mt);
    const runden = this.ergebnis.daten.verlauf.filter(v => v.schueler_id === z.k.id && v.zeit >= seit).sort((a, b) => b.zeit - a.zeit);
    const spielVon = id => MT_SPIELE.find(sp => sp.id === id);
    const stufeName = (sp, i) => sp?.stufen[i] ?? `Stufe ${Number(i) + 1}`;
    // Eine Zeile je Aufgabe: was zählt (oben gewählt) und was das Kind sonst noch gespielt hat
    const zeile = (sp, stufe, v, zaehlt) => `<tr class="${zaehlt ? '' : 'mt-detail-extra'}">
      <td>${this.esc(sp?.titel || '?')} <span class="hint">${this.esc(stufeName(sp, stufe))}</span></td>
      <td>${sp ? this.zelle(v, sp, stufe, zaehlt ? 'offen' : 'punkt') : ''}</td>
      <td>${v?.beste?.length ? v.beste.map(n => `${n}`).join(' · ') : '<span class="hint">–</span>'}</td>
      <td>${v?.prozent != null ? `${Math.round(v.prozent)}&nbsp;%` : '<span class="hint">–</span>'}</td>
      <td>${v ? v.punkte : '<span class="hint">–</span>'}</td>
      <td>${v?.runden || 0}</td></tr>`;
    const gewaehlt = new Set(auswahl.map(a => a.schluessel));
    const sonst = Object.keys(w).filter(k => !gewaehlt.has(k)).map(k => {
      const [id, st] = k.split('|');
      return { sp: spielVon(id), stufe: Number(st), v: w[k], k };
    }).sort((a, b) => MT_SPIELE.indexOf(a.sp) - MT_SPIELE.indexOf(b.sp)
      || (a.sp ? this.reihe(a.sp).indexOf(a.stufe) - this.reihe(a.sp).indexOf(b.stufe) : 0));
    const datum = t => new Date(t * 1000).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
    // Gleicher Platz bei gleicher (angezeigter) Note wie im Scoreboard
    const wert = x => (x.zahl === null ? null : Math.round(x.zahl * 10));
    const alle = zeilen.map(x => wert(this.gesamt(x, auswahl, mt))).filter(x => x !== null);
    const meins = wert(gesamt);
    const platz = meins === null ? null : 1 + alle.filter(x => (this.modus() === 'note' ? x < meins : x > meins)).length;
    dlg.innerHTML = `
      <div class="mt-detail-kopf">
        ${this.gesichtHtml(z.s, ' mt-detail-gesicht')}
        <div class="mt-detail-titel">
          <h2>${this.esc(z.name)}</h2>
          <p class="hint">${this.esc(z.s.mt?.name || '')} · ${this.esc(cls.name)} · ${tage ? `letzte ${tage} Tage` : 'gesamt'}</p>
        </div>
        <div class="mt-detail-gesamt">${gesamt.html}${platz ? `<span class="hint">Platz ${platz} von ${alle.length}</span>` : ''}</div>
        <button class="mt-detail-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="mt-detail-zahlen">
        <div><b>${u?.runden || 0}</b><span>Runden</span></div>
        <div><b>${u?.tage.size || 0}</b><span>Tage</span></div>
        <div><b>${this.zeit(u?.sekunden)}</b><span>Zeit</span></div>
        <div title="Außerhalb von Mo–Fr 7:30–13:30"><b>${this.zeit(u?.zuhause)}</b><span>davon zuhause</span></div>
        <div><b>${this.zuletzt(z.k.zuletzt)}</b><span>zuletzt</span></div>
      </div>
      <div class="mt-tabelle-rahmen">
      <table class="mt-tabelle mt-detail-tabelle">
        <thead><tr><th>Aufgabe</th><th>${{ note: 'Note', sterne: 'Sterne', prozent: '%', richtige: 'Richtige', punkte: 'Punkte' }[this.modus()]}</th>
          <th title="Sterne der 3 besten Runden">Beste Runden</th><th title="Richtig im Schnitt der 3 besten Runden">Ø richtig</th><th>Rekord</th><th>Runden</th></tr></thead>
        <tbody>
          ${auswahl.map((a, i) => zeile(a.spiel, a.stufe, z.bestwerte[i], true)).join('')}
          ${sonst.length ? `<tr class="mt-detail-trenner"><td colspan="6">Außerdem gespielt (zählt nicht zur Note)</td></tr>
            ${sonst.map(x => zeile(x.sp, x.stufe, x.v, false)).join('')}` : ''}
        </tbody>
      </table>
      </div>
      ${runden.length ? `<h3 class="mt-detail-h3">Letzte Runden</h3>
      <ul class="mt-detail-runden">${runden.slice(0, 8).map(v => {
        const sp = spielVon(v.spiel);
        return `<li><span class="hint">${datum(v.zeit)}</span> ${this.esc(sp?.titel || v.spiel)} <span class="hint">${this.esc(stufeName(sp, v.stufe))}</span>
          <b>${'★'.repeat(v.sterne)}<span class="mt-detail-leer">${'★'.repeat(Math.max(0, this.STERNE - v.sterne))}</span></b></li>`;
      }).join('')}</ul>` : '<p class="hint">In diesem Zeitraum noch keine Runde gespielt.</p>'}
      ${this.sitzungenHtml(runden)}
      <div class="mt-detail-fuss">
        <button data-detail="-1" ${d.i ? '' : 'disabled'} title="Voriges Kind (Pfeil links)">${Icons.raw('chevronUp', 'mt-links')}</button>
        <span>${d.i + 1} von ${d.ids.length} <span class="hint">· Pfeiltasten blättern</span></span>
        <button data-detail="1" ${d.i < d.ids.length - 1 ? '' : 'disabled'} title="Nächstes Kind (Pfeil rechts)">${Icons.raw('chevronUp', 'mt-rechts')}</button>
      </div>`;
    this.gesichterEinsetzen(cls, dlg, 240);
  },

  /* Liste der Übungszeiten außerhalb der Schulzeit, neueste zuerst */
  sitzungenHtml(runden) {
    const liste = this.sitzungen(runden).reverse();
    if (!liste.length) return '<h3 class="mt-detail-h3">Außerhalb der Schulzeit</h3><p class="hint">Keine Runden außerhalb der Schulzeit in diesem Zeitraum.</p>';
    const uhr = t => new Date(t * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const tag = t => new Date(t * 1000).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
    const summe = liste.reduce((a, x) => a + x.sek, 0);
    return `<h3 class="mt-detail-h3">Außerhalb der Schulzeit <span class="hint">· ${liste.length} ${liste.length === 1 ? 'Mal' : 'Mal'}, ${this.zeit(summe)}</span></h3>
      <ul class="mt-detail-runden mt-sitzungen">${liste.slice(0, 10).map(x => `<li><span class="hint">${tag(x.von)}</span>
        ${uhr(x.von)}–${uhr(x.bis)} Uhr <b>${x.sek ? this.zeit(x.sek) : '<span class="hint">ohne Zeit</span>'}</b>
        <span class="hint">${x.runden} ${x.runden === 1 ? 'Runde' : 'Runden'}</span></li>`).join('')}</ul>
      ${liste.length > 10 ? `<p class="hint">… und ${liste.length - 10} weitere.</p>` : ''}`;
  },

  /* ---------- „Meine Note“ der Kinder ---------- */
  /* Was die Kinder im music-trainer unter „Meine Note“ sehen, legt die Lehrkraft fest:
     beim Übertragen in die Klassenliste oder mit dem Knopf hier. Ein bloßes Umschalten der
     Kategorien – etwa fürs Scoreboard – ändert es nicht. */
  /* „Meine Note“ für die Kinder ist seit 17.11.2026 aus (Tom braucht sie nicht): kein Hinweis,
     und benotungSenden schickt eine leere Auswahl – dann zeigt der music-trainer den Kasten nicht.
     Wieder einschalten: MEINE_NOTE auf true. */
  MEINE_NOTE: false,

  meineNoteHinweis(cls) {
    if (cls.gruppe || !this.MEINE_NOTE) return '';
    const mt = cls.musiktrainer;
    const klasse = this.ergebnis?.daten?.klasse;
    if (!klasse || !('benotung' in klasse))
      return '<p class="hint mt-meine-note">Damit die Kinder ihre Note im music-trainer unter „Meine Note“ sehen, einmal den neuen Worker einfügen (music-trainer/ANLEITUNG.md).</p>';
    const jetzt = this.spalten(mt).map(a => a.schluessel).sort();
    const gleich = JSON.stringify([...(mt.benotung || [])].sort()) === JSON.stringify(jetzt);
    const n = (mt.benotung || []).length;
    return `<p class="hint mt-meine-note">${n
      ? `„Meine Note“ der Kinder: <strong>${n} ${n === 1 ? 'Aufgabe' : 'Aufgaben'}</strong>${mt.benotungSeit ? `, festgelegt am ${new Date(mt.benotungSeit + 'T12:00').toLocaleDateString('de-DE')}` : ''}${gleich ? ' – genau die Auswahl oben.' : ' – nicht die Auswahl oben.'}`
      : '„Meine Note“ sehen die Kinder, sobald du eine Auswahl festlegst.'}
      ${gleich ? '' : `<button class="small" data-mt="meine" title="Die Kinder sehen dann unter „Meine Note“ genau diese Spiele und Stufen">Auswahl oben für „Meine Note“ übernehmen</button>`}</p>`;
  },

  meineNoteSetzen(cls) {
    const mt = cls.musiktrainer;
    mt.benotung = this.spalten(mt).map(a => a.schluessel);
    mt.benotungSeit = new Date().toISOString().slice(0, 10);
    Classes.persist();
    this.laden();
  },

  /* Die Auswahl liegt auch beim Worker: Daraus zeigt der music-trainer jedem angemeldeten
     Kind „Meine Note“ – nur seine eigene. Maßgeblich ist die Auswahl hier; weicht der
     Server ab, geht sie hin. */
  async benotungSenden(cls) {
    const mt = cls?.musiktrainer;
    const klasse = mt && this.ergebnis?.klasseId === mt.id && this.ergebnis.daten.klasse;
    if (!klasse || !('benotung' in klasse)) return;      // älterer Worker kennt das noch nicht
    const soll = { liste: this.MEINE_NOTE ? [...(mt.benotung || [])].sort() : [], fehltAls6: !!mt.fehltAls6 };
    const ist = klasse.benotung ? { liste: [...klasse.benotung.liste].sort(), fehltAls6: !!klasse.benotung.fehltAls6 } : { liste: [], fehltAls6: false };
    if (JSON.stringify(ist) === JSON.stringify(soll)) return;
    if (this.benotungSendet) { this.benotungNochmal = true; return; }
    this.benotungSendet = true;
    try {
      const r = await this.api(`/api/lehrer/klassen/${mt.id}`, { methode: 'PATCH', body: { benotung: soll } });
      klasse.benotung = r.benotung;
    } catch (err) {
      console.warn('music-trainer: Auswahl für die Note nicht gespeichert –', err.message);
    } finally {
      this.benotungSendet = false;
      if (this.benotungNochmal) { this.benotungNochmal = false; this.benotungSenden(this.klasse()); }
    }
  },

  /* Noten der rechten Spalte als Spalte unter „Projekte & Noten“ (die Klassenliste mit
     Noten). Gibt es die Spalte vom letzten Mal noch und ist sie nicht schon als
     „eingetragen“ abgehakt, wird sie aktualisiert – sonst kommt eine neue dazu.
     Was dabei zählt, sehen die Kinder ab dann unter „Meine Note“. */
  uebertragen(cls) {
    if (!this.ergebnis) return;
    const mt = cls.musiktrainer;
    const { auswahl, zeilen } = this.notenZeilen(cls);
    if (!auswahl.length) return alert('Erst oben Bereich, Spiel und Stufe wählen.');
    const mit = zeilen.filter(z => z.schnitt !== null);
    if (!mit.length) return alert('Noch hat niemand etwas davon gespielt.');
    const tage = Number(this.filter.zeitraum);
    const name = `music-trainer: ${this.kategorienText(mt)}${tage ? ` (letzte ${tage} Tage)` : ''}`;
    let p = cls.projects.find(x => x.id === mt.projektId && !x.entered);
    const ohne = zeilen.length - mit.length;
    if (!confirm(`Noten in die Klassenliste übertragen?\n\n„${name}“\n` +
      `${mit.length} Kinder bekommen ihre Note aus ${auswahl.length} ${auswahl.length === 1 ? 'Aufgabe' : 'Aufgaben'}` +
      (ohne ? `, ${ohne} ${ohne === 1 ? 'Kind hat' : 'Kinder haben'} nichts davon gespielt und ${ohne === 1 ? 'bleibt' : 'bleiben'} leer` : '') + '.\n' +
      (p ? `Die Spalte vom ${new Date(p.date + 'T12:00').toLocaleDateString('de-DE')} wird aktualisiert.\n` : 'Unter „Projekte & Noten“ kommt eine neue Spalte dazu.\n') +
      `\nDie Kinder sehen diese Aufgaben ab jetzt unter „Meine Note“.`)) return;
    const heute = new Date().toISOString().slice(0, 10);
    if (p) { p.name = name; p.date = heute; p.grades = {}; }
    else p = Classes.createProject(name, heute, null);
    mit.forEach(z => { p.grades[z.s.id] = this.komma(z.schnitt); });
    mt.projektId = p.id;
    mt.benotung = auswahl.map(a => a.schluessel);
    mt.benotungSeit = heute;
    Classes.currentProjectId = p.id;
    Classes.persist();
    Classes.renderProjects();
    this.benotungSenden(cls);
    document.querySelector('.subtab-btn[data-subtab="projekte"]').click();
  },

  /* Kopieren = genau die Tabelle, die gerade zu sehen ist (Tom, 20.12.2026): alle sichtbaren Spalten mit
     mehrzeiligen Köpfen zusammengefasst („Bassschlüssel – Blitzlesen – J“), als Tabelle für Excel/Numbers/Word
     (HTML) und als Tab-Text. Leere Kreise (nicht gespielt) bleiben leer. */
  angezeigteTabelle() {
    const tab = document.querySelector('#mt-auswertung table.mt-notentabelle');
    if (!tab) return null;
    // nicht gespielt, zählt als 6: mit unsichtbarer Marke, damit Kopieren/PDF sie rot setzen
    const text = el => (el.innerText || '').replace(/[▸▾▲▼↑↓]/g, '').replace(/\s+/g, ' ').trim() + (el.querySelector?.('.fehlt6') ? '\u200b' : '');
    const raster = (zeilen) => {
      const out = [];
      zeilen.forEach((tr, r) => {
        out[r] = out[r] || [];
        let c = 0;
        [...tr.cells].forEach(td => {
          while (out[r][c] !== undefined) c++;
          const t = text(td), cs = td.colSpan || 1, rs = td.rowSpan || 1;
          for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) {
            out[r + i] = out[r + i] || [];
            out[r + i][c + j] = (i === 0 && j === 0) ? t : { von: t };
          }
          c += cs;
        });
      });
      return out;
    };
    const kopf = raster([...tab.tHead.rows]);
    const breite = Math.max(...kopf.map(z => z.length));
    const kopfzeile = [], kopfTeile = [];
    for (let c = 0; c < breite; c++) {
      const teile = [];
      kopf.forEach(z => { const v = z[c]; const t = typeof v === 'string' ? v : v?.von; if (t && teile[teile.length - 1] !== t) teile.push(t); });
      kopfzeile.push(teile.join(' – '));
      kopfTeile.push(teile);
    }
    const rumpf = raster([...tab.tBodies].flatMap(tb => [...tb.rows]).filter(tr => tr.offsetParent !== null))
      .map(z => Array.from({ length: breite }, (_, c) => typeof z[c] === 'string' ? z[c] : ''));
    const alle = [kopfzeile, ...rumpf];
    const tsv = alle.map(z => z.join('\t')).join('\n').replace(/\u200b/g, '');
    // Word quetscht Tabellen ohne Breiten auf Seitenbreite (ein Buchstabe pro Zeile) – deshalb Rahmen, kleine
    // Schrift, kein Umbruch in Zellen und Breiten in Zeichen; Excel/Numbers übernehmen das ebenso
    const zeichen = Array.from({ length: breite }, (_, c) => Math.min(28, Math.max(3, ...alle.slice(1).map(z => (z[c] || '').length), c ? 3 : 10)));
    const zelle = (v, r, c) => `<${r ? 'td nowrap' : 'th'} style="border:1px solid #999;padding:1pt 3pt;${r ? 'white-space:nowrap;' : ''}mso-width-source:userset;width:${zeichen[c] * 6 + 8}pt;${r ? '' : 'background:#eee;font-weight:bold;'}${c && r ? 'text-align:center;' : ''}">${this.esc(v)}</${r ? 'td' : 'th'}>`;
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1" cellspacing="0" cellpadding="2" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:9pt;table-layout:auto">${
      alle.map((z, r) => (r === 0 ? '<thead>' : r === 1 ? '<tbody>' : '') + '<tr>' + z.map((v, c) => zelle(v, r, c)).join('') + '</tr>' + (r === 0 ? '</thead>' : '')).join('')}</tbody></table></body></html>`;
    return { tsv, html, rumpf, breite, alle, zelle, kopfTeile };
  },

  gestaffelt(t) {
    // Kopf gestaffelt (Kategorie / Spiel / Stufe), gleiche Oberbegriffe über ihren Spalten zusammengefasst –
    // so sind die Notenspalten nur so breit wie ihr Stufen-Kürzel und viele Spalten passen auf eine Seite
    const zs = 'border:1px solid #999;padding:1pt 2pt;';
    const th = (v, extra = '') => `<th ${extra} style="${zs}background:#eee;font-weight:bold;text-align:center;vertical-align:bottom">${this.esc(v)}</th>`;
    const K = t.kopfTeile.map(p => p.length ? p : ['']);
    const tiefe = Math.max(...K.map(p => p.length));
    const praefix = (p, L) => p.slice(0, L + 1).join('\u0001');
    const kopfReihen = [];
    for (let L = 0; L < tiefe; L++) {
      let reihe = '';
      for (let c = 0; c < t.breite;) {
        const p = K[c];
        if (L >= p.length) { c++; continue; }
        if (L === p.length - 1) { reihe += th(p[L], p.length < tiefe ? `rowspan="${tiefe - L}"` : ''); c++; continue; }
        let n = 1;
        while (c + n < t.breite && K[c + n].length > L + 1 && praefix(K[c + n], L) === praefix(p, L)) n++;
        reihe += th(p[L], `colspan="${n}"`);
        c += n;
      }
      kopfReihen.push(`<tr>${reihe}</tr>`);
    }
    const rumpf = t.rumpf.map(z => '<tr>' + z.map((v, c) => `<td nowrap style="${zs}white-space:nowrap;${c ? 'text-align:center;' : ''}${v.endsWith('\u200b') ? 'color:#dc2626;font-weight:bold;' : ''}">${this.esc(v.replace(/\u200b/g, ''))}</td>`).join('') + '</tr>').join('');
    return `<table style="border-collapse:collapse;font-size:9pt"><thead>${kopfReihen.join('')}</thead><tbody>${rumpf}</tbody></table>`;
  },

  /* PDF (Tom, 20.12.2026): die angezeigte Tabelle quer auf A4, so verkleinert, dass alle Spalten passen –
     über den Druckdialog („Als PDF sichern“) */
  pdf(cls) {
    if (!this.ergebnis) return;
    const t = this.angezeigteTabelle();
    if (!t) return;
    let d = document.getElementById('mt-druck');
    if (!d) { d = document.createElement('div'); d.id = 'mt-druck'; document.body.appendChild(d); }
    const tabelle = this.gestaffelt(t);
    const datum = new Date().toLocaleDateString('de-DE');
    d.innerHTML = `<div class="mt-pdf"><h1>${this.esc(cls.name)} · music-trainer · ${datum}</h1>${tabelle}</div>`;
    // messen und auf Seitenbreite (A4 quer, 1 cm Rand ≈ 1040 px) verkleinern
    d.style.cssText = 'position:absolute;left:-99999px;top:0;width:max-content';
    d.style.setProperty('display', 'block', 'important');
    const inhalt = d.firstElementChild, w = inhalt.scrollWidth;
    d.style.cssText = '';
    inhalt.style.zoom = Math.min(1, 1040 / Math.max(1, w));
    let seite = document.getElementById('mt-pdf-seite');
    if (!seite) { seite = document.createElement('style'); seite.id = 'mt-pdf-seite'; document.head.appendChild(seite); }
    seite.textContent = '@page { size: A4 landscape; margin: 10mm; }';
    document.body.classList.add('mt-drucken');
    window.addEventListener('afterprint', () => { document.body.classList.remove('mt-drucken'); seite.textContent = ''; }, { once: true });
    setTimeout(() => window.print(), 300);
  },

  async kopieren(cls) {
    if (!this.ergebnis) return;
    const t = this.angezeigteTabelle();
    if (!t) return;
    const { tsv, rumpf, breite } = t;
    const html = `<html><head><meta charset="utf-8"></head><body>${this.gestaffelt(t)}</body></html>`;
    try {
      if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([tsv], { type: 'text/plain' }) })]);
      else await navigator.clipboard.writeText(tsv);
      alert(`Tabelle kopiert: ${rumpf.length} Zeilen, ${breite} Spalten – so, wie sie gerade angezeigt wird.`);
    } catch {
      prompt('Kopieren ging nicht automatisch – hier markieren und kopieren:', tsv);
    }
  },

  /* ---------- Scoreboard: die Tabelle als Rangliste im Vollbild ---------- */
  scoreboardZeigen(cls) {
    if (!this.ergebnis || !cls?.musiktrainer) return;
    const mt = cls.musiktrainer;
    const { auswahl, zeilen } = this.notenZeilen(cls);
    if (!auswahl.length) return alert('Erst oben Bereich, Spiel und Stufe wählen.');
    this.qrSeite = null;
    const b = this.beamerEbene();
    const modus = this.modus();
    // Gewertet wird, was angezeigt ist (eine Nachkommastelle) – gleiche Zahl, gleicher Platz
    const reihen = zeilen.map(z => {
      const gesamt = this.gesamt(z, auswahl, mt);
      return { ...z, gesamt, wert: gesamt.zahl === null ? null : Math.round(gesamt.zahl * 10) };
    });
    // Beste zuerst; wer nichts gespielt hat, steht ohne Platz am Ende
    reihen.sort((a, c) => (a.wert === null) - (c.wert === null)
      || (modus === 'note' ? a.wert - c.wert : c.wert - a.wert)
      || a.name.localeCompare(c.name, 'de'));
    let platz = 0, vorher;
    reihen.forEach((z, i) => {
      if (z.wert === null) { z.platz = ''; return; }
      if (z.wert !== vorher) platz = i + 1;
      vorher = z.wert;
      z.platz = `${platz}.`;
    });
    const vornamen = localStorage.getItem('schooltool-mt-scoreboard-namen') !== 'benutzer';
    const doppelt = s => zeilen.filter(z => z.s.first === s.first).length > 1;
    const name = s => (vornamen ? (doppelt(s) && s.last ? `${s.first} ${s.last[0]}.` : s.first) : s.mt.name);
    const { oben, unten } = this.kopf(auswahl);
    // Einfache Ansicht (Tom, 14.12.2026): oben nur die gewerteten Spiele, je Kind die Endnote und wie viele gezählt haben
    const einfach = localStorage.getItem('schooltool-mt-sb-einfach') === 'an';
    const gesamtKopf = { note: 'Note', sterne: 'Sterne', prozent: 'Ø %', richtige: 'Richtige', punkte: 'Punkte' }[modus];
    const tabelleHtml = einfach ? `
      <div class="mt-zaehlt mt-sb-zaehlt">${this.zaehltNachBereich(this.spieleGruppen(auswahl))}</div>
      <div class="mt-tabelle-rahmen">
      <table class="mt-tabelle mt-notentabelle mt-scoreboard mt-sb-einfach">
        <thead><tr><th>Platz</th><th>Name</th><th>Gespielt</th><th class="mt-gesamtkopf">${gesamtKopf}</th></tr></thead>
        <tbody>
          ${reihen.map(z => `<tr>
            <td class="mt-platz">${z.platz}</td><td class="mt-sb-name">${this.esc(name(z.s))}</td>
            <td class="mt-sb-zahl">${z.gespielt}/${auswahl.length}</td>
            <td>${z.gesamt.html}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      </div>` : null;
    b.innerHTML = `
      <div class="mt-beamer-kopf">
        <div>
          <h2>${this.esc(cls.name)} · ${this.esc([...new Set(auswahl.map(a => a.spiel.bereich))].join(', '))}</h2>
          <p>${{ note: 'Note', sterne: 'Sterne', prozent: 'Prozent richtig', richtige: 'Richtige der besten Runde', punkte: 'Punkte-Rekord' }[modus]} je Aufgabe${['punkte', 'richtige'].includes(modus) ? '' : ' – Schnitt deiner 3 besten Runden'}. Üben lohnt sich!</p>
        </div>
        ${(() => {
          const st = this.statRechnen(this.ergebnis.daten, +this.filter.zeitraum || 0);
          return st.runden ? `<div class="st-chip" title="Summe aller Runden der Klasse${+this.filter.zeitraum ? ` in den letzten ${this.filter.zeitraum} Tagen` : ''} (Minuten seit 01.11.2026)">
            <span>Gemeinsam geübt</span><b>${this.minuten(st.sek)}</b><small>${this.tausend(st.runden)} Runden</small></div>` : '';
        })()}
        <span class="mt-sb-aktuell">
          <button type="button" class="mt-sb-laden" title="Jetzt aktualisieren (aktualisiert sich auch alle 30 Sekunden)">${Icons.raw('reset')}</button>
          <span class="mt-sb-stand">${this.sbStand ? `Stand ${this.sbStand.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
        </span>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      ${tabelleHtml || `<div class="mt-tabelle-rahmen">
      <table class="mt-tabelle mt-notentabelle mt-scoreboard">
        <thead>
          <tr><th rowspan="2">Platz</th><th rowspan="2">Name</th>${oben}
            <th rowspan="2" class="mt-gesamtkopf">${{ note: 'Note', sterne: 'Sterne', prozent: 'Ø %', richtige: 'Richtige', punkte: 'Punkte' }[modus]}</th></tr>
          <tr>${unten}</tr>
        </thead>
        <tbody>
          ${reihen.map(z => `<tr>
            <td class="mt-platz">${z.platz}</td><td class="mt-sb-name">${this.esc(name(z.s))}</td>
            ${z.bestwerte.map((v, i) => `<td>${this.zelle(v, auswahl[i].spiel, auswahl[i].stufe, 'punkt')}</td>`).join('')}
            <td>${z.gesamt.html}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      </div>`}
      <div class="mt-beamer-fuss">
        <label><input type="checkbox" class="mt-sb-einfach-an" ${einfach ? 'checked' : ''}> Einfach (nur Endnote)</label>
        <span class="mt-sb-anzeige">Anzeige
          ${[['note', 'Noten'], ['sterne', 'Sterne'], ['prozent', 'Prozent richtig'], ['richtige', 'Richtige'], ['punkte', 'Punkte']]
            .map(([v, t]) => `<button type="button" class="small${modus === v ? ' primary' : ''}" data-sb-anzeige="${v}">${t}</button>`).join('')}
        </span>
        <label><input type="checkbox" class="mt-sb-namen" ${vornamen ? 'checked' : ''}> Vornamen (sonst Benutzernamen)</label>
      </div>`;
    // So groß wie möglich, aber alle Kinder ohne Scrollen auf dem Beamer –
    // nach dem Wechsel ins Vollbild (kommt erst kurz nach dem Klick) noch einmal
    const tabelle = b.querySelector('.mt-scoreboard');
    const rahmen = tabelle.parentElement;
    this.beamerAnpassen = () => {
      const platzDa = () => window.innerHeight - tabelle.getBoundingClientRect().top - b.querySelector('.mt-beamer-fuss').offsetHeight - 40;
      let groesse = 34;
      tabelle.style.fontSize = `${groesse}px`;
      while (groesse > 12 && (tabelle.offsetHeight > platzDa() || rahmen.scrollWidth > rahmen.clientWidth)) {
        tabelle.style.fontSize = `${--groesse}px`;
      }
    };
    this.beamerAnpassen();
    this.sbKlasseId = cls.id;
    this.sbTakt();
  },

  /* Scoreboard neu holen: Ergebnisse vom Server, dann neu zeichnen (auch die Tabelle im Reiter).
     Läuft per Knopf und alle 30 s, solange das Scoreboard offen ist – so sieht die Klasse,
     wie sich die Rangliste beim Üben verändert. */
  async sbAktualisieren() {
    const cls = this.klasse();
    const b = document.getElementById('mt-beamer');
    if (!cls?.musiktrainer || !b || b.hidden || this.sbKlasseId !== cls.id || this.sbLaedt) return;
    this.sbLaedt = true;
    const knopf = b.querySelector('.mt-sb-laden');
    if (knopf) knopf.classList.add('dreht');
    try {
      const daten = await this.api(`/api/lehrer/klassen/${cls.musiktrainer.id}?seit=${Math.floor(Date.now() / 1000) - 366 * 86400}`);
      this.ergebnis = { klasseId: cls.musiktrainer.id, daten };
      this.statCache = {};
      this.sbStand = new Date();
    } catch (err) {
      const stand = b.querySelector('.mt-sb-stand');
      if (stand) stand.textContent = err.status === 401 ? 'Anmeldung abgelaufen' : 'Keine Verbindung';
      return;
    } finally {
      this.sbLaedt = false;
      if (knopf) knopf.classList.remove('dreht');
    }
    // Nur neu zeichnen, wenn noch dasselbe Scoreboard offen ist
    if (!b.hidden && this.sbKlasseId === cls.id && b.querySelector('.mt-scoreboard')) this.scoreboardZeigen(cls);
    const ziel = document.getElementById('mt-auswertung');
    if (ziel) this.tabelle(cls, ziel);
  },

  sbTakt() {
    clearInterval(this.sbTimer);
    this.sbTimer = setInterval(() => {
      const b = document.getElementById('mt-beamer');
      if (!b || b.hidden || !b.querySelector('.mt-scoreboard')) { clearInterval(this.sbTimer); this.sbTimer = null; return; }
      if (document.visibilityState === 'visible') this.sbAktualisieren();
    }, 30000);
  },

  /* ---------- Statistik: wie viel, wann und was geübt wird ---------- */
  /* Ohne Namen, damit sie auch am Beamer gezeigt werden kann. Minuten gibt es erst seit
     01.11.2026 (Dauer der Runden), Runden und Anmeldetage für das ganze Jahr. */
  STAT_AB: Date.UTC(2026, 10, 1) / 1000,
  statOpt: null,

  statOptionen() {
    if (!this.statOpt) {
      let o = {};
      try { o = JSON.parse(localStorage.getItem('schooltool-mt-statistik') || '{}'); } catch { /* egal */ }
      this.statOpt = { mass: o.mass || 'min', zeitraum: o.zeitraum || '28', ansicht: 'klasse' };
    }
    return this.statOpt;
  },

  statTag(t) { return Math.floor((t + 3600) / 86400); },   // wie im Worker: grob deutsche Zeit

  /* Zahlen einer Klasse im Zeitraum (tage = 0: alles, was der Server hat) */
  statRechnen(daten, tage) {
    const jetztT = Date.now() / 1000;
    const seit = tage ? jetztT - tage * 86400 : 0;
    const runden = daten.verlauf.filter(v => v.zeit >= seit);
    const kinder = daten.schueler.length;
    const proKind = {};
    const kind = id => (proKind[id] ||= { sek: 0, runden: 0 });
    let sek = 0, schulSek = 0, schulRunden = 0, mitDauer = 0;
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
    const heatRunden = Array.from({ length: 7 }, () => Array(24).fill(0));
    const proSpiel = {};
    const proTag = {};
    runden.forEach(v => {
      const d = v.dauer || 0;
      sek += d;
      if (v.dauer != null) mitDauer++;
      const k = kind(v.schueler_id); k.sek += d; k.runden++;
      const dt = new Date(v.zeit * 1000);
      const wt = (dt.getDay() + 6) % 7, h = dt.getHours();
      heat[wt][h] += d; heatRunden[wt][h]++;
      if (this.schulzeit(v.zeit)) { schulSek += d; schulRunden++; }   // Mo–Fr 7:30–13:30
      const sp = (proSpiel[v.spiel] ||= { sek: 0, runden: 0 }); sp.sek += d; sp.runden++;
      const tg = (proTag[this.statTag(v.zeit)] ||= { sek: 0, runden: 0 }); tg.sek += d; tg.runden++;
    });
    const besuche = (daten.besuche || []).filter(b => b.tag >= this.statTag(seit));
    const letzte7 = daten.verlauf.filter(v => v.zeit >= jetztT - 7 * 86400);
    // Außerhalb der Schulzeit: Sitzungen je Kind (ohne Namen)
    const jeKind = {};
    runden.forEach(v => (jeKind[v.schueler_id] ||= []).push(v));
    const sitzungen = Object.values(jeKind).flatMap(r => this.sitzungen(r));
    const zuhauseKinder = Object.values(jeKind).filter(r => r.some(v => !this.schulzeit(v.zeit))).length;
    return {
      sitzungen, zuhauseKinder,
      kinder, runden: runden.length, sek, mitDauer, schulSek, schulRunden,
      aktiv: Object.keys(proKind).length,
      anmeldetage: besuche.length,
      proKind, heat, heatRunden, proSpiel, proTag,
      sek7: letzte7.reduce((s, v) => s + (v.dauer || 0), 0), runden7: letzte7.length,
      erste: daten.verlauf.length ? daten.verlauf[0].zeit : null,
    };
  },

  minuten(sek) {
    const min = Math.round(sek / 60);
    if (min < 60) return `${min} min`;
    return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
  },
  tausend(n) { return n.toLocaleString('de-DE'); },

  async statistikZeigen(cls) {
    if (!this.ergebnis || !cls?.musiktrainer) return;
    const o = this.statOptionen();
    const b = this.beamerEbene();
    const knopf = (art, wert, text) => `<button type="button" class="small${o[art] === wert ? ' primary' : ''}" data-stat="${art}" data-wert="${wert}">${text}</button>`;
    const kopf = `
      <div class="mt-beamer-kopf">
        <div>
          <h2>${o.ansicht === 'alle' ? 'Alle Klassen' : this.esc(cls.name)} · music-trainer-Statistik</h2>
          <p>${o.zeitraum === '0' ? 'Alles, was der Server hat (bis 365 Tage)' : `Letzte ${o.zeitraum} Tage`}. Minuten werden seit 01.11.2026 gezählt.</p>
        </div>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="st-filter">
        <span>${knopf('ansicht', 'klasse', 'Diese Klasse')}${knopf('ansicht', 'alle', 'Alle Klassen')}</span>
        <span>${knopf('zeitraum', '7', '7 Tage')}${knopf('zeitraum', '28', '4 Wochen')}${knopf('zeitraum', '90', '3 Monate')}${knopf('zeitraum', '0', 'Gesamt')}</span>
        <span>${knopf('mass', 'min', 'Minuten')}${knopf('mass', 'runden', 'Runden')}</span>
      </div>`;
    if (o.ansicht === 'alle') {
      b.innerHTML = kopf + '<p class="hint st-laden">Lade alle Klassen …</p>';
      const html = await this.statAlleKlassen(o);
      if (b.hidden || this.statOpt.ansicht !== 'alle') return;
      b.innerHTML = kopf + html;
      return;
    }
    b.innerHTML = kopf + this.statKlasse(this.ergebnis.daten, o);
  },

  /* Eine Klasse: Kennzahlen, Verlauf, Wochentag × Uhrzeit, Spiele, Verteilung der Kinder */
  statKlasse(daten, o) {
    const s = this.statRechnen(daten, +o.zeitraum);
    const min = o.mass === 'min';
    const wert = x => (min ? x.sek / 60 : x.runden);
    const text = x => (min ? this.minuten(x.sek) : `${this.tausend(x.runden)} Runden`);
    const schulAnteil = min ? (s.sek ? s.schulSek / s.sek : null) : (s.runden ? s.schulRunden / s.runden : null);
    const kacheln = `
      <div class="st-kacheln">
        <div class="st-kachel st-gross"><b>${this.minuten(s.sek)}</b><span>gemeinsam geübt</span></div>
        <div class="st-kachel"><b>${this.tausend(s.runden)}</b><span>Runden gespielt</span></div>
        <div class="st-kachel"><b>${s.aktiv} <small>von ${s.kinder}</small></b><span>Kinder haben geübt</span></div>
        <div class="st-kachel" title="Tage, an denen ein Kind angemeldet war – je Kind und Tag einmal gezählt"><b>${this.tausend(s.anmeldetage)}</b><span>Anmeldetage</span></div>
        <div class="st-kachel"><b>${s.aktiv ? this.minuten(s.sek / s.aktiv) : '–'}</b><span>je übendem Kind</span></div>
        <div class="st-kachel" title="Runden außerhalb von Mo–Fr 7:30–13:30 Uhr"><b>${schulAnteil === null ? '–' : Math.round(100 * (1 - schulAnteil)) + ' %'}</b><span>außerhalb der Schulzeit</span></div>
      </div>`;

    // Verlauf: je Tag (bis 4 Wochen) oder je Woche
    const heute = this.statTag(Date.now() / 1000);
    let spanne = +o.zeitraum || Math.max(7, s.erste ? heute - this.statTag(s.erste) + 1 : 28);
    // Minuten gibt es erst ab 01.11.2026 – davor wären es leere Säulen, die wie „nicht geübt“ aussehen
    const abMinuten = heute - this.statTag(this.STAT_AB) + 1;
    const gekappt = min && spanne > abMinuten;
    if (gekappt) spanne = Math.max(1, abMinuten);
    const jeWoche = spanne > 31;
    const balken = [];
    if (jeWoche) {
      const montag = t => t - ((new Date(t * 86400000).getUTCDay() + 6) % 7);   // Tag 0 = Do., 1.1.1970
      const erste = montag(heute - spanne + 1);
      for (let w = erste; w <= heute; w += 7) {
        const x = { sek: 0, runden: 0 };
        for (let t = w; t < w + 7; t++) { const d = s.proTag[t]; if (d) { x.sek += d.sek; x.runden += d.runden; } }
        balken.push({ ...x, label: this.statDatum(w), titel: `Woche ab ${this.statDatum(w)}` });
      }
    } else {
      for (let t = heute - spanne + 1; t <= heute; t++) {
        const d = s.proTag[t] || { sek: 0, runden: 0 };
        const wt = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][(new Date(t * 86400000).getUTCDay() + 6) % 7];
        balken.push({ ...d, label: spanne <= 7 ? wt : this.statDatum(t), titel: `${wt} ${this.statDatum(t)}`, wochenende: ['Sa', 'So'].includes(wt) });
      }
    }
    const verlauf = this.statSaeulen(balken, wert, text, jeWoche ? 'je Woche' : 'je Tag');

    // Wochentag × Uhrzeit
    const heat = min ? s.heat.map(r => r.map(x => x / 60)) : s.heatRunden;
    const stunden = [];
    for (let h = 6; h <= 22; h++) stunden.push(h);
    const hmax = Math.max(1e-9, ...heat.flat());
    const tageN = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    const karte = `
      <div class="st-karte" style="--spalten:${stunden.length}">
        <span></span>${stunden.map(h => `<span class="st-achse">${h % 2 === 0 ? h : ''}</span>`).join('')}
        ${tageN.map((t, wt) => `<span class="st-achse">${t}</span>${stunden.map(h => {
          const v = heat[wt][h] + (h === 6 ? heat[wt].slice(0, 6).reduce((a, c) => a + c, 0) : 0) + (h === 22 ? heat[wt][23] : 0);
          const schule = wt < 5 && h >= 8 && h < 13;
          return `<span class="st-zelle${schule ? ' schule' : ''}" style="--a:${v ? 0.12 + 0.88 * Math.min(1, v / hmax) : 0}" title="${t} ${h}–${h + 1} Uhr: ${min ? Math.round(v) + ' min' : v + ' Runden'}"></span>`;
        }).join('')}`).join('')}
      </div>
      <p class="st-legende"><span class="st-zelle" style="--a:.15"></span> wenig <span class="st-zelle" style="--a:1"></span> viel · umrandet: Mo–Fr 8–13 Uhr</p>`;

    // Spiele
    const spiele = Object.entries(s.proSpiel).map(([id, x]) => {
      const sp = MT_SPIELE.find(g => g.id === id);
      return { ...x, name: sp ? `${sp.bereich}: ${sp.titel}` : id };
    }).sort((a, c) => wert(c) - wert(a));
    const top = spiele.slice(0, 8);
    if (spiele.length > 8) top.push(spiele.slice(8).reduce((r, x) => ({ sek: r.sek + x.sek, runden: r.runden + x.runden, name: r.name }), { sek: 0, runden: 0, name: `${spiele.length - 8} weitere` }));
    const spielBalken = this.statLiegend(top, wert, text);

    // Kinder nach Übungsmenge (ohne Namen)
    const grenzen = min ? [[0, 0, 'nicht geübt'], [1, 9, 'unter 10 min'], [10, 29, '10–29 min'], [30, 59, '30–59 min'], [60, Infinity, '1 h und mehr']]
      : [[0, 0, 'keine Runde'], [1, 4, '1–4'], [5, 14, '5–14'], [15, 29, '15–29'], [30, Infinity, '30 und mehr']];
    const mengen = daten.schueler.map(k => { const x = s.proKind[k.id]; return x ? (min ? Math.round(x.sek / 60) : x.runden) : 0; });
    const vert = grenzen.map(([a, z, label]) => ({ label, n: mengen.filter(m => m >= a && m <= z).length }));
    const vmax = Math.max(1, ...vert.map(v => v.n));
    const verteilung = `<div class="st-verteilung">${vert.map(v => `
      <div title="${v.n} ${v.n === 1 ? 'Kind' : 'Kinder'}: ${v.label}"><b>${v.n}</b><span class="st-fuell" style="--h:${v.n / vmax}"></span><span class="st-achse">${v.label}</span></div>`).join('')}</div>`;

    // Außerhalb der Schulzeit (ohne Namen – wer, steht in der Klassenliste unter „Zuhause“)
    const zs = s.sitzungen, zSek = zs.reduce((a, x) => a + x.sek, 0);
    const laengste = zs.reduce((a, x) => Math.max(a, x.sek), 0);
    const zuhause = zs.length ? `
      <div class="st-zuhause">
        <div><b>${s.zuhauseKinder} <small>von ${s.kinder}</small></b><span>Kinder</span></div>
        <div><b>${this.tausend(zs.length)}</b><span>Mal geübt</span></div>
        <div><b>${this.minuten(zSek)}</b><span>zusammen</span></div>
        <div><b>${this.minuten(zSek / zs.length)}</b><span>Ø je Mal</span></div>
        <div><b>${this.minuten(laengste)}</b><span>am längsten</span></div>
      </div>
      <p class="hint">Ein „Mal“ endet nach 15 Minuten Pause. Wer es war, zeigt die Klassenliste in der Spalte „Zuhause“ und der Klick auf ein Kind.</p>`
      : '<p>Noch niemand hat außerhalb der Schulzeit geübt.</p>';

    return `
      ${kacheln}
      <div class="st-raster">
        <section class="mt-klasse-block st-breit"><h3>Außerhalb der Schulzeit <small class="hint">(nicht Mo–Fr 7:30–13:30)</small></h3>${zuhause}</section>
        <section class="mt-klasse-block st-breit"><h3>${min ? 'Minuten' : 'Runden'} ${jeWoche ? 'je Woche' : 'je Tag'}${gekappt ? ' <small class="hint">(ab 01.11.2026 – davor wurden keine Minuten gespeichert; unter „Runden“ siehst du den ganzen Zeitraum)</small>' : ''}</h3>${verlauf}</section>
        <section class="mt-klasse-block"><h3>Wann wird geübt?</h3>${karte}</section>
        <section class="mt-klasse-block"><h3>Was wird gespielt?</h3>${spielBalken || '<p>Noch keine Runden.</p>'}</section>
        <section class="mt-klasse-block"><h3>Wie viel üben die Kinder?</h3>${verteilung}</section>
      </div>`;
  },

  statDatum(tag) {
    const d = new Date(tag * 86400000);
    return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
  },

  /* Senkrechte Säulen mit Wert über der höchsten; Beschriftung nur jede n-te */
  statSaeulen(balken, wert, text, je) {
    const max = Math.max(1e-9, ...balken.map(wert));
    const jede = Math.ceil(balken.length / 14);
    const summe = balken.reduce((r, x) => ({ sek: r.sek + x.sek, runden: r.runden + x.runden }), { sek: 0, runden: 0 });
    const hoechst = balken.reduce((a, x) => (wert(x) > wert(a) ? x : a), balken[0]);
    return `
      <div class="st-saeulen" style="--n:${balken.length}">
        ${balken.map((x, i) => `<div class="st-saeule${x.wochenende ? ' we' : ''}" title="${this.esc(x.titel)}: ${text(x)}">
          ${x === hoechst && wert(x) > 0 ? `<b>${text(x).replace(' Runden', '')}</b>` : ''}
          <span class="st-fuell" style="--h:${wert(x) / max}"></span>
          <span class="st-achse">${i % jede === 0 ? x.label : ''}</span></div>`).join('')}
      </div>
      <p class="st-legende">Zusammen ${text(summe)} · Ø ${text({ sek: summe.sek / balken.length, runden: Math.round(summe.runden / balken.length) })} ${je}</p>`;
  },

  /* Liegende Balken, Wert direkt dahinter */
  statLiegend(zeilen, wert, text) {
    if (!zeilen.length) return '';
    const max = Math.max(1e-9, ...zeilen.map(wert));
    return `<div class="st-liegend">${zeilen.map(z => `
      <span class="st-name">${this.esc(z.name)}</span>
      <span class="st-bahn"><span class="st-fuell" style="--w:${wert(z) / max}"></span></span>
      <span class="st-wert">${text(z).replace(' Runden', '')}</span>`).join('')}</div>`;
  },

  /* Alle Klassen mit music-trainer: nacheinander laden (Cloudflare, nicht Firebase) und vergleichen */
  statCache: {},
  async statAlleKlassen(o) {
    const klassen = Classes.data.classes.filter(c => c.musiktrainer?.id);
    const reihen = [];
    for (const c of klassen) {
      let daten = this.ergebnis?.klasseId === c.musiktrainer.id ? this.ergebnis.daten : this.statCache[c.musiktrainer.id];
      if (!daten) {
        try {
          daten = await this.api(`/api/lehrer/klassen/${c.musiktrainer.id}?seit=${Math.floor(Date.now() / 1000) - 366 * 86400}`);
          this.statCache[c.musiktrainer.id] = daten;
        } catch (err) {
          if (err.status === 401) return '<p class="hint">Bitte erst im school-tool beim music-trainer anmelden.</p>';
          continue;   // Klasse auf dem Server gelöscht
        }
      }
      reihen.push({ name: c.name, ...this.statRechnen(daten, +o.zeitraum) });
    }
    if (!reihen.length) return '<p class="hint">Noch keine Klasse mit dem music-trainer verbunden.</p>';
    const min = o.mass === 'min';
    const wert = x => (min ? x.sek / 60 : x.runden);
    const text = x => (min ? this.minuten(x.sek) : `${this.tausend(x.runden)} Runden`);
    reihen.sort((a, c) => wert(c) - wert(a));
    const summe = reihen.reduce((r, x) => ({ sek: r.sek + x.sek, runden: r.runden + x.runden, kinder: r.kinder + x.kinder, aktiv: r.aktiv + x.aktiv, anmeldetage: r.anmeldetage + x.anmeldetage }),
      { sek: 0, runden: 0, kinder: 0, aktiv: 0, anmeldetage: 0 });
    return `
      <div class="st-kacheln">
        <div class="st-kachel st-gross"><b>${this.minuten(summe.sek)}</b><span>in ${reihen.length} Klassen geübt</span></div>
        <div class="st-kachel"><b>${this.tausend(summe.runden)}</b><span>Runden gespielt</span></div>
        <div class="st-kachel"><b>${summe.aktiv} <small>von ${summe.kinder}</small></b><span>Kinder haben geübt</span></div>
        <div class="st-kachel" title="Tage, an denen ein Kind angemeldet war – je Kind und Tag einmal gezählt"><b>${this.tausend(summe.anmeldetage)}</b><span>Anmeldetage</span></div>
        <div class="st-kachel"><b>${summe.aktiv ? this.minuten(summe.sek / summe.aktiv) : '–'}</b><span>je übendem Kind</span></div>
      </div>
      <div class="st-raster">
        <section class="mt-klasse-block st-breit"><h3>${min ? 'Minuten' : 'Runden'} je Klasse</h3>${this.statLiegend(reihen, wert, text)}</section>
        <section class="mt-klasse-block st-breit">
          <div class="mt-tabelle-rahmen"><table class="mt-tabelle st-tabelle">
            <thead><tr><th>Klasse</th><th>Kinder geübt</th><th>Runden</th><th>Minuten</th><th>Anmeldetage</th><th>Ø je Kind</th><th>Letzte 7 Tage</th></tr></thead>
            <tbody>${reihen.map(r => `<tr><td><b>${this.esc(r.name)}</b></td><td>${r.aktiv} von ${r.kinder}</td><td>${this.tausend(r.runden)}</td>
              <td>${this.minuten(r.sek)}</td><td>${this.tausend(r.anmeldetage)}</td><td>${r.aktiv ? this.minuten(r.sek / r.aktiv) : '–'}</td>
              <td>${this.minuten(r.sek7)} · ${r.runden7} R.</td></tr>`).join('')}</tbody>
          </table></div>
        </section>
      </div>`;
  },

  /* ---------- Beamer und Druck ---------- */
  anmeldeLink(benutzer, passwort) {
    return `${this.SPIEL_URL}#/anmelden?u=${encodeURIComponent(benutzer)}&p=${encodeURIComponent(passwort)}`;
  },

  /* Vollbild-Ebene für den Beamer; Esc schließt, Pfeiltasten blättern */
  beamerEbene() {
    let b = document.getElementById('mt-beamer');
    if (!b) {
      b = document.createElement('div');
      b.id = 'mt-beamer';
      b.className = 'mt-beamer';
      document.body.appendChild(b);
      document.addEventListener('keydown', e => {
        if (b.hidden) return;
        if (e.key === 'Escape') this.beamerZu();
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); this.qrBlaettern(1); }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); this.qrBlaettern(-1); }
      });
      b.addEventListener('click', e => {
        const stat = e.target.closest('[data-stat]');
        if (stat) {
          const o = this.statOptionen();
          o[stat.dataset.stat] = stat.dataset.wert;
          try { localStorage.setItem('schooltool-mt-statistik', JSON.stringify({ mass: o.mass, zeitraum: o.zeitraum })); } catch { /* egal */ }
          return this.statistikZeigen(this.klasse());
        }
        const anzeige = e.target.closest('[data-sb-anzeige]');
        if (anzeige) {
          this.score = anzeige.dataset.sbAnzeige !== 'note';
          if (this.score) this.scoreArt = anzeige.dataset.sbAnzeige;
          localStorage.setItem('schooltool-mt-score', this.score ? 'an' : 'aus');
          localStorage.setItem('schooltool-mt-score-art', this.scoreArt);
          this.render();
          return this.scoreboardZeigen(this.klasse());
        }
        if (e.target.closest('.mt-sb-laden')) return this.sbAktualisieren();
        if (e.target.closest('.mt-beamer-zu')) this.beamerZu();
        else if (e.target.closest('[data-blaettern]')) this.qrBlaettern(+e.target.closest('[data-blaettern]').dataset.blaettern);
      });
      b.addEventListener('change', e => {
        if (e.target.matches('.mt-sb-einfach-an')) {
          localStorage.setItem('schooltool-mt-sb-einfach', e.target.checked ? 'an' : 'aus');
          return this.scoreboardZeigen(this.klasse());
        }
        if (e.target.matches('.mt-sb-namen')) {
          localStorage.setItem('schooltool-mt-scoreboard-namen', e.target.checked ? 'vornamen' : 'benutzer');
          return this.scoreboardZeigen(this.klasse());
        }
        if (e.target.matches('.mt-spiegel-an')) {
          localStorage.setItem('schooltool-mt-spiegel', e.target.checked ? 'an' : 'aus');
          return this.klasseZeigen(this.klasse());
        }
        if (!e.target.matches('.mt-pro-seite')) return;
        localStorage.setItem('schooltool-mt-pro-seite', e.target.value);
        this.qrSeite.proSeite = +e.target.value;
        this.qrSeite.seite = 0;
        this.qrZeichnen();
      });
      // Verlässt man das Vollbild (Esc fängt der Browser selbst ab), geht die Ansicht mit zu
      const raus = () => {
        const voll = document.fullscreenElement || document.webkitFullscreenElement;
        if (!voll && b.dataset.vollbild) { delete b.dataset.vollbild; b.hidden = true; }
      };
      document.addEventListener('fullscreenchange', raus);
      // Größe ändert sich (Vollbild an/aus, Fenster): die offene Ansicht neu einpassen
      window.addEventListener('resize', () => { if (!b.hidden && this.beamerAnpassen) this.beamerAnpassen(); });
      document.addEventListener('webkitfullscreenchange', raus);
    }
    this.beamerAnpassen = null;
    b.hidden = false;
    this.beamerVollbild(b);
    return b;
  },

  /* Beamer-Ansichten gleich im Vollbild – nur aus einem Klick heraus erlaubt; klappt es nicht, bleibt die Ebene */
  beamerVollbild(b) {
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const rein = b.requestFullscreen || b.webkitRequestFullscreen;
    if (!rein) return;
    try {
      const p = rein.call(b);
      b.dataset.vollbild = '1';
      if (p && p.then) p.then(() => this.beamerAnpassen && this.beamerAnpassen(), () => { delete b.dataset.vollbild; });
    } catch (e) { delete b.dataset.vollbild; }
  },

  beamerZu() {
    const b = document.getElementById('mt-beamer');
    if (b) { delete b.dataset.vollbild; b.hidden = true; }
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* schon draußen */ }
    }
  },

  /* QR-Codes seitenweise: wenige große Codes je Seite, damit die Kamera
     von hinten den eigenen Code sicher erkennt und nicht den Nachbarcode. */
  qrZeigen(titel, passwort, kinder) {
    const gemerkt = Number(localStorage.getItem('schooltool-mt-pro-seite')) || 4;
    this.qrSeite = { titel, passwort, kinder, seite: 0, proSeite: gemerkt };
    this.qrZeichnen();
  },

  qrBlaettern(r) {
    const q = this.qrSeite;
    if (!q || document.getElementById('mt-beamer')?.querySelector('.mt-namensliste')) return;
    const seiten = Math.ceil(q.kinder.length / q.proSeite);
    const neu = Math.max(0, Math.min(seiten - 1, q.seite + r));
    if (neu === q.seite) return;
    q.seite = neu;
    this.qrZeichnen();
  },

  qrZeichnen() {
    const b = this.beamerEbene();
    const { titel, passwort, kinder, seite, proSeite } = this.qrSeite;
    const seiten = Math.max(1, Math.ceil(kinder.length / proSeite));
    const teil = kinder.slice(seite * proSeite, (seite + 1) * proSeite);
    b.innerHTML = `
      <div class="mt-beamer-kopf">
        <div>
          <h2>${this.esc(titel)}: Anmelden im music-trainer</h2>
          <p>iPad-Kamera öffnen, <b>deinen</b> Code scannen, Link antippen – fertig.</p>
        </div>
        <div class="mt-beamer-pw"><span>Passwort</span><code>${this.pw(passwort)}</code></div>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="mt-qr-raster" style="--spalten:${Math.min(teil.length, Math.ceil(Math.sqrt(proSeite)))}">
        ${teil.map((k, i) => `
          <div class="mt-qr-karte">
            <span class="mt-qr-bild" id="mt-qr-${i}"></span>
            <span class="mt-qr-name">${this.esc(k.vorname || k.name)}</span>
            <span class="mt-qr-benutzer">${this.esc(k.benutzer)}</span>
          </div>`).join('')}
      </div>
      <div class="mt-beamer-fuss">
        <button data-blaettern="-1" ${seite ? '' : 'disabled'} title="Zurück (Pfeil links)">${Icons.raw('chevronUp', 'mt-links')}</button>
        <span>Seite ${seite + 1} von ${seiten}</span>
        <button data-blaettern="1" ${seite < seiten - 1 ? '' : 'disabled'} title="Weiter (Pfeil rechts oder Leertaste)">${Icons.raw('chevronUp', 'mt-rechts')}</button>
        <label>Codes je Seite <select class="mt-pro-seite">
          ${[1, 2, 4, 6, 9].map(n => `<option ${n === proSeite ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
      </div>`;
    // So groß wie möglich: Platz je Code aus Fenstergröße, Spalten und Zeilen
    const spalten = Math.min(teil.length, Math.ceil(Math.sqrt(proSeite)));
    const zeilen = Math.ceil(teil.length / spalten);
    const breit = (window.innerWidth - 80) / spalten - 60;
    const hoch = (window.innerHeight - 260) / zeilen - 90;
    b.style.setProperty('--qr', Math.max(120, Math.min(breit, hoch, 520)) + 'px');
    teil.forEach((k, i) => new QRCode(document.getElementById(`mt-qr-${i}`), {
      text: this.anmeldeLink(k.benutzer, passwort), width: 520, height: 520, correctLevel: QRCode.CorrectLevel.M,
    }));
  },

  /* Für die Klasse: Notenschlüssel, welche Aufgaben zählen und der Notenspiegel –
     ohne Namen, damit niemand die Noten der anderen sieht. Die eigene Note
     sieht jedes Kind im music-trainer unter „Meine Note“. */
  /* Welche Aufgaben zählen – nach Kategorie gebündelt (Tom, 20.12.2026: die lange Liste war „doof“):
     je Kategorie eine Zeile mit den Spielen; haben alle Spiele dieselben Stufen, stehen sie einmal dahinter
     (aufeinanderfolgende als „Jun. 1 – Profi“), sonst je Spiel in Klammern. */
  spieleGruppen(auswahl) {
    const spiele = [];
    auswahl.forEach(a => {
      const g = spiele.find(x => x.spiel === a.spiel);
      if (g) g.stufen.push(a.stufe); else spiele.push({ spiel: a.spiel, stufen: [a.stufe] });
    });
    return spiele;
  },
  zaehltNachBereich(spiele) {
    const kurz = t => this.etappeKurz(t);
    const spanne = g => {
      const reihe = this.reihe(g.spiel), pos = g.stufen.map(i => reihe.indexOf(i)).sort((a, b) => a - b);
      const namen = pos.map(p => kurz(g.spiel.stufen[reihe[p]]));
      const lueckenlos = pos.every((p, j) => !j || p === pos[j - 1] + 1);
      if (pos.length === reihe.length && reihe.length > 1) return 'alle Stufen';
      return lueckenlos && namen.length > 2 ? `${namen[0]} – ${namen[namen.length - 1]}` : namen.join(', ');
    };
    const name = sp => sp.titel.replace(/ · Sterne sammeln$/, '');
    const bereiche = [];
    spiele.forEach(g => {
      let e = bereiche.find(x => x.b === g.spiel.bereich);
      if (!e) bereiche.push(e = { b: g.spiel.bereich, liste: [] });
      e.liste.push(g);
    });
    return bereiche.map(({ b, liste }) => {
      const sp = liste.map(spanne);
      const gleich = liste.length > 1 && sp.every(x => x === sp[0]);
      const spielText = gleich ? liste.map(g => this.esc(name(g.spiel))).join(' · ')
        : liste.map((g, j) => `${this.esc(name(g.spiel))} <span class="mt-zaehlt-stufen">(${this.esc(sp[j])})</span>`).join(' · ');
      return `<div class="mt-zaehlt-zeile"><b>${this.esc(b)}</b><span>${spielText}${
        gleich ? `<span class="mt-zaehlt-stufen"> – ${this.esc(sp[0])}</span>` : ''}</span></div>`;
    }).join('');
  },

  klasseZeigen(cls) {
    if (!this.ergebnis) return;
    const { auswahl, zeilen } = this.notenZeilen(cls);
    if (!auswahl.length) return alert('Erst oben Bereich, Spiel und Stufe wählen.');
    this.qrSeite = null;
    const b = this.beamerEbene();
    const spiele = this.spieleGruppen(auswahl);
    const spiegel = [1, 2, 3, 4, 5, 6].map(n => zeilen.filter(z => z.schnitt !== null && Math.round(z.schnitt) === n).length);
    const ohne = zeilen.filter(z => z.schnitt === null).length;
    const hoechst = Math.max(1, ...spiegel, ohne);
    const spiegelAn = localStorage.getItem('schooltool-mt-spiegel') !== 'aus';
    const blitz = auswahl.some(a => a.spiel.id.endsWith('-blitz'));
    b.innerHTML = `
      <div class="mt-beamer-kopf">
        <div>
          <h2>${this.esc(cls.name)}: So entsteht deine music-trainer-Note</h2>
          <p>Je Aufgabe zählt der <b>Schnitt deiner 3 besten Runden</b> – du kannst so oft üben, wie du willst. Bei der Rhythmus-Prüfung zählt deine <b>beste Prüfung</b>.</p>
        </div>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="mt-klasse">
        <section class="mt-klasse-block">
          <h3>Sterne → Note</h3>
          <div class="mt-schluessel">
            ${[6, 5, 4, 3, 2, 1].map(st => `<div><span class="mt-sterne">${'★'.repeat(st)}<span>${'★'.repeat(6 - st)}</span></span>
              <span class="mt-kreis gross n${7 - st}">${7 - st}</span></div>`).join('')}
          </div>
          <p>Eine Runde hat 10 Aufgaben: <b>10</b> richtig = 6 Sterne, <b>9</b> = 5, <b>7–8</b> = 4, <b>5–6</b> = 3, <b>3–4</b> = 2, darunter 1 Stern.
            ${blitz ? 'Beim Blitzlesen zählt, wie viele Noten du in 60 Sekunden schaffst.' : ''}</p>
        </section>
        <section class="mt-klasse-block">
          <h3>${auswahl.length === 1 ? 'Diese Aufgabe zählt' : `Diese ${auswahl.length} Aufgaben zählen`}</h3>
          <div class="mt-zaehlt">${this.zaehltNachBereich(spiele)}</div>
          <p>Deine Note ist der Durchschnitt dieser Aufgaben. ${cls.musiktrainer.fehltAls6 ? 'Was du nicht gespielt hast, zählt als <b>6</b>.' : 'Was du noch nicht gespielt hast, zählt nicht mit.'}</p>
          <p>Deine eigene Note siehst du im music-trainer nach dem Anmelden unter <b>Meine Note</b>.</p>
        </section>
        ${spiegelAn ? `<section class="mt-klasse-block mt-spiegel-block">
          <h3>Notenspiegel der Klasse</h3>
          <div class="mt-spiegel">
            ${spiegel.map((n, i) => `<div><b>${n}</b><span class="mt-balken n${i + 1}" style="--hoehe:${n / hoechst}"></span><span class="mt-kreis n${i + 1}">${i + 1}</span></div>`).join('')}
            <div><b>${ohne}</b><span class="mt-balken offen" style="--hoehe:${ohne / hoechst}"></span><span class="mt-kreis offen" title="noch nichts gespielt"></span></div>
          </div>
        </section>` : ''}
      </div>
      <div class="mt-beamer-fuss">
        <label><input type="checkbox" class="mt-spiegel-an" ${spiegelAn ? 'checked' : ''}> Notenspiegel zeigen</label>
      </div>`;
    // Alles auf eine Beamer-Seite (Tom, 11.12.2026): lange Aufgabenliste zweispaltig, dann so weit verkleinern,
    // dass nichts mehr scrollt – nach dem Wechsel ins Vollbild noch einmal (beamerAnpassen)
    const inhalt = b.querySelector('.mt-klasse');
    this.beamerAnpassen = () => {
      inhalt.style.zoom = '';
      let z = 1;
      while (z > 0.4 && b.scrollHeight > b.clientHeight + 1) { z -= 0.03; inhalt.style.zoom = z; }
    };
    this.beamerAnpassen();
  },

  /* Alle Namen mit Benutzernamen zum Abschreiben; das Passwort einmal groß */
  namenslisteZeigen(titel, passwort, kinder) {
    this.qrSeite = null;
    const b = this.beamerEbene();
    const sortiert = kinder;   // schon nach Nachnamen sortiert
    b.innerHTML = `<div class="mt-namen-ansicht">
      <div class="mt-beamer-kopf">
        <div>
          <h2>${this.esc(titel)}: deine Anmeldung</h2>
          <p>Schreib dir Adresse, Benutzername und Passwort auf – dann kannst du auch zu Hause spielen.</p>
        </div>
        <button type="button" class="small mt-teams-knopf" title="Beitrag mit Link und QR-Bild kopieren – zum Einfügen in Teams oder anderswo">Für Teams kopieren</button>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="mt-zugangsblock" title="Der QR-Code führt nur zur Anmeldeseite – Benutzername und Passwort tippt jedes Kind selbst">
        <div class="mt-allgemein-qr" id="mt-allgemein-qr"></div>
        <div class="mt-adresse">${this.esc(this.KURZ_URL)}</div>
        <div class="mt-allgemein-qr mt-qr-platz" aria-hidden="true"></div>
      </div>
      <div class="mt-namensliste">
        ${sortiert.map(k => k.name === k.benutzer
          // Eigene Gruppen kennen nur Benutzernamen – dann steht nur der da, fett
          ? `<div class="mt-namenszeile nur-benutzer"><code>${this.esc(k.benutzer)}</code></div>`
          : `<div class="mt-namenszeile"><span>${this.esc(k.name)}</span><code>${this.esc(k.benutzer)}</code></div>`).join('')}
      </div>
      <div class="mt-passwort-gross"><span>Passwort für alle</span><code>${this.pw(passwort)}</code></div>
    </div>`;
    this.allgemeinQr(document.getElementById('mt-allgemein-qr'), 460);
    b.querySelector('.mt-teams-knopf').onclick = e => this.teamsKopieren(e.currentTarget);
    // Das Vollbild kommt erst kurz nach dem Klick – dann über den resize-Lauscher neu einpassen
    this.beamerAnpassen = () => this.namenslisteEinpassen(b, sortiert.length);
    this.beamerAnpassen();
  },

  /* Namensliste ohne Scrollen: Spaltenzahl und Schrift so wählen, dass die Namen
     möglichst groß sind und alles auf den Bildschirm passt. Wird es eng, schrumpfen
     auch QR-Code, Adresse und Passwort. */
  namenslisteEinpassen(b, anzahl) {
    const ansicht = b.querySelector('.mt-namen-ansicht');
    if (!ansicht || !anzahl) return;
    const zeilen = [...ansicht.querySelectorAll('.mt-namenszeile')];
    // Die mittig ausgerichtete Liste läuft sonst links unbemerkt über den Rand
    const breitOk = () => {
      const r = ansicht.getBoundingClientRect();
      return zeilen.every(z => { const q = z.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; });
    };
    const passt = () => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1 && breitOk();
    const setze = (s, spalten, n) => {
      ansicht.style.setProperty('--s', s);
      ansicht.style.setProperty('--n', `${n}px`);
      ansicht.style.setProperty('--zeilen', Math.ceil(anzahl / spalten));
    };
    let best = null;
    for (const s of [1, 0.8, 0.62, 0.48]) {
      for (let spalten = 1; spalten <= Math.min(4, anzahl); spalten++) {
        for (let n = 40; n >= 13; n--) {
          if (best && n <= best.n) break;
          setze(s, spalten, n);
          if (passt()) { best = { s, spalten, n }; break; }
        }
      }
      if (best && best.n >= 22) break; // Namen groß genug – QR-Code nicht weiter verkleinern
    }
    best = best || { s: 0.48, spalten: Math.min(4, anzahl), n: 13 };
    setze(best.s, best.spalten, best.n);
  },

  /* Nur der QR-Code zum Spiel, groß am Beamer – für Klassen ohne Logins:
     Die Kinder scannen und spielen gleich, ohne Anmeldung (dann wird nichts
     gespeichert, und es geht nichts an den Server). */
  nurQrZeigen(titel) {
    this.qrSeite = null;
    const b = this.beamerEbene();
    b.innerHTML = `<div class="mt-nurqr-ansicht">
      <div class="mt-beamer-kopf">
        <div>
          <h2>${titel ? this.esc(titel) + ': ' : ''}music-trainer</h2>
          <p>QR-Code scannen oder die Adresse eintippen – und los. Eine Anmeldung brauchst du nicht.</p>
        </div>
        <button class="mt-beamer-zu" title="Schließen (Esc)">${Icons.raw('x')}</button>
      </div>
      <div class="mt-nurqr-mitte">
        <div class="mt-allgemein-qr mt-nurqr-bild" id="mt-nurqr"></div>
        <div class="mt-adresse mt-nurqr-adresse">${this.esc(this.KURZ_URL)}</div>
      </div>
    </div>`;
    const feld = document.getElementById('mt-nurqr');
    if (feld && typeof QRCode !== 'undefined') {
      new QRCode(feld, { text: this.SPIEL_URL, width: 640, height: 640, correctLevel: QRCode.CorrectLevel.M });
    }
  },

  /* Beitrag für Teams (oder Mail, Padlet …): Überschrift, Link, Gruß und ein Bild mit
     QR-Code und Kurzadresse. Als HTML mit eingebettetem Bild, dazu reiner Text als Ersatz.
     Ohne Namen und ohne Passwort – der Beitrag kann überall stehen. */
  async teamsKopieren(knopf) {
    // Synchron im Klick bauen – Safari erlaubt das Kopieren sonst nicht
    const bild = this.teamsBild();
    const link = 'https://' + this.KURZ_URL;
    const html = `<h2>Music-Trainer</h2>
      <p><b><a href="${link}">${this.esc(this.KURZ_URL)}</a></b><br>Viel Spaß 🙂</p>
      ${bild ? `<p><a href="${link}"><img src="${bild}" width="620" alt="QR-Code zu ${this.esc(this.KURZ_URL)}"></a></p>` : ''}`;
    const text = `Music-Trainer\n\n${this.KURZ_URL}\nViel Spaß 🙂`;
    const alt = knopf.textContent;
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      })]);
      knopf.textContent = 'Kopiert – in Teams einfügen';
    } catch {
      try { await navigator.clipboard.writeText(text); knopf.textContent = 'Nur Text kopiert'; }
      catch { return prompt('Kopieren ging nicht automatisch – hier markieren und kopieren:', text); }
    }
    setTimeout(() => { knopf.textContent = alt; }, 2500);
  },

  /* Das Bild zum Beitrag: dunkles Lila, links der QR-Code auf weißem Feld, rechts die Adresse */
  teamsBild() {
    if (typeof QRCode === 'undefined') return null;
    const W = 1240, H = 220, r = 22;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rund = (x, y, w, h, rr) => { g.beginPath(); g.roundRect(x, y, w, h, rr); };
    const verlauf = g.createLinearGradient(0, 0, W, H);
    verlauf.addColorStop(0, '#120d24'); verlauf.addColorStop(0.6, '#24183f'); verlauf.addColorStop(1, '#3d2a63');
    rund(0, 0, W, H, r); g.fillStyle = verlauf; g.fill();
    rund(1, 1, W - 2, H - 2, r); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.stroke();
    const q = 180, x0 = 22, y0 = (H - q) / 2;
    rund(x0, y0, q, q, 14); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#ecd5ff';
    g.font = '600 92px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    g.textBaseline = 'middle';
    g.fillText(this.KURZ_URL, x0 + q + 60, H / 2 + 4);
    const feld = document.createElement('div');
    new QRCode(feld, { text: this.allgemeinLink(), width: q - 24, height: q - 24, correctLevel: QRCode.CorrectLevel.M });
    const qr = feld.querySelector('canvas');
    if (qr) g.drawImage(qr, x0 + 12, y0 + 12, q - 24, q - 24);
    return c.toDataURL('image/png');
  },

  /* Allgemeiner Link: nur zur Anmeldeseite, ohne Benutzername und Passwort */
  allgemeinLink() { return this.SPIEL_URL + '#/anmelden'; },
  allgemeinQr(feld, groesse) {
    if (!feld || typeof QRCode === 'undefined') return;
    new QRCode(feld, { text: this.allgemeinLink(), width: groesse, height: groesse, correctLevel: QRCode.CorrectLevel.M });
  },

  /* Eine Seite zum Aushängen oder Austeilen: Adresse mit QR-Code, Passwort einmal,
     darunter alle Namen mit Benutzernamen – jedes Kind tippt seine Daten selbst ein */
  listeDrucken(titel, passwort, kinder) {
    let d = document.getElementById('mt-druck');
    if (!d) { d = document.createElement('div'); d.id = 'mt-druck'; document.body.appendChild(d); }
    const sortiert = kinder;   // schon nach Nachnamen sortiert
    const adresse = this.KURZ_URL;
    d.innerHTML = `<div class="mt-liste">
      <div class="mt-liste-kopf">
        <div>
          <h1>music-trainer · ${this.esc(titel)}</h1>
          <div class="mt-liste-zeile"><span>Adresse</span><b>${this.esc(adresse)}</b></div>
          <div class="mt-liste-zeile"><span>Passwort für alle</span><b>${this.pw(passwort)}</b></div>
          <p>Seite öffnen (oder QR-Code scannen), „Anmelden“ tippen, deinen Benutzernamen und das Passwort eingeben. Schreib dir alles auf – dann kannst du auch zu Hause spielen.</p>
        </div>
        <div class="mt-liste-qr"><div id="mt-liste-qr"></div><span>${this.esc(adresse)}</span></div>
      </div>
      <table class="mt-liste-tabelle">
        <thead><tr><th>Name</th><th>Benutzername</th></tr></thead>
        <tbody>${sortiert.map(k => `<tr><td>${this.esc(k.name)}</td><td>${this.esc(k.benutzer)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
    this.allgemeinQr(document.getElementById('mt-liste-qr'), 300);
    document.body.classList.add('mt-drucken');
    window.addEventListener('afterprint', () => document.body.classList.remove('mt-drucken'), { once: true });
    setTimeout(() => window.print(), 300);
  },

  /* Kärtchen zum Ausschneiden, drei je Zeile */
  drucken(titel, passwort, kinder) {
    let d = document.getElementById('mt-druck');
    if (!d) { d = document.createElement('div'); d.id = 'mt-druck'; document.body.appendChild(d); }
    // Mit QR-Code je Kärtchen: das Kind scannt am Platz seine eigene Karte –
    // sicherer als 26 Codes am Beamer, wo die Kamera leicht den Nachbarcode erwischt
    d.innerHTML = `<div class="mt-karten">${kinder.map((k, i) => `
      <div class="mt-karte">
        <div class="mt-karte-logo"><b>music-trainer</b><i>by greenboy</i></div>
        <div class="mt-karte-qr" id="mt-karte-qr-${i}"></div>
        <div class="mt-karte-name">${this.esc(k.name)} · ${this.esc(titel)}</div>
        <div class="mt-karte-daten">
          <div class="mt-karte-zeile"><span>Benutzer</span><b>${this.esc(k.benutzer)}</b></div>
          <div class="mt-karte-zeile"><span>Passwort</span><b>${this.pw(passwort)}</b></div>
        </div>
        <div class="mt-karte-adresse">${this.esc(this.KURZ_URL)}</div>
      </div>`).join('')}</div>`;
    kinder.forEach((k, i) => {
      new QRCode(document.getElementById(`mt-karte-qr-${i}`), { text: this.anmeldeLink(k.benutzer, passwort), width: 300, height: 300, correctLevel: QRCode.CorrectLevel.M });
    });
    document.body.classList.add('mt-drucken');
    window.addEventListener('afterprint', () => document.body.classList.remove('mt-drucken'), { once: true });
    // Kurz warten, bis die QR-Bilder fertig sind
    setTimeout(() => window.print(), 300);
  },

  /* Große Kärtchen für eigene Zugänge: QR-Code groß in der Mitte, darunter Name,
     Benutzer und Passwort, ganz unten der Kurzlink zum Eintippen – wie die
     Luke-und-Linus-Kärtchen */
  grossDrucken(passwort, kinder) {
    let d = document.getElementById('mt-druck');
    if (!d) { d = document.createElement('div'); d.id = 'mt-druck'; document.body.appendChild(d); }
    d.innerHTML = `<div class="mt-gross">
      <h1>music-trainer · Anmelden mit dem QR-Code</h1>
      <div class="mt-gross-raster">${kinder.map((k, i) => `
        <div class="mt-gross-karte">
          <div class="mt-gross-qr" id="mt-gross-qr-${i}"></div>
          <div class="mt-gross-name">${this.esc(k.name)}</div>
          <div class="mt-gross-daten">Benutzer <code>${this.esc(k.benutzer)}</code> · Passwort <code>${this.pw(passwort)}</code></div>
          <div class="mt-gross-kurz">ohne Kamera: im Browser eintippen<strong>${this.esc(this.KURZ_URL)}</strong></div>
        </div>`).join('')}</div>
    </div>`;
    kinder.forEach((k, i) => new QRCode(document.getElementById(`mt-gross-qr-${i}`),
      { text: this.anmeldeLink(k.benutzer, passwort), width: 400, height: 400, correctLevel: QRCode.CorrectLevel.M }));
    document.body.classList.add('mt-drucken');
    window.addEventListener('afterprint', () => document.body.classList.remove('mt-drucken'), { once: true });
    setTimeout(() => window.print(), 300);
  },

  /* ---------- Eigene Zugänge (Extras) ---------- */
  gruppen() {
    Classes.data.musiktrainer ||= { gruppen: [] };
    return Classes.data.musiktrainer.gruppen;
  },

  renderEigene() {
    if (!this.eigeneEl) return;
    if (!this.API) {
      this.eigeneEl.innerHTML = '<p class="hint">Erst den music-trainer-Worker eintragen (siehe bei einer Klasse den Unterreiter music-trainer).</p>';
      return;
    }
    const gruppen = this.gruppen();
    this.eigeneEl.innerHTML = `
      ${gruppen.map((g, gi) => `
        <div class="mt-gruppe">
          <div class="projekt-header">
            <strong>${this.esc(g.name)}</strong>
            <span class="hint">Passwort <code>${this.pw(g.passwort)}</code></span>
            <div class="btn-row">
              <button class="small" data-eigen="ergebnisse" data-g="${gi}" data-icon="list" ${g.kinder.length ? '' : 'disabled'}>Ergebnisse</button>
              <button class="small primary" data-eigen="namen" data-g="${gi}" data-icon="list" ${g.kinder.length ? '' : 'disabled'} title="Alle Benutzernamen und das Passwort groß am Beamer">Liste</button>
              <button class="small" data-eigen="qr" data-g="${gi}" data-icon="expand" ${g.kinder.length ? '' : 'disabled'}>QR-Codes</button>
              <button class="small" data-eigen="drucken" data-g="${gi}" data-icon="printer" ${g.kinder.length ? '' : 'disabled'}>Kärtchen</button>
              <button class="small" data-eigen="umbenennen" data-g="${gi}" data-icon="pen" title="Namen der Gruppe ändern – Passwort und Zugänge bleiben">Umbenennen</button>
              <button class="small" data-eigen="pw-aendern" data-g="${gi}" data-icon="pen" title="Passwort der Gruppe ändern – die Kärtchen danach neu drucken">Passwort ändern</button>
              <button class="small danger" data-eigen="gruppe-weg" data-g="${gi}" data-icon="trash">Gruppe löschen</button>
            </div>
          </div>
          <ul class="mt-zugaenge">
            ${g.kinder.map((k, ki) => `<li><code>${this.esc(k.name)}</code>
              <button class="small danger" data-eigen="kind-weg" data-g="${gi}" data-k="${ki}" title="Zugang löschen">${Icons.raw('x')}</button></li>`).join('') || '<li class="hint">Noch keine Zugänge.</li>'}
          </ul>
          <div class="inline-form">
            <input type="text" data-neu-kind="${gi}" placeholder="Benutzername, z. B. Emil" maxlength="30" spellcheck="false">
            <button class="small" data-eigen="kind-neu" data-g="${gi}" data-icon="plus">Zugang anlegen</button>
          </div>
        </div>`).join('')}
      <div class="inline-form mt-gruppe-neu">
        <input type="text" id="mt-gruppe-name" placeholder="Neue Gruppe, z. B. Familie" maxlength="40">
        <input type="text" id="mt-gruppe-pw" placeholder="Passwort (mind. 4 Zeichen)" maxlength="30" spellcheck="false">
        <button class="primary small" data-eigen="gruppe-neu" data-icon="plus">Gruppe anlegen</button>
      </div>
      <div class="mt-server-suche">
        <button class="small" data-eigen="suchen" data-icon="list" title="Findet Gruppen, die es auf dem music-trainer-Server gibt, die hier aber fehlen – etwa nach einem verlorenen Sync">Fehlende Gruppen auf dem Server suchen</button>
        <div id="mt-server-treffer"></div>
      </div>
      <div id="mt-eigene-login"></div>`;
    Icons.hydrate(this.eigeneEl);
    if (this.serverTreffer) this.serverTrefferZeigen(document.getElementById('mt-server-treffer'));
  },

  /* Gruppen auf dem Server, die hier fehlen: Der Worker hat keine Liste aller Klassen, darum
     der Reihe nach die Nummern abfragen (bekannte Klassen und Gruppen überspringen), bis nach
     der höchsten bekannten Nummer 25 hintereinander frei sind. Nur lesen, nichts ändern. */
  async serverSuchen(ziel) {
    const bekannt = new Set([...this.gruppen().map(g => Number(g.id)),
      ...Classes.data.classes.map(c => Number(c.musiktrainer?.id)).filter(Boolean)]);
    const max = Math.max(0, ...bekannt);
    const treffer = [];
    let frei = 0;
    ziel.innerHTML = '<p class="hint">Suche …</p>';
    // „seit“ in der Zukunft: der Server schickt Verlauf und Besuche nicht mit – nur Name, Passwort, Zugänge
    const seit = Math.floor(Date.now() / 1000) + 86400;
    for (let start = 1; start <= 400 && (start <= max || frei < 25); start += 8) {
      ziel.innerHTML = `<p class="hint">Suche … Nummer ${start} von etwa ${Math.max(max, start) + 25}${treffer.length ? ` · ${treffer.length} gefunden` : ''}</p>`;
      const nummern = Array.from({ length: 8 }, (_, i) => start + i).filter(n => !bekannt.has(n));
      const antworten = await Promise.all(nummern.map(n => this.api(`/api/lehrer/klassen/${n}?seit=${seit}`)
        .catch(err => { if (err.status === 404) return null; throw err; })));
      for (const d of antworten) {
        if (d) { treffer.push(d); frei = 0; } else frei++;
      }
    }
    // Klassen aus dem Reiter Klassen nicht vorschlagen – auch ältere Server-Einträge mit demselben
    // Namen nicht (z. B. eine früher eingerichtete 5e), das sind keine eigenen Gruppen
    const klassenNamen = new Set(Classes.data.classes.map(c => (c.name || '').trim().toLowerCase()));
    this.serverTreffer = treffer.filter(d => !klassenNamen.has((d.klasse.name || '').trim().toLowerCase()));
    this.serverTrefferZeigen(ziel);
  },

  serverTrefferZeigen(ziel) {
    const t = this.serverTreffer || [];
    ziel.innerHTML = t.length ? `
      <p class="hint">Auf dem Server, aber hier nicht eingetragen – übernimm nur, was zu dir gehört:</p>
      <ul class="mt-zugaenge mt-treffer">
        ${t.map(d => `<li><strong>${this.esc(d.klasse.name)}</strong> <span class="hint">Passwort <code>${this.pw(d.klasse.passwort)}</code> ·
          ${d.schueler.length ? d.schueler.map(k => this.esc(k.benutzername)).join(', ') : 'keine Zugänge'}</span>
          <button class="small primary" data-eigen="uebernehmen" data-id="${d.klasse.id}">Übernehmen</button></li>`).join('')}
      </ul>` : '<p class="hint">Keine fehlenden Gruppen gefunden – alle eigenen Gruppen sind hier eingetragen.</p>';
  },

  async klickEigene(e) {
    const b = e.target.closest('[data-eigen]');
    if (!b) return;
    const gruppen = this.gruppen();
    const g = gruppen[b.dataset.g];
    const login = document.getElementById('mt-eigene-login');
    const nochmal = () => { login.innerHTML = ''; this.klickEigene(e); };
    try {
      if (b.dataset.eigen === 'gruppe-neu') {
        const name = document.getElementById('mt-gruppe-name').value.trim();
        const passwort = document.getElementById('mt-gruppe-pw').value.trim();
        if (!name || passwort.length < 4) return alert('Bitte Gruppenname und ein Passwort mit mindestens 4 Zeichen eingeben.');
        const d = await this.api('/api/lehrer/klassen', { methode: 'POST', body: { name, passwort, schueler: [] } });
        gruppen.push({ id: d.id, name: d.name, passwort: d.passwort, kinder: [] });
      }
      if (b.dataset.eigen === 'kind-neu') {
        const feld = this.eigeneEl.querySelector(`[data-neu-kind="${b.dataset.g}"]`);
        const wunsch = feld.value.replace(/[^A-Za-z0-9]/g, '');
        if (wunsch.length < 3) return alert('Der Benutzername braucht mindestens 3 Buchstaben oder Ziffern (ohne Umlaute und Leerzeichen).');
        const d = await this.api(`/api/lehrer/klassen/${g.id}/schueler`, { methode: 'POST', body: { schueler: [{ benutzername: wunsch }] } });
        const r = d.schueler[0];
        g.kinder.push({ id: r.id, name: r.benutzername });
        if (r.benutzername !== wunsch) alert(`„${wunsch}“ war schon vergeben – der Zugang heißt jetzt ${r.benutzername}.`);
      }
      if (b.dataset.eigen === 'kind-weg') {
        const k = g.kinder[b.dataset.k];
        if (!confirm(`Zugang ${k.name} samt Ergebnissen löschen?`)) return;
        await this.api(`/api/lehrer/schueler/${k.id}`, { methode: 'DELETE' });
        g.kinder.splice(b.dataset.k, 1);
      }
      if (b.dataset.eigen === 'gruppe-weg') {
        if (!confirm(`Gruppe „${g.name}“ mit allen Zugängen und Ergebnissen löschen?`)) return;
        await this.api(`/api/lehrer/klassen/${g.id}`, { methode: 'DELETE' }).catch(err => { if (err.status !== 404) throw err; });
        gruppen.splice(b.dataset.g, 1);
      }
      if (b.dataset.eigen === 'umbenennen') {
        const neu = (prompt('Neuer Name der Gruppe:', g.name) || '').trim().slice(0, 40);
        if (!neu || neu === g.name) return;
        const r = await this.api(`/api/lehrer/klassen/${g.id}`, { methode: 'PATCH', body: { name: neu } });
        g.name = r.name || neu;
      }
      if (b.dataset.eigen === 'pw-aendern') {
        const neu = (prompt(`Neues Passwort für „${g.name}“ (mind. 4 Zeichen):`, g.passwort) || '').trim();
        if (!neu || neu === g.passwort) return;
        if (neu.length < 4) return alert('Das Passwort braucht mindestens 4 Zeichen.');
        const r = await this.api(`/api/lehrer/klassen/${g.id}`, { methode: 'PATCH', body: { passwort: neu } });
        g.passwort = r.passwort;
        alert('Passwort geändert. Die alten Kärtchen und QR-Codes gelten nicht mehr – bitte neu drucken.');
      }
      // await: sonst ginge ein Fehler (z. B. Anmeldung abgelaufen) am catch unten vorbei
      if (b.dataset.eigen === 'suchen') {
        const ziel = document.getElementById('mt-server-treffer');
        try { return await this.serverSuchen(ziel); } catch (err) { ziel.innerHTML = ''; throw err; }
      }
      if (b.dataset.eigen === 'uebernehmen') {
        const d = this.serverTreffer?.find(t => String(t.klasse.id) === b.dataset.id);
        if (!d || gruppen.some(x => x.id === d.klasse.id)) return;
        gruppen.push({ id: d.klasse.id, name: d.klasse.name, passwort: d.klasse.passwort,
          kinder: d.schueler.map(k => ({ id: k.id, name: k.benutzername })) });
        this.serverTreffer = this.serverTreffer.filter(t => t !== d);
      }
      if (b.dataset.eigen === 'namen') {
        return this.namenslisteZeigen(g.name, g.passwort, [...g.kinder]
          .sort((x, y) => x.name.localeCompare(y.name, 'de', { sensitivity: 'base' }))
          .map(k => ({ name: k.name, benutzer: k.name })));
      }
      if (b.dataset.eigen === 'qr') {
        return this.qrZeigen(g.name, g.passwort, g.kinder.map(k => ({ name: k.name, benutzer: k.name })));
      }
      if (b.dataset.eigen === 'drucken') {
        return this.grossDrucken(g.passwort, g.kinder.map(k => ({ name: k.name, benutzer: k.name })));
      }
      if (b.dataset.eigen === 'ergebnisse') {
        if (this.gruppe === g) { this.gruppe = null; this.gruppeEl.innerHTML = ''; return; }   // zweiter Klick schließt
        this.gruppeOeffnen(g);
        this.gruppeEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      Classes.persist();
      this.renderEigene();
      if (this.gruppe && !gruppen.includes(this.gruppe)) { this.gruppe = null; this.gruppeEl.innerHTML = ''; }
      else if (this.gruppe === g) this.gruppeOeffnen(g);
    } catch (err) {
      if (err.status === 401) return this.anmeldeFormular(login, nochmal);
      alert(err.status ? err.message : 'Keine Verbindung zum music-trainer-Server.');
    }
  },
};
