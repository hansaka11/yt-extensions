# YouTube Neon Obsidian

![Manifest V3](https://img.shields.io/badge/Manifest-V3-0e7490?style=flat-square&labelColor=0c0f17)
![Chrome, Edge and Brave 120+](https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Brave-120%2B-0e7490?style=flat-square&labelColor=0c0f17)
![Version 2.1.0](https://img.shields.io/badge/version-2.1.0-0e7490?style=flat-square&labelColor=0c0f17)
![MIT license](https://img.shields.io/badge/license-MIT-0e7490?style=flat-square&labelColor=0c0f17)

**A neon-on-obsidian restyle of desktop YouTube.** Floating glass bars, a slow ambient aurora, a player that sits in its own glass capsule, a theme color you can change in two clicks, and a Lite mode for older PCs.

It is one stylesheet and one small content script. Everything runs inside your browser: no accounts, no tracking, no network requests.

- [Key features](#key-features)
- [Screenshots](#screenshots)
- [Installation](#installation-chrome-edge-brave)
- [Using the control pill](#using-the-control-pill)
- [Lite mode and performance](#lite-mode-and-performance)
- [Customization](#customization)
- [Project structure](#project-structure)
- [Compatibility and privacy](#compatibility-and-privacy)
- [Troubleshooting](#troubleshooting)
- [Changelog](#changelog)
- [License](#license)

---

## Key features

- **Neon Obsidian palette.** A near-black canvas (`#050508`), slate surfaces and one electric accent, cyan by default. The accent drives the glows, focus rings, scrubber and active states. Every color is a CSS variable, so the whole look can be retuned in one place.
- **Ambient aurora.** Two soft gradient lights drift behind the page. They move with `transform` only, with no `filter: blur()` and no `will-change`, so they stay on the GPU compositor and cost the CPU nothing.
- **Floating glass masthead and sidebar.** The top bar floats as a rounded glass bar and condenses as you scroll, using the browser's own scroll-driven animation instead of a scroll listener. The search box is one pill: a flush search button on the right, and a mic circle with exactly the same height beside it. The sidebar is a rounded, translucent card that lets the aurora show through, and it blurs what is behind it when it opens as an overlay drawer.
- **Glass player capsule.** The control bar floats above the bottom edge inside a balanced glass capsule, with equal padding on both sides. Play, volume, time, the autoplay toggle and the right-hand icons share one midline. YouTube keeps control of the bar's width, position and progress bar. Seek-preview thumbnails keep YouTube's own storyboard image inside a glass frame, with a readable timestamp chip.
- **Shorts hider.** Removes Shorts shelves, Shorts in feeds and search results, and the Shorts link in the sidebar. On by default.
- **Focus mode.** On watch pages it dims the related videos, the comments and the sidebar until you hover or focus them, so the video gets all the attention.
- **Theme color picker.** Ten presets plus a free picker (saturation and brightness pad, hue slider, hex field). One color becomes the four accent tokens, with a contrast floor so it stays readable on the dark background. The change is revealed as a circle growing from the swatch you clicked.
- **Built for low-end machines.** Glass blur is used only on floating and overlay surfaces, never on feed cards or comments. Every animation that runs forever animates `transform` or `opacity` only. One switch, **Lite mode**, removes the aurora, every blur and the scroll animations. See [Lite mode and performance](#lite-mode-and-performance).
- **Accessible by default.** `prefers-reduced-motion` is respected, keyboard focus is always visible, and your choices are saved and kept in sync across open tabs.

---

## Screenshots

<!--
  Add your own PNGs to docs/screenshots/ using the file names below and the images will appear.
  Suggested captures (1440 px wide looks good):
    home-feed.png       the home page, scrolled to the top, with the aurora visible
    watch-page.png      a watch page with the player controls showing
    player-capsule.png  the control bar and a seek preview, cropped to the bottom of the player
    control-pill.png    the pill open, with the theme color picker expanded
    lite-mode.png       the same page with Lite mode on
-->

### Home feed

![Home feed with the floating glass masthead, aurora and neon cards](docs/screenshots/home-feed.png)

### Watch page

![Watch page with the glass player capsule and the neon Subscribe button](docs/screenshots/watch-page.png)

### Player capsule and seek preview

![Player control capsule with a seek-preview thumbnail](docs/screenshots/player-capsule.png)

### Control pill and theme colors

![Control pill with the theme color picker open](docs/screenshots/control-pill.png)

### Lite mode

![The same page in Lite mode: no aurora, no blur](docs/screenshots/lite-mode.png)

---

## Installation (Chrome, Edge, Brave)

The extension is not on a web store yet, so you load it from a folder. It takes about a minute and works the same way in every Chromium browser.

| Browser | Extensions page | Where the Developer mode switch is |
| --- | --- | --- |
| Google Chrome | `chrome://extensions` | top right |
| Microsoft Edge | `edge://extensions` | left sidebar |
| Brave | `brave://extensions` | top right |

**1. Get the files.**
Click **Code → Download ZIP** on this page and extract it, or clone the repository:

```bash
git clone https://github.com/YOUR-USERNAME/youtube-neon-obsidian.git
```

Keep the folder somewhere permanent. The browser loads the extension from it, so if you move or delete the folder the extension stops working.

**2. Open the extensions page.**
Paste the address from the table above into a new tab.

**3. Turn on Developer mode.**
Use the switch shown in the table.

**4. Load the extension.**
Click **Load unpacked** and choose the folder that **contains `manifest.json`**. That is the folder with `custom.css`, `custom.js` and `icons/` in it, not its parent.

**5. Open YouTube.**
Go to <https://www.youtube.com>. If a YouTube tab was already open, reload it. The neon theme applies straight away, and a small glowing ring appears in the bottom-right corner. That is the [control pill](#using-the-control-pill).

**Updating.** Replace the files (or run `git pull`), open the extensions page, click the reload arrow on the extension's card, then reload your YouTube tabs.

**Uninstalling.** Click **Remove** on the extension's card. Your saved settings are deleted with it.

---

## Using the control pill

The glowing ring in the bottom-right corner opens the pill. It fades back while you are not using it, hides in fullscreen, and closes with **Esc** or a click outside.

| Row | What it does |
| --- | --- |
| **Neon UI** | The master switch. Off gives you stock YouTube back, instantly. |
| **Hide Shorts** | Removes Shorts shelves, results and the sidebar link. |
| **Focus mode** | Dims the sidebar, related videos and comments on watch pages until you hover them. |
| **Ambient motion** | The aurora drift, glow pulses and the light that follows your cursor over cards. |
| **Lite mode** | No aurora, no blur, no scroll animation. For older laptops and integrated graphics. |
| **Theme color** | Ten presets plus a free picker. *Cyan* and *Reset* restore the colors in `custom.css`. |

Your choices are saved in the browser and shared between tabs.

---

## Lite mode and performance

Turn on **Lite mode** in the pill if scrolling stutters, the fans spin up, or the laptop is a few years old. It takes effect without a reload.

**What Lite mode switches off, and why**

- **The aurora.** Two viewport-sized gradient layers that the GPU recomposites for as long as the tab is open. In Lite mode they are removed rather than paused, and a soft static glow takes their place.
- **Every `backdrop-filter`, YouTube's own included.** A backdrop blur is redrawn whenever anything moves behind it. The glass surfaces get a denser fill instead, so text stays legible.
- **Scroll-linked animation.** The masthead stays full size instead of condensing, and cards stop gliding in as they scroll into view, so scrolling triggers no per-frame layout.
- **Pointer and page effects.** The cursor light, the page fade between views and the circular theme reveal are off, and Focus mode dims with opacity alone.

Colors, borders, glows and hover feedback all stay, because they cost almost nothing. While Lite mode is on, the *Ambient motion* row is greyed out; your saved choice is kept and comes back when you turn Lite mode off.

**What the normal mode already does for performance**

- Glass blur is used only on floating or overlay surfaces: the masthead, search suggestions, the sidebar when it opens as a drawer, menus and popups, the player's control capsule, tooltips and the control pill. Never on feed cards or comments.
- Every animation that runs forever animates `transform` or `opacity`, which the compositor handles without repainting. The only exceptions are the scroll-linked masthead condensing and the one-shot theme reveal.
- No `will-change`, so no layers are held in GPU memory while nothing is moving.
- No scroll listeners. The masthead condenses with a CSS scroll-driven animation, and the script only looks at the nodes YouTube actually changed.

**Other tips for slow machines**

- Make sure hardware acceleration is on: *Settings → System → Use graphics acceleration when available*.
- Lower `--ytn-glass-blur` (see [Customization](#customization)) if you want to keep the glass but make it cheaper.
- To start every new install in Lite mode, set `lite: true` in `DEFAULT_PREFS` at the top of `custom.js`.

---

## Customization

All styling lives in `custom.css`, and the tokens you will want are at the top. Comments marked 🔧 flag the tokens meant to be tweaked. Some of those comments are written in Sinhala; the token names are in English.

After any edit, open the extensions page, click the reload arrow on the extension, and reload YouTube.

### 1. Colors, radius and blur (`:root`, section 1)

| Token | Default | What it controls |
| --- | --- | --- |
| `--ytn-bg` | `#050508` | Page background (the obsidian) |
| `--ytn-surface` | `#0c0f17` | Cards, menus and panels |
| `--ytn-surface-hi` | `#121826` | A card's surface while hovered |
| `--ytn-accent` | `#00d4ff` | Primary neon: glows, focus rings, active states |
| `--ytn-accent-2` | `#0088ff` | Start of the accent gradient |
| `--ytn-accent-hot` | `#00f0ff` | End of the accent gradient, scrubber core |
| `--ytn-accent-3` | `#6366f1` | Second hue of the aurora |
| `--ytn-text` | `#f1f5f9` | Primary text |
| `--ytn-text-muted` | `#94a3b8` | Secondary text and metadata |
| `--ytn-text-dim` | `#64748b` | Disabled text and "off" indicators |
| `--ytn-radius` | `14px` | Corner radius of thumbnails and cards |
| `--ytn-glass-blur` | `16px` | Blur radius of every glass surface, the player capsule and tooltips included. Lower is cheaper. Lite mode removes the blur entirely. |
| `--ytn-lift` | `-4px` | How far a card rises on hover |

The glass fills, hairlines, borders and glows are derived from these with `color-mix()`, so changing a palette token retunes them too.

**Example: a violet variant with rounder corners and cheaper glass**

```css
:root {
  --ytn-bg:         #07050d;
  --ytn-surface:    #120d1f;
  --ytn-surface-hi: #1a1330;
  --ytn-accent:     #a06bff;
  --ytn-accent-2:   #7a4dff;
  --ytn-accent-hot: #c4a1ff;
  --ytn-accent-3:   #ff4fd8;
  --ytn-radius:     20px;
  --ytn-glass-blur: 10px;
}
```

> **The theme color picker wins over the accent tokens.** When you pick a color in the pill, the script overrides the four accent tokens (`--ytn-accent`, `-2`, `-hot`, `-3`) at runtime. Choosing *Cyan* or pressing *Reset* removes that override, and the values in `:root` apply again. So edit the accent tokens in `custom.css` to change the default look, and use the pill to try other colors on top of it.

### 2. Motion and aurora

| Token | Default | What it controls |
| --- | --- | --- |
| `--ytn-aurora-opacity` | `0.85` | Brightness of the aurora (0.4 to 1.2 is a sensible range). Section 3. |
| `--ytn-aurora-speed` | `22s` | Time for one drift cycle. Larger is slower. Section 3. |
| `--ytn-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Easing for things that arrive |
| `--ytn-spring` | a `linear()` curve | One soft overshoot, then rest |
| `--ytn-ease` | `0.28s var(--ytn-out)` | Default for color, border and shadow transitions |

### 3. Masthead and search (section 4)

| Token | Default | What it controls |
| --- | --- | --- |
| `--ytn-search-height` | `38px` | Height of the search pill and the mic circle (they always match) |
| `--ytn-search-btn-w` | `56px` | Width of the search button on the right end of the pill |
| `--ytn-search-text-y` | `2px` | Nudges the "Search" placeholder text up or down |
| `--ytn-search-bar-y` | `0px` | Nudges the whole search bar and mic up or down |
| `--ytn-nav-compact-width` | `980px` | Width of the masthead once it has condensed |
| `--ytn-nav-items-scale` | `0.85` | How far the logo, mic and Create button shrink while scrolling |
| `--ytn-condense-range` | `1000px` | Scroll distance over which the masthead condenses |

### 4. Player capsule (section 7)

| Token | Default | What it controls |
| --- | --- | --- |
| `--ytn-cap-lift` | `8px` | How far the control bar floats above the bottom of the video |
| `--ytn-cap-pad-x` | `8px` | Glass beyond the bar on the left and the right |
| `--ytn-cap-pad-t` | `10px` | Glass above the progress bar (14px in fullscreen) |
| `--ytn-cap-pad-b` | `0px` | Extra glass under the icons (they already have about 10px of air) |
| `--ytn-cap-radius` | `16px` | Corner radius of the capsule (20px in fullscreen) |

### 5. Defaults and swatches (`custom.js`)

- `DEFAULT_PREFS` at the top of the file sets which toggles are on before you change anything.
- `PRESETS` is the list of ten swatches in the color picker. Add, remove or rename them.

---

## Project structure

```
youtube-neon-obsidian/
├── manifest.json      Manifest V3: permissions, the pages it runs on, version
├── custom.css         All styling, in 14 numbered sections (tokens first)
├── custom.js          Control pill, saved settings, theme color, Shorts tagging
├── icons/             16, 32, 48 and 128 px extension icons
├── docs/screenshots/  Put your README screenshots here
├── README.md
└── LICENSE
```

`custom.css` sections: 1 tokens · 2 YouTube variable overrides · 3 base surfaces and aurora · 4 masthead, search and spotlight · 5 sidebar · 6 cards · 7 player · 8 watch page · 9 Hide Shorts · 10 Focus mode · 11 control pill · 12 motion extras · 13 Lite mode · 14 reduced motion.

---

## Compatibility and privacy

**Compatibility**

- Chrome, Edge, Brave and other Chromium browsers, version 120 or newer. The stylesheet uses CSS nesting, `:has()`, `color-mix()`, `@property`, scroll-driven animations, `linear()` easing, view transitions and `@layer`.
- Desktop `www.youtube.com` only. Embedded players, live chat, YouTube Music and YouTube Studio are left alone.
- Not tested in Firefox or Safari.

**Privacy**

- The only permission is `storage`, used to save your toggles and theme color on your own device.
- The extension runs only on `https://www.youtube.com/*`.
- It makes no network requests, loads no remote code, fonts or images, and collects nothing.

---

## Troubleshooting

**"Manifest file is missing or unreadable" when loading.**
You picked the wrong folder. Choose the one that directly contains `manifest.json`.

**Nothing changed on YouTube.**
Reload the YouTube tab, check that the extension is switched on in the extensions page, and check that your browser is version 120 or newer. Also check that **Neon UI** is on in the pill.

**It looks off after a YouTube update.**
YouTube changes its page structure often, and the extension styles that structure. Switch **Neon UI** off in the pill to get stock YouTube back while it is fixed, and please [open an issue](../../issues) with a screenshot, the page address and your browser version.

**Scrolling is slow or the laptop runs hot.**
Turn on **Lite mode**, and see [Other tips for slow machines](#lite-mode-and-performance).

---

## Changelog

**2.1.0**

- Fixed: the player control bar is now a balanced glass capsule. The glass is drawn behind the controls, so YouTube's own width, centering and progress bar are left alone. Play, volume, time, the autoplay toggle and the right-hand icons sit on one midline, and the extra dark box behind the play button is gone.
- Fixed: seek-preview thumbnails show again. The tooltip keeps YouTube's inline storyboard image, size and position, with a glass frame and a readable timestamp chip.
- Fixed: the Subscribed button always shows its bell and label.
- Fixed: the search button fills the right end of the search pill, the mic circle matches the pill's height and midline, and both icons are 20 × 20 and centered.
- Performance: removed the `will-change` hint from the aurora, made every glass surface follow the single `--ytn-glass-blur` token, and checked that blur never touches feed cards or comments.
- New: **Lite mode**, a fifth switch in the pill.

**2.0.0**

- Theme color picker, Ambient motion switch, scroll-driven masthead, cursor light on cards, page ease between views and the circular theme reveal.

**1.0.0**

- First release: Neon Obsidian theme, floating pill, Hide Shorts and Focus mode.

---

## Contributing

Issues and pull requests are welcome. When reporting a visual bug, include a screenshot, the page address, your browser and its version, and whether **Lite mode** is on.

---

## License

Released under the [MIT License](LICENSE). Copyright © 2026 Hansaka Nethmina.

This project is not affiliated with, endorsed by or sponsored by Google or YouTube. YouTube is a trademark of Google LLC.
