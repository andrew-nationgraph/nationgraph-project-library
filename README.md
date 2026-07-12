# NationGraph Project Library

An interactive library that shelves every shipped project in one place — part index, part portfolio. The wall of shelves is the app: click a book spine to pull its catalog card (what it is, the problem it solves, why it matters), then "Check it out" stamps the slip and opens the project in a new tab.

Live: deployed on Vercel as `nationgraph-project-library`.

## Adding a project

Two ways:

1. **Permanent (everyone sees it):** add an entry to `PROJECTS` in `projects.js` and redeploy (`vercel --prod`). This is what Claude does when a new project ships.
2. **Instant (this browser only):** the "＋ Add new project" button (or the dashed ghost slot on the last shelf) opens a blank catalog card. Saved to localStorage; ask Claude to bake it into `projects.js` to make it permanent.

## Stack

Static site — no build step. `index.html` + `style.css` + `app.js`, data in `projects.js`. Fonts: Young Serif / Oswald / IBM Plex Mono.
