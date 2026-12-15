/* iPad-Koffer per Knopf buchen – und die eigenen Buchungen in den Plan holen.

   Das School-Tool selbst kann im Schulmanager weder buchen noch Buchungen lesen –
   dafür fehlt ihm die Anmeldung, und die soll es auch nicht bekommen. Der Plan
   öffnet deshalb die Buchungsseite des Schulmanagers und gibt den Auftrag im
   Fensternamen mit (window.name überlebt das Laden der Seite, anders als ein
   Zusatz in der Adresse, den der Schulmanager wegräumt):
     stbuchen|2026-10-29|3|66897,66898,127145|Mu 5a, H311   – buchen
     stserie|{"k":[…],"s":[…]}                             – mehrere Stunden/zwei Koffer
     stabgleich                                             – Buchungen holen
   Ein Lesezeichen in Chrome („Schulmanager“) führt dann auf der Seite des
   Schulmanagers – mit dessen Anmeldung – den Auftrag aus. Die eigenen Buchungen
   bringt es als Anker zurück ins School-Tool:
     …/school-tool/#plan&ipads=2026-10-19_2026-12-21~2026-10-23.4.66897~…
                        &belegt=2026-11-02_2026-12-21~2026-11-03.2.66893,66897~…
   (Zeitraum, dann je Buchung Tag.Stunde.Koffer; unter „belegt“ ab heute, was
   andere gebucht haben – nur Tag, Stunde und Koffer, keine Namen). Der Code des
   Lesezeichens ist die Funktion unten; er steckt komplett im Lesezeichen und
   lädt nichts nach. */
const IpadBuchen = {
  /* Läuft im Schulmanager, nicht hier – darf deshalb nichts aus dem School-Tool
     benutzen. Alle Angaben stehen in der Funktion selbst. */
  lesezeichenCode: async function () {
    const SCHOOLTOOL = 'https://greenboy87.github.io/school-tool/';
    const KOFFER = {
      66893: 'N101 (20)', 66895: 'N104 (16)', 66894: 'H104 (16)', 100869: 'H202 (16)',
      112899: 'H218 (16)', 66897: 'H300 (20)', 66898: 'H304 (16)', 127145: 'H313 (20)',
    };
    const ALLE = Object.keys(KOFFER).map(Number);
    // Schulstunde → Kennung im Schulmanager (1. Stunde = 26570, fortlaufend)
    const stundeId = n => 26569 + Number(n);
    const tagText = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (!/schulmanager-online\.de$/.test(location.hostname)) {
      alert('Dieses Lesezeichen funktioniert nur auf der Seite des Schulmanagers.');
      return;
    }

    // Jede Anfrage braucht die Fassung der Schulmanager-Seite. Sie steht in einer
    // der geladenen Dateien; welche Kennung stimmt, zeigt eine harmlose Probeanfrage.
    const anfrage = async (version, requests) => {
      const r = await fetch('/api/calls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('jwt') },
        body: JSON.stringify({ bundleVersion: version, requests }),
      });
      const neu = r.headers.get('x-new-bearer-token');
      if (neu) localStorage.setItem('jwt', neu);
      return r.ok ? (await r.json()).results[0] : null;
    };
    const fassung = async () => {
      const t0 = tagText(new Date());
      const probe = [{ moduleName: 'resources', endpointName: 'load-resource-reservations',
        parameters: { resourceIds: ALLE, startDate: t0, endDate: t0 } }];
      let version = sessionStorage.getItem('stbuchen-version');
      if (version && await anfrage(version, probe)) return version;
      const dateien = [...new Set(performance.getEntriesByType('resource').map(e => e.name)
        .filter(n => n.startsWith(location.origin + '/static/') && n.endsWith('.js')))];
      for (const d of dateien) {
        const text = await fetch(d).then(r => r.text()).catch(() => '');
        for (const [, kandidat] of text.matchAll(/="([0-9a-f]{10})"/g)) {
          if (await anfrage(kandidat, probe)) { sessionStorage.setItem('stbuchen-version', kandidat); return kandidat; }
        }
      }
      return null;
    };

    /* Klassenbuch eines Tags: jede Stunde aufrufen, „Unterrichtsinhalte“
       eintragen und die Anwesenheit bestätigen. Bedient wird die Seite des
       Schulmanagers selbst – Speichern, Doppelstunden und Vertretungen regelt
       damit der Schulmanager wie bei Eingabe von Hand. Ein schon ausgefülltes
       Inhaltsfeld bleibt, wie es ist; eingetragene Abwesenheiten auch. */
    /* stklassenwoche|{"w":"2026-11-30","s":[{d,p,q,t,n}]}: dasselbe für eine
       ganze Woche – jede Stunde trägt ihren Tag selbst */
    const kbArt = /^(stklassenbuch|stklassenwoche)\|/.exec(window.name || '');
    if (kbArt) {
      let kb;
      try { kb = JSON.parse(window.name.slice(kbArt[0].length)); } catch (e) { kb = null; }
      window.name = '';                       // derselbe Auftrag nicht zweimal
      if (!kb || !kb.s || !kb.s.length) { alert('Der Auftrag aus dem School-Tool ließ sich nicht lesen.'); return; }
      const woche = kbArt[1] === 'stklassenwoche';
      kb.s.forEach(x => { x.d = x.d || kb.d; });
      /* Ältere Stunden kommen ohne ID (das Abo reicht nur rund zwei Wochen
         zurück), dafür mit Tag und Stunde (h): die ID beim Schulmanager nachschlagen */
      const ohneId = kb.s.filter(x => !x.q && !x.p);
      if (ohneId.length) {
        const version = await fassung();
        let lehrer = null;
        try {
          const r = await fetch('/api/login-status', { method: 'POST', body: '{}',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('jwt') } });
          lehrer = (await r.json()).user.associatedTeachers[0].id;
        } catch (e) { lehrer = null; }
        const tage = ohneId.map(x => x.d).sort();
        const r = version && lehrer ? await anfrage(version, [{ moduleName: 'classbook', endpointName: 'get-actual-lessons',
          parameters: { teacher: { id: lehrer }, start: tage[0], end: tage[tage.length - 1] } }]) : null;
        for (const st of (r && Array.isArray(r.data) && r.data) || []) {
          const a = st.actualLesson;
          if (!a || st.isCancelled) continue;
          const q = a.lessonId ? 'lessonId=' + a.lessonId : a.substitutionId ? 'substitutionId=' + a.substitutionId : '';
          const x = ohneId.find(y => !y.q && y.d === st.date && String(y.h) === String(st.classHour && st.classHour.number));
          if (q && x) x.q = q;
        }
      }
      const datum = (d, art) => new Date(d + 'T12:00').toLocaleDateString('de-DE', { weekday: art, day: 'numeric', month: 'numeric' });
      const tagName = woche ? `Woche ab ${datum(kb.w || kb.s[0].d, 'short')}` : datum(kb.d, 'long');
      if (!confirm(`Klassenbuch ${tagName} – ${kb.s.length} Stunde${kb.s.length === 1 ? '' : 'n'}:\n\n` +
        kb.s.map((x, i) => (woche && (!i || kb.s[i - 1].d !== x.d) ? `${i ? '\n' : ''}${datum(x.d, 'long')}\n` : '') +
          `${x.n}: ${x.t || '(kein Inhalt)'}`).join('\n') +
        '\n\nInhalte eintragen (schon ausgefüllte bleiben) und jeweils die Anwesenheit bestätigen?\n' +
        'Bereits eingetragene Abwesenheiten bleiben bestehen – wer fehlte, vorher von Hand eintragen.')) return;
      const warten = ms => new Promise(r => setTimeout(r, ms));
      const suchen = async (pruefen, sek = 15) => {
        for (let i = 0; i < sek * 4; i++) { const x = pruefen(); if (x) return x; await warten(250); }
        return null;
      };
      const knopf = text => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === text);
      const bericht = [];
      for (const x of kb.s) {
        // Die alte Seite markieren, um die neue zu erkennen – außer sie ist schon die richtige.
        // q: „lessonId=…“, bei Sonderstunden „substitutionId=…“ (ältere Aufträge nur p)
        const oeffnen = async q => {
          const ziel = '#/modules/classbook/enter/my/lesson/' + x.d + '?' + q;
          const alt = document.querySelector('textarea.topic-textarea');
          if (alt && location.hash !== ziel) alt.dataset.stalt = '1';
          location.hash = ziel;
          return suchen(() => { const f = document.querySelector('textarea.topic-textarea'); return f && !f.dataset.stalt ? f : null; });
        };
        const wer = (woche ? datum(x.d, 'short') + ' ' : '') + x.n;
        if (!x.q && !x.p) { bericht.push(`✗ ${wer}: im Schulmanager nicht gefunden – bitte von Hand eintragen`); continue; }
        const q1 = x.q || 'lessonId=' + x.p;
        let feld = await oeffnen(q1);
        // Lädt die Seite nicht, ist es vielleicht die andere Art: geänderte und
        // Sonderstunden führt der Schulmanager als Vertretung (substitutionId)
        if (!feld) feld = await oeffnen(/^lessonId=/.test(q1) ? q1.replace('lessonId=', 'substitutionId=') : q1.replace('substitutionId=', 'lessonId='));
        if (!feld) { bericht.push(`✗ ${wer}: Seite nicht geladen – bitte von Hand eintragen`); continue; }
        await warten(800);
        const teile = [];
        if (feld.disabled) teile.push('Inhalt gesperrt');
        else if (feld.value.trim()) teile.push(feld.value.trim() === x.t ? 'Inhalt stand schon' : 'Inhalt war schon ausgefüllt – nicht geändert');
        else if (x.t) {
          feld.focus();
          feld.value = x.t;
          feld.dispatchEvent(new Event('input', { bubbles: true }));
          feld.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
          feld.blur();
          await warten(2500);               // der Schulmanager speichert verzögert
          teile.push('Inhalt eingetragen');
        } else teile.push('kein Inhalt');
        const ok = await suchen(() => knopf('Bestätigen') || ([...document.querySelectorAll('span')].some(s => s.textContent.trim() === 'bestätigt') ? 'schon' : null), 5);
        if (ok === 'schon') teile.push('Anwesenheit stand schon');
        else if (ok && !ok.disabled) {
          ok.click();
          await suchen(() => !knopf('Bestätigen'), 5);
          teile.push(knopf('Bestätigen') ? 'Anwesenheit NICHT bestätigt' : 'Anwesenheit bestätigt');
        } else teile.push('Anwesenheit noch nicht möglich (Stunde hat nicht begonnen?)');
        bericht.push(`✓ ${wer}: ${teile.join(', ')}`);
      }
      alert(`Klassenbuch ${tagName}:\n\n${bericht.join('\n')}`);
      return;
    }

    const heute = tagText(new Date());
    const belegung = (von, bis) => [{ moduleName: 'resources', endpointName: 'load-resource-reservations',
      parameters: { resourceIds: ALLE, startDate: von, endDate: bis } }];
    const version = await fassung();
    if (!version) { alert('Die Fassung der Schulmanager-Seite ließ sich nicht ermitteln. Bitte die Seite neu laden und es noch einmal versuchen.'); return; }

    /* Eigene Buchungen der letzten zwei und der nächsten zwölf Wochen holen und
       ins School-Tool bringen. „Eigene“: selbst angelegt – oder für dieselbe
       Lehrkraft, falls jemand anders für einen gebucht hat. */
    const abgleichen = async () => {
      const von = tagText(new Date(Date.now() - 14 * 864e5));
      const bis = tagText(new Date(Date.now() + 84 * 864e5));
      const r = await anfrage(version, belegung(von, bis));
      if (!r || !r.data) { alert('Die Buchungen ließen sich nicht laden.'); return; }
      const ich = Number(localStorage.getItem('user'));
      const alle = [];
      for (const [tag, stunden] of Object.entries(r.data)) {
        for (const [std, res] of Object.entries(stunden)) {
          for (const [koffer, b] of Object.entries(res)) alle.push({ tag, std: Number(std) - 26569, koffer, v: b.reservation || {} });
        }
      }
      const lehrer = new Set(alle.filter(x => x.v.lastUpdatedById === ich).map(x => x.v.teacherId));
      const eigene = alle.filter(x => x.v.lastUpdatedById === ich || lehrer.has(x.v.teacherId));
      // Was andere ab heute gebucht haben – daraus zeigt der Plan die freien Koffer
      const fremd = {};
      for (const x of alle) {
        if (x.tag < heute || eigene.includes(x)) continue;
        (fremd[x.tag + '.' + x.std] = fremd[x.tag + '.' + x.std] || []).push(x.koffer);
      }
      location.href = SCHOOLTOOL + '#plan&ipads=' + von + '_' + bis +
        eigene.map(x => `~${x.tag}.${x.std}.${x.koffer}`).join('') +
        '&belegt=' + heute + '_' + bis + Object.entries(fremd).map(([k, ids]) => `~${k}.${ids.join(',')}`).join('');
    };

    /* Mehrere Stunden und/oder zwei Koffer auf einmal („+1 Stunde“, Häkchen im Plan):
       stserie|{"k":[66897,66898],"s":[{"d":"2026-10-29","n":3,"w":"Mu 5a, H311","a":[…]},…]}
       Je Stunde werden die gewählten Koffer gebucht; ist einer dort belegt,
       springt ein freier aus dem Stockwerk (a) ein, sonst irgendein freier.
       Vor dem Buchen zeigt es alles und fragt einmal nach. */
    if ((window.name || '').startsWith('stserie|')) {
      let a;
      try { a = JSON.parse(window.name.slice(8)); } catch (e) { a = null; }
      if (!a || !Array.isArray(a.s) || !a.s.length || !Array.isArray(a.k) || !a.k.length) { alert('Der Auftrag aus dem School-Tool ließ sich nicht lesen.'); return; }
      const name = id => KOFFER[id] || id;
      const wer3 = b => { const t = b && b.reservation && b.reservation.teacher; return t ? `${t.lastname}, ${t.firstname}` : 'belegt'; };
      const wann3 = s => new Date(s.d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + `, ${s.n}. Std.`;
      const plan = [];
      for (const s of a.s) {
        const r0 = await anfrage(version, [{ moduleName: 'resources', endpointName: 'check-resource-reservation-conflicts',
          parameters: { resourceIds: ALLE, startDate: s.d, endDate: s.d, startClassHourId: stundeId(s.n), endClassHourId: stundeId(s.n), repeatUntilDate: null } }]);
        if (!r0) { alert('Die Belegung ließ sich nicht prüfen. Bitte die Seite neu laden und es noch einmal versuchen.'); return; }
        const bes = r0.data || {};
        const nimm = [], notiz = [];
        for (const id of a.k) {
          if (!bes[id]) { nimm.push(id); continue; }
          const ersatz = [...(s.a || []), ...ALLE].find(x => !bes[x] && !nimm.includes(x) && !a.k.includes(x));
          if (ersatz) { nimm.push(ersatz); notiz.push(`${name(ersatz)} statt ${name(id)} (${wer3(bes[id])})`); }
          else notiz.push(`${name(id)} belegt (${wer3(bes[id])}), kein anderer frei`);
        }
        plan.push({ s, nimm, notiz });
      }
      if (!plan.some(p => p.nimm.length)) {
        alert('Alles belegt:\n\n' + plan.map(p => `${wann3(p.s)}: ${p.notiz.join('; ')}`).join('\n'));
        return;
      }
      const zeilen = plan.map(p => `${wann3(p.s)}${p.s.w ? ' (' + p.s.w + ')' : ''}: ${p.nimm.length ? p.nimm.map(name).join(' + ') : '—'}` +
        (p.notiz.length ? `\n    ${p.notiz.join('; ')}` : ''));
      if (!confirm(`iPad-Koffer buchen – ${plan.length} Stunde${plan.length === 1 ? '' : 'n'}:\n\n${zeilen.join('\n')}\n\nSo buchen?`)) return;
      window.name = '';                         // derselbe Auftrag nicht zweimal
      const bericht = [];
      let gebucht = 0;
      for (const p of plan) {
        const ok = [], schief = [];
        for (const id of p.nimm) {
          const r = await anfrage(version, [{ moduleName: 'resources', endpointName: 'create-resource-reservation',
            parameters: { resourceId: id, comment: '', startDate: p.s.d, endDate: p.s.d,
              startClassHourId: stundeId(p.s.n), endClassHourId: stundeId(p.s.n), repeatUntilDate: null } }]);
          if (r && r.status === 200 && r.data && r.data.id) { ok.push(name(id)); gebucht++; }
          else schief.push(name(id) + (r && r.status ? ` (Status ${r.status})` : ''));
        }
        bericht.push(`${schief.length ? '✗' : '✓'} ${wann3(p.s)}: ${ok.length ? ok.join(' + ') : '–'}${schief.length ? ' · nicht geklappt: ' + schief.join(', ') : ''}`);
      }
      alert(`iPad-Buchungen:\n\n${bericht.join('\n')}\n\n${gebucht ? 'Zurück zum School-Tool – die Buchungen stehen dann im Plan.' : 'Bitte direkt im Schulmanager buchen.'}`);
      if (gebucht) await abgleichen();
      return;
    }

    let auftrag = /^stbuchen\|(\d{4}-\d\d-\d\d)\|(\d)\|([\d,]+)\|(.*)$/.exec(window.name || '');
    if (window.name === 'stabgleich') { window.name = ''; await abgleichen(); return; }
    if (!auftrag) {
      if (confirm('Deine iPad-Buchungen ins School-Tool übernehmen?\n\n(Abbrechen: stattdessen einen Koffer buchen)')) { await abgleichen(); return; }
      // Ohne Auftrag aus dem School-Tool: Tag und Koffer aus der Buchungsseite,
      // die Stunde erfragen
      const seite = /book\/\d+\/(-?\d+)\?startDate=(\d{4}-\d\d-\d\d)/.exec(location.hash);
      if (!seite) { alert('Bitte zuerst im Schulmanager die Seite „Ressourcen buchen“ öffnen – oder im School-Tool (Plan) auf „buchen“ klicken.'); return; }
      const [j, m, t] = seite[2].split('-');
      const eingabe = prompt('iPad-Koffer buchen – Tag und Stunde, z. B. „29.10. 3“:', `${+t}.${+m}. `);
      const e = /^\s*(\d{1,2})\.(\d{1,2})\.?\s+([1-9])\s*$/.exec(eingabe || '');
      if (!e) { if (eingabe) alert('Bitte so eingeben: Tag.Monat. Stunde – z. B. 29.10. 3'); return; }
      const ids = seite[1] !== '-1' ? seite[1] : ALLE.join(',');
      auftrag = [null, `${j}-${e[2].padStart(2, '0')}-${e[1].padStart(2, '0')}`, e[3], ids, ''];
    }
    const [, datum, stunde, liste, was] = auftrag;
    const wunsch = liste.split(',').map(Number);
    const tag = new Date(datum + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    const wann = `${tag}, ${stunde}. Stunde${was ? ' (' + was + ')' : ''}`;

    // Welche Koffer sind frei? Belegte meldet der Schulmanager mit Buchung.
    const belegt = async ids => {
      const r = await anfrage(version, [{ moduleName: 'resources', endpointName: 'check-resource-reservation-conflicts',
        parameters: { resourceIds: ids, startDate: datum, endDate: datum,
          startClassHourId: stundeId(stunde), endClassHourId: stundeId(stunde), repeatUntilDate: null } }]);
      return (r && r.data) || {};
    };
    const wer = b => { const t = b && b.reservation && b.reservation.teacher; return t ? `${t.lastname}, ${t.firstname}` : 'belegt'; };
    let besetzt = await belegt(wunsch);
    let frei = wunsch.filter(id => !besetzt[id]);
    // Der gewählte Koffer ist belegt: das sagen, statt still einen anderen zu nehmen
    // (nicht, wenn ohnehin jeder Koffer recht war)
    const statt = frei.length && besetzt[wunsch[0]] && wunsch.length < ALLE.length
      ? `${KOFFER[wunsch[0]] || wunsch[0]} ist belegt (${wer(besetzt[wunsch[0]])}).\n\nStattdessen ` : '';
    if (!frei.length) {
      const liste1 = wunsch.map(id => `  ${KOFFER[id] || id}: ${wer(besetzt[id])}`).join('\n');
      if (!confirm(`${wann}\n\nAlle passenden Koffer sind belegt:\n${liste1}\n\nEinen Koffer aus einem anderen Stockwerk nehmen?`)) return;
      const andere = ALLE.filter(id => !wunsch.includes(id));
      besetzt = await belegt(andere);
      frei = andere.filter(id => !besetzt[id]);
      if (!frei.length) { alert(`${wann}\n\nAlle iPad-Koffer sind belegt.`); return; }
    }
    const id = frei[0];
    if (!confirm(`${statt}iPad-Koffer ${KOFFER[id] || id} buchen?\n\n${wann}`)) return;
    const r = await anfrage(version, [{ moduleName: 'resources', endpointName: 'create-resource-reservation',
      parameters: { resourceId: id, comment: '', startDate: datum, endDate: datum,
        startClassHourId: stundeId(stunde), endClassHourId: stundeId(stunde), repeatUntilDate: null } }]);
    if (r && r.status === 200 && r.data && r.data.id) {
      window.name = '';                       // derselbe Auftrag nicht zweimal
      alert(`Gebucht: iPad-Koffer ${KOFFER[id] || id}\n${wann}\n\nZurück zum School-Tool – die Buchung steht dann im Plan.`);
      await abgleichen();
    } else {
      alert('Die Buchung hat nicht geklappt' + (r && r.status ? ` (Status ${r.status})` : '') +
        '. Bitte direkt im Schulmanager buchen.');
    }
  },

  /* Das Lesezeichen selbst: der Code oben als javascript:-Adresse */
  adresse() {
    return 'javascript:' + encodeURIComponent('(' + this.lesezeichenCode.toString() + ')()');
  },

  /* ---------- Im School-Tool: Buchungen aus dem Anker übernehmen ----------
     Die Buchungen liegen in Classes.data.planIpads unter der Stunde
     („2026-10-23 10:45“ → [Koffer-Nummern]) und reisen im Sync mit. Im
     abgeglichenen Zeitraum ersetzt der neue Stand den alten, damit stornierte
     Buchungen verschwinden. */
  ankerLesen() {
    const m = /(?:^|[#&])ipads=([^&]*)/.exec(location.hash);
    if (!m || !Classes.data) return 0;
    const fremd = /(?:^|[#&])belegt=([^&]*)/.exec(location.hash);
    const teile = decodeURIComponent(m[1]).split('~');
    const zeitraum = /^(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)$/.exec(teile.shift() || '');
    // Anker gleich wieder entfernen, der Reiter bleibt
    const rest = location.hash.replace(/^#/, '').split('&').filter(t => t && !/^(ipads|belegt)=/.test(t)).join('&');
    history.replaceState(null, '', location.pathname + location.search + (rest ? '#' + rest : ''));
    if (!zeitraum) return 0;
    // Ein älteres Lesezeichen bringt keine Belegung mit – dann bleibt die letzte
    if (fremd) this.belegungMerken(decodeURIComponent(fremd[1]));
    const [, von, bis] = zeitraum;
    const zeit = Object.fromEntries(Object.entries(Stundenplan.STUNDEN).map(([z, n]) => [parseInt(n, 10), z]));
    const ipads = Classes.data.planIpads || (Classes.data.planIpads = {});
    for (const key of Object.keys(ipads)) {
      const tag = key.split(' ')[0];
      if (tag >= von && tag <= bis) delete ipads[key];
    }
    let n = 0;
    for (const t of teile) {
      const b = /^(\d{4}-\d\d-\d\d)\.(\d)\.(\d+)$/.exec(t);
      if (!b || !zeit[b[2]] || !Stundenplan.KOFFER.some(k => k.id === Number(b[3]))) continue;
      const key = b[1] + ' ' + zeit[b[2]];
      (ipads[key] = ipads[key] || []).includes(Number(b[3])) || ipads[key].push(Number(b[3]));
      n++;
    }
    Classes.data.planIpadsStand = Date.now();
    Classes.persist();
    return n;
  },

  /* Was andere gebucht haben, aus dem Abgleich. Bleibt nur auf diesem Gerät und
     geht nicht in den Sync: eine Momentaufnahme des Schulmanagers, die ohnehin
     veraltet – vor dem Buchen prüft das Lesezeichen noch einmal.
     { stand, von, bis, b: { '2026-11-03.2': [66893, 66897] } } */
  BELEGT_KEY: 'plan-ipads-belegt',

  belegungMerken(text) {
    const teile = text.split('~');
    const z = /^(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)$/.exec(teile.shift() || '');
    if (!z) return;
    const b = {};
    for (const t of teile) {
      const e = /^(\d{4}-\d\d-\d\d)\.(\d)\.([\d,]+)$/.exec(t);
      if (e) b[e[1] + '.' + e[2]] = e[3].split(',').map(Number);
    }
    try { localStorage.setItem(this.BELEGT_KEY, JSON.stringify({ stand: Date.now(), von: z[1], bis: z[2], b })); }
    catch (e) { /* Speicher voll – dann eben ohne Belegung */ }
  },

  /* Belegte Koffer zu Tag und Stunde – null, wenn der letzte Abgleich den Tag nicht abdeckt */
  belegung(tag, nr) {
    let x = null;
    try { x = JSON.parse(localStorage.getItem(this.BELEGT_KEY)); } catch (e) { /* unlesbar */ }
    if (!x || !x.b || tag < x.von || tag > x.bis) return null;
    return { ids: x.b[tag + '.' + nr] || [], stand: x.stand };
  },
};

/* ---------- Nur EIN School-Tool-Tab (Tom, 15.12.2026) ----------
   Das Lesezeichen springt im Schulmanager-Tab zurück ins School-Tool – dann waren
   zwei School-Tool-Tabs offen und kamen sich beim Speichern und im Sync in die
   Quere. Jetzt fragt ein Tab, der mit Buchungen im Anker (#…ipads=…) startet,
   zuerst über einen BroadcastChannel, ob schon ein entsperrter School-Tool-Tab
   offen ist. Wenn ja: Anker dorthin übergeben, selbst nichts laden und speichern,
   und sich schließen (geht das nicht, steht da ein Hinweis). Antwortet keiner
   binnen 0,6 s, läuft alles wie bisher in diesem Tab. */
(() => {
  if (typeof BroadcastChannel === 'undefined') return;
  const kanal = new BroadcastChannel('school-tool-tabs');
  const ich = Math.random().toString(36).slice(2);
  const mitAnker = /(?:^|[#&])ipads=/.test(location.hash);
  const entsperrt = () => !document.documentElement.classList.contains('locked');
  IpadBuchen.uebergibt = mitAnker;          // Stundenplan wartet mit dem Anker, bis klar ist, wer ihn nimmt
  kanal.onmessage = e => {
    const m = e.data || {};
    if (!m || m.von === ich) return;
    if (m.art === 'da?' && !IpadBuchen.uebergibt && entsperrt()) kanal.postMessage({ art: 'da', von: ich, an: m.von });
    if (m.art === 'ipads' && m.an === ich && typeof m.hash === 'string') {
      location.hash = m.hash;              // hashchange → Stundenplan übernimmt die Buchungen
      kanal.postMessage({ art: 'genommen', von: ich, an: m.von });
    }
  };
  if (!mitAnker) return;
  let ziel = null;
  const warten = new Promise(r => {
    const alt = kanal.onmessage;
    kanal.onmessage = e => {
      const m = e.data || {};
      if (m.art === 'da' && m.an === ich && !ziel) { ziel = m.von; r(); }
      if (m.art === 'genommen' && m.an === ich) fertig();
      alt(e);
    };
    setTimeout(r, 600);
  });
  // Leere Hinweisseite ohne School-Tool-Code: dieser Tab kann dann nichts mehr speichern oder synchronisieren
  const fertig = () => { location.replace('uebergeben.html'); };
  kanal.postMessage({ art: 'da?', von: ich });
  warten.then(() => {
    if (ziel) {
      // Eigenen Anker nicht mehr anfassen – der andere Tab übernimmt ihn
      kanal.postMessage({ art: 'ipads', von: ich, an: ziel, hash: location.hash });
      setTimeout(() => { if (IpadBuchen.uebergibt) fertig(); }, 1500);
      return;
    }
    IpadBuchen.uebergibt = false;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
})();
