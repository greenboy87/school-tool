/* Beamer-Fenster (Tom, 11.12.2026: „wie PowerPoint – das Bild auf dem erweiterten Bildschirm, das School-Tool
   bleibt bei mir am MacBook“).
   In JEDER Vollbild-Ansicht steht oben mittig ein Knopf „Auf den Beamer“ (nur dort, Tom). Er öffnet ein eigenes
   Fenster auf dem anderen Bildschirm, das eine Live-Kopie der Vollbild-Ansicht zeigt (passend skaliert).
   Esc am MacBook beendet das Vollbild und schließt das Beamer-Fenster gleich mit (Tom friert vorher den Beamer
   selbst ein). Die Kopie ist nur ein Bild: Bedient wird am MacBook.
   Nur Chrome/Edge (Window Management API, fragt einmal um Erlaubnis); sonst gibt es keinen Knopf. */
const Bildschirm = {
  details: null,
  fenster: null,
  quelle: null,
  geht: 'getScreenDetails' in window,

  anderer() {
    const d = this.details;
    if (!d) return null;
    return d.screens.filter(s => s !== d.currentScreen).sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  },
  async holen() {
    try {
      this.details = await window.getScreenDetails();
      this.details.addEventListener('screenschange', () => this.knopf());
    } catch { this.details = null; }
    return this.details;
  },
  async vorbereiten() {
    try {
      const p = await navigator.permissions.query({ name: 'window-management' });
      if (p.state === 'granted') await this.holen();
    } catch { /* erst beim ersten Antippen */ }
  },
  offen() { return !!this.fenster && !this.fenster.closed; },

  /* Knopf ins Vollbild-Element setzen (sonst wäre er im Vollbild nicht zu sehen) oder entfernen */
  knopf() {
    const voll = document.fullscreenElement;
    let b = document.getElementById('bs-wechsel');
    if (!voll || (this.details && this.details.screens.length < 2 && !this.offen())) {
      b?.remove(); this.beobachter?.disconnect(); return;
    }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.id = 'bs-wechsel'; b.className = 'bs-wechsel';
      b.addEventListener('click', e => { e.stopPropagation(); this.aufBeamer(); });
    }
    const ort = voll === document.documentElement ? document.body : voll;
    if (b.parentElement !== ort) ort.appendChild(b);
    const zeigt = this.offen() && this.quelle === voll;
    b.innerHTML = `${typeof Icons !== 'undefined' ? Icons.raw('zweiterBildschirm') : ''}<span>${zeigt ? 'Läuft auf dem Beamer · Esc schließt es' : 'Auf den Beamer'}</span>`;
    b.title = zeigt ? 'Esc beendet das Vollbild und schließt das Fenster auf dem Beamer'
      : 'Diese Ansicht in einem eigenen Fenster auf dem Beamer zeigen (Beamer als erweiterter Bildschirm)';
    b.classList.toggle('an', zeigt);
    this.beobachter?.disconnect();
    this.beobachter = new MutationObserver(() => { if (!b.isConnected && document.fullscreenElement) this.knopf(); });
    this.beobachter.observe(ort, { childList: true });
  },

  async aufBeamer() {
    const voll = document.fullscreenElement;
    if (!voll) return;
    if (!this.offen()) {
      if (!this.details && !await this.holen()) {
        alert('Der Browser hat den Zugriff auf die Bildschirme nicht erlaubt. Erlauben lässt er sich in den Website-Einstellungen („Fensterverwaltung“).');
        return;
      }
      const ziel = this.anderer();
      if (!ziel) { alert('Gerade ist nur ein Bildschirm angeschlossen. Den Beamer bitte als erweiterten Bildschirm anschließen (nicht spiegeln).'); return; }
      const f = window.open('', 'schooltool-beamer',
        `popup,left=${ziel.availLeft},top=${ziel.availTop},width=${ziel.availWidth},height=${ziel.availHeight}`);
      if (!f) { alert('Das Beamer-Fenster wurde blockiert. Bitte Pop-ups für das School-Tool erlauben.'); return; }
      this.fenster = f;
      this.fensterBauen(f);
    }
    this.spiegeln(voll);
  },

  fensterBauen(f) {
    const d = f.document;
    d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><title>Beamer · School-Tool</title></head><body></body></html>');
    d.close();
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
      const n = d.createElement('link'); n.rel = 'stylesheet'; n.href = l.href; d.head.appendChild(n);
    }
    for (const s of document.querySelectorAll('style')) d.head.appendChild(d.importNode(s, true));
    const eigen = d.createElement('style');
    eigen.textContent = `html, body { margin: 0; height: 100%; overflow: hidden; }
      body::before { display: none !important; }
      body { background: #000 !important; cursor: none; }
      #bs-spiegel { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
      #bs-spiegel .bs-wechsel { display: none !important; }
      .bs-tipp { position: fixed; left: 50%; bottom: 1.2rem; transform: translateX(-50%); z-index: 9; padding: .5rem 1rem;
        border-radius: 999px; background: rgba(0,0,0,.7); color: #fff; font: 600 1rem system-ui, sans-serif; transition: opacity .6s; }`;
    d.head.appendChild(eigen);
    d.documentElement.className = document.documentElement.className;
    for (const [k, v] of Object.entries(document.documentElement.dataset)) d.documentElement.dataset[k] = v;
    d.body.innerHTML = '<div id="bs-spiegel"></div><div class="bs-tipp">Doppelklick hier = Vollbild auf dem Beamer</div>';
    const tipp = d.querySelector('.bs-tipp');
    setTimeout(() => { tipp.style.opacity = '0'; }, 6000);
    d.addEventListener('dblclick', () => {
      if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen().catch(() => {});
    });
    f.addEventListener('resize', () => this.einpassen());
    d.addEventListener('keydown', e => { if (e.key === 'Escape') this.schliessen(); });
    // Versuch, gleich Vollbild zu werden (klappt nur, wo der Browser es ohne Klick im Fenster erlaubt)
    try { d.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* dann Doppelklick */ }
  },

  /* Live-Kopie der Vollbild-Ansicht; nach Esc bleibt das letzte Bild stehen */
  spiegeln(voll) {
    this.quelle = voll;
    this.spiegelBeob?.disconnect();
    clearInterval(this.takt);
    const neu = () => {
      clearTimeout(this.warte);
      this.warte = setTimeout(() => this.kopieren(), 80);
    };
    this.spiegelBeob = new MutationObserver(neu);
    this.spiegelBeob.observe(voll, { subtree: true, childList: true, attributes: true, characterData: true });
    // Bewegtes (Zeichenflächen, Uhren) alle 0,3 s nachziehen
    this.takt = setInterval(() => { if (this.quelle?.querySelector('canvas')) this.kopieren(); }, 300);
    this.kopieren();
    this.knopf();
  },

  kopieren() {
    const q = this.quelle;
    if (!this.offen()) { this.stoppen(); return; }
    // Vollbild am MacBook beendet: nichts mehr übernehmen – der Beamer behält das letzte Bild
    if (!q || document.fullscreenElement !== q) return;
    const f = this.fenster, d = f.document, ziel = d.getElementById('bs-spiegel');
    if (!ziel) return;
    const wurzel = q === document.documentElement ? document.body : q;
    const kopie = wurzel.cloneNode(true);
    // Zustand, den cloneNode nicht mitnimmt: Eingaben, Haken, Zeichenflächen
    const alt = wurzel.querySelectorAll('input, select, textarea, canvas'), neu = kopie.querySelectorAll('input, select, textarea, canvas');
    alt.forEach((a, i) => {
      const n = neu[i];
      if (!n) return;
      if (a.tagName === 'CANVAS') {
        const img = d.createElement('img');
        try { img.src = a.toDataURL(); } catch { return; }
        img.className = a.className; img.style.cssText = a.style.cssText;
        const r = a.getBoundingClientRect();
        img.style.width = `${r.width}px`; img.style.height = `${r.height}px`;
        n.replaceWith(img);
      } else if (a.type === 'checkbox' || a.type === 'radio') n.checked = a.checked;
      else n.value = a.value;
    });
    kopie.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    if (kopie.tagName === 'BODY') {
      const div = d.createElement('div');
      div.className = wurzel.className;
      div.append(...kopie.childNodes);
      ziel.replaceChildren(div);
    } else {
      kopie.hidden = false;
      ziel.replaceChildren(d.importNode(kopie, true));
    }
    this.breite = window.innerWidth; this.hoehe = window.innerHeight;
    this.einpassen();
  },

  /* Die Kopie hat die Größe des MacBook-Vollbilds und wird auf das Beamer-Fenster skaliert (mittig) */
  einpassen() {
    if (!this.offen() || !this.breite) return;
    const f = this.fenster, s = f.document.getElementById('bs-spiegel');
    if (!s) return;
    const w = this.breite, h = this.hoehe, k = Math.min(f.innerWidth / w, f.innerHeight / h);
    s.style.width = `${w}px`; s.style.height = `${h}px`;
    s.style.transform = `translate(${(f.innerWidth - w * k) / 2}px, ${(f.innerHeight - h * k) / 2}px) scale(${k})`;
  },

  schliessen() {
    this.stoppen();
    try { this.fenster?.close(); } catch { /* schon zu */ }
    this.fenster = null;
  },

  stoppen() {
    this.spiegelBeob?.disconnect();
    clearInterval(this.takt);
    this.quelle = null;
  },
};

if (Bildschirm.geht) {
  Bildschirm.vorbereiten();
  document.addEventListener('fullscreenchange', () => {
    const voll = document.fullscreenElement;
    // Beamer-Fenster offen: jedes neue Vollbild geht gleich dorthin
    if (voll && Bildschirm.offen() && Bildschirm.quelle !== voll) Bildschirm.spiegeln(voll);
    // Esc am MacBook: Beamer-Fenster gleich zu (Tom, 11.12.2026: „brauch es nur kurz, dann Freeze am Beamer –
    // sonst muss ich am Beamer das Fensterende suchen“)
    if (!voll && Bildschirm.offen()) Bildschirm.schliessen();
    Bildschirm.knopf();
  });
}
