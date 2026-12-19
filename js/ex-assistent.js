/* Ex-Assistent: führt Schritt für Schritt durch „Ex schreiben“ – Klasse, Ex,
   Zeit, Anwesenheit – und zeigt am Ende alles in einer Übersicht. Er hat keine
   eigene Logik zum Starten: Er füllt die Felder von „Ex starten“ (ExSitzung)
   und drückt am Ende dort „Warteraum öffnen“. So gelten alle Prüfungen von
   dort weiter (Nummer schon vergeben, noch offene Sitzung, niemand anwesend). */
const ExAssistent = {
  SCHRITTE: ['Klasse', 'Ex', 'Zeit', 'Anwesenheit', 'Übersicht'],
  schritt: 0,
  gesehen: 0,

  init() {
    const knopf = document.getElementById('btn-ex-assistent');
    if (!knopf) return;
    knopf.addEventListener('click', () => this.oeffnen());
    // Aus der Klassenansicht: in den Reiter Exen springen, die Klasse ist schon gewählt
    const ausKlasse = (reiter) => {
      const id = Classes.currentClassId;
      document.querySelector('.tab-btn[data-tab="exen"]').click();
      if (reiter === 'schreiben' && ExReiter.lehrer) this.oeffnen(id);
      else ExReiter.zeigen(reiter, id);
    };
    document.getElementById('btn-klasse-ex-schreiben')?.addEventListener('click', () => ausKlasse('schreiben'));
    document.getElementById('btn-klasse-ex-korrigieren')?.addEventListener('click', () => ausKlasse('korrigieren'));
    document.getElementById('btn-klasse-ex-bibliothek')?.addEventListener('click', () => ausKlasse('bibliothek'));
    const dlg = document.getElementById('ex-assistent');
    dlg.addEventListener('click', e => {
      if (e.target === dlg) { dlg.close(); return; }          // Klick auf den Hintergrund
      const b = e.target.closest('[data-as]');
      if (b && !b.disabled) this.aktion(b.dataset.as, b.dataset.wert);
    });
    dlg.addEventListener('input', e => this.eingabe(e.target));
    dlg.addEventListener('change', e => this.eingabe(e.target));
    document.addEventListener('ex-anmeldung', e => { knopf.hidden = !e.detail.lehrer; });
  },

  el(id) { return document.getElementById(id); },
  esc(s) { return Band.esc(s == null ? '' : String(s)); },

  /* klasseId: aus der Klassenansicht – dann ist die Klasse schon gewählt, es geht bei der Ex los */
  oeffnen(klasseId) {
    if (!ExReiter.lehrer) return;
    // Der Assistent startet immer eine neue Ex, kein Nachschreiben
    if (ExSitzung.nach) ExSitzung.nachschreibenAbbrechen();
    ExReiter.zeigen('schreiben', klasseId);
    const gesetzt = klasseId && [...this.el('ex-start-klasse').options].some(o => o.value === klasseId);
    if (gesetzt && this.klasseId() !== klasseId) this.setzen('ex-start-klasse', klasseId);
    this.schritt = gesetzt ? 1 : 0;
    this.gesehen = this.schritt;
    this.zeichnen();
    const dlg = this.el('ex-assistent');
    if (!dlg.open) dlg.showModal();
  },

  /* ---------- Felder von „Ex starten“ lesen und setzen ---------- */
  setzen(id, wert, ereignis) {
    const f = this.el(id);
    if (f.type === 'checkbox') f.checked = wert; else f.value = wert;
    f.dispatchEvent(new Event(ereignis || 'change'));
  },
  klasseId() { return this.el('ex-start-klasse').value; },
  exId() { return this.el('ex-start-ex').value; },
  anwesend() {
    return [...document.querySelectorAll('#ex-anwesend input')].map(b => ({
      box: b, nr: b.dataset.nr, name: b.closest('li').querySelector('.name').textContent, da: b.checked,
    }));
  },
  nummerVergeben() {
    const cls = ExSitzung.klasse(), exId = this.exId();
    if (!cls || !exId || typeof ExAuswertung === 'undefined') return false;
    const key = ExAuswertung.schluesselVon({ exId, klasseId: cls.id, exNummer: ExSitzung.exNummer() });
    return ExAuswertung.gruppen().some(g => g.key === key);
  },

  /* Ist der Schritt fertig, so dass „Weiter“ geht? */
  fertig(n) {
    if (n === 0) return !!ExSitzung.klasse();
    if (n === 1) return !!Exen.index[this.exId()];
    if (n === 3) return this.anwesend().some(a => a.da);
    return true;
  },

  /* ---------- Aktionen ---------- */
  aktion(was, wert) {
    switch (was) {
      case 'klasse':
        ExReiter.klasseSetzen(wert);
        if (this.klasseId() !== wert) this.setzen('ex-start-klasse', wert);
        this.weiter(); return;
      case 'ex':
        ExReiter.exWaehlen(wert);
        break;
      case 'nr-weg': {
        const cls = ExSitzung.klasse();
        if (cls) this.setzen('ex-start-nummer', ExAuswertung.naechsteNummer(cls.id, this.exId()), 'input');
        break;
      }
      case 'schueler': {
        const a = this.anwesend().find(x => x.nr === wert);
        if (a && !a.box.disabled) { a.box.checked = !a.box.checked; a.box.dispatchEvent(new Event('change', { bubbles: true })); }
        break;
      }
      case 'alle-da':
        this.anwesend().forEach(a => { a.box.checked = true; });
        this.el('ex-anwesend').dispatchEvent(new Event('change'));
        break;
      case 'zu': this.el('ex-assistent').close(); return;
      case 'zurueck': this.schritt = Math.max(0, this.schritt - 1); break;
      case 'weiter': this.weiter(); return;
      case 'gehe': this.schritt = Number(wert); break;
      case 'bibliothek': this.el('ex-assistent').close(); ExReiter.zeigen('bibliothek'); return;
      case 'start': this.starten(); return;
    }
    this.zeichnen();
  },

  weiter() {
    if (!this.fertig(this.schritt)) return;
    this.schritt = Math.min(this.SCHRITTE.length - 1, this.schritt + 1);
    this.gesehen = Math.max(this.gesehen, this.schritt);
    this.zeichnen();
  },

  eingabe(f) {
    const ziel = f.dataset && f.dataset.feld;
    if (!ziel) return;
    if (f.type === 'checkbox') this.setzen(ziel, f.checked);
    else this.setzen(ziel, f.value, 'input');
    // Nur Hinweise neu zeichnen, damit das Feld beim Tippen den Fokus behält
    if (f.type === 'checkbox' || ziel === 'ex-test-anzahl') this.zeichnen();
    else this.hinweiseAuffrischen();
  },

  async starten() {
    this.el('ex-assistent').close();
    await ExSitzung.warteraumOeffnen();
    const s = this.el('ex-sitzung');
    if (s && !s.hidden) s.scrollIntoView({ behavior: 'smooth' });
  },

  /* ---------- Zeichnen ---------- */
  zeichnen() {
    const n = this.schritt;
    const leiste = this.SCHRITTE.map((name, i) =>
      `<button type="button" class="exa-punkt${i === n ? ' aktiv' : ''}${i < n || i <= this.gesehen ? ' erreicht' : ''}" data-as="gehe" data-wert="${i}"
        ${i > this.gesehen ? 'disabled' : ''}><span class="exa-nr">${i + 1}</span> ${name}</button>`).join('');
    const inhalt = [this.klasseSeite, this.exSeite, this.zeitSeite, this.anwesendSeite, this.uebersichtSeite][n].call(this);
    const letzter = n === this.SCHRITTE.length - 1;
    this.el('ex-assistent-inhalt').innerHTML = `
      <div class="exa-kopf">
        <h2>Ex-Assistent</h2>
        <button type="button" class="small exa-zu" data-as="zu" title="Schließen">✕</button>
      </div>
      <nav class="exa-schritte">${leiste}</nav>
      <div class="exa-seite">${inhalt}</div>
      <div class="exa-fuss">
        ${n ? '<button type="button" data-as="zurueck">← Zurück</button>' : '<span></span>'}
        ${letzter
          ? '<button type="button" class="primary" data-as="start" data-icon="play">Warteraum öffnen</button>'
          : `<button type="button" class="primary" data-as="weiter" ${this.fertig(n) ? '' : 'disabled'}>Weiter →</button>`}
      </div>`;
    Icons.hydrate(this.el('ex-assistent-inhalt'));
    this.hinweiseAuffrischen();
  },

  hinweiseAuffrischen() {
    const nr = this.el('exa-nr-hinweis');
    if (nr) {
      const vergeben = this.nummerVergeben();
      nr.hidden = !vergeben;
      nr.innerHTML = vergeben ? `Diese Nummer gibt es in der Klasse schon. <button type="button" class="small" data-as="nr-weg">Nächste freie nehmen</button>` : '';
    }
    const kopf = this.el('exa-kopfzeile');
    if (kopf) kopf.textContent = this.el('ex-start-vorschau').textContent;
    const w = this.el('ex-assistent-inhalt').querySelector('[data-as="weiter"]');
    if (w) w.disabled = !this.fertig(this.schritt);
  },

  klasseSeite() {
    const ak = this.klasseId();
    const knoepfe = [...this.el('ex-start-klasse').options].map(o => {
      const test = o.value === ExSitzung.TESTRAUM;
      return `<button type="button" class="exa-wahl${o.value === ak ? ' gewaehlt' : ''}${test ? ' exa-test' : ''}" data-as="klasse" data-wert="${this.esc(o.value)}">
        ${test ? '🧪 ' : ''}${this.esc(o.textContent)}</button>`;
    }).join('');
    return `<h3>Welche Klasse schreibt?</h3>
      <div class="exa-raster">${knoepfe}</div>`;
  },

  exSeite() {
    const ids = [...this.el('ex-start-ex').options].map(o => o.value).filter(id => Exen.index[id]);
    if (!ids.length) {
      return `<h3>Welche Ex?</h3><p class="hint">Es ist noch keine Ex in der Bibliothek.</p>
        <button type="button" data-as="bibliothek" data-icon="upload">Zur Bibliothek</button>`;
    }
    const ak = this.exId();
    const liste = ids.map(id => {
      const x = Exen.index[id];
      const datum = x.importiert ? new Date(x.importiert).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '';
      return `<button type="button" class="exa-ex${id === ak ? ' gewaehlt' : ''}" data-as="ex" data-wert="${this.esc(id)}">
        <span class="exa-ex-titel">${this.esc(x.titel)}</span>
        <span class="hint">${this.esc([x.art, x.punkteGesamt ? x.punkteGesamt + ' Punkte' : '', datum ? 'geladen ' + datum : ''].filter(Boolean).join(' · '))}</span>
      </button>`;
    }).join('');
    return `<h3>Welche Ex?</h3>
      <div class="exa-ex-liste">${liste}</div>
      <label class="exa-feld">Nummer der Ex
        <input type="number" min="1" max="9" data-feld="ex-start-nummer" value="${this.esc(this.el('ex-start-nummer').value)}"></label>
      <p class="exa-warnung" id="exa-nr-hinweis" hidden></p>`;
  },

  zeitSeite() {
    const ohne = this.el('ex-start-ohnelimit').checked;
    return `<h3>Wie viel Zeit?</h3>
      <label class="exa-feld">Dauer in Minuten
        <input type="number" min="1" max="240" data-feld="ex-start-dauer" value="${this.esc(this.el('ex-start-dauer').value)}" ${ohne ? 'disabled' : ''}></label>
      <label class="exa-haken"><input type="checkbox" data-feld="ex-start-timer" ${this.el('ex-start-timer').checked ? 'checked' : ''} ${ohne ? 'disabled' : ''}> Restzeit auf den iPads anzeigen</label>
      <label class="exa-haken"><input type="checkbox" data-feld="ex-start-ohnelimit" ${ohne ? 'checked' : ''}> Ohne Zeitlimit – keine automatische Abgabe, du beendest selbst</label>`;
  },

  anwesendSeite() {
    const cls = ExSitzung.klasse();
    const liste = this.anwesend();
    const da = liste.filter(a => a.da).length;
    const test = cls && cls.test
      ? `<label class="exa-feld">Anzahl Schüler im Testraum
          <input type="number" min="1" max="60" data-feld="ex-test-anzahl" value="${this.esc(this.el('ex-test-anzahl').value)}"></label>` : '';
    const namen = liste.map(a => `<button type="button" class="exa-schueler${a.da ? '' : ' fehlt'}" data-as="schueler" data-wert="${this.esc(a.nr)}">
        <span class="nr">${this.esc(a.nr)}</span> <span class="name">${this.esc(a.name)}</span>
        <span class="exa-status">${a.da ? 'da' : 'fehlt'}</span></button>`).join('');
    return `<h3>Wer ist da? <span class="hint">${da} von ${liste.length} da</span></h3>
      ${test}
      <p class="hint">Fehlende antippen – ihre Nummer erscheint auf den iPads nicht. Nochmal antippen holt sie zurück.</p>
      ${liste.some(a => !a.da) ? '<button type="button" class="small" data-as="alle-da">Alle da</button>' : ''}
      <div class="exa-schueler-liste">${namen}</div>`;
  },

  uebersichtSeite() {
    const cls = ExSitzung.klasse();
    const x = Exen.index[this.exId()] || {};
    const liste = this.anwesend();
    const fehlen = liste.filter(a => !a.da);
    const zeit = ExSitzung.zeitOptionen();
    const zeile = (schritt, titel, wert) => `<tr><th>${titel}</th><td>${wert}</td>
      <td><button type="button" class="small" data-as="gehe" data-wert="${schritt}">ändern</button></td></tr>`;
    return `<h3>Alles bereit?</h3>
      <table class="exa-uebersicht">
        ${zeile(0, 'Klasse', this.esc(cls ? cls.name : '–'))}
        ${zeile(1, 'Ex', `<strong>${this.esc(x.titel || '–')}</strong>${x.punkteGesamt ? ` · ${x.punkteGesamt} Punkte` : ''}`)}
        ${zeile(1, 'Nummer', `${ExSitzung.exNummer()}. ${this.esc(x.art || 'Ex')}${this.nummerVergeben() ? ' <span class="exa-warnung-text">· gibt es schon</span>' : ''}`)}
        ${zeile(2, 'Zeit', zeit.ohneLimit ? 'ohne Zeitlimit' : `${ExSitzung.dauer()} Minuten${zeit.anzeigen ? ', Restzeit auf den iPads sichtbar' : ', Restzeit verborgen'}`)}
        ${zeile(3, 'Anwesend', `${liste.length - fehlen.length} von ${liste.length}`)}
        ${zeile(3, 'Es fehlen', fehlen.length ? fehlen.map(a => `${this.esc(a.nr)} ${this.esc(a.name)}`).join(', ') : 'niemand')}
      </table>
      <p class="hint" id="exa-kopfzeile"></p>
      <p class="hint">„Warteraum öffnen“ zeigt den QR-Code und den Code für die iPads. Die Ex selbst startest du danach im Warteraum.</p>`;
  },
};

document.addEventListener('DOMContentLoaded', () => ExAssistent.init());
