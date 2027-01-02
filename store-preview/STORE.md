# The store

The download site is a small generated store: one page listing the apps, one page per app, both
bilingual (Arabic and English) with the language switch in the bar.

Nothing here is hand-edited. `store-preview/build.mjs` reads the data and writes the pages.

## Files

- `store-preview/data/apps.json` the apps: slug, name and tagline per language, category, version, size, sha256, apk path, icon, screenshots, changelog.
- `store-preview/data/strings.json` the interface strings, Arabic and English.
- `store-preview/data/horus.json` the Horus page content, already translated into eleven languages (Arabic and English are the two the store shows).
- `src/store.css`, `src/store.js` the design system and the runtime. No authoring UI is shipped.
- `store-preview/build.mjs` the generator.

## Build

```
node store-preview/build.mjs --out=..   # store at the repo root
node store-preview/build.mjs --out=.    # the store inside store-preview/, the preview
```

The output is `index.html`, `app/<slug>/index.html` and `sitemap.xml` (root build only).
Every link inside the store is relative to the store root, so the same pages work at `/` or in a
subfolder. Only the APK path is computed from the output depth.

## Adding an app

1. Put the APK in `dl/<slug>.apk`.
2. Put the icon at the repo root or anywhere, and point `icon` at it.
3. Add one object to `store-preview/data/apps.json` (see `horus`), with `homepage: "app/<slug>/"`.
4. Run the build and commit.

The card, the app page, the sitemap line and the download link are produced from that entry.
Screenshots go in `screenshots` and render only when present. Changelog entries render only when
present.

## What the pages do

- Language: Arabic default, switch in the bar, remembered in `localStorage`; `?lang=en` also works.
- Appearance: theme, density and accent, remembered the same way.
- The store keeps the featured app as the big card whatever the sort or the filter.
- Search and category filters act on the rest of the list.
