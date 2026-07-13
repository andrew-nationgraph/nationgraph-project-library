# NationGraph Project Library

Every shipped project in one interactive grid — part index, part portfolio. A Stack-Exchange-style mosaic of color-block tiles in mixed sizes (flagships get the big tiles), filterable by category. Clicking a tile opens a detail sheet (what it is, the problem it solves, why it matters), and "Open project" plays a color-wash loading screen before launching the project in a new tab.

Live: https://nationgraph-project-library.vercel.app — sign-in required: an @nationgraph.com email plus the shared password (stored in the Vercel env vars `LIBRARY_PASSWORD` / `AUTH_SECRET`, never in this repo). `middleware.js` gates every path server-side; `/api/login` mints a signed 30-day HttpOnly cookie.

## Adding a project

Two ways:

1. **Permanent (everyone sees it):** add an entry to `PROJECTS` in `projects.js` and redeploy (`vercel deploy --prod`). This is what Claude does when a new project ships. Each entry needs a stable `id` slug and a `tile.color` (set `ink: "dark"` on light colors). Tile numbers and shapes are both positional: 01 is whatever sits first, and size comes from the repeating `SLOT_PATTERN` in `app.js` — dragging a tile into a new slot morphs it into that slot's shape.
2. **Instant (this browser only):** the "＋ Add new project" button (or the dashed ghost tile) opens a form. Saved to localStorage; ask Claude to bake it into `projects.js` to make it permanent.

## Stack

Static site — no build step. `index.html` + `style.css` + `app.js`, data in `projects.js`. Fonts: Archivo / IBM Plex Mono. Debug hooks: `#debug-card` and `#debug-add` open the dialogs on load for screenshots.
