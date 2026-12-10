# # INNOTECH: Innotech Club Landing Page

A multi-scene, animated landing page for the **Innotech Club** (CSE Department), built for **AVYAKT 5.0**.
Plain HTML, CSS and JavaScript, with no build step and no dependencies.

> *Pioneering tomorrow's tech today.*

## Scenes

A glowing wireframe terrain (WebGL) stays fixed behind every scene.

| # | Scene | What it shows |
|---|-------|---------------|
| 1 | **Hero** | Large dotted **INNOTECH** wordmark that reacts to the cursor, with the club tagline |
| 2 | **The mark** | The official logo on a water-ripple card that leans toward the pointer |
| 3 | **About** | Club facts: club, department, event, motto, domains |
| 4 | **Domains** | Web Development, AI/ML, Design, Competitive Programming |
| 5 | **Meet the club** | Introduction, official domains, social links, contact, GitHub button |

A dot menu on the right and the top nav jump between scenes.

## Files

```
site/
├── index.html      Page structure (nav, 5 scenes, scene dots)
├── style.css       All styling
├── script.js       Terrain background, wordmark overlay, ripple logo card, scroll + dots
├── logo.js         Embedded copy of the logo (see "Logo" below)
├── assets/
│   └── logo.jpg    Official club logo
└── README.md
```

## Run it

1. Keep all files in one folder, with `logo.jpg` inside `assets/`.
2. Open `index.html` in a modern browser. Double-clicking works.
3. For local development you can also run a static server:
   ```bash
   python3 -m http.server 8000
   # then open http://localhost:8000
   ```

**Requirements:** a browser with WebGL (the ripple card needs WebGL2). Chrome, Edge, Firefox and Safari all work.
The Inter font loads from Google Fonts, so you need to be online for it. Offline, the page falls back to the system font.

## Customising

**Fill in the club details.** The *Meet the club* scene shows "To be confirmed by the organizer" for the introduction, social links and contact.
Edit these in `index.html` (search for `class="tbc"`) once you have verified information. Do not publish guesses.

**Colours.** Page colours are CSS variables at the top of `style.css` (`--accent`, `--fg`, `--muted`, `--line`).
The terrain colours are in `script.js`, in the `P` object of section "1. BACKGROUND" (`line`, `accent`, `bg`).
The wordmark colours are in the `C` object of section "2. OVERLAY" (`text`, `shade`, `accent`).

**Terrain feel.** In the same `P` object: `speed`, `relief` (mountain height), `sun` (sun size), `hover` (how much the camera follows the mouse), `density` (grid detail; lower is faster on weak devices).

**Wordmark text and size.** `TEXT` and `FONT.size` in section "2. OVERLAY" of `script.js`.

**Ripple card feel.** The `K` object in section "3. SCENE 2": `refract`, `ripples`, `fade` (seconds to dry), `lean` (tilt in degrees), `brush` (water patch size).

**GitHub link.** The *View on GitHub* button in the last scene of `index.html` currently points to
`https://github.com/Ruturaj998/ui_pirates/tree/main`. Change the `href` if the club's repository is elsewhere.

## Logo

The ripple card loads the logo from `window.LOGO_SRC` (set in `logo.js`) and falls back to `assets/logo.jpg`.
`logo.js` embeds the logo as a data URI because browsers block WebGL from using a local image file opened via `file://`.
If you host the site on a web server, you can delete `logo.js` and its `<script>` tag in `index.html`, and the page will use `assets/logo.jpg` directly.
To change the logo, replace `assets/logo.jpg` (and regenerate `logo.js` if you keep it).

## Deploying

It is a static site. Upload the folder to GitHub Pages, Netlify, Vercel or any static host. No build command is needed.

## Performance and accessibility notes

- The wordmark stops rendering once you scroll past the hero, and the ripple card only renders while on screen.
- On a slow device, lower `density` in the terrain settings.
- The animated scenes are decorative; all club information is real HTML text.

## Credits

The terrain, the dotted wordmark and the ripple card are ported to plain JavaScript from Originkit components supplied for this project.
Logo and club information provided by the organizers (AVYAKT 5.0, CSE Department).
