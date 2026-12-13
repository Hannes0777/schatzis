/* Schatzi's Backnang: Menü, Tabs, "jetzt geöffnet", Karte laden, Reservierungsformular. Kein Framework. */
(function () {
  'use strict';

  /* Mobile Navigation */
  var burger = document.querySelector('.burger'), nav = document.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
    });
  }

  /* Tabs: Auszug auf der Startseite (Buttons) */
  var auszug = document.getElementById('auszug');
  if (auszug) {
    var tabs = auszug.querySelectorAll('[role="tab"]'), panels = auszug.querySelectorAll('[role="tabpanel"]');
    var showAuszug = function (i) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
    };
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { showAuszug(i); }); });
    if (tabs.length) showAuszug(0);
  }

  /* Tabs: Bereiche auf der Speisekarten-Seite (Links mit Hash, ohne JS stehen alle Bereiche untereinander) */
  var bereiche = document.getElementById('bereiche');
  if (bereiche) {
    var links = bereiche.querySelectorAll('[data-tab]');
    var panelsB = document.querySelectorAll('.panel[data-bereich]');
    var showBereich = function (id) {
      var found = false;
      panelsB.forEach(function (p) { var on = p.id === id; p.hidden = !on; if (on) found = true; });
      links.forEach(function (l) { l.setAttribute('aria-selected', l.getAttribute('data-tab') === id ? 'true' : 'false'); });
      return found;
    };
    var fromHash = function () {
      var h = decodeURIComponent(location.hash.slice(1));
      if (!h) return showBereich(panelsB[0] && panelsB[0].id);
      if (showBereich(h)) { window.scrollTo(0, 0); return true; }
      var cat = document.getElementById(h); // Sprung zu einer Kategorie: richtigen Bereich öffnen
      var p = cat && cat.closest('.panel[data-bereich]');
      if (p) { showBereich(p.id); cat.scrollIntoView(); return true; }
      return showBereich(panelsB[0] && panelsB[0].id);
    };
    links.forEach(function (l) {
      l.addEventListener('click', function (e) {
        e.preventDefault();
        var id = l.getAttribute('data-tab');
        showBereich(id);
        history.replaceState(null, '', '#' + id);
        var top = document.querySelector('.bereiche');
        if (top) window.scrollTo({ top: Math.max(0, top.offsetTop - 0), behavior: 'auto' });
      });
    });
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* "Jetzt geöffnet": nutzt die Zeiten aus dem CMS (data-hours), rechnet in Berliner Zeit */
  var now = document.getElementById('open-now');
  if (now) {
    try {
      var days = JSON.parse(now.getAttribute('data-hours')); // Montag..Sonntag
      var parts = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var get = function (t) { return (parts.filter(function (p) { return p.type === t; })[0] || {}).value; };
      var names = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
      var idx = names.indexOf(get('weekday'));
      var mins = function (s) { var m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
      var cur = (+get('hour') % 24) * 60 + (+get('minute'));
      var d = days[idx], von = mins(d.von), bis = mins(d.bis);
      var prev = days[(idx + 6) % 7], prevBis = mins(prev.bis);
      if (von != null && bis != null && cur >= von && cur < bis) {
        now.textContent = 'Jetzt geöffnet, bis ' + d.bis + ' Uhr'; now.classList.add('is-open');
      } else if (prevBis != null && prevBis > 1440 && cur < prevBis - 1440) {
        now.textContent = 'Jetzt geöffnet'; now.classList.add('is-open');
      } else if (von != null && cur < von) {
        now.textContent = 'Heute ab ' + d.von + ' Uhr geöffnet';
      } else {
        var n = days[(idx + 1) % 7];
        now.textContent = n.von ? 'Jetzt geschlossen, morgen ab ' + n.von + ' Uhr' : 'Jetzt geschlossen';
      }
    } catch (e) { /* ohne Anzeige weiter */ }
  }

  /* Google Maps erst nach Klick laden (DSGVO) */
  var mapBtn = document.getElementById('map-load'), map = document.getElementById('map');
  if (mapBtn && map) {
    mapBtn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = map.getAttribute('data-src');
      f.title = "Karte: Schatzi's, Sulzbacher Str. 32, Backnang";
      f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
      map.innerHTML = ''; map.appendChild(f);
    });
  }

  /* Reservierungsformular */
  var form = document.getElementById('contact-form');
  if (form) {
    var msg = document.getElementById('form-msg');
    var dateInput = form.elements.datum, kino = form.elements.kinomontag;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
    var tmrStr = tmr.getFullYear() + '-' + pad(tmr.getMonth() + 1) + '-' + pad(tmr.getDate());
    if (dateInput) dateInput.min = tmrStr;

    var setErr = function (input, text) {
      var wrap = input.closest('.field') || input.closest('.check');
      var out = wrap && wrap.querySelector('.err');
      if (text) { input.setAttribute('aria-invalid', 'true'); if (out) out.textContent = text; }
      else { input.removeAttribute('aria-invalid'); if (out) out.textContent = ''; }
      return !text;
    };
    var checks = {
      name: function (v) { return v.trim().length < 2 ? 'Bitte Ihren Namen eintragen.' : ''; },
      telefon: function (v) { return v.replace(/\D/g, '').length < 6 ? 'Bitte eine Telefonnummer eintragen.' : ''; },
      email: function (v) { return !/^\S+@\S+\.\S+$/.test(v.trim()) ? 'Bitte eine gültige E-Mail-Adresse eintragen.' : ''; },
      datum: function (v) { return !v ? 'Bitte ein Datum wählen.' : (v < tmrStr ? 'Bitte mindestens 24 Stunden vorher anfragen.' : ''); },
      uhrzeit: function (v) { return !v ? 'Bitte eine Uhrzeit wählen.' : ''; },
      personen: function (v) { var n = +v; return !(n >= 1 && n <= 30) ? 'Bitte 1 bis 30 Personen angeben. Für mehr Gäste rufen Sie uns an.' : ''; }
    };
    Object.keys(checks).forEach(function (k) {
      var el = form.elements[k];
      el.addEventListener('blur', function () { setErr(el, checks[k](el.value)); });
      el.addEventListener('input', function () { if (el.getAttribute('aria-invalid')) setErr(el, checks[k](el.value)); });
    });
    var showMsg = function (cls, text) { msg.className = 'form-msg ' + cls; msg.textContent = text; msg.hidden = false; };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.hidden = true;
      var ok = true, first = null;
      Object.keys(checks).forEach(function (k) {
        var good = setErr(form.elements[k], checks[k](form.elements[k].value));
        if (!good && !first) first = form.elements[k];
        ok = ok && good;
      });
      var priv = form.elements.datenschutz;
      if (!priv.checked) { setErr(priv, 'x'); var o = priv.closest('.check'); ok = false; if (!first) first = priv; } else setErr(priv, '');
      if (!ok) { if (first) first.focus(); showMsg('bad', 'Bitte prüfen Sie die markierten Felder.'); return; }

      var data = {}, btn = form.querySelector('button[type="submit"]');
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.type === 'submit') return;
        if (el.type === 'checkbox') { if (el.checked) data[el.name] = 'ja'; return; }
        data[el.name] = el.value;
      });
      if (data.kinomontag && new Date(data.datum + 'T12:00:00').getDay() !== 1) {
        data.nachricht = 'Hinweis: Kino-Montag angekreuzt, aber das Datum ist kein Montag.';
      }
      btn.disabled = true; btn.textContent = 'Wird gesendet …';
      fetch(form.getAttribute('data-endpoint'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j.ok) {
            form.reset();
            showMsg('ok', 'Danke! Ihre Reservierungsanfrage ist bei uns angekommen. Wir melden uns bei Ihnen, sobald der Tisch bestätigt ist.');
          } else {
            showMsg('bad', (res.j && res.j.error) || 'Das Senden hat leider nicht geklappt. Bitte rufen Sie uns kurz an.');
          }
        })
        .catch(function () { showMsg('bad', 'Keine Verbindung. Bitte versuchen Sie es noch einmal oder rufen Sie uns an.'); })
        .then(function () { btn.disabled = false; btn.textContent = 'Reservierung anfragen'; msg.focus && msg.scrollIntoView({ block: 'nearest' }); });
    });
  }
})();
