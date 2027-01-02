#!/usr/bin/env node
/* Store build: reads data/apps.json, data/strings.json and one content dictionary per app,
   and writes index.html, app/<slug>/index.html and sitemap.xml.
   Adding an app is one entry in data/apps.json plus its APK and icon. No authoring UI ships. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, resolve, relative, sep } from "node:path";
import { execSync } from "node:child_process";

const ROOT = dirname(new URL(import.meta.url).pathname);
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const appsData = read("data/apps.json");
const strings = read("data/strings.json");
const SITE = appsData.site;
const LANGS = SITE.langs;
const APPS = appsData.apps.filter((a) => a.status === "published");
/* listed = what the store shows; published = what has an APK and a page */
const LISTED = appsData.apps.filter((a) => a.status === "published" || a.status === "soon");
/* --out=store-preview builds the same store one folder down: every link inside the store stays
   relative to the store root, so the folder can be moved to / later without touching a page. */
const outArg = process.argv.find((a) => a.startsWith("--out="));
if (!outArg) {
  console.error("Pass --out=. to build at the repo root, or --out=store-preview for the preview folder.");
  process.exit(1);
}
let OUT = outArg.slice(6).replace(/^\/+|\/+$/g, "");
if (OUT === ".") OUT = "";
const SITE_DIR = resolve(ROOT, OUT);
let REPO = ROOT;
try { REPO = execSync("git rev-parse --show-toplevel", { cwd: ROOT }).toString().trim() || ROOT; } catch (e) {}
/* where the site folder sits inside the repo decides the path back to /dl and the absolute URLs */
const REL = relative(SITE_DIR, REPO).split(sep).join("/");
const UP = REL ? REL + "/" : "";
const BASE = SITE.url + (REL ? REL + "/" : "");
const PREVIEW = REL !== "";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mb = (n) => (n / 1048576).toFixed(1) + " MB";
const sortKey = (v) => String(v).split(".").map((x) => String(x).padStart(4, "0")).join("");
const abspath = (rel) => new URL(rel, SITE.url).href;
const iconSrc = (a, rel) => `${rel}assets/apps/${a.slug}/icon.png`;
const apkHref = (a, rel = "") => UP + rel + a.apk;

/* ---------- dictionaries ---------- */
const contents = {};
for (const a of APPS) if (a.content && !contents[a.content]) contents[a.content] = read(`data/${a.content}.json`);

const DICT = {};
for (const lang of LANGS) {
  const d = Object.assign({}, strings[lang] || {});
  for (const a of LISTED) {
    const c = a.content ? contents[a.content][lang] || {} : {};
    for (const k of Object.keys(c)) d[`${a.content}.${k}`] = c[k];
    const catLabel = d["cat." + a.category] || a.category;
    d[`app.${a.slug}.name`] = a.name[lang] || a.name.en;
    d[`app.${a.slug}.tag`] = a.tagline[lang] || a.tagline.en;
    d[`app.${a.slug}.meta`] = a.version ? `${catLabel} · ${d["app.version"]} ${a.version}` : catLabel;
    if (a.sizeBytes) d[`app.${a.slug}.size`] = mb(a.sizeBytes);
    if (a.version) d[`app.${a.slug}.version`] = `${d["app.version"]} ${a.version}`;
  }
  DICT[lang] = d;
}
const ar = DICT[SITE.defaultLang];
const txt = (key) => esc(ar[key] === undefined ? key : ar[key]);
const K = (tag, key, attrs = "") => `<${tag}${attrs} data-k="${key}">${txt(key)}</${tag}>`;

/* ---------- shared pieces ---------- */
const ICON_GEAR = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>`;
const ICON_LANG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18"/></svg>`;
const ICON_DL = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 5-5m-5 5-5-5"/><path d="M4 19h16"/></svg>`;
const ICON_SEARCH = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const ICON_X = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const ICON_BACK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="dir-icon" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;

const SETTINGS_POP = `
      <section id="settings-pop" class="glass-float settings-pop" data-k-aria="settings.aria" hidden>
        <div class="settings-grid">
          <div>
            <h3 data-k="settings.theme">${txt("settings.theme")}</h3>
            <div class="seg-track" id="seg-theme" role="group">
              <span class="seg-indicator" aria-hidden="true"></span>
              <button type="button" class="pressable seg-btn" data-key="light" aria-pressed="true" data-k="settings.light">${txt("settings.light")}</button>
              <button type="button" class="pressable seg-btn" data-key="dark" aria-pressed="false" data-k="settings.dark">${txt("settings.dark")}</button>
            </div>
          </div>
          <div>
            <h3 data-k="settings.density">${txt("settings.density")}</h3>
            <div class="seg-track" id="seg-density" role="group">
              <span class="seg-indicator" aria-hidden="true"></span>
              <button type="button" class="pressable seg-btn" data-key="comfortable" aria-pressed="true" data-k="settings.comfortable">${txt("settings.comfortable")}</button>
              <button type="button" class="pressable seg-btn" data-key="compact" aria-pressed="false" data-k="settings.compact">${txt("settings.compact")}</button>
            </div>
          </div>
          <div>
            <h3 data-k="settings.accent">${txt("settings.accent")}</h3>
            <div class="swatches" id="swatches" role="group">
              ${["blue", "mint", "amber"].map((k, i) => `<button type="button" class="pressable swatch" data-key="${k}" aria-pressed="${i === 0 ? "true" : "false"}" data-k-aria="accent.${k}" style="background:${{ blue: "#22a7d0", mint: "#2dd4bf", amber: "#d9a44e" }[k]}"></button>`).join("\n              ")}
            </div>
          </div>
        </div>
      </section>`;

const LANG_BUTTON = `<button type="button" class="pressable lang-btn" id="lang-btn" data-k-aria="lang.aria">${ICON_LANG}<span data-k="lang.other">${txt("lang.other")}</span></button>`;
const GEAR = `<button type="button" class="pressable gear icon-btn" id="gear" data-k-aria="settings.aria" aria-expanded="false">${ICON_GEAR}</button>`;

const PREPAINT = `<script>(function(){try{var p=JSON.parse(localStorage.getItem("store-prefs-v1")||"{}");var b=document.body;if(p.theme)b.dataset.theme=p.theme;if(p.density)b.dataset.density=p.density;var A={blue:"#1d4ed8",violet:"#6d28d9",mint:"#0f766e",amber:"#b45309",pink:"#be185d"};if(p.accent&&A[p.accent])b.style.setProperty("--accent",A[p.accent]);var s=localStorage.getItem("store-lang-v1");var q=new URLSearchParams(location.search).get("lang");var l=q||JSON.parse(s||'null')||document.documentElement.lang;if(l){document.documentElement.lang=l;document.documentElement.dir=(l==="ar")?"rtl":"ltr";}}catch(e){}})();</script>`;

function page({ rel, titleKey, descKey, body, head = "", ogImage }) {
  const og = BASE + (ogImage || iconSrc(APPS[0], "").replace(/^assets\//, "assets/"));
  return `<!doctype html>
<html lang="${SITE.defaultLang}" dir="rtl" data-title-key="${titleKey}" data-desc-key="${descKey}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${txt(titleKey)}</title>
<meta name="description" content="${txt(descKey)}">
${PREVIEW ? `<meta name="robots" content="noindex,nofollow">` : `<link rel="canonical" href="${abspath(rel)}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${txt(titleKey)}">
<meta property="og:description" content="${txt(descKey)}">
<meta property="og:image" content="${esc(og)}">
<meta name="theme-color" content="#eef0f3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0c0e12" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${UP}${rel}favicon.png">
<link rel="apple-touch-icon" href="${UP}${rel}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${rel}assets/store.css">
<script>window.__I18N__=${JSON.stringify(DICT).replace(/</g, "\\u003c")};window.__LANGS__=${JSON.stringify(LANGS)};window.__DEFLANG__=${JSON.stringify(SITE.defaultLang)};</script>
${head}
</head>
<body data-theme="dark" data-density="comfortable">
<div class="ground" aria-hidden="true"></div>
${PREPAINT}
<button type="button" id="settings-backdrop" class="settings-backdrop" data-k-aria="settings.aria" hidden></button>
${body}
<script src="${rel}assets/store.js" defer></script>
</body>
</html>
`;
}

/* ---------- store page ---------- */
function card(a, rel, hero) {
  const soon = a.status === "soon";
  const href = rel + "app/" + a.slug + "/";
  const icon = `<div class="app-icon ${hero ? "primary-icon" : "secondary-icon"}"><img src="${iconSrc(a, rel)}" alt="" width="${hero ? 76 : 48}" height="${hero ? 76 : 48}" loading="lazy"></div>`;
  const searchAr = [DICT.ar[`app.${a.slug}.name`], DICT.ar[`app.${a.slug}.tag`], DICT.ar["cat." + a.category]].join(" ");
  const searchEn = [DICT.en[`app.${a.slug}.name`], DICT.en[`app.${a.slug}.tag`], DICT.en["cat." + a.category]].join(" ");
  const attrs = `data-card="${a.slug}" data-cat="${a.category}" data-featured="${a.featured ? 1 : 0}" data-sort="${sortKey(a.version || "0")}"${soon ? " data-soon=\"1\"" : ""} data-search-ar="${esc(searchAr)}" data-search-en="${esc(searchEn)}"${hero ? " data-hero" : ""}`;
  const dl = `<a class="pressable btn-primary ${hero ? "btn-big" : "dl-sm"} card-actions" href="${apkHref(a, rel)}" download>${hero ? ICON_DL : ""}<span data-k="card.download">${txt("card.download")}</span></a>`;
  if (hero) {
    const specs = [
      ["app.version", a.version],
      ["app.size", a.sizeBytes ? mb(a.sizeBytes) : ""],
      ["app.category", DICT.ar["cat." + a.category]],
    ].filter((s) => s[1]);
    return `<article class="glass primary-card" ${attrs}>
      <div class="card-body">
        <div class="primary-head">
          ${icon}
          <div style="min-width:0;flex:1">
            <div class="name-row">
              <h2 class="primary-name"><a class="stretch" href="${href}" data-k="app.${a.slug}.name">${txt(`app.${a.slug}.name`)}</a></h2>
              <span class="tag-main" data-k="card.featured">${txt("card.featured")}</span>
            </div>
            <p class="meta" data-k="app.${a.slug}.meta">${txt(`app.${a.slug}.meta`)}</p>
          </div>
        </div>
        <p class="primary-desc" data-k="app.${a.slug}.tag">${txt(`app.${a.slug}.tag`)}</p>
        <dl class="spec-row">
          <div class="spec"><dt data-k="app.version">${txt("app.version")}</dt><dd class="num">${esc(a.version)}</dd></div>
          <div class="spec"><dt data-k="app.size">${txt("app.size")}</dt><dd class="num">${esc(mb(a.sizeBytes))}</dd></div>
          <div class="spec"><dt data-k="app.category">${txt("app.category")}</dt><dd data-k="cat.${a.category}">${txt("cat." + a.category)}</dd></div>
        </dl>
        <div class="primary-actions">${dl}<a class="pressable thin pill hero-secondary card-actions" href="${href}"><span data-k="card.details">${txt("card.details")}</span></a></div>
      </div>
    </article>`;
  }
  if (soon) {
    return `<article class="thin secondary-card" ${attrs}>
      <div class="secondary-head">
        ${icon}
        <div style="min-width:0;flex:1">
          <div class="name-row"><h3 class="secondary-name" data-k="app.${a.slug}.name">${txt(`app.${a.slug}.name`)}</h3></div>
          <p class="secondary-meta" data-k="app.${a.slug}.meta">${txt(`app.${a.slug}.meta`)}</p>
        </div>
        <span class="tag-soon" data-k="card.soon">${txt("card.soon")}</span>
      </div>
      <p class="app-desc" data-k="app.${a.slug}.tag">${txt(`app.${a.slug}.tag`)}</p>
    </article>`;
  }
  return `<article class="thin secondary-card" ${attrs}>
    <div class="secondary-head">
      ${icon}
      <div style="min-width:0;flex:1">
        <div class="name-row"><h3 class="secondary-name"><a class="stretch" href="${href}" data-k="app.${a.slug}.name">${txt(`app.${a.slug}.name`)}</a></h3></div>
        <p class="secondary-meta" data-k="app.${a.slug}.meta">${txt(`app.${a.slug}.meta`)}</p>
      </div>
      ${dl}
    </div>
    <p class="app-desc" data-k="app.${a.slug}.tag">${txt(`app.${a.slug}.tag`)}</p>
  </article>`;
}

function storePage() {
  const heroApp = APPS.find((a) => a.featured) || APPS[0];
  const rest = LISTED.filter((a) => a !== heroApp);
  const cats = ["all"].concat([...new Set(LISTED.map((a) => a.category))]);
  /* every number below is counted from the data, none is invented */
  const soonCount = LISTED.filter((a) => a.status === "soon").length;
  const totalBytes = APPS.reduce((n, a) => n + (a.sizeBytes || 0), 0);
  const stats = [
    ["stat.listed", String(LISTED.length)],
    ["stat.published", String(APPS.length)],
    soonCount ? ["stat.soon", String(soonCount)] : null,
    totalBytes ? ["stat.size", mb(totalBytes)] : null,
  ].filter(Boolean);
  const statRow = `<section class="stat-row" aria-label="${txt("stat.head")}">
    ${stats.map(([k, v]) => `<div class="stat-cell"><span class="stat-k" data-k="${k}">${txt(k)}</span><span class="stat-v num">${esc(v)}</span></div>`).join("\n    ")}
  </section>`;
  const rail = `<aside class="rail" aria-label="${txt("store.name")}">
    <p class="rail-name" data-k="store.name">${txt("store.name")}</p>
    <nav class="rail-nav">
      ${LISTED.map((a) => `<a href="${a.status === "published" ? "app/" + a.slug + "/" : "#grid"}" class="rail-item"><span class="rail-dot" data-status="${a.status}" aria-hidden="true"></span><span data-k="app.${a.slug}.name">${txt(`app.${a.slug}.name`)}</span></a>`).join("\n      ")}
      <a href="mailto:${SITE.email}" class="rail-item" data-k="footer.contact">${txt("footer.contact")}</a>
    </nav>
    <dl class="rail-stats">
      ${stats.map(([k, v]) => `<div><dt data-k="${k}">${txt(k)}</dt><dd class="num">${esc(v)}</dd></div>`).join("\n      ")}
    </dl>
  </aside>`;
  const bar = `<header class="app-bar" id="app-bar" data-collapsed="0">
  <div class="bar-clip" aria-hidden="true"><div class="glass glass-bar bar-bg"></div></div>
  <div class="bar-hairline" aria-hidden="true"></div>
  <div class="bar-inner">
    <div class="bar-row">
      <p class="bar-name" data-k="store.name">${txt("store.name")}</p>
      ${LANG_BUTTON}
      ${GEAR}
      ${SETTINGS_POP}
    </div>
    <div class="bar-collapse" id="bar-large">
      <div class="bar-large-inner">
        <h1 data-k="store.h1">${txt("store.h1")}</h1>
        <p class="bar-count num" id="published-count" data-n="${LISTED.length}"></p>
      </div>
    </div>
    <div class="search-box bar-search" id="bar-search">
      <label class="sr-only" for="search" data-k="store.search">${txt("store.search")}</label>
      ${ICON_SEARCH}
      <input id="search" type="search" data-k-ph="store.search" placeholder="${txt("store.search")}" autocomplete="off">
      <button type="button" id="clear-search" class="pressable clear-btn pop-in" data-k-aria="store.searchClear" hidden>${ICON_X}</button>
    </div>
    <div class="bar-collapse" id="bar-filters">
      <div class="bar-filters-inner" role="group" data-k-aria="store.search">
        <div class="seg-track" id="seg-sort" role="tablist">
          <span class="seg-indicator" aria-hidden="true"></span>
          <button type="button" class="pressable seg-btn" data-key="featured" role="tab" aria-selected="true" data-k="sort.featured">${txt("sort.featured")}</button>
          <button type="button" class="pressable seg-btn" data-key="newest" role="tab" aria-selected="false" data-k="sort.newest">${txt("sort.newest")}</button>
        </div>
        <div class="chips" id="chips" role="group">
          <span class="chip-indicator" id="chip-indicator" aria-hidden="true"></span>
          ${cats.map((c) => `<button type="button" class="pressable chip" data-cat="${c}" aria-pressed="${c === "all" ? "true" : "false"}" data-k="cat.${c}">${txt("cat." + c)}</button>`).join("\n          ")}
        </div>
      </div>
    </div>
  </div>
</header>`;
  const body = `<div class="shell">
  ${rail}
  <div class="content">
  ${bar}
  <div id="spacer" aria-hidden="true"></div>
  <main id="main">
  ${statRow}
  ${heroApp ? card(heroApp, "", true) : ""}
  <div class="rest-head" id="rest-head">
    <h2 data-k="rest.head">${txt("rest.head")}</h2>
    <p class="num count-note" id="rest-count"></p>
  </div>
  <section class="grid" id="grid" aria-label="${txt("rest.head")}">
    ${rest.map((a) => card(a, "", false)).join("\n    ")}
  </section>
  <section class="thin state-card" id="no-results" hidden>
    <h2 data-k="noresults.title">${txt("noresults.title")}</h2>
    <p data-k="noresults.body">${txt("noresults.body")}</p>
  </section>
  <footer class="site-foot">
    <p data-k="store.name">${txt("store.name")}</p>
    <div class="foot-links">
      ${APPS.map((a) => `<a href="app/${a.slug}/" data-k="app.${a.slug}.name">${txt(`app.${a.slug}.name`)}</a>`).join("")}
      <a href="mailto:${SITE.email}" data-k="footer.contact">${txt("footer.contact")}</a>
    </div>
  </footer>
  </main>
  </div>
</div>`;
  return page({ rel: "", titleKey: "store.title", descKey: "store.desc", body, ogImage: heroApp ? iconSrc(heroApp, "") : "" });
}

/* ---------- app page ---------- */
function numbered(dict, prefix) {
  const out = [];
  for (let i = 0; i < 40; i++) {
    if (dict[prefix + i] === undefined) break;
    out.push(i);
  }
  return out;
}

function appPage(a) {
  const rel = "../../";
  const d = a.content ? contents[a.content] : null;
  const ck = (k) => `${a.content}.${k}`;
  const t = (key) => txt(key);
  const feats = d ? numbered(d[SITE.defaultLang], "t") : [];
  const guides = d ? numbered(d[SITE.defaultLang], "ht") : [];
  const faqs = d ? numbered(d[SITE.defaultLang], "fq") : [];
  const steps = d ? [0, 1, 2, 3, 4, 5].filter((i) => d[SITE.defaultLang]["s" + (i + 1)] !== undefined) : [];

  const shots = (a.screenshots || []).length
    ? `<section class="section" id="shots">
    <div class="section-head"><h2 data-k="app.screens">${t("app.screens")}</h2></div>
    <div class="shots">${a.screenshots.map((s) => `<figure class="shot"><img src="${rel}assets/apps/${a.slug}/shots/${esc(s.src.split("/").pop())}" alt="${esc(s.alt || "")}" loading="lazy"></figure>`).join("")}</div>
  </section>`
    : "";

  const news = (a.changelog || []).length
    ? `<section class="section" id="new">
    <div class="section-head"><h2 data-k="app.new">${t("app.new")}</h2></div>
    <div class="acc-list">${a.changelog.map((c) => `<details class="acc"><summary>${esc(c.version)}${c.date ? ` · <span class="num">${esc(c.date)}</span>` : ""}</summary><div class="acc-body">${(c.items || []).map((i) => `<p>${esc(i)}</p>`).join("")}</div></details>`).join("")}</div>
  </section>`
    : "";

  const body = `<header class="app-bar compact" id="app-bar" data-collapsed="0">
  <div class="bar-clip" aria-hidden="true"><div class="glass glass-bar bar-bg"></div></div>
  <div class="bar-hairline" aria-hidden="true"></div>
  <div class="bar-inner">
    <div class="bar-row">
      <a class="pressable icon-btn" href="${rel}" data-k-aria="app.back" aria-label="${t("app.back")}">${ICON_BACK}</a>
      <p class="bar-name" data-k="app.${a.slug}.name">${t(`app.${a.slug}.name`)}</p>
      ${LANG_BUTTON}
      ${GEAR}
      ${SETTINGS_POP}
    </div>
  </div>
</header>
<div id="spacer" aria-hidden="true" style="height:49px"></div>
<main id="main">
  <article class="glass app-hero">
    <div class="card-body">
      <div class="app-hero-head">
        <img class="app-hero-icon" src="${iconSrc(a, rel)}" alt="" width="96" height="96">
        <div style="min-width:0">
          <h1 class="app-hero-name" data-k="app.${a.slug}.name">${t(`app.${a.slug}.name`)}</h1>
        </div>
      </div>
      <div class="app-pills">
        <span class="meta-pill" data-k="cat.${a.category}">${t("cat." + a.category)}</span>
        <span class="meta-pill" data-k="app.${a.slug}.version">${t(`app.${a.slug}.version`)}</span>
        <span class="meta-pill" dir="ltr" data-k="app.${a.slug}.size">${t(`app.${a.slug}.size`)}</span>
      </div>
      <p class="app-hero-tag" data-k="app.${a.slug}.tag">${t(`app.${a.slug}.tag`)}</p>
      <div class="app-actions">
        <a class="pressable btn-primary btn-big" id="apk" href="${apkHref(a, rel)}" download>${ICON_DL}<span data-k="app.download">${t("app.download")}</span></a>
        ${a.allVersions ? `<a class="pressable thin pill" href="${esc(a.allVersions)}" target="_blank" rel="noopener"><span data-k="${ck("all")}">${t(ck("all"))}</span></a>` : ""}
      </div>
      <div class="sha-row">
        <span>SHA-256</span>
        <code id="sha">${esc(a.sha256)}</code>
        <button type="button" class="pressable copy-btn" id="copy-sha" data-k="app.copy">${t("app.copy")}</button>
      </div>
    </div>
  </article>

  <nav class="sec-nav" aria-label="${t("app.fromStore")}">
    <a href="#features" data-k="${ck("nav0")}">${t(ck("nav0"))}</a>
    <a href="#install" data-k="${ck("nav1")}">${t(ck("nav1"))}</a>
    <a href="#guides" data-k="${ck("nav2")}">${t(ck("nav2"))}</a>
    <a href="#faq" data-k="${ck("nav3")}">${t(ck("nav3"))}</a>
  </nav>

  <section class="section" id="features">
    <div class="section-head"><h2 data-k="${ck("hfeat")}">${t(ck("hfeat"))}</h2><p class="num count-note">${String(feats.length).padStart(2, "0")}</p></div>
    <div class="grid">
      ${feats.map((i) => `<article class="thin feature-card"><span class="feature-num num">${String(i + 1).padStart(2, "0")}</span><h3 data-k="${ck("t"+i)}">${t(ck("t" + i))}</h3><p data-k="${ck("d"+i)}">${t(ck("d" + i))}</p></article>`).join("\n      ")}
    </div>
  </section>

  <section class="section" id="install">
    <div class="section-head"><h2 data-k="${ck("hinst")}">${t(ck("hinst"))}</h2></div>
    <div class="steps">
      ${steps.map((i) => `<div class="thin step"><span class="step-n num">${i + 1}</span><p data-k="${ck("s"+(i+1))}">${t(ck("s" + (i + 1)))}</p></div>`).join("\n      ")}
    </div>
  </section>

  <section class="section" id="guides">
    <div class="section-head"><h2 data-k="${ck("hh")}">${t(ck("hh"))}</h2><p class="num count-note">${String(guides.length).padStart(2, "0")}</p></div>
    <div class="acc-list">
      ${guides.map((i) => `<details class="acc"><summary data-k="${ck("ht"+i)}">${t(ck("ht" + i))}</summary><div class="acc-body">${[0, 1, 2, 3, 4, 5].filter((j) => d[SITE.defaultLang][`hs${i}_${j}`] !== undefined).map((j) => `<p data-k="${ck(`hs${i}_${j}`)}">${t(ck(`hs${i}_${j}`))}</p>`).join("")}</div></details>`).join("\n      ")}
    </div>
  </section>

  <section class="section" id="faq">
    <div class="section-head"><h2 data-k="${ck("faqh")}">${t(ck("faqh"))}</h2></div>
    <div class="acc-list">
      ${faqs.map((i) => `<details class="acc"><summary data-k="${ck("fq"+i)}">${t(ck("fq" + i))}</summary><div class="acc-body"><p data-k="${ck("fa"+i)}">${t(ck("fa" + i))}</p></div></details>`).join("\n      ")}
    </div>
  </section>
  ${shots}
  ${news}

  <footer class="site-foot">
    <p><span data-k="store.name">${t("store.name")}</span> · <span data-k="app.${a.slug}.meta">${t(`app.${a.slug}.meta`)}</span></p>
    <div class="foot-links">
      <a href="${rel}" data-k="app.back">${t("app.back")}</a>
      <a href="mailto:${SITE.email}" data-k="footer.contact">${t("footer.contact")}</a>
    </div>
  </footer>
</main>`;
  return page({ rel, titleKey: a.titleKey || `${a.content || a.slug}.title`, descKey: a.descKey || `${a.content || a.slug}.mdesc`, body, ogImage: iconSrc(a, "") });
}

/* ---------- write ---------- */
mkdirSync(join(SITE_DIR, "assets"), { recursive: true });
for (const f of ["store.css", "store.js"]) {
  writeFileSync(join(SITE_DIR, "assets", f), readFileSync(join(ROOT, "src", f)));
}
for (const a of APPS) {
  const adir = join(SITE_DIR, "assets", "apps", a.slug);
  mkdirSync(adir, { recursive: true });
  if (a.icon && existsSync(join(ROOT, a.icon))) writeFileSync(join(adir, "icon.png"), readFileSync(join(ROOT, a.icon)));
  for (const s of a.screenshots || []) {
    const src = join(ROOT, s.src);
    if (existsSync(src)) { mkdirSync(dirname(join(adir, "shots", "x")), { recursive: true }); writeFileSync(join(adir, "shots", s.src.split("/").pop()), readFileSync(src)); }
  }
}
writeFileSync(join(SITE_DIR, "index.html"), storePage());
for (const a of APPS) {
  if (!a.homepage) continue;
  const dir = join(SITE_DIR, a.homepage);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), appPage(a));
}
const urls = [abspath("")].concat(APPS.map((a) => abspath(a.homepage)));
if (!PREVIEW) writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u, i) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq><priority>${i === 0 ? "1.0" : "0.8"}</priority></url>`).join("\n")}
</urlset>
`);
console.log("built", 1 + APPS.length, "pages into", OUT || "/", "for", APPS.length, "app(s):", APPS.map((a) => a.slug).join(", "));
