/* ==========================================================================
   YouTube Neon Obsidian  ·  custom.js  (v2.1)
   --------------------------------------------------------------------------
   Runs at document_start on https://www.youtube.com/* (see manifest.json).

   What it does
     • Mirrors the saved preferences onto <html> as classes, so custom.css
       does all the styling:   ytn-on · ytn-hide-shorts · ytn-focus · ytn-calm
                               ytn-lite
     • Theme color: turns one accent color (any hex) into the four accent
       tokens the stylesheet uses, with a contrast floor so it stays readable
       on the obsidian background. Written to <html> as CSS variables.
     • Floating pill with five toggles and a color picker (presets, a
       saturation/brightness pad, a hue slider and a hex field). The change
       is revealed as a circle that grows from the swatch you clicked.
     • Lite mode: one switch for older laptops and integrated graphics. It puts
       ytn-lite (no aurora, no blur, no scroll animation) and ytn-calm on <html>,
       and stops the cursor light, the page ease and the theme reveal here.
     • Cursor light on cards: writes the pointer position to the one card
       under the cursor, nothing else.
     • Marks SPA navigation (ytn-nav) so the page can ease between views.
     • Records the page type on <html data-ytn-page="…">.
     • Survives YouTube's single-page navigation. A MutationObserver collects
       only the nodes that changed and tags Shorts inside them when the
       browser is idle. A full pass runs only on navigation or a setting change.
     • Saves everything in chrome.storage.local, kept in sync across tabs.

   The masthead's scroll-linked shrinking is pure CSS now (scroll-driven
   animation), so this file no longer listens to scroll at all.

   Everything lives in one function scope; nothing is added to the page.
   ========================================================================== */

(() => {
  'use strict';

  const FLAG = '__ytNeonObsidian__';
  if (window[FLAG]) return;
  window[FLAG] = true;


  /* 1 ── CONFIG ─────────────────────────────────────────────────────────── */

  const STORAGE_KEY = 'ytNeonPrefs';
  const DEFAULT_ACCENT = '#00d4ff';

  /** What a fresh install starts with. Flip a value to change the default. */
  const DEFAULT_PREFS = Object.freeze({
    neon: true,
    hideShorts: true,
    focus: false,
    motion: true,
    lite: false,
    accent: DEFAULT_ACCENT,
  });

  /** Rows in the pill, top to bottom. `key` must be a boolean key of DEFAULT_PREFS. */
  const OPTIONS = Object.freeze([
    { key: 'neon',       label: 'Neon UI',        hint: 'Restyle YouTube with the neon obsidian theme' },
    { key: 'hideShorts', label: 'Hide Shorts',    hint: 'Hide Shorts shelves and the Shorts link' },
    { key: 'focus',      label: 'Focus mode',     hint: 'Dim the sidebar and comments while watching' },
    { key: 'motion',     label: 'Ambient motion', hint: 'Aurora drift, glow pulses and the light that follows your cursor' },
    { key: 'lite',       label: 'Lite mode',      hint: 'No aurora, no blur, no scroll animation: smoother on older laptops and integrated graphics' },
  ]);
  const TOGGLE_KEYS = Object.freeze(OPTIONS.map((option) => option.key));

  /** Swatches in the color picker. Any other color can be made with the pad. */
  const PRESETS = Object.freeze([
    { name: 'Cyan',    hex: '#00d4ff' },
    { name: 'Azure',   hex: '#4d8dff' },
    { name: 'Violet',  hex: '#a06bff' },
    { name: 'Magenta', hex: '#ff4fd8' },
    { name: 'Rose',    hex: '#ff4d6d' },
    { name: 'Orange',  hex: '#ff8a3d' },
    { name: 'Amber',   hex: '#ffc233' },
    { name: 'Lime',    hex: '#a3f23c' },
    { name: 'Mint',    hex: '#2ee6a6' },
    { name: 'Ice',     hex: '#dbe4f0' },
  ]);

  const ROOT = document.documentElement;
  const CLASS = Object.freeze({
    neon: 'ytn-on',
    shorts: 'ytn-hide-shorts',
    focus: 'ytn-focus',
    calm: 'ytn-calm',       // "Ambient motion" is off (or Lite mode is on)
    lite: 'ytn-lite',       // "Lite mode" is on
    nav: 'ytn-nav',         // a YouTube navigation is in flight
    reveal: 'ytn-vt',       // a theme-change view transition is running
  });
  const ATTR_PAGE = 'data-ytn-page';
  const ATTR_SHORTS = 'data-ytn-shorts';
  const WIDGET_ID = 'ytn-root';
  const SCAN_DELAY_MS = 120;
  const SAVE_DELAY_MS = 250;
  const NAV_FAILSAFE_MS = 3000;
  const MAX_DIRTY_NODES = 400;     // past this a full pass is cheaper than visiting each node

  /** Pages where Shorts are the point, so "Hide Shorts" stays out of the way. */
  const SHORTS_EXEMPT_PAGES = new Set(['shorts', 'channel-shorts', 'history']);

  /* Shorts are found by their links, so this keeps working if YouTube renames
     its elements. A container counts as "Shorts only" when it links to at
     least one /shorts/ page and to no /watch page. */
  const SHORTS_LINK = 'a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"]';
  const WATCH_LINK = 'a[href^="/watch"], a[href^="https://www.youtube.com/watch"]';

  const ITEM_SELECTOR = [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-reel-item-renderer',
    'yt-lockup-view-model',
    'ytm-shorts-lockup-view-model',
    'ytm-shorts-lockup-view-model-v2',
  ].join(',');

  const SHELF_SELECTOR = [
    'ytd-rich-section-renderer',
    'ytd-rich-shelf-renderer',
    'ytd-reel-shelf-renderer',
    'ytd-shelf-renderer',
    'grid-shelf-view-model',
    'yt-horizontal-list-renderer',
  ].join(',');

  const CONTAINER_SELECTOR = `${ITEM_SELECTOR},${SHELF_SELECTOR}`;

  /** The cards custom.css styles. Must stay in step with section 6 there. */
  const CARD_SELECTOR = [
    'ytd-rich-item-renderer:not([is-shelf-item], [is-empty])',
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-playlist-video-renderer',
    'ytd-playlist-renderer',
    'ytd-channel-renderer',
    'ytd-backstage-post-thread-renderer',
    'yt-lockup-view-model:not(ytd-rich-item-renderer *)',
  ].join(',');


  /* 2 ── COLOR MATHS ────────────────────────────────────────────────────────
     Pure functions. One accent goes in; four tokens come out.               */

  const BG_RGB = [5, 5, 8];        // --ytn-bg, #050508
  const MIN_CONTRAST = 4.5;        // WCAG AA, accent against the background
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

  /** "#abc", "abc", "#AABBCC" → "#aabbcc", or null if it is not a hex color. */
  function normaliseHex(value) {
    if (typeof value !== 'string') return null;
    let hex = value.trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) hex = hex.replace(/./g, (c) => c + c);
    return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
  }

  const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const rgbToHex = (rgb) =>
    '#' + rgb.map((c) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, '0')).join('');

  function rgbToHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    const l = (max + min) / 2;
    let hue = 0;
    let sat = 0;
    if (d > 0) {
      sat = d / (1 - Math.abs(2 * l - 1));
      if (max === r) hue = ((g - b) / d) % 6;
      else if (max === g) hue = (b - r) / d + 2;
      else hue = (r - g) / d + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }
    return [hue, sat, l];
  }

  function sectorToRgb(hue, c, x, m) {
    const h6 = ((hue % 360) + 360) % 360 / 60;
    const [r, g, b] =
      h6 < 1 ? [c, x, 0] : h6 < 2 ? [x, c, 0] : h6 < 3 ? [0, c, x] :
      h6 < 4 ? [0, x, c] : h6 < 5 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  function hslToRgb(hue, sat, light) {
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((((hue % 360) + 360) % 360) / 60) % 2 - 1));
    return sectorToRgb(hue, c, x, light - c / 2);
  }

  function hsvToRgb(hue, sat, val) {
    const c = val * sat;
    const x = c * (1 - Math.abs(((((hue % 360) + 360) % 360) / 60) % 2 - 1));
    return sectorToRgb(hue, c, x, val - c);
  }

  function rgbToHsv([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let hue = 0;
    if (d > 0) {
      if (max === r) hue = ((g - b) / d) % 6;
      else if (max === g) hue = (b - r) / d + 2;
      else hue = (r - g) / d + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }
    return [hue, max === 0 ? 0 : d / max, max];
  }

  function luminance([r, g, b]) {
    const lin = (c) => {
      c /= 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  const BG_LUMINANCE = luminance(BG_RGB);
  const contrastOnBg = (rgb) => (luminance(rgb) + 0.05) / (BG_LUMINANCE + 0.05);

  /**
   * Raises lightness until the color reads on the obsidian background. The test is made on the
   * 8-bit color that will actually be used: rounding a passing float color can land just under 4.5.
   */
  function lift(hue, sat, light) {
    const eightBit = (l) => hslToRgb(hue, sat, l).map((c) => clamp(Math.round(c), 0, 255));
    let lifted = false;
    while (light < 0.98 && contrastOnBg(eightBit(light)) < MIN_CONTRAST) {
      light += 0.01;
      lifted = true;
    }
    return { rgb: eightBit(light), light, lifted };
  }

  /** The stock cyan keeps its hand-tuned values, so an untouched install looks exactly as before. */
  const DEFAULT_THEME = Object.freeze({
    accent: '#00d4ff',
    accent2: '#0088ff',
    hot: '#00f0ff',
    accent3: '#6366f1',
    lifted: false,
  });

  const themeCache = new Map();

  /** accent → { accent, accent2 (cooler), hot (brighter), accent3 (aurora second hue), lifted } */
  function deriveTheme(hex) {
    if (hex === DEFAULT_ACCENT) return DEFAULT_THEME;
    let theme = themeCache.get(hex);
    if (theme) return theme;

    const [hue, sat, light] = rgbToHsl(hexToRgb(hex));
    const base = lift(hue, sat, light);
    const cool = lift(hue + 18, sat, Math.max(base.light - 0.02, 0));
    const hot = lift(hue - 6, sat, Math.min(base.light + 0.04, 0.95));
    const aurora = hslToRgb(hue + 49, 0.84 * clamp(sat, 0, 1), 0.67);

    theme = Object.freeze({
      accent: rgbToHex(base.rgb),
      accent2: rgbToHex(cool.rgb),
      hot: rgbToHex(hot.rgb),
      accent3: rgbToHex(aurora),
      lifted: base.lifted,
    });
    if (themeCache.size >= 64) themeCache.delete(themeCache.keys().next().value);
    themeCache.set(hex, theme);
    return theme;
  }


  /* 3 ── STATE ──────────────────────────────────────────────────────────── */

  let state = { ...DEFAULT_PREFS };
  let page = detectPage(location.pathname);
  let lastHref = location.href;
  let widget = null;          // see buildWidget()
  let tornDown = false;

  let scanTimer = 0;
  let idleHandle = 0;
  let saveTimer = 0;
  let navTimer = 0;
  let ignoreStorageUntil = 0;
  let fullScan = true;
  const dirty = new Set();    // nodes added or re-linked since the last scan

  const picker = { h: 190, s: 1, v: 1 };   // HSV of the color being edited
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = [];       // [target, type, handler, options]; removed on teardown

  function on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    listeners.push([target, type, handler, options]);
  }

  /** Maps a pathname to a short page name used by the CSS and the Shorts rules. */
  function detectPage(pathname) {
    if (pathname === '/') return 'home';
    if (pathname.startsWith('/watch') || pathname.startsWith('/live/')) return 'watch';
    if (pathname.startsWith('/shorts')) return 'shorts';
    if (pathname.startsWith('/results')) return 'search';
    if (pathname.startsWith('/feed/subscriptions')) return 'subscriptions';
    if (pathname.startsWith('/feed/history')) return 'history';
    if (pathname.startsWith('/feed/')) return 'feed';
    if (pathname.startsWith('/playlist')) return 'playlist';
    if (/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)\/shorts\/?$/.test(pathname)) return 'channel-shorts';
    if (/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/.test(pathname)) return 'channel';
    return 'other';
  }

  /** Motion that moves without being asked for needs the setting on, Lite mode off and no OS-level objection. */
  const canAnimate = () => state.neon && state.motion && !state.lite && !reducedMotion.matches;


  /* 4 ── STORAGE ────────────────────────────────────────────────────────── */

  /** After an extension reload, scripts in already-open tabs lose chrome.*. */
  function extensionAlive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  /** Accepts anything, returns a complete and valid prefs object. */
  function normalise(raw) {
    const prefs = { ...DEFAULT_PREFS };
    if (raw && typeof raw === 'object') {
      for (const key of TOGGLE_KEYS) {
        if (typeof raw[key] === 'boolean') prefs[key] = raw[key];
      }
      const accent = normaliseHex(raw.accent);
      if (accent) prefs.accent = accent;
    }
    return prefs;
  }

  async function loadPrefs() {
    if (!extensionAlive()) return;
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      state = normalise(stored[STORAGE_KEY]);
    } catch (error) {
      handleContextError(error);
    }
  }

  async function savePrefs() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (!extensionAlive()) return;
    // chrome.storage.onChanged also fires in the tab that wrote. Ignore that
    // echo, or it could replace a color you are still dragging.
    ignoreStorageUntil = Date.now() + 400;
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: state });
    } catch (error) {
      handleContextError(error);
    }
  }

  /** For drags and typing: one write when the hand stops. */
  function savePrefsSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePrefs, SAVE_DELAY_MS);
  }

  function handleContextError(error) {
    if (/context invalidated/i.test(String(error && error.message))) teardown();
  }

  /** Another tab changed a preference. */
  function onStorageChanged(changes, area) {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    if (Date.now() < ignoreStorageUntil) return;
    state = normalise(changes[STORAGE_KEY].newValue);
    applyState();
  }


  /* 5 ── APPLYING STATE TO THE PAGE ─────────────────────────────────────── */

  /** Idempotent: toggling a class to the value it already has changes nothing. */
  function applyRootClasses() {
    ROOT.classList.toggle(CLASS.neon, state.neon);
    ROOT.classList.toggle(CLASS.shorts, state.hideShorts && !SHORTS_EXEMPT_PAGES.has(page));
    ROOT.classList.toggle(CLASS.focus, state.focus && page === 'watch');
    ROOT.classList.toggle(CLASS.lite, state.lite);
    // Lite mode implies "calm": everything custom.css gates on Ambient motion stops with it,
    // while the saved Ambient motion value is left alone and comes back with Lite mode off.
    ROOT.classList.toggle(CLASS.calm, !state.motion || state.lite);
  }

  const THEME_VARS = ['--ytn-accent', '--ytn-accent-2', '--ytn-accent-hot', '--ytn-accent-3'];

  /** Writes the four accent tokens to <html>. The stock cyan removes them, so the stylesheet's own values apply. */
  function applyTheme() {
    if (state.accent === DEFAULT_ACCENT) {
      for (const name of THEME_VARS) ROOT.style.removeProperty(name);
      return;
    }
    const theme = deriveTheme(state.accent);
    ROOT.style.setProperty('--ytn-accent', theme.accent);
    ROOT.style.setProperty('--ytn-accent-2', theme.accent2);
    ROOT.style.setProperty('--ytn-accent-hot', theme.hot);
    ROOT.style.setProperty('--ytn-accent-3', theme.accent3);
  }

  function applyState() {
    applyRootClasses();
    applyTheme();
    if (!canAnimate()) releaseSpotlight();
    syncWidget();
    fullScan = true;
    scheduleScan();
  }

  function syncPage() {
    lastHref = location.href;
    page = detectPage(location.pathname);
    if (ROOT.getAttribute(ATTR_PAGE) !== page) ROOT.setAttribute(ATTR_PAGE, page);
    applyRootClasses();
    fullScan = true;
  }

  function toggle(key) {
    if (!TOGGLE_KEYS.includes(key)) return;
    if (key === 'motion' && state.lite) return;   // Lite mode owns motion while it is on (the row is shown as off)
    state = { ...state, [key]: !state[key] };
    applyState();
    savePrefs();
  }

  const hitsElement = (element, { clientX, clientY }) => {
    const rect = element.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  };

  /** True for a pointer event that, during a reveal, is really aimed at the pill. */
  const overPillDuringReveal = (event) =>
    Boolean(widget) && ROOT.classList.contains(CLASS.reveal) &&
    [widget.fab, widget.root.querySelector('.ytn-panel')].some((part) => hitsElement(part, event));

  /** Circle that grows from (x, y) and paints the new color over the old one. */
  let revealRun = 0;
  function revealTheme(origin, update) {
    const radius = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    );
    const run = ++revealRun;
    ROOT.style.setProperty('--ytn-vt-x', `${Math.round(origin.x)}px`);
    ROOT.style.setProperty('--ytn-vt-y', `${Math.round(origin.y)}px`);
    ROOT.style.setProperty('--ytn-vt-r', `${Math.ceil(radius)}px`);
    ROOT.classList.add(CLASS.reveal);
    try {
      const transition = document.startViewTransition(update);
      transition.ready.catch(() => {});
      transition.finished.catch(() => {}).finally(() => {
        // A newer reveal replaced this one (rapid clicks): it cleans up, not this one.
        if (run !== revealRun) return;
        ROOT.classList.remove(CLASS.reveal);
        for (const name of ['--ytn-vt-x', '--ytn-vt-y', '--ytn-vt-r']) ROOT.style.removeProperty(name);
      });
    } catch {
      ROOT.classList.remove(CLASS.reveal);
      update();
    }
  }

  /**
   * Changes the accent. With `reveal` ({x, y}) and motion allowed, the change
   * plays as a circular reveal; without it (dragging, typing) it is instant.
   */
  function setAccent(value, { reveal = null, persist = true } = {}) {
    const hex = normaliseHex(value);
    if (!hex || hex === state.accent) return;
    const update = () => {
      state.accent = hex;
      applyTheme();
      syncWidget();
    };
    if (reveal && canAnimate() && typeof document.startViewTransition === 'function') {
      revealTheme(reveal, update);
    } else {
      update();
    }
    if (persist) savePrefsSoon();
  }


  /* 6 ── SHORTS TAGGING ─────────────────────────────────────────────────────
     custom.css already hides the containers YouTube is known to use. This adds
     a data attribute to anything else that holds only Shorts, and to the empty
     wrappers around it. It works on the nodes that changed, not the page.    */

  const isShortsOnly = (node) =>
    node.querySelector(SHORTS_LINK) !== null && node.querySelector(WATCH_LINK) === null;

  /** From a Shorts link, climb through item and shelf containers for as long as they hold nothing else. */
  function tagFromLink(link) {
    let node = link.parentElement;
    while (node && (node = node.closest(CONTAINER_SELECTOR))) {
      if (!isShortsOnly(node)) break;
      if (!node.hasAttribute(ATTR_SHORTS)) node.setAttribute(ATTR_SHORTS, '');
      node = node.parentElement;
    }
  }

  /** YouTube recycles elements for new data, so drop tags that no longer hold. */
  function untagStale(root) {
    for (let node = root.closest(`[${ATTR_SHORTS}]`); node; node = node.parentElement && node.parentElement.closest(`[${ATTR_SHORTS}]`)) {
      if (!isShortsOnly(node)) node.removeAttribute(ATTR_SHORTS);
    }
    for (const node of root.querySelectorAll(`[${ATTR_SHORTS}]`)) {
      if (!isShortsOnly(node)) node.removeAttribute(ATTR_SHORTS);
    }
  }

  function tagShortsIn(root) {
    untagStale(root);
    if (root.matches(SHORTS_LINK)) tagFromLink(root);
    for (const link of root.querySelectorAll(SHORTS_LINK)) tagFromLink(link);
  }

  function tagShortsEverywhere() {
    for (const node of document.querySelectorAll(`[${ATTR_SHORTS}]`)) {
      if (!isShortsOnly(node)) node.removeAttribute(ATTR_SHORTS);
    }
    for (const link of document.querySelectorAll(SHORTS_LINK)) tagFromLink(link);
  }


  /* 7 ── FLOATING CONTROL PILL ──────────────────────────────────────────────
     Built with DOM calls rather than innerHTML, which YouTube's Trusted Types
     policy would reject. Styles go through the CSSOM, not style="" attributes,
     so a strict page CSP cannot block them.                                  */

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs || {})) {
      if (name === 'style' && value && typeof value === 'object') {
        for (const [prop, val] of Object.entries(value)) node.style.setProperty(prop, val);
      } else {
        node.setAttribute(name, value);
      }
    }
    node.append(...children);
    return node;
  }

  function icon(shapes) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    const attrs = {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    };
    for (const [name, value] of Object.entries(attrs)) svg.setAttribute(name, value);
    for (const [tag, shapeAttrs] of shapes) {
      const shape = document.createElementNS(SVG_NS, tag);
      for (const [name, value] of Object.entries(shapeAttrs)) shape.setAttribute(name, value);
      svg.append(shape);
    }
    return svg;
  }

  const ICONS = {
    bolt: () => icon([['polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }]]),
    chevron: () => icon([['polyline', { points: '6 9 12 15 18 9' }]]),
    reset: () => icon([['path', { d: 'M3 12a9 9 0 1 0 3-6.7' }], ['polyline', { points: '3 4 3 9 8 9' }]]),
  };

  const centreOf = (element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  /** Saturation/brightness pad, hue slider and hex field. */
  function buildPicker() {
    const thumb = h('span', { class: 'ytn-pad-thumb', 'aria-hidden': 'true' });
    const pad = h('div', {
      class: 'ytn-pad',
      tabindex: '0',
      role: 'slider',
      'aria-label': 'Saturation and brightness',
      'aria-roledescription': 'color pad',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
    }, thumb);

    const hue = h('input', {
      class: 'ytn-hue',
      type: 'range',
      min: '0',
      max: '360',
      step: '1',
      value: String(picker.h),
      'aria-label': 'Hue',
    });

    const hex = h('input', {
      class: 'ytn-hex',
      type: 'text',
      maxlength: '7',
      spellcheck: 'false',
      autocomplete: 'off',
      'aria-label': 'Hex color',
    });

    const reset = h('button', { class: 'ytn-reset', type: 'button', title: 'Back to neon cyan', 'aria-label': 'Reset to neon cyan' }, ICONS.reset());
    const note = h('p', { class: 'ytn-note', 'aria-live': 'polite' });

    const commit = () => setAccent(rgbToHex(hsvToRgb(picker.h, picker.s, picker.v)));

    // Pad: pointer drag with capture, plus arrow keys.
    const fromPointer = (event) => {
      const rect = pad.getBoundingClientRect();
      picker.s = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      picker.v = 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1);
      commit();
      syncPicker();
    };
    pad.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      pad.setPointerCapture(event.pointerId);
      pad.dataset.drag = 'true';
      fromPointer(event);
      event.preventDefault();
    });
    pad.addEventListener('pointermove', (event) => {
      if (pad.dataset.drag === 'true') fromPointer(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      pad.addEventListener(type, () => {
        delete pad.dataset.drag;
      });
    }
    pad.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 0.1 : 0.02;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      picker.s = clamp(picker.s + move[0], 0, 1);
      picker.v = clamp(picker.v + move[1], 0, 1);
      commit();
      syncPicker();
    });

    hue.addEventListener('input', () => {
      picker.h = Number(hue.value);
      commit();
      syncPicker();
    });

    // Six digits apply as you type. A three-digit shorthand ("f80") waits for Enter or blur,
    // otherwise typing ff0000 would flash yellow on the way past "ff0".
    hex.addEventListener('input', () => {
      const typed = normaliseHex(hex.value);
      hex.setAttribute('aria-invalid', String(!typed));
      if (!typed || !/^#?[0-9a-f]{6}$/i.test(hex.value.trim())) return;
      adoptPicker(typed);
      setAccent(typed);
      syncPicker({ keepHex: true });
    });
    hex.addEventListener('change', () => {
      const typed = normaliseHex(hex.value);
      if (typed) {
        adoptPicker(typed);
        setAccent(typed);
        hex.value = typed.slice(1).toUpperCase();
      }
      syncPicker({ keepHex: Boolean(typed) });
    });
    hex.addEventListener('blur', () => syncPicker());

    const swatches = PRESETS.map(({ name, hex: value }) =>
      h('button', {
        class: 'ytn-swatch',
        type: 'button',
        'data-hex': value,
        'aria-pressed': 'false',
        'aria-label': name,
        title: name,
        style: { '--c': value },
      }),
    );

    const grid = h('div', { class: 'ytn-swatches', role: 'group', 'aria-label': 'Preset colors' }, ...swatches);
    const hexRow = h('div', { class: 'ytn-hex-row' }, h('span', { class: 'ytn-hash', 'aria-hidden': 'true' }, '#'), hex, reset);
    const inner = h('div', { class: 'ytn-theme-inner' }, grid, pad, hue, hexRow, note);
    return { inner, swatches, pad, hue, hex, note, reset };
  }

  /** Sets the picker's HSV from a hex, keeping the old hue when the color has none (grey, black, white). */
  function adoptPicker(hex) {
    const [hue, sat, val] = rgbToHsv(hexToRgb(hex));
    if (sat > 0.001 && val > 0.001) picker.h = hue;
    picker.s = sat;
    picker.v = val;
  }

  function buildWidget() {
    const buttons = {};
    for (const { key, label, hint } of OPTIONS) {
      buttons[key] = h(
        'button',
        { class: 'ytn-opt', type: 'button', 'data-key': key, 'aria-pressed': 'false', title: hint },
        h('span', { class: 'ytn-lamp', 'aria-hidden': 'true' }),
        h('span', { class: 'ytn-opt-label' }, label),
      );
    }

    const pickerParts = buildPicker();
    const themeDot = h('span', { class: 'ytn-theme-dot', 'aria-hidden': 'true' });
    const themeToggle = h(
      'button',
      {
        class: 'ytn-theme-toggle',
        type: 'button',
        'aria-expanded': 'false',
        'aria-controls': 'ytn-theme',
        title: 'Choose the accent color',
      },
      themeDot,
      h('span', { class: 'ytn-opt-label' }, 'Theme color'),
      h('span', { class: 'ytn-chevron', 'aria-hidden': 'true' }, ICONS.chevron()),
    );
    const theme = h('div', { class: 'ytn-theme', id: 'ytn-theme', 'data-open': 'false' }, pickerParts.inner);

    const panel = h(
      'div',
      { class: 'ytn-panel', id: 'ytn-panel', role: 'group', 'aria-label': 'YouTube Neon controls' },
      ...Object.values(buttons),
      h('div', { class: 'ytn-sep', role: 'separator' }),
      themeToggle,
      theme,
    );

    const fab = h(
      'button',
      {
        class: 'ytn-fab',
        type: 'button',
        'aria-expanded': 'false',
        'aria-controls': 'ytn-panel',
        'aria-label': 'Neon controls',
        title: 'Neon controls',
      },
      ICONS.bolt(),
    );

    const root = h(
      'div',
      {
        id: WIDGET_ID,
        'data-open': 'false',
        'data-neon': 'on',
        'data-fs': String(Boolean(document.fullscreenElement)),
      },
      fab,     // first in the DOM so Tab goes button → options; custom.css puts the panel above it
      panel,
    );

    root.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const option = target.closest('.ytn-opt');
      if (option) {
        toggle(option.dataset.key);
      } else if (target.closest('.ytn-fab')) {
        setOpen(root.dataset.open !== 'true');
      } else if (target.closest('.ytn-theme-toggle')) {
        setThemeOpen(theme.dataset.open !== 'true');
      } else if (target.closest('.ytn-swatch')) {
        const swatch = target.closest('.ytn-swatch');
        setAccent(swatch.dataset.hex, { reveal: centreOf(swatch) });
      } else if (target.closest('.ytn-reset')) {
        setAccent(DEFAULT_ACCENT, { reveal: centreOf(pickerParts.reset) });
      }
    });

    // Keys typed inside the pill must not trigger YouTube's player shortcuts.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      root.addEventListener(type, (event) => event.stopPropagation());
    }

    return { root, fab, buttons, theme, themeToggle, themeDot, ...pickerParts };
  }

  function setOpen(open) {
    if (!widget) return;
    widget.root.dataset.open = String(open);
    widget.fab.setAttribute('aria-expanded', String(open));
  }

  function setThemeOpen(open) {
    if (!widget) return;
    widget.theme.dataset.open = String(open);
    widget.themeToggle.setAttribute('aria-expanded', String(open));
  }

  /** Pad, slider and hex field follow the accent. Dragging owns them while it runs. */
  function syncPicker({ keepHex = false } = {}) {
    if (!widget) return;
    const { inner, pad, hue, hex, note } = widget;

    const current = rgbToHex(hsvToRgb(picker.h, picker.s, picker.v));
    if (current !== state.accent) adoptPicker(state.accent);   // changed elsewhere: another tab, preset, reset

    // On the wrapper, so the pad, its thumb and the hue slider's thumb all inherit them.
    inner.style.setProperty('--h', String(Math.round(picker.h)));
    inner.style.setProperty('--s', (picker.s * 100).toFixed(1));
    inner.style.setProperty('--v', (picker.v * 100).toFixed(1));
    inner.style.setProperty('--c', state.accent);
    pad.setAttribute('aria-valuenow', String(Math.round(picker.s * 100)));
    pad.setAttribute('aria-valuetext', `Saturation ${Math.round(picker.s * 100)} percent, brightness ${Math.round(picker.v * 100)} percent`);
    hue.value = String(Math.round(picker.h));
    if (!keepHex && document.activeElement !== hex) {
      hex.value = state.accent.slice(1).toUpperCase();
      hex.setAttribute('aria-invalid', 'false');
    } else if (!keepHex) {
      hex.setAttribute('aria-invalid', String(!normaliseHex(hex.value)));
    }
    note.textContent = deriveTheme(state.accent).lifted ? 'Lightened to stay readable.' : '';
  }

  function syncWidget() {
    if (!widget) return;
    for (const { key } of OPTIONS) {
      // "Ambient motion" reads as off, and is not clickable, while Lite mode is on.
      const locked = key === 'motion' && state.lite;
      widget.buttons[key].setAttribute('aria-pressed', String(state[key] && !locked));
      if (locked) widget.buttons[key].setAttribute('aria-disabled', 'true');
      else widget.buttons[key].removeAttribute('aria-disabled');
    }
    widget.root.dataset.neon = state.neon ? 'on' : 'off';
    for (const swatch of widget.swatches) {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.hex === state.accent));
    }
    widget.themeDot.style.setProperty('--c', deriveTheme(state.accent).accent);
    syncPicker();
  }

  /** Adds the pill once <body> exists, and again if YouTube ever removes it. */
  function ensureWidget() {
    if (!document.body) return;
    if (!widget) widget = buildWidget();
    if (!widget.root.isConnected) {
      document.body.append(widget.root);
      syncWidget();
    }
  }


  /* 8 ── CURSOR LIGHT ───────────────────────────────────────────────────────
     custom.css draws a soft rim on the hovered card. The only job here is to
     tell that one card where the pointer is, once per frame.                 */

  let spotCard = null;
  let spotX = 0;
  let spotY = 0;
  let spotFrame = 0;

  function paintSpotlight() {
    spotFrame = 0;
    if (!spotCard) return;
    const rect = spotCard.getBoundingClientRect();
    spotCard.style.setProperty('--ytn-mx', `${(spotX - rect.left).toFixed(1)}px`);
    spotCard.style.setProperty('--ytn-my', `${(spotY - rect.top).toFixed(1)}px`);
  }

  function releaseSpotlight() {
    if (spotFrame) cancelAnimationFrame(spotFrame);
    spotFrame = 0;
    if (spotCard) {
      spotCard.style.removeProperty('--ytn-mx');
      spotCard.style.removeProperty('--ytn-my');
    }
    spotCard = null;
  }

  function onPointerMove(event) {
    if (event.pointerType !== 'mouse' || !canAnimate()) return;
    const card = event.target instanceof Element ? event.target.closest(CARD_SELECTOR) : null;
    if (card !== spotCard) {
      releaseSpotlight();
      spotCard = card;
    }
    if (!card) return;
    spotX = event.clientX;
    spotY = event.clientY;
    if (!spotFrame) spotFrame = requestAnimationFrame(paintSpotlight);
  }


  /* 9 ── NAVIGATION EASING ──────────────────────────────────────────────────
     custom.css dips the page while YouTube loads the next view and brings it
     back when the view is ready. A timer clears the dip if no finish event
     ever comes.                                                              */

  function endNavigation() {
    clearTimeout(navTimer);
    navTimer = 0;
    ROOT.classList.remove(CLASS.nav);
  }

  function beginNavigation() {
    if (page === 'shorts' || !state.neon || state.lite || reducedMotion.matches) return;   // Shorts fire navigation events as you swipe
    ROOT.classList.add(CLASS.nav);
    clearTimeout(navTimer);
    navTimer = setTimeout(endNavigation, NAV_FAILSAFE_MS);
  }


  /* 10 ── SCANNING (MutationObserver safety net) ───────────────────────────── */

  function scan() {
    idleHandle = 0;
    if (tornDown) return;
    if (!extensionAlive()) {
      teardown();
      return;
    }
    if (location.href !== lastHref) syncPage();   // navigation whose event we missed
    applyRootClasses();
    ensureWidget();

    if (state.hideShorts && !SHORTS_EXEMPT_PAGES.has(page)) {
      if (fullScan) {
        tagShortsEverywhere();
      } else {
        for (const node of dirty) {
          if (node.isConnected) tagShortsIn(node);
        }
      }
    }
    dirty.clear();
    fullScan = false;
  }

  /** YouTube mutates the DOM constantly; collapse bursts into one scan, run when the browser is idle. */
  function scheduleScan() {
    if (scanTimer || idleHandle || tornDown) return;
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      if (typeof requestIdleCallback === 'function') {
        idleHandle = requestIdleCallback(scan, { timeout: 500 });
      } else {
        idleHandle = 1;
        setTimeout(scan, 0);
      }
    }, SCAN_DELAY_MS);
  }

  const domObserver = new MutationObserver((records) => {
    if (!fullScan && state.hideShorts && !SHORTS_EXEMPT_PAGES.has(page)) {
      for (const record of records) {
        if (record.type === 'attributes') {
          dirty.add(record.target);
        } else {
          for (const node of record.addedNodes) {
            if (node.nodeType === 1) dirty.add(node);
          }
        }
      }
      if (dirty.size > MAX_DIRTY_NODES) {
        dirty.clear();
        fullScan = true;
      }
    }
    scheduleScan();
  });

  // If YouTube rewrites <html class> or <html style>, put our state back.
  const rootObserver = new MutationObserver(() => {
    applyRootClasses();
    applyTheme();
  });


  /* 11 ── LIFECYCLE ──────────────────────────────────────────────────────── */

  /** Leaves the page as plain YouTube. Used when the extension was reloaded. */
  function teardown() {
    if (tornDown) return;
    tornDown = true;
    clearTimeout(scanTimer);
    clearTimeout(saveTimer);
    clearTimeout(navTimer);
    if (idleHandle && typeof cancelIdleCallback === 'function') cancelIdleCallback(idleHandle);
    releaseSpotlight();
    domObserver.disconnect();
    rootObserver.disconnect();
    for (const [target, type, handler, options] of listeners) {
      target.removeEventListener(type, handler, options);
    }
    listeners.length = 0;
    try {
      chrome.storage.onChanged.removeListener(onStorageChanged);
    } catch {
      /* extension context is already gone */
    }
    if (widget) widget.root.remove();
    ROOT.classList.remove(...Object.values(CLASS));
    for (const name of [...THEME_VARS, '--ytn-vt-x', '--ytn-vt-y', '--ytn-vt-r']) ROOT.style.removeProperty(name);
    ROOT.removeAttribute(ATTR_PAGE);
    dirty.clear();
    window[FLAG] = false;
  }

  function start() {
    // Optimistic first paint: apply the defaults now so stock YouTube never
    // flashes. The saved preferences replace them as soon as storage answers.
    syncPage();
    applyTheme();

    // YouTube's own navigation signals (SPA). Capture phase on window sees
    // the event wherever it is dispatched.
    const onNavigate = () => {
      endNavigation();
      syncPage();
      scheduleScan();
    };
    on(window, 'yt-navigate-start', beginNavigation, true);
    on(window, 'yt-navigate-finish', onNavigate, true);
    on(window, 'yt-navigate-error', endNavigation, true);
    on(window, 'yt-page-data-updated', onNavigate, true);
    on(window, 'popstate', onNavigate);

    on(document, 'pointermove', onPointerMove, { passive: true });

    // Pill behaviour: close on outside click or Escape; hide in fullscreen.
    on(document, 'pointerdown', (event) => {
      if (widget && widget.root.dataset.open === 'true' && !event.composedPath().includes(widget.root) && !overPillDuringReveal(event)) {
        setOpen(false);
      }
    }, true);

    // While a reveal plays the browser hit-tests its snapshots, not the page, so a click on the pill
    // lands on <html>. Hand it to the control under the pointer so swatches can be tapped in a row.
    on(document, 'click', (event) => {
      if (event.target !== ROOT || !overPillDuringReveal(event)) return;
      const control = [...widget.root.querySelectorAll('button')].find((button) => hitsElement(button, event) && getComputedStyle(button).visibility !== 'hidden');
      if (control) control.click();
    }, true);

    on(document, 'keydown', (event) => {
      if (event.key !== 'Escape' || !widget || widget.root.dataset.open !== 'true') return;
      const focusWasInside = widget.root.contains(document.activeElement);
      setOpen(false);
      if (focusWasInside) widget.fab.focus();
    }, true);

    on(document, 'fullscreenchange', () => {
      if (widget) widget.root.dataset.fs = String(Boolean(document.fullscreenElement));
    });

    // childList catches new cards; `href` catches Polymer recycling a card for a
    // different video (the same element, new link), which adds or removes nothing.
    domObserver.observe(ROOT, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    rootObserver.observe(ROOT, { attributes: true, attributeFilter: ['class', 'style'] });

    if (document.readyState === 'loading') {
      on(document, 'DOMContentLoaded', () => scan(), { once: true });
    } else {
      scan();
    }

    try {
      chrome.storage.onChanged.addListener(onStorageChanged);
    } catch (error) {
      handleContextError(error);
    }

    loadPrefs().then(() => {
      if (tornDown) return;
      applyState();
      scan();
    });
  }

  start();
})();
