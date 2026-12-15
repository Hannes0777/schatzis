#!/usr/bin/env node
/* Schatzi's Backnang: baut die HTML-Seiten aus _src/*.html und content/*.json.
 *
 *   node _build.js
 *
 * Kein npm, keine Pakete. Läuft lokal und in der GitHub Action (.github/workflows/pages.yml),
 * damit Änderungen aus dem CMS (content/*.json) ohne Zutun als statisches HTML auf der Seite landen.
 * Die erzeugten Seiten liegen im Hauptordner (index.html, speisekarte.html, impressum.html, datenschutz.html).
 * Änderungen am Layout also in _src/ machen, nicht in den erzeugten Dateien.
 */
const fs = require('fs');
const path = require('path');
const BUILD_V = Date.now().toString(36);
const ROOT = __dirname;
const SITE = 'https://hannes0777.github.io/schatzis/'; // beim Livegang auf die echte Domain ändern (auch in sitemap.xml, robots.txt)
const FORM_WORKER = 'https://contact-form-schatzis.ehmann-hannes07.workers.dev';

const readJSON = (f, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8')); }
  catch (e) { console.warn('! ' + f + ' nicht lesbar, nutze Standardwerte:', e.message); return fallback; }
};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const para = (s) => String(s || '').split(/\n\s*\n/).map((p) => '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>').join('\n');

const kontakt = readJSON('kontakt.json', {});
const hoursData = readJSON('oeffnungszeiten.json', { tage: [] });
const banner = readJSON('banner.json', { aktiv: false, text: '' });
const aktionen = readJSON('aktionen.json', { titel: 'Unsere Aktionen', aktionen: [] });
const start = readJSON('startseite.json', {});
const karte = readJSON('karte.json', { bereiche: [], kategorien: [], legende: { allergene: [], zusatzstoffe: [] } });

/* ---------- Kontakt ---------- */
const telDigits = String(kontakt.telefon || '').replace(/[^\d+]/g, '');
const telHref = telDigits.startsWith('+') ? telDigits : '+49' + telDigits.replace(/^0/, '');
const telCompact = '(+49) ' + String(kontakt.telefon || '').replace(/^0/, '');
const mapsQuery = encodeURIComponent((kontakt.strasse || '') + ', ' + (kontakt.plz_ort || ''));

/* ---------- Öffnungszeiten ---------- */
const DAY_ABBR = { Montag: 'Mo', Dienstag: 'Di', Mittwoch: 'Mi', Donnerstag: 'Do', Freitag: 'Fr', Samstag: 'Sa', Sonntag: 'So' };
const WEEK = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const days = WEEK.map((d) => {
  const t = (hoursData.tage || []).find((x) => x.tag === d) || {};
  return { tag: d, von: String(t.von || '').trim(), bis: String(t.bis || '').trim() };
});
const fmtTime = (t) => t; // "17:30"
function hoursGroups() {
  // Tage mit gleichen Zeiten zusammenfassen, zyklisch (So – Do statt Mo – Do + So)
  const key = (d) => (d.von && d.bis ? d.von + '-' + d.bis : 'zu');
  let startIdx = 0;
  for (let i = 0; i < 7; i++) if (key(days[i]) !== key(days[(i + 6) % 7])) { startIdx = i; break; }
  const order = Array.from({ length: 7 }, (_, i) => days[(startIdx + i) % 7]);
  const groups = [];
  order.forEach((d) => {
    const last = groups[groups.length - 1];
    if (last && key(last.items[0]) === key(d)) last.items.push(d); else groups.push({ items: [d] });
  });
  const mi = groups.findIndex((g) => g.items.some((d) => d.tag === 'Montag'));
  const rot = groups.slice(mi).concat(groups.slice(0, mi));
  return rot.map((g) => {
    const a = DAY_ABBR[g.items[0].tag], b = DAY_ABBR[g.items[g.items.length - 1].tag];
    const label = rot.length === 1 ? 'Täglich' : g.items.length === 1 ? a : a + ' – ' + b;
    const d = g.items[0];
    return { label, zeit: d.von && d.bis ? fmtTime(d.von) + ' – ' + fmtTime(d.bis) + ' Uhr' : 'geschlossen' };
  });
}
const hoursLines = hoursGroups();
const hoursHtml = hoursLines.map((g) => esc(g.label) + ': ' + esc(g.zeit)).join('<br>');
const hoursJson = esc(JSON.stringify(days));

/* ---------- Banner / Aktionen / Galerie ---------- */
const bannerHtml = banner.aktiv && banner.text
  ? '<div class="notice" role="status">' + esc(banner.text) + '</div>' : '';

const aktionenHtml = (aktionen.aktionen || []).filter((a) => a.aktiv !== false).map((a) =>
  '<article class="card">' +
  (a.kicker ? '<p class="kick">' + esc(a.kicker) + '</p>' : '') +
  '<h3>' + esc(a.titel) + '</h3>' +
  (a.text ? '<p>' + esc(a.text) + '</p>' : '') +
  (a.klein ? '<p class="small">' + esc(a.klein) + '</p>' : '') +
  '</article>').join('\n');

const galerie = (start.galerie || []).map((g) =>
  '<li><img src="' + esc(g.bild) + '" alt="' + esc(g.alt || '') + '" width="700" height="700" loading="lazy" decoding="async"></li>').join('\n');

/* ---------- Karte ---------- */
const fmtPrice = (p) => (/[€]/.test(p) ? p : p + ' €');
function dishHtml(g) {
  const prices = g.preise || [];
  const priceHtml = prices.length === 1 && !prices[0].label
    ? esc(fmtPrice(prices[0].preis))
    : prices.map((p) => '<span class="v"><span>' + esc(p.label) + '</span><span>' + esc(fmtPrice(p.preis)) + '</span></span>').join('');
  const tags = [];
  if (g.zusatzstoffe) tags.push('Zusatzstoffe ' + esc(g.zusatzstoffe));
  if (g.allergene) tags.push('Allergene ' + esc(g.allergene));
  const off = g.verfuegbar === false;
  const frameOn = karte.bildrahmen !== false && g.rahmen !== false;
  const thumb = g.bild ? '<img class="dish-img" src="' + esc(g.bild) + '" alt="' + esc(g.bild_alt || g.name) + '" width="96" height="96" loading="lazy" decoding="async">'
    : (frameOn ? '<div class="dish-img ph" aria-hidden="true"><span>Foto</span></div>' : '');
  return '<div class="dish' + (off ? ' off' : '') + (thumb ? ' has-img' : '') + '">' + '<div class="dish-body">' +
    '<div class="dish-name">' + esc(g.name) + '</div>' +
    (g.beschreibung ? '<div class="dish-desc">' + esc(g.beschreibung) + '</div>' : '') +
    (tags.length ? '<div class="dish-tags">' + tags.join(' · ') + '</div>' : '') +
    (off ? '<span class="off-tag">aktuell nicht verfügbar</span>' : '') +
    '</div><div class="dish-price">' + priceHtml + '</div>' + thumb + '</div>';
}
const slug = (t) => String(t).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é|è/g, 'e').replace(/&/g, 'und').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const kategorien = (karte.kategorien || []).filter((c) => c.sichtbar !== false).map((c) => Object.assign({}, c, { id: c.id || slug(c.name) }));

function karteFullHtml() {
  let last = '';
  return kategorien.map((c) => {
    let html = '';
    if (c.bereich !== last) {
      last = c.bereich;
      const b = (karte.bereiche || []).find((x) => x.id === c.bereich);
      html += '<div class="bereich-band" data-bereich="' + esc(c.bereich) + '" id="bereich-' + esc(c.bereich) + '"><span>' + esc(b ? b.name : c.bereich) + '</span></div>';
    }
    html += '<section class="cat" data-bereich="' + esc(c.bereich) + '" id="' + esc(c.id) + '" aria-labelledby="h-' + esc(c.id) + '"><h2 id="h-' + esc(c.id) + '">' + esc(c.name) + '</h2>';
    if (c.hinweis) html += '<p class="hint">' + esc(c.hinweis) + '</p>';
    let grp = null;
    html += '<div class="dishes">';
    (c.gerichte || []).forEach((g) => {
      if ((g.gruppe || '') !== (grp || '')) {
        grp = g.gruppe || '';
        html += '</div>' + (grp ? '<h3>' + esc(grp) + '</h3>' : '') + '<div class="dishes">';
      }
      html += dishHtml(g);
    });
    return (html + '</div></section>').replace(/<div class="dishes"><\/div>/g, '');
  }).join('\n');
}
const deskTabs = (karte.bereiche || []).filter((x) => kategorien.some((c) => c.bereich === x.id)).map((x) => '<button type="button" class="chip" data-desk="' + esc(x.id) + '">' + esc(x.name) + '</button>').join('');
const bereicheTabs = kategorien.map((c) => '<a class="chip" data-bereich="' + esc(c.bereich) + '" href="#' + esc(c.id) + '" data-cat="' + esc(c.id) + '">' + esc(c.name) + '</a>').join('');

function auszugHtml() {
  const reiter = start.auszug_reiter || [];
  const all = [];
  kategorien.forEach((c) => (c.gerichte || []).forEach((g) => { if (g.auszug) all.push(g); }));
  const tabs = reiter.filter((r) => all.some((g) => g.auszug === r));
  const bar = '<div class="chips" role="tablist" aria-label="Auszug aus der Speisekarte">' + tabs.map((r, i) =>
    '<button type="button" class="chip" role="tab" id="tab-' + i + '" aria-controls="auszug-' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '">' + esc(r) + '</button>').join('') + '</div>';
  const panels = tabs.map((r, i) =>
    '<div class="panel dishes" role="tabpanel" id="auszug-' + i + '" aria-labelledby="tab-' + i + '">' +
    all.filter((g) => g.auszug === r).map(dishHtml).join('') + '</div>').join('\n');
  return bar + panels;
}
const legendeHtml = '<div class="legend-cols"><div><h3>Allergene</h3><ul>' +
  (karte.legende.allergene || []).map((a) => '<li><b>' + esc(a.kuerzel) + '</b> ' + esc(a.text) + '</li>').join('') + '</ul></div>' +
  '<div><h3>Zusatzstoffe</h3><ul>' +
  (karte.legende.zusatzstoffe || []).map((a) => '<li><b>' + esc(a.nummer) + '</b> ' + esc(a.text) + '</li>').join('') + '</ul></div></div>' +
  (karte.legende.hinweis ? '<p>' + esc(karte.legende.hinweis) + '</p>' : '');

const nachweis = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'content/bildnachweis.json'), 'utf8')); } catch (e) { return []; } })();
const bildnachweisHtml = nachweis.length ? '<h3>Bildnachweis (Demo-Symbolfotos)</h3><p>Die kleinen Gerichtefotos sind Platzhalter aus Wikimedia Commons und zeigen nicht die Speisen des Restaurants. Im Echtbetrieb werden sie durch eigene Fotos ersetzt.</p><ul class="credits">' + nachweis.map((n) => '<li><a href="' + esc(n.quelle) + '" rel="noopener">' + esc(n.titel) + '</a>, ' + esc(n.autor) + ', ' + esc(n.lizenz) + '</li>').join('') + '</ul>' : '';

/* ---------- Strukturierte Daten ---------- */
const DAYS_EN = { Montag: 'Monday', Dienstag: 'Tuesday', Mittwoch: 'Wednesday', Donnerstag: 'Thursday', Freitag: 'Friday', Samstag: 'Saturday', Sonntag: 'Sunday' };
const jsonld = {
  '@context': 'https://schema.org',
  '@type': 'Restaurant',
  name: "Schatzi's – American Restaurant in Backnang",
  url: SITE,
  image: SITE + (start.hero_bild || ''),
  logo: SITE + 'assets/img/logo.png',
  telephone: '+' + telHref.replace(/^\+/, ''),
  email: kontakt.email,
  address: { '@type': 'PostalAddress', streetAddress: kontakt.strasse, postalCode: String(kontakt.plz_ort || '').split(' ')[0], addressLocality: String(kontakt.plz_ort || '').split(' ').slice(1).join(' '), addressCountry: 'DE' },
  servesCuisine: ['American', 'Steakhouse', 'Burger'],
  menu: SITE + 'speisekarte.html',
  acceptsReservations: 'True',
  paymentAccepted: 'Kreditkarte, EC-Karte',
  sameAs: kontakt.facebook ? [kontakt.facebook] : [],
  openingHoursSpecification: days.filter((d) => d.von && d.bis).map((d) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: DAYS_EN[d.tag], opens: d.von, closes: d.bis }))
  // geo (Koordinaten) bei Livegang ergänzen, sobald sie geprüft sind
};

/* ---------- Seiten bauen ---------- */
const vars = {
  'kontakt.name': kontakt.name, 'kontakt.strasse': kontakt.strasse, 'kontakt.plz_ort': kontakt.plz_ort,
  'kontakt.telefon': kontakt.telefon, 'kontakt.email': kontakt.email, 'kontakt.lage': kontakt.lage,
  'kontakt.parken': kontakt.parken, 'kontakt.bus': kontakt.bus, 'kontakt.zahlung': kontakt.zahlung, 'kontakt.facebook': kontakt.facebook,
  telHref, telCompact, mapsQuery, formWorker: FORM_WORKER, site: SITE,
  kartenAnzahl: String(kategorien.reduce((n, c) => n + (c.gerichte || []).length, 0)), kartenKategorien: String(kategorien.length),
  stand: karte.stand || '', pdf: karte.pdf || 'assets/schatzis-karte.pdf',
};
for (const k of Object.keys(start)) if (typeof start[k] === 'string') vars['s.' + k] = start[k];
vars['aktionen.titel'] = aktionen.titel;
vars['s.willkommen_html'] = para(start.willkommen_text);
const raw = {
  bannerHtml, aktionenHtml, galerie, hoursHtml, hoursJson, auszugHtml: auszugHtml(), karteFullHtml: karteFullHtml(), bereicheTabs, deskTabs, legendeHtml, bildnachweisHtml,
  jsonld: JSON.stringify(jsonld, null, 2),
};

const phoneSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg>';

function head(m) {
  const url = SITE + (m.file === 'index.html' ? '' : m.file);
  return '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>' + esc(m.title) + '</title>\n<meta name="description" content="' + esc(m.description) + '">\n' +
    '<!-- DEMO: noindex verhindert, dass die Vorschau neben der echten Seite in Google auftaucht.\n     Beim Livegang diese Zeile ENTFERNEN (und SITE in _build.js, sitemap.xml, robots.txt anpassen). -->\n' +
    '<meta name="robots" content="noindex, nofollow">\n' +
    '<link rel="canonical" href="' + url + '">\n' +
    '<meta name="theme-color" content="#B0102A">\n' +
    '<meta property="og:type" content="restaurant.restaurant">\n<meta property="og:locale" content="de_DE">\n<meta property="og:site_name" content="Schatzi\'s Backnang">\n' +
    '<meta property="og:title" content="' + esc(m.title) + '">\n<meta property="og:description" content="' + esc(m.description) + '">\n' +
    '<meta property="og:url" content="' + url + '">\n<meta property="og:image" content="' + SITE + (start.hero_bild || 'assets/img/logo.png') + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">\n' +
    '<link rel="preload" href="css/fonts/lobster-latin.woff2" as="font" type="font/woff2" crossorigin>\n' +
    '<link rel="stylesheet" href="css/fonts.css">\n<link rel="stylesheet" href="css/style.css?v=' + BUILD_V + '">';
}
function header(m) {
  const cur = (f) => (m.file === f ? ' aria-current="page"' : '');
  const home = m.file === 'index.html' ? '' : 'index.html';
  return '<a class="skip" href="#inhalt">Zum Inhalt springen</a>\n{{{bannerHtml}}}\n<header class="site-header"><div class="wrap">' +
    '<a class="brand" href="index.html" aria-label="Schatzi\'s Backnang, zur Startseite"><img src="assets/img/logo.png" width="488" height="293" alt="Schatzi\'s American Restaurant in Backnang"></a>' +
    '<nav class="nav" id="nav" aria-label="Hauptmenü">' +
    '<a href="speisekarte.html"' + cur('speisekarte.html') + '>Speisekarte</a>' +
    '<a href="' + home + '#aktionen">Aktionen</a><a href="' + home + '#reservieren">Reservieren</a><a href="' + home + '#anfahrt">Anfahrt</a></nav>' +
    '<a class="tel-pill" href="tel:{{telHref}}">{{kontakt.telefon}}</a>' +
    '<button class="burger" type="button" aria-label="Menü öffnen" aria-expanded="false" aria-controls="nav"><span></span></button>' +
    '</div></header>\n<div class="checker" aria-hidden="true"></div>';
}
function footer() {
  return '<footer class="site-footer"><div class="wrap">' +
    '<a class="foot-logo" href="index.html" aria-label="Zur Startseite"><img src="assets/img/logo.png" width="488" height="293" alt="Schatzi\'s" loading="lazy"></a>' +
    '<div class="foot-links"><a href="{{kontakt.facebook}}" target="_blank" rel="noopener">Facebook</a><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a>' +
    '<a href="https://www.webdesign-ehmann.de" target="_blank" rel="noopener">Erstellt von Webdesign Ehmann</a></div>' +
    '<div class="foot-copy">© 2026 Schatzi\'s Backnang</div></div></footer>\n' +
    '<a class="call-fab" href="tel:{{telHref}}" aria-label="Schatzi\'s anrufen: {{kontakt.telefon}}">' + phoneSvg + 'Anrufen</a>\n' +
    '<button class="to-top" type="button" aria-label="Nach oben" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l-7 7 1.4 1.4L11 8.8V20h2V8.8l4.6 4.6L19 12z"/></svg></button>\n<script src="js/main.js?v=' + BUILD_V + '" defer></script>';
}

function render(tpl) {
  return tpl
    .replace(/\{\{\{(\w[\w.]*)\}\}\}/g, (_, k) => (k in raw ? raw[k] : (k in vars ? String(vars[k] == null ? '' : vars[k]) : '')))
    .replace(/\{\{(\w[\w.]*)\}\}/g, (_, k) => esc(vars[k] == null ? '' : vars[k]));
}

const srcDir = path.join(ROOT, '_src');
for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.html'))) {
  let tpl = fs.readFileSync(path.join(srcDir, f), 'utf8');
  const mm = tpl.match(/<!--meta (\{[\s\S]*?\}) -->/);
  const m = Object.assign({ file: f }, mm ? JSON.parse(mm[1]) : {});
  tpl = tpl.replace(/<!--meta [\s\S]*? -->\n?/, '')
    .replace('<!--HEAD-->', head(m)).replace('<!--HEADER-->', header(m)).replace('<!--FOOTER-->', footer());
  fs.writeFileSync(path.join(ROOT, f), render(tpl));
  console.log('gebaut:', f);
}
