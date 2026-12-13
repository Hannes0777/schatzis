# Schatzi's Backnang – Demo (Webdesign Ehmann)

Statische Seite (HTML/CSS/JS) auf GitHub Pages, Inhalte in `content/*.json`, gepflegt über Sveltia CMS unter `/admin`.

- Layout liegt in `_src/*.html`, `node _build.js` erzeugt daraus die Seiten im Hauptordner. Die GitHub Action ruft das bei jedem Push selbst auf.
- CMS-Login: Cloudflare Worker `cms-auth-schatzis`, Formular: Worker `contact-form-schatzis` (Code in `Workers/` des Ehmann-Hauptordners).
- Demo: `noindex` auf allen Seiten, Hinweise zum Livegang als Kommentare in `_src/` und `_build.js`.
