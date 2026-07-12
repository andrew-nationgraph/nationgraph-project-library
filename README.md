# NationGraph Project Library

Every shipped project in one interactive grid — part index, part portfolio. A Stack-Exchange-style mosaic of color-block tiles in mixed sizes (flagships get the big tiles), filterable by category. Clicking a tile opens a detail sheet (what it is, the problem it solves, why it matters), and "Open project" plays a color-wash loading screen before launching the project in a new tab.

Live: https://nationgraph-project-library.vercel.app

## Adding a project

Two ways:

1. **Permanent (everyone sees it):** add an entry to `PROJECTS` in `projects.js` and redeploy (`vercel deploy --prod`). This is what Claude does when a new project ships. Each entry needs a stable `id` slug — tile numbers are positional (01 = first in the grid) and recompute when tiles are dragged into a new order. Tile sizes: `big` (2×2, flagship), `wide` (2×1), `tall` (1×2), `small` (1×1); set `ink: "dark"` on light tile colors.
2. **Instant (this browser only):** the "＋ Add new project" button (or the dashed ghost tile) opens a form. Saved to localStorage; ask Claude to bake it into `projects.js` to make it permanent.

## Stack

Static site — no build step. `index.html` + `style.css` + `app.js`, data in `projects.js`. Fonts: Archivo / IBM Plex Mono. Debug hooks: `#debug-card` and `#debug-add` open the dialogs on load for screenshots.
