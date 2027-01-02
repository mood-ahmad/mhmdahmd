/* Store runtime: language, appearance, the collapsing bar, search, sort and filters.
   No authoring code lives here. */
(function () {
  "use strict";
  var D = window.__I18N__ || { ar: {}, en: {} };
  var LANGS = window.__LANGS__ || ["ar", "en"];
  var DEF = window.__DEFLANG__ || "ar";
  var LK = "store-lang-v1", PK = "store-prefs-v1";
  var ACCENTS = { blue: "#0b7f9e", mint: "#0f766e", amber: "#9a6410" };
  var ACCENTS_DARK = { blue: "#22a7d0", mint: "#2dd4bf", amber: "#d9a44e" };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var root = document.documentElement;

  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function store(k, v) {
    try {
      if (v === undefined) { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; }
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
    return null;
  }

  /* ---------- language ---------- */
  var lang = DEF;
  function t(k) {
    var d = D[lang] || {}, v = d[k];
    if (v === undefined) v = (D[DEF] || {})[k];
    if (v === undefined) v = (D.en || {})[k];
    return v === undefined ? k : v;
  }
  function plural(base, n) {
    var suf = (n === 0 ? ".zero" : n === 1 ? ".one" : n === 2 ? ".two" : (lang === "ar" && n >= 3 && n <= 10) ? ".few" : ".many");
    var v = t(base + suf);
    if (v === base + suf && base !== "count") v = t("count" + suf);
    return String(v).replace("{n}", n);
  }
  function applyLang(l) {
    lang = LANGS.indexOf(l) === -1 ? DEF : l;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    qa("[data-k]").forEach(function (el) { el.textContent = t(el.getAttribute("data-k")); });
    qa("[data-k-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.getAttribute("data-k-ph"))); });
    qa("[data-k-aria]").forEach(function (el) { el.setAttribute("aria-label", t(el.getAttribute("data-k-aria"))); });
    qa("[data-k-title]").forEach(function (el) { el.setAttribute("title", t(el.getAttribute("data-k-title"))); });
    var tk = root.getAttribute("data-title-key"), dk = root.getAttribute("data-desc-key");
    if (tk) document.title = t(tk);
    var md = q('meta[name="description"]');
    if (dk && md) md.setAttribute("content", t(dk));
    store(LK, lang);
    refresh();
  }

  /* ---------- appearance ---------- */
  var prefs = { theme: "dark", density: "comfortable", accent: "blue" };
  (function () { var p = store(PK); if (p) for (var k in prefs) if (p[k]) prefs[k] = p[k]; })();
  function savePrefs() { store(PK, prefs); }
  function applyPrefs() {
    document.body.dataset.theme = prefs.theme;
    document.body.dataset.density = prefs.density;
    var pal = prefs.theme === "dark" ? ACCENTS_DARK : ACCENTS;
    document.body.style.setProperty("--accent", pal[prefs.accent] || pal.blue);
    setSeg("seg-theme", prefs.theme);
    var rth = q("#rail-theme"); if (rth) rth.setAttribute("aria-checked", prefs.theme === "dark" ? "true" : "false");
    setSeg("seg-density", prefs.density);
    qa(".swatch").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.key === prefs.accent ? "true" : "false"); });
  }
  function setSeg(id, key) {
    var track = document.getElementById(id); if (!track) return;
    var active = null;
    qa(".seg-btn", track).forEach(function (b) {
      var on = b.dataset.key === key;
      if (b.hasAttribute("aria-selected")) b.setAttribute("aria-selected", on ? "true" : "false");
      else b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) active = b;
    });
    var ind = q(".seg-indicator", track);
    if (ind && active) {
      ind.style.width = active.offsetWidth + "px";
      ind.style.transform = "translateX(" + active.offsetLeft + "px)";
      ind.style.opacity = "1";
    }
  }
  function measureChip() {
    var box = q("#chips"), ind = q("#chip-indicator");
    if (!box || !ind) return;
    var active = q('.chip[aria-pressed="true"]', box);
    if (!active) { ind.style.opacity = "0"; return; }
    ind.style.width = active.offsetWidth + "px";
    ind.style.height = active.offsetHeight + "px";
    ind.style.transform = "translate(" + active.offsetLeft + "px," + active.offsetTop + "px)";
    ind.style.opacity = "1";
  }
  function remeasure() {
    setSeg("seg-theme", prefs.theme);
    var rth = q("#rail-theme"); if (rth) rth.setAttribute("aria-checked", prefs.theme === "dark" ? "true" : "false"); setSeg("seg-density", prefs.density);
    if (document.getElementById("seg-sort")) setSeg("seg-sort", sort);
    measureChip();
  }

  /* ---------- theme switch with the spreading circle ---------- */
  var themeToken = 0;
  function setTheme(theme, btn) {
    if (theme === prefs.theme) { applyPrefs(); return; }
    prefs.theme = theme; savePrefs();
    if (reduced.matches || !btn) { applyPrefs(); return; }
    var token = ++themeToken;
    root.classList.add("theme-anim");
    setTimeout(function () { if (token === themeToken) root.classList.remove("theme-anim"); }, 700);
    applyPrefs();
    var old = q(".theme-spread"); if (old) old.remove();
    var rect = btn.getBoundingClientRect();
    var x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var layer = document.createElement("div");
    layer.className = "theme-spread";
    layer.style.cssText = "left:" + (x - radius) + "px;top:" + (y - radius) + "px;width:" + radius * 2 + "px;height:" + radius * 2 + "px;background:" +
      (theme === "dark" ? "rgba(12,14,18,0.32)" : "rgba(238,240,243,0.38)");
    document.body.appendChild(layer);
    layer.animate([{ transform: "scale(0)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }],
      { duration: 620, easing: "cubic-bezier(0.32,0.72,0,1)", fill: "forwards" })
      .finished.then(function () { if (token === themeToken) layer.remove(); }).catch(function () { layer.remove(); });
  }

  /* ---------- settings popover ---------- */
  var settingsOpen = false, closeTimer = null;
  function openSettings() {
    settingsOpen = true;
    var gear = q("#gear"), bd = q("#settings-backdrop"), pop = q("#settings-pop");
    if (!pop) return;
    gear.setAttribute("aria-expanded", "true");
    clearTimeout(closeTimer);
    bd.hidden = false; bd.classList.remove("fade-out"); bd.classList.add("fade-in");
    pop.hidden = false; pop.classList.remove("pop-out"); pop.classList.remove("pop-in");
    void pop.offsetWidth; pop.classList.add("pop-in");
    requestAnimationFrame(remeasure);
  }
  function closeSettings() {
    settingsOpen = false;
    var gear = q("#gear"), bd = q("#settings-backdrop"), pop = q("#settings-pop");
    if (!pop) return;
    gear.setAttribute("aria-expanded", "false");
    bd.classList.remove("fade-in"); bd.classList.add("fade-out");
    pop.classList.remove("pop-in"); pop.classList.add("pop-out");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      bd.hidden = true; pop.hidden = true;
      bd.classList.remove("fade-out"); pop.classList.remove("pop-out");
    }, reduced.matches ? 0 : 300);
  }

  /* ---------- store: search, sort, filters, collapse ---------- */
  var search = "", cat = "all", sort = "featured", prevRects = {}, prevMounted = {};
  function cards() { return qa("[data-card]"); }
  function match(card) {
    if (cat !== "all" && card.dataset.cat !== cat) return false;
    var s = search.trim().toLowerCase();
    if (!s) return true;
    var blob = (card.dataset["search" + (lang === "ar" ? "Ar" : "En")] || "").toLowerCase();
    return blob.indexOf(s) !== -1;
  }
  function sortCards(list) {
    return list.sort(function (a, b) {
      if (sort === "featured" && a.dataset.featured !== b.dataset.featured) return a.dataset.featured === "1" ? -1 : 1;
      return String(b.dataset.sort || "").localeCompare(String(a.dataset.sort || ""));
    });
  }
  function flip(list) {
    var next = {};
    list.forEach(function (card, i) {
      next[card.dataset.card] = 1;
      var r = card.getBoundingClientRect();
      var pos = { x: r.left, y: r.top + window.scrollY };
      card.getAnimations().forEach(function (a) { a.cancel(); });
      var prev = prevRects[card.dataset.card];
      if (!reduced.matches) {
        if (prevMounted[card.dataset.card] && prev) {
          var dx = prev.x - pos.x, dy = prev.y - pos.y;
          if (dx || dy) card.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }],
            { duration: 560, easing: "cubic-bezier(0.32,0.72,0,1)" });
        } else {
          card.animate([{ opacity: 0, transform: "translateY(16px) scale(0.99)" }, { opacity: 1, transform: "none" }],
            { duration: 600, delay: Math.min(i, 8) * 45, easing: "cubic-bezier(0.32,0.72,0,1)", fill: "backwards" });
        }
      }
      prevRects[card.dataset.card] = pos;
    });
    prevMounted = next;
  }
  function grid() { return q("#grid"); }
  function refresh() {
    var g = grid(); if (!g) return;
    if (document.getElementById("seg-sort")) setSeg("seg-sort", sort);
    measureChip();
    var list = cards().filter(function (c) { return !c.hasAttribute("data-hero"); });
    var shown = sortCards(list.slice()).filter(match);
    // order the DOM
    shown.forEach(function (c) { g.appendChild(c); });
    list.forEach(function (c) { if (shown.indexOf(c) === -1) c.hidden = true; else c.hidden = false; });
    var count = q("#rest-count");
    if (count) count.textContent = plural("rest", shown.length);
    var none = q("#no-results");
    var filtering = search.trim() !== "" || cat !== "all";
    var hero = q("[data-hero]");
    var heroMatches = hero ? match(hero) : false;
    if (none) none.hidden = !(filtering && shown.length === 0 && !heroMatches);
    var restHead = q("#rest-head");
    if (restHead) restHead.hidden = list.length === 0;
    flip(shown);
    var pub = q("#published-count");
    if (pub) pub.textContent = plural("count", Number(pub.dataset.n || 0));
  }
  function measureBar() {
    var bar = q("#app-bar"); if (!bar || bar.classList.contains("compact")) return;
    var large = q("#bar-large"), filters = q("#bar-filters"), searchBox = q("#bar-search"), spacer = q("#spacer");
    var largeH = (large && large.scrollHeight) || 50;
    var filtersH = (filters && filters.scrollHeight) || 52;
    var searchH = (searchBox && searchBox.offsetHeight) || 42;
    var h = 48 + largeH + searchH + filtersH + 10;
    if (spacer) spacer.style.height = h + "px";
    bar.style.setProperty("--bar-h", h + "px");
    bar.style.setProperty("--large-h", largeH + "px");
    bar.style.setProperty("--fold", (largeH + filtersH + 6) + "px");
  }

  function initStore() {
    var bar = q("#app-bar");
    if (bar && !bar.hasAttribute("data-static")) {
      var raf = 0, lastC = -1;
      function applyFold() {
        raf = 0;
        var raw = Math.min(1, Math.max(0, window.scrollY / 120));
        var c = reduced.matches ? (raw > 0.5 ? 1 : 0) : raw * raw * (3 - 2 * raw);
        if (Math.abs(c - lastC) < 0.0005) return;
        lastC = c;
        bar.style.setProperty("--c", c.toFixed(4));
        bar.dataset.collapsed = c > 0.85 ? "1" : "0";
      }
      document.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(applyFold); }, { capture: true, passive: true });
      measureBar();
      applyFold();
    }
    var input = q("#search"), clear = q("#clear-search");
    var input2 = q("#search-m"), clear2 = q("#clear-search-m");
    function onSearch(v) {
      search = v;
      if (input) input.value = v;
      if (input2) input2.value = v;
      if (clear) clear.hidden = !v;
      if (clear2) clear2.hidden = !v;
      refresh();
    }
    if (input) input.addEventListener("input", function () { onSearch(input.value); });
    if (input2) input2.addEventListener("input", function () { onSearch(input2.value); });
    if (clear) clear.addEventListener("click", function () { onSearch(""); if (input) input.focus(); });
    if (clear2) clear2.addEventListener("click", function () { onSearch(""); if (input2) input2.focus(); });
    var chips = q("#chips");
    if (chips) chips.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      cat = b.dataset.cat;
      qa(".chip", chips).forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      measureChip(); refresh();
    });
    var segSort = q("#seg-sort");
    if (segSort) segSort.addEventListener("click", function (e) {
      var b = e.target.closest(".seg-btn"); if (!b) return;
      sort = b.dataset.key; setSeg("seg-sort", sort); refresh();
    });
  }

  /* ---------- app page ---------- */
  function initApp() {
    var copy = q("#copy-sha");
    if (copy) copy.addEventListener("click", function () {
      var code = q("#sha");
      var text = code ? code.textContent.trim() : "";
      var done = function () {
        var old = copy.getAttribute("data-k");
        copy.setAttribute("data-k", "app.copied");
        copy.textContent = t("app.copied");
        setTimeout(function () { if (old) { copy.setAttribute("data-k", old); copy.textContent = t(old); } }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else done();
    });
  }

  /* ---------- wiring ---------- */
  function init() {
    var langBtn = q("#lang-btn");
    if (langBtn) langBtn.addEventListener("click", function () {
      var i = LANGS.indexOf(lang);
      applyLang(LANGS[(i + 1) % LANGS.length]);
    });
    var gear = q("#gear"), bd = q("#settings-backdrop");
    if (gear) gear.addEventListener("click", function () { settingsOpen ? closeSettings() : openSettings(); });
    if (bd) bd.addEventListener("click", closeSettings);
    var railToggle = q("#rail-toggle"), railReopen = q("#rail-reopen");
    function setRail(open) {
      document.body.classList.toggle("rail-closed", !open);
      if (railToggle) railToggle.setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (railToggle) railToggle.addEventListener("click", function () { setRail(false); });
    if (railReopen) railReopen.addEventListener("click", function () { setRail(true); });
    var railTheme = q("#rail-theme");
    if (railTheme) railTheme.addEventListener("click", function () { setTheme(prefs.theme === "dark" ? "light" : "dark", railTheme); });
    var segTheme = q("#seg-theme");
    if (segTheme) segTheme.addEventListener("click", function (e) {
      var b = e.target.closest(".seg-btn"); if (!b) return;
      setTheme(b.dataset.key, b);
    });
    var segDen = q("#seg-density");
    if (segDen) segDen.addEventListener("click", function (e) {
      var b = e.target.closest(".seg-btn"); if (!b) return;
      prefs.density = b.dataset.key; savePrefs(); applyPrefs();
    });
    qa(".swatch").forEach(function (b) {
      b.addEventListener("click", function () { prefs.accent = b.dataset.key; savePrefs(); applyPrefs(); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && settingsOpen) closeSettings();
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { var si = q("#search"); if (si) { e.preventDefault(); si.focus(); } }
    });
    var rt = null;
    window.addEventListener("resize", function () {
      remeasure();
      clearTimeout(rt);
      rt = setTimeout(function () { remeasure(); measureBar(); if (grid()) refresh(); }, 320);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { remeasure(); measureBar(); if (grid()) refresh(); });

    applyPrefs();
    initStore();
    initApp();
    applyLang(lang);
    remeasure();
    measureBar();
    setTimeout(function () { remeasure(); measureBar(); }, 350);
  }

  /* language: ?lang= wins for a shared link, then the remembered choice, then the page default */
  (function pickLang() {
    var qs = new URLSearchParams(location.search).get("lang");
    var saved = store(LK);
    lang = LANGS.indexOf(qs) !== -1 ? qs : (LANGS.indexOf(saved) !== -1 ? saved : DEF);
  })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
