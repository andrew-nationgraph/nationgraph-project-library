/* NationGraph Project Library — mosaic rendering, drag-to-reorder, detail sheets, launch flow.
   Numbers on tiles are positional: 01 is whatever sits first in the grid. Identity is p.id. */

const LS_KEY = "ng-library-added";
const STATE_KEY = "ng-library-state"; // { [id]: "active" | "archived" | "deleted" } — overrides projects.js
const ORDER_KEY = "ng-library-order"; // [id, ...] — grid order; unknown ids append in projects.js order
const EDIT_KEY = "ng-library-edits"; // { [id]: partial project } — field overrides on top of projects.js

const STATUS_LABELS = {
  live: "Live",
  wip: "In progress",
  repo: "Repo",
  internal: "Internal",
};

const SWATCH_COLORS = ["#DE5246", "#33507A", "#4E86B8", "#54A29A", "#7D5390", "#E98A3C", "#2F3237", "#F0E6D2"];
const LIGHT_TILES = new Set(["#F0E6D2"]);

const PREFERS_REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const mosaicEl = document.getElementById("mosaic");
const tabsEl = document.getElementById("tabs");
const cardDialog = document.getElementById("cardDialog");
const addDialog = document.getElementById("addDialog");
const addForm = document.getElementById("addForm");
const checkoutOverlay = document.getElementById("checkoutOverlay");

let currentProject = null;
let activeFilter = "all";

/* ——— storage ——— */

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function addedProjects() {
  return readJson(LS_KEY, []);
}

function saveAdded(list) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

function stateOverrides() {
  return readJson(STATE_KEY, {});
}

function setState(id, state) {
  const s = stateOverrides();
  if (state === null) delete s[id];
  else s[id] = state;
  localStorage.setItem(STATE_KEY, JSON.stringify(s));
}

function projectState(p) {
  return stateOverrides()[p.id] || (p.archived ? "archived" : "active");
}

// Earlier versions keyed identity on the tile number ("01".."08"). Remap to ids.
function migrateLegacyState() {
  const added = addedProjects();
  let addedChanged = false;
  added.forEach((p) => {
    if (!p.id) {
      p.id = "added-" + (p.callNo || Math.random().toString(36).slice(2, 8));
      addedChanged = true;
    }
  });
  if (addedChanged) saveAdded(added);

  const s = stateOverrides();
  let stateChanged = false;
  for (const key of Object.keys(s)) {
    if (!/^\d+$/.test(key)) continue;
    const idx = parseInt(key, 10) - 1;
    const target = PROJECTS[idx] || added.find((p) => p.callNo === key);
    if (target) s[target.id] = s[key];
    delete s[key];
    stateChanged = true;
  }
  if (stateChanged) localStorage.setItem(STATE_KEY, JSON.stringify(s));
}

/* ——— edits overlay ——— */

function editOverrides() {
  return readJson(EDIT_KEY, {});
}

function setEdit(id, patch) {
  const e = editOverrides();
  if (patch === null) delete e[id];
  else e[id] = patch;
  localStorage.setItem(EDIT_KEY, JSON.stringify(e));
}

function withEdits(p) {
  const e = editOverrides()[p.id];
  if (!e) return p;
  return { ...p, ...e, tile: { ...p.tile, ...(e.tile || {}) } };
}

/* ——— ordering ——— */

function allProjects() {
  return PROJECTS.concat(addedProjects()).map(withEdits);
}

function orderedProjects() {
  const saved = readJson(ORDER_KEY, []);
  const byId = new Map(allProjects().map((p) => [p.id, p]));
  const out = [];
  saved.forEach((id) => {
    if (byId.has(id)) {
      out.push(byId.get(id));
      byId.delete(id);
    }
  });
  byId.forEach((p) => out.push(p));
  return out;
}

function saveOrder(ids) {
  localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
}

function activeProjects() {
  return orderedProjects().filter((p) => projectState(p) === "active");
}

function archivedProjects() {
  return orderedProjects().filter((p) => projectState(p) === "archived");
}

// positional numbers: active projects count 01..N in grid order; archive numbers its own row
function numberFor(p) {
  const list = projectState(p) === "archived" ? archivedProjects() : activeProjects();
  const idx = list.findIndex((x) => x.id === p.id);
  return String((idx < 0 ? list.length : idx) + 1).padStart(2, "0");
}

function categoryLabel(id) {
  const c = CATEGORIES.find((c) => c.id === id);
  return c ? c.label : id;
}

function isDarkInk(p) {
  return p.tile.ink === "dark" || LIGHT_TILES.has(p.tile.color);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ——— tabs ——— */

function renderTabs() {
  const active = activeProjects();
  const archived = archivedProjects();
  const tabs = [{ id: "all", label: "All" }, ...CATEGORIES];
  if (archived.length) tabs.push({ id: "archive", label: "Archive" });
  if (activeFilter === "archive" && !archived.length) activeFilter = "all";
  tabsEl.innerHTML = "";
  tabs.forEach((t) => {
    const count =
      t.id === "all" ? active.length :
      t.id === "archive" ? archived.length :
      active.filter((p) => p.category === t.id).length;
    if (t.id !== "all" && t.id !== "archive" && count === 0) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(t.id === activeFilter));
    btn.innerHTML = `${escapeHtml(t.label)}<span class="tab-count">${count}</span>`;
    btn.addEventListener("click", () => {
      activeFilter = t.id;
      renderTabs();
      renderMosaic();
    });
    tabsEl.appendChild(btn);
  });
}

/* ——— mosaic ——— */

// tile shape belongs to the layout slot, not the project: whatever lands in
// position 0 renders big, position 1 tall, and so on — drag a tile somewhere
// new and it takes that slot's shape.
// 8 slots = 15 cells, so 8 projects + the ghost tile pack a 4-column grid exactly
const SLOT_PATTERN = ["big", "tall", "small", "small", "wide", "small", "tall", "wide"];

function renderMosaic() {
  mosaicEl.innerHTML = "";
  const inArchive = activeFilter === "archive";
  const projects = inArchive
    ? archivedProjects()
    : activeProjects().filter((p) => activeFilter === "all" || p.category === activeFilter);

  projects.forEach((p, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const size = inArchive ? "small" : SLOT_PATTERN[i % SLOT_PATTERN.length];
    btn.className = `tile size-${size}${isDarkInk(p) ? " ink-dark" : ""}${inArchive ? " tile-archived" : ""}`;
    btn.dataset.id = p.id;
    btn.draggable = true;
    btn.style.setProperty("--tile", p.tile.color);
    btn.style.setProperty("--stagger", (i * 0.04).toFixed(2) + "s");
    btn.setAttribute("aria-label", `${p.title} — open details. Drag to reorder.`);
    btn.innerHTML =
      `<span class="tile-num">${numberFor(p)}</span>` +
      `<span class="tile-status${p.status === "live" ? " st-live" : ""}">${STATUS_LABELS[p.status] || p.status}</span>` +
      `<h3 class="tile-name">${escapeHtml(p.title)}</h3>` +
      (p.hook ? `<p class="tile-hook">${escapeHtml(p.hook)}</p>` : "");
    btn.addEventListener("click", () => openCard(p));
    mosaicEl.appendChild(btn);
  });

  if (!inArchive) {
    const ghost = document.createElement("button");
    ghost.type = "button";
    ghost.className = "tile tile-ghost size-small";
    ghost.style.setProperty("--stagger", (projects.length * 0.04).toFixed(2) + "s");
    ghost.textContent = "＋ Next project";
    ghost.addEventListener("click", openAddDialog);
    mosaicEl.appendChild(ghost);
  }

  const n = activeProjects().length;
  document.getElementById("tileCount").textContent =
    `${n} ${n === 1 ? "project" : "projects"} shipped · drag tiles to rearrange`;
}

/* ——— drag to reorder ——— */

let dragEl = null;
let lastSwap = null;

function flipMove(mutate) {
  const tiles = [...mosaicEl.querySelectorAll(".tile")];
  const before = new Map(tiles.map((el) => [el, el.getBoundingClientRect()]));
  mutate();
  if (PREFERS_REDUCED_MOTION) return;
  tiles.forEach((el) => {
    const b = before.get(el);
    const a = el.getBoundingClientRect();
    const dx = b.left - a.left;
    const dy = b.top - a.top;
    if (dx || dy) {
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: 230, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" }
      );
    }
  });
}

mosaicEl.addEventListener("dragstart", (e) => {
  const tile = e.target.closest(".tile[data-id]");
  if (!tile) return;
  dragEl = tile;
  lastSwap = null;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", tile.dataset.id);
  requestAnimationFrame(() => tile.classList.add("dragging"));
});

mosaicEl.addEventListener("dragover", (e) => {
  if (!dragEl) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  const target = e.target.closest(".tile[data-id]");
  if (!target || target === dragEl) return;
  const key = target.dataset.id;
  if (key === lastSwap) return; // don't thrash while hovering the same tile
  lastSwap = key;
  const after = dragEl.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
  flipMove(() => {
    if (after) target.after(dragEl);
    else target.before(dragEl);
  });
});

mosaicEl.addEventListener("drop", (e) => e.preventDefault());

mosaicEl.addEventListener("dragend", () => {
  if (!dragEl) return;
  dragEl.classList.remove("dragging");
  dragEl = null;
  lastSwap = null;

  // merge the visible sequence back into the global order at the same slots
  const visibleIds = [...mosaicEl.querySelectorAll(".tile[data-id]")].map((el) => el.dataset.id);
  const globalIds = orderedProjects().map((p) => p.id);
  const slots = globalIds
    .map((id, i) => (visibleIds.includes(id) ? i : -1))
    .filter((i) => i >= 0);
  slots.forEach((slot, i) => { globalIds[slot] = visibleIds[i]; });
  saveOrder(globalIds);
  flipRerender(); // renumber and reshape every tile for its new slot
});

// re-render, animating each tile from its old rect — position and size,
// so a tile visibly morphs when it lands in a different-shaped slot
function flipRerender() {
  const before = new Map(
    [...mosaicEl.querySelectorAll(".tile[data-id]")].map((el) => [el.dataset.id, el.getBoundingClientRect()])
  );
  mosaicEl.classList.add("no-entrance");
  renderMosaic();
  if (!PREFERS_REDUCED_MOTION) {
    mosaicEl.querySelectorAll(".tile[data-id]").forEach((el) => {
      const b = before.get(el.dataset.id);
      if (!b) return;
      const a = el.getBoundingClientRect();
      const dx = b.left - a.left;
      const dy = b.top - a.top;
      const sx = b.width / a.width;
      const sy = b.height / a.height;
      if (dx || dy || Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
        el.style.transformOrigin = "top left";
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: "none" }],
          { duration: 300, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" }
        );
      }
    });
  }
  setTimeout(() => mosaicEl.classList.remove("no-entrance"), 60);
}

/* ——— detail sheet ——— */

function openCard(p) {
  currentProject = p;
  const dark = isDarkInk(p);

  const band = document.getElementById("sheetBand");
  band.style.setProperty("--tile", p.tile.color);
  band.classList.toggle("ink-dark", dark);

  document.getElementById("cardCallNo").textContent = numberFor(p);
  const stamp = document.getElementById("cardStamp");
  stamp.textContent = STATUS_LABELS[p.status] || p.status;
  stamp.className = `chip${p.status === "live" ? " st-live" : ""}`;
  document.getElementById("cardTitle").textContent = p.title;
  document.getElementById("cardShelfLine").textContent = categoryLabel(p.category);
  document.getElementById("cardWhat").textContent = p.what || "—";
  document.getElementById("cardProblem").textContent = p.problem || "—";
  document.getElementById("cardWhy").textContent = p.why || "—";
  document.getElementById("cardStack").textContent = p.stack || "—";

  const note = document.getElementById("cardNote");
  note.hidden = !p.note;
  note.textContent = p.note || "";

  const open = document.getElementById("btnCheckout");
  const urlEl = document.getElementById("cardUrl");
  if (p.url) {
    open.disabled = false;
    open.textContent = "Open project ↗";
    urlEl.textContent = p.url.replace(/^https?:\/\//, "");
  } else {
    open.disabled = true;
    open.textContent = "No public link";
    urlEl.textContent = "";
  }

  const archived = projectState(p) === "archived";
  document.getElementById("btnArchive").textContent = archived ? "Restore" : "Archive";
  document.getElementById("btnDelete").hidden = !archived;

  cardDialog.showModal();
}

document.getElementById("cardClose").addEventListener("click", () => cardDialog.close());
cardDialog.addEventListener("click", (e) => {
  if (e.target === cardDialog) cardDialog.close();
});

/* ——— archive / restore / delete ——— */

const toast = document.getElementById("toast");
let toastTimer = null;
let undoAction = null;

function showToast(msg, undo) {
  document.getElementById("toastMsg").textContent = msg;
  undoAction = undo || null;
  document.getElementById("toastUndo").hidden = !undo;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
}

document.getElementById("toastUndo").addEventListener("click", () => {
  undoAction?.();
  undoAction = null;
  toast.hidden = true;
  renderTabs();
  renderMosaic();
});

document.getElementById("btnEdit").addEventListener("click", () => {
  if (!currentProject) return;
  const p = currentProject;
  cardDialog.close();
  openEditDialog(p);
});

document.getElementById("btnArchive").addEventListener("click", () => {
  const p = currentProject;
  if (!p) return;
  const wasArchived = projectState(p) === "archived";
  setState(p.id, wasArchived ? "active" : "archived");
  cardDialog.close();
  renderTabs();
  renderMosaic();
  showToast(
    wasArchived ? `${p.title} restored` : `${p.title} archived — it's in the Archive tab`,
    () => setState(p.id, wasArchived ? "archived" : "active")
  );
});

document.getElementById("btnDelete").addEventListener("click", () => {
  const p = currentProject;
  if (!p) return;
  if (!confirm(`Delete "${p.title}" for good? There's no archive under the archive.`)) return;

  let undo;
  if (p._local) {
    // browser-added: remove the object itself
    saveAdded(addedProjects().filter((x) => x.id !== p.id));
    setState(p.id, null);
    setEdit(p.id, null);
    undo = () => { saveAdded(addedProjects().concat([p])); setState(p.id, "archived"); };
  } else {
    // baked-in: tombstone it in this browser; ask Claude to drop it from projects.js for everyone
    setState(p.id, "deleted");
    undo = () => setState(p.id, "archived");
  }

  cardDialog.close();
  renderTabs();
  renderMosaic();
  showToast(`${p.title} deleted`, undo);
});

/* ——— launch flow: color wash, then a new tab ——— */

document.getElementById("btnCheckout").addEventListener("click", () => {
  const p = currentProject;
  if (!p?.url) return;

  // Open the tab inside the click gesture so popup blockers allow it,
  // park it on an interstitial, and send it to the project once the bar fills.
  const tab = window.open("", "_blank");
  if (tab) {
    tab.document.write(
      `<body style="background:${p.tile.color};color:#fff;font-family:sans-serif;display:grid;place-items:center;height:100vh;margin:0">` +
      `<p>Opening ${escapeHtml(p.title)}…</p></body>`
    );
  }

  cardDialog.close();
  checkoutOverlay.style.setProperty("--tile", p.tile.color);
  checkoutOverlay.classList.toggle("ink-dark", isDarkInk(p));
  document.getElementById("launchNum").textContent = numberFor(p);
  document.getElementById("checkoutTitle").textContent = p.title;
  checkoutOverlay.hidden = false;

  setTimeout(() => {
    if (tab) tab.location.href = p.url;
    else window.open(p.url, "_blank"); // fallback if the interstitial was blocked
    checkoutOverlay.hidden = true;
  }, PREFERS_REDUCED_MOTION ? 300 : 1450);
});

/* ——— add / edit a project ——— */

let editingId = null;

function setFormMode(editing) {
  document.getElementById("addTitle").textContent = editing ? `Edit ${editing.title}` : "Add a project";
  document.getElementById("addSubtitle").textContent = editing
    ? "Changes save to this browser right away. Ask Claude to bake them in for everyone."
    : "Saves to this browser right away. Ask Claude to bake it into the site so everyone sees it.";
  document.getElementById("addSubmit").textContent = editing ? "Save changes" : "Add to the grid";
}

function openAddDialog() {
  editingId = null;
  addForm.reset();
  setFormMode(null);
  document.querySelector(".swatch-row input")?.click();
  addDialog.showModal();
}

function openEditDialog(p) {
  editingId = p.id;
  addForm.reset();
  setFormMode(p);
  addForm.elements.title.value = p.title;
  addForm.elements.url.value = p.url || "";
  addForm.elements.category.value = p.category;
  addForm.elements.status.value = p.status;
  addForm.elements.hook.value = p.hook || "";
  addForm.elements.what.value = p.what || "";
  addForm.elements.problem.value = p.problem || "";
  addForm.elements.why.value = p.why || "";
  addForm.elements.stack.value = p.stack || "";
  // check the matching swatch; an off-palette color just keeps its value on save
  addForm.querySelectorAll(".swatch-row input").forEach((r) => {
    r.checked = r.value.toLowerCase() === p.tile.color.toLowerCase();
  });
  addDialog.showModal();
}

function buildAddForm() {
  const select = document.getElementById("addCategorySelect");
  select.innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("");

  const fieldset = addForm.querySelector(".swatches");
  const row = document.createElement("div");
  row.className = "swatch-row";
  row.innerHTML = SWATCH_COLORS.map(
    (c, i) =>
      `<input type="radio" name="tileColor" value="${c}" style="--sw:${c}" aria-label="Tile color ${c}" ${i === 0 ? "checked" : ""}>`
  ).join("");
  fieldset.appendChild(row);
}

document.getElementById("btnAdd").addEventListener("click", openAddDialog);
document.getElementById("addClose").addEventListener("click", () => addDialog.close());
addDialog.addEventListener("click", (e) => {
  if (e.target === addDialog) addDialog.close();
});

addForm.addEventListener("submit", () => {
  const data = new FormData(addForm);
  const title = data.get("title").trim();
  const fields = {
    title,
    category: data.get("category"),
    status: data.get("status"),
    url: data.get("url")?.trim() || null,
    hook: data.get("hook")?.trim() || "",
    what: data.get("what").trim(),
    problem: data.get("problem")?.trim() || "",
    why: data.get("why")?.trim() || "",
    stack: data.get("stack")?.trim() || "",
  };

  if (editingId) {
    const original = allProjects().find((p) => p.id === editingId);
    const prior = editOverrides()[editingId] || null;
    const color = data.get("tileColor") || original.tile.color;
    setEdit(editingId, { ...fields, tile: { color } });
    editingId = null;
    renderTabs();
    renderMosaic();
    showToast(`${title} updated`, () => setEdit(original.id, prior));
    return;
  }

  const added = addedProjects();
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  added.push({
    id: `${slug}-${Date.now().toString(36)}`,
    ...fields,
    tile: { color: data.get("tileColor") || SWATCH_COLORS[0] },
    _local: true,
  });

  saveAdded(added);
  renderTabs();
  renderMosaic();
});

/* ——— boot ——— */

migrateLegacyState();
buildAddForm();
renderTabs();
renderMosaic();

// design-check hooks: #debug-card / #debug-add open dialogs, #debug-archive fills the archive
if (location.hash === "#debug-card") openCard(PROJECTS[3]);
if (location.hash === "#debug-add") openAddDialog();
if (location.hash === "#debug-archive") {
  setState("alpr-bid-feed-brief", "archived");
  setState("pressroom", "archived");
  activeFilter = "archive";
  renderTabs();
  renderMosaic();
  setState("alpr-bid-feed-brief", null); // screenshot helper only — don't persist
  setState("pressroom", null);
}
