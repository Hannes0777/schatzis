/* Schatzi's Backnang: Menü, Tabs, "jetzt geöffnet", Karte laden, Reservierungsformular. Kein Framework. */
(function () {
  'use strict';

  /* Höhe des festen Kopfs (Handy) für die Kategorien-Leiste messen */
  var hdr = document.querySelector('.site-header');
  var setHdr = function () { document.documentElement.style.setProperty('--hdr', '0px'); };
  setHdr(); window.addEventListener('resize', setHdr); window.addEventListener('load', setHdr);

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

  /* Speisekarte: Kategorien-Leiste markiert beim Scrollen die aktuelle Kategorie (Scroll-Spy) */
  var catbar = document.getElementById('catbar');
  if (catbar) {
    /* Maus: Leiste per Ziehen oder Mausrad seitlich bewegen (wie Wischen am Handy) */
    (function () {
      var down = false, sx = 0, sl = 0, moved = false;
      catbar.style.cursor = 'grab';
      catbar.addEventListener('mousedown', function (e) { down = true; moved = false; sx = e.pageX; sl = catbar.scrollLeft; catbar.style.scrollSnapType = 'none'; });
      window.addEventListener('mousemove', function (e) { if (!down) return; var d = e.pageX - sx; if (Math.abs(d) > 4) moved = true; if (moved) { catbar.scrollLeft = sl - d; catbar.style.cursor = 'grabbing'; } });
      window.addEventListener('mouseup', function () { if (!down) return; down = false; catbar.style.cursor = 'grab'; catbar.style.scrollSnapType = ''; });
      catbar.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
      catbar.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && catbar.scrollWidth > catbar.clientWidth) { catbar.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    })();
    var chips = Array.prototype.slice.call(catbar.querySelectorAll('[data-cat]'));
    var secs = chips.map(function (c) { return document.getElementById(c.getAttribute('data-cat')); });
    var current = null, ticking = false;
    var setActive = function (i) {
      if (i === current) return;
      current = i;
      chips.forEach(function (c, k) { c.classList.toggle('on', k === i); if (k === i) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
      var c = chips[i];
      if (c) catbar.scrollTo({ left: c.offsetLeft - (catbar.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
    };
    var spy = function () {
      ticking = false;
      var bar = catbar.closest('.bereiche'), line = bar.getBoundingClientRect().bottom + 24, idx = -1;
      secs.forEach(function (s, k) { if (s && s.offsetParent !== null) { if (idx < 0) idx = k; if (s.getBoundingClientRect().top <= line) idx = k; } });
      setActive(idx);
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    window.addEventListener('resize', spy);
    spy();
  }

  /* PC: Bereiche als Tabs, nur die Kategorien des gewählten Bereichs zeigen */
  var dt = document.getElementById('deskTabs');
  if (dt) {
    var dbtn = Array.prototype.slice.call(dt.querySelectorAll('[data-desk]'));
    var showB = function (id, hashCat) {
      document.body.classList.add('desk');
      dbtn.forEach(function (b) { var on = b.getAttribute('data-desk') === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      document.querySelectorAll('[data-bereich]').forEach(function (e) { if (e.id !== 'deskTabs') e.classList.toggle('act', e.getAttribute('data-bereich') === id); });
    };
    dbtn.forEach(function (b) { b.addEventListener('click', function () { showB(b.getAttribute('data-desk')); window.scrollTo({ top: 0 }); }); });
    var first = dbtn.length ? dbtn[0].getAttribute('data-desk') : null;
    var fromHash = function () { var t = location.hash && document.getElementById(location.hash.slice(1)); return t && t.getAttribute('data-bereich') || first; };
    if (first) showB(fromHash());
    window.addEventListener('hashchange', function () { var b = fromHash(); if (b) showB(b); });
    catbar && catbar.addEventListener('click', function () { });
  }

  /* Pfeil nach oben */
  var up = document.querySelector('.to-top');
  if (up) {
    var upCheck = function () { up.hidden = window.scrollY < 600; };
    window.addEventListener('scroll', upCheck, { passive: true });
    upCheck();
    up.addEventListener('click', function () {
      var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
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

    /* Uhrzeiten nur innerhalb der Öffnungszeiten des gewählten Tages (Takt 30 Min., letzte Reservierung 1 Std. vor Schluss) */
    var hours = []; try { hours = JSON.parse(form.getAttribute('data-hours')) || []; } catch (e) {}
    var DN = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
    var timeSel = form.elements.uhrzeit;
    var toMin = function (s) { var p = String(s || '').split(':'); return p.length < 2 ? NaN : (+p[0]) * 60 + (+p[1]); };
    var fillTimes = function () {
      var v = dateInput && dateInput.value, opts = '';
      if (!v) { timeSel.innerHTML = '<option value="">Erst Datum wählen</option>'; return; }
      var name = DN[new Date(v + 'T12:00:00').getDay()], d = null;
      hours.forEach(function (x) { if (x.tag === name) d = x; });
      var a = d ? toMin(d.von) : NaN, z = d ? toMin(d.bis) : NaN;
      if (isNaN(a) || isNaN(z)) { timeSel.innerHTML = '<option value="">An diesem Tag geschlossen</option>'; return; }
      opts = '<option value="">Uhrzeit wählen</option>';
      for (var m = a; m <= z - 60; m += 30) { var t = pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); opts += '<option value="' + t + '">' + t + ' Uhr</option>'; }
      timeSel.innerHTML = opts;
    };
    if (dateInput && timeSel) { dateInput.addEventListener('change', fillTimes); dateInput.addEventListener('input', fillTimes); }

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
        data.nachricht = ((data.nachricht ? data.nachricht + '\n\n' : '') + 'Hinweis: Kino-Montag angekreuzt, aber das Datum ist kein Montag.');
      }
      btn.disabled = true; btn.textContent = 'Wird gesendet …';
      fetch(form.getAttribute('data-endpoint'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j.ok) {
            form.reset(); fillTimes();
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
