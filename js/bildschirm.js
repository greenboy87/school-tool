/* Vollbild auf dem zweiten Bildschirm (Tom, 11.12.2026: „wie Präsentation bei PowerPoint – sonst muss ich das
   Fenster verschieben oder den Bildschirm spiegeln statt erweitern“).
   Ist der Schalter an, gehen ALLE Vollbild-Ansichten (Beamer, Ampel, Stundenplan, Sitzplan …) auf den anderen
   Bildschirm: requestFullscreen bekommt den Bildschirm mit, der nicht der aktuelle ist. Beim Beenden (Esc) kehrt
   das Fenster zurück. Geht nur in Chrome/Edge (Window Management API, fragt einmal um Erlaubnis); sonst ist der
   Knopf ausgeblendet und alles bleibt wie bisher. */
const Bildschirm = {
  KEY: 'schooltool-zweiter-bildschirm',
  details: null,
  geht: 'getScreenDetails' in window && !!Element.prototype.requestFullscreen,
  an() { try { return localStorage.getItem(this.KEY) === 'an'; } catch { return false; } },

  /* Der andere Bildschirm (bei mehreren: der größte, der nicht der aktuelle ist) */
  anderer() {
    const d = this.details;
    if (!d) return null;
    const andere = d.screens.filter(s => s !== d.currentScreen);
    return andere.sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  },

  async holen() {
    try { this.details = await window.getScreenDetails(); } catch { this.details = null; }
    return this.details;
  },

  // Schon erlaubt: gleich holen, damit der Vollbild-Klick nicht warten muss (sonst verfällt der Klick)
  async vorbereiten() {
    if (!this.geht) return;
    try {
      const p = await navigator.permissions.query({ name: 'window-management' });
      if (p.state === 'granted') await this.holen();
    } catch { /* ältere Chrome-Fassung: erst beim Einschalten */ }
  },

  knopfZeigen() {
    const b = document.getElementById('btn-zweiter-bildschirm');
    if (!b) return;
    b.hidden = !this.geht;
    const an = this.an();
    b.classList.toggle('aktiv', an);
    b.setAttribute('aria-pressed', String(an));
    const zahl = this.details?.screens.length;
    b.title = an
      ? `Vollbilder gehen auf den zweiten Bildschirm (an)${zahl === 1 ? ' – gerade ist nur ein Bildschirm angeschlossen' : ''}`
      : 'Vollbilder auf dem zweiten Bildschirm zeigen (Beamer als erweiterter Bildschirm, wie Präsentieren in PowerPoint) – aus';
  },

  async umschalten() {
    if (this.an()) { localStorage.setItem(this.KEY, 'aus'); this.knopfZeigen(); return; }
    if (!await this.holen()) {
      alert('Der Browser hat den Zugriff auf die Bildschirme nicht erlaubt. Erlauben lässt er sich in den Website-Einstellungen („Fensterverwaltung“).');
      return;
    }
    localStorage.setItem(this.KEY, 'an');
    this.knopfZeigen();
    if (this.details.screens.length < 2) alert('Gerade ist nur ein Bildschirm angeschlossen. Sobald der Beamer als erweiterter Bildschirm dran ist, gehen Vollbilder dorthin.');
  },
};

if (Bildschirm.geht) {
  const original = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = function (optionen) {
    const ziel = Bildschirm.an() && Bildschirm.anderer();
    return original.call(this, ziel ? { ...(optionen || {}), screen: ziel } : optionen);
  };
  // Manche Stellen rufen webkitRequestFullscreen zuerst auf – in Chrome auf dieselbe Funktion lenken
  if (Element.prototype.webkitRequestFullscreen) Element.prototype.webkitRequestFullscreen = Element.prototype.requestFullscreen;
  Bildschirm.vorbereiten().then(() => Bildschirm.knopfZeigen());
}
document.addEventListener('DOMContentLoaded', () => {
  Bildschirm.knopfZeigen();
  document.getElementById('btn-zweiter-bildschirm')?.addEventListener('click', () => Bildschirm.umschalten());
});
