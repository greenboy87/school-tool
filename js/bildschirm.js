/* Vollbild auf dem zweiten Bildschirm (Tom, 11.12.2026: „wie Präsentation bei PowerPoint – sonst muss ich das
   Fenster verschieben oder den Bildschirm spiegeln statt erweitern“).
   In JEDER Vollbild-Ansicht erscheint oben mittig ein Knopf (nur dort, Tom): Er schiebt das Vollbild auf den anderen
   Bildschirm und wieder zurück. Gemerkt wird, wo es zuletzt war – das nächste Vollbild öffnet gleich dort
   (requestFullscreen bekommt den Bildschirm mit). Esc beendet wie immer, das Fenster kehrt zurück.
   Nur Chrome/Edge (Window Management API, fragt einmal um Erlaubnis); sonst gibt es keinen Knopf. */
const Bildschirm = {
  KEY: 'schooltool-zweiter-bildschirm',
  details: null,
  geht: 'getScreenDetails' in window && !!Element.prototype.requestFullscreen,
  an() { try { return localStorage.getItem(this.KEY) === 'an'; } catch { return false; } },
  merken(an) { try { localStorage.setItem(this.KEY, an ? 'an' : 'aus'); } catch { /* egal */ } },

  /* Ein anderer Bildschirm als der aktuelle (bei mehreren: der größte) */
  anderer() {
    const d = this.details;
    if (!d) return null;
    return d.screens.filter(s => s !== d.currentScreen).sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  },
  // Der „Heimat“-Bildschirm: eingebauter Laptop-Bildschirm, sonst der Hauptbildschirm
  heimat() {
    const d = this.details;
    return d && (d.screens.find(s => s.isInternal) || d.screens.find(s => s.isPrimary) || d.screens[0]);
  },

  async holen() {
    try {
      this.details = await window.getScreenDetails();
      this.details.addEventListener('screenschange', () => this.knopf());
      this.details.addEventListener('currentscreenchange', () => this.knopf());
    } catch { this.details = null; }
    return this.details;
  },

  // Schon erlaubt: gleich holen, damit ein Vollbild-Klick nicht warten muss (sonst verfällt der Klick)
  async vorbereiten() {
    try {
      const p = await navigator.permissions.query({ name: 'window-management' });
      if (p.state === 'granted') await this.holen();
    } catch { /* ältere Chrome-Fassung: erst beim ersten Antippen des Knopfs */ }
  },

  /* Knopf ins Vollbild-Element setzen (sonst wäre er im Vollbild nicht zu sehen) oder entfernen */
  knopf() {
    const voll = document.fullscreenElement;
    let b = document.getElementById('bs-wechsel');
    const zahl = this.details?.screens.length;
    if (!voll || (this.details && zahl < 2)) { b?.remove(); this.beobachter?.disconnect(); return; }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.id = 'bs-wechsel'; b.className = 'bs-wechsel';
      b.addEventListener('click', e => { e.stopPropagation(); this.wechseln(); });
    }
    const ort = voll === document.documentElement ? document.body : voll;
    if (b.parentElement !== ort) ort.appendChild(b);
    const daheim = !this.details || this.details.currentScreen === this.heimat();
    b.innerHTML = `${typeof Icons !== 'undefined' ? Icons.raw('zweiterBildschirm') : ''}<span>${daheim ? 'Auf den Beamer' : 'Zurück auf diesen Bildschirm'}</span>`;
    b.title = daheim ? 'Vollbild auf dem anderen Bildschirm zeigen (Beamer als erweiterter Bildschirm)' : 'Vollbild wieder auf dem Laptop zeigen';
    // Ansichten, die ihren Inhalt neu schreiben (innerHTML), würden den Knopf löschen: wieder einhängen
    this.beobachter?.disconnect();
    this.beobachter = new MutationObserver(() => { if (!b.isConnected && document.fullscreenElement) this.knopf(); });
    this.beobachter.observe(ort, { childList: true });
  },

  async wechseln() {
    const voll = document.fullscreenElement;
    if (!voll) return;
    if (!this.details && !await this.holen()) {
      alert('Der Browser hat den Zugriff auf die Bildschirme nicht erlaubt. Erlauben lässt er sich in den Website-Einstellungen („Fensterverwaltung“).');
      return;
    }
    const ziel = this.anderer();
    if (!ziel) { alert('Gerade ist nur ein Bildschirm angeschlossen. Den Beamer bitte als erweiterten Bildschirm anschließen (nicht spiegeln).'); return; }
    this.merken(ziel !== this.heimat());
    try { await this.original.call(voll, { screen: ziel }); }
    catch (err) { alert('Wechsel nicht möglich: ' + err.message + ' – bitte noch einmal tippen.'); }
    this.knopf();
  },
};

if (Bildschirm.geht) {
  Bildschirm.original = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = function (optionen) {
    const ziel = Bildschirm.an() && Bildschirm.heimat() && Bildschirm.details.screens.find(s => s !== Bildschirm.heimat());
    return Bildschirm.original.call(this, ziel && !optionen?.screen ? { ...(optionen || {}), screen: ziel } : optionen);
  };
  // Manche Stellen rufen webkitRequestFullscreen auf – in Chrome auf dieselbe Funktion lenken
  if (Element.prototype.webkitRequestFullscreen) Element.prototype.webkitRequestFullscreen = Element.prototype.requestFullscreen;
  Bildschirm.vorbereiten();
  document.addEventListener('fullscreenchange', () => Bildschirm.knopf());
}
