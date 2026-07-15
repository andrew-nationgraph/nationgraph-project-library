/* NationGraph Project Library — mosaic rendering, drag-to-reorder, detail sheets, launch flow.
   Numbers on tiles are positional: 01 is whatever sits first in the grid. Identity is p.id. */

const LS_KEY = "ng-library-added";
const STATE_KEY = "ng-library-state"; // { [id]: "active" | "archived" | "deleted" } — overrides projects.js
const ORDER_KEY = "ng-library-order"; // [id, ...] — grid order; unknown ids append in projects.js order
const EDIT_KEY = "ng-library-edits"; // { [id]: partial project } — field overrides on top of projects.js
const FOLDER_KEY = "ng-library-folders"; // [{ id, name, projectIds, deleted? }] — local folders; same-id overrides FOLDERS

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

/* ——— folders ——— */

function localFolders() {
  return readJson(FOLDER_KEY, []);
}

function saveLocalFolders(list) {
  localStorage.setItem(FOLDER_KEY, JSON.stringify(list));
}

function foldersAll() {
  const map = new Map();
  (typeof FOLDERS !== "undefined" ? FOLDERS : []).forEach((f) => map.set(f.id, f));
  localFolders().forEach((f) => map.set(f.id, f)); // local same-id wins over baked
  return [...map.values()].filter((f) => !f.deleted);
}

function folderOf(projectId) {
  return foldersAll().find((f) => f.projectIds.includes(projectId));
}

function folderMembers(f) {
  const byId = new Map(allProjects().map((p) => [p.id, p]));
  return f.projectIds
    .map((id) => byId.get(id))
    .filter((p) => p && projectState(p) === "active");
}

/* ——— ordering ——— */

function allProjects() {
  return PROJECTS.concat(addedProjects()).map(withEdits);
}

// one order list covers projects AND folders; unknown ids append at the end
function orderedIds() {
  const known = [...allProjects().map((p) => p.id), ...foldersAll().map((f) => f.id)];
  const knownSet = new Set(known);
  const out = readJson(ORDER_KEY, []).filter((id) => knownSet.has(id));
  const seen = new Set(out);
  known.forEach((id) => { if (!seen.has(id)) out.push(id); });
  return out;
}

function orderedProjects() {
  const byId = new Map(allProjects().map((p) => [p.id, p]));
  return orderedIds().map((id) => byId.get(id)).filter(Boolean);
}

// what the "All" grid shows: folders, plus active projects not inside one
function topLevelItems() {
  const inFolder = new Set(foldersAll().flatMap((f) => f.projectIds));
  const projById = new Map(allProjects().map((p) => [p.id, p]));
  const folderById = new Map(foldersAll().map((f) => [f.id, f]));
  return orderedIds()
    .map((id) => {
      if (folderById.has(id)) return { type: "folder", folder: folderById.get(id) };
      const p = projById.get(id);
      if (p && !inFolder.has(id) && projectState(p) === "active") return { type: "project", project: p };
      return null;
    })
    .filter(Boolean);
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

// positional numbers: top-level tiles (projects and folders) count 01..N in grid
// order; a project inside a folder numbers within that folder; archive numbers its own row
function pad2(n) {
  return String(n).padStart(2, "0");
}

function numberFor(p) {
  if (projectState(p) === "archived") {
    const list = archivedProjects();
    return pad2(list.findIndex((x) => x.id === p.id) + 1 || list.length + 1);
  }
  const f = folderOf(p.id);
  if (f) {
    const members = folderMembers(f);
    return pad2(members.findIndex((x) => x.id === p.id) + 1 || members.length + 1);
  }
  const items = topLevelItems();
  const idx = items.findIndex((it) => it.type === "project" && it.project.id === p.id);
  return pad2((idx < 0 ? items.length : idx) + 1);
}

function numberForFolder(f) {
  const items = topLevelItems();
  const idx = items.findIndex((it) => it.type === "folder" && it.folder.id === f.id);
  return pad2((idx < 0 ? items.length : idx) + 1);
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
// Shape patterns keyed by tile count, each summing to full 4-column rows so the
// grid always packs a clean rectangle. "hero" spans the full row. Counts above 8
// wrap the 8-pattern. Position still decides shape — drag a tile, it reshapes.
const SLOT_PATTERNS = {
  1: ["hero"],
  2: ["big", "big"],
  3: ["big", "tall", "tall"],
  4: ["big", "tall", "small", "small"],
  5: ["big", "tall", "small", "small", "hero"],
  6: ["big", "tall", "small", "small", "wide", "wide"],
  7: ["big", "tall", "small", "small", "wide", "small", "small"],
  8: ["big", "tall", "small", "small", "big", "small", "small", "wide"],
};

function sizeFor(i, count) {
  const pat = SLOT_PATTERNS[count] || SLOT_PATTERNS[8];
  return pat[i % pat.length];
}

function projectTile(p, size, i, inArchive) {
  const btn = document.createElement("button");
  btn.type = "button";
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
  return btn;
}

function folderTile(f, size, i) {
  const members = folderMembers(f);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `tile tile-folder size-${size}`;
  btn.dataset.id = f.id;
  btn.draggable = true;
  btn.style.setProperty("--stagger", (i * 0.04).toFixed(2) + "s");
  btn.setAttribute("aria-label", `${f.name} — folder with ${members.length} projects. Drag to reorder.`);
  const chips = members.slice(0, 3).map((m) => `<span style="--pv:${m.tile.color}"></span>`).join("");
  const more = members.length > 3 ? `<span class="pv-more">+${members.length - 3}</span>` : "";
  btn.innerHTML =
    `<span class="tile-num">${numberForFolder(f)}</span>` +
    `<span class="tile-status">Folder</span>` +
    `<span class="folder-preview" aria-hidden="true">${chips}${more}</span>` +
    `<h3 class="tile-name">${escapeHtml(f.name)}</h3>` +
    `<p class="tile-hook">${members.length} ${members.length === 1 ? "project" : "projects"} inside</p>`;
  btn.addEventListener("click", () => openFolder(f));
  return btn;
}

function renderMosaic() {
  mosaicEl.innerHTML = "";
  const inArchive = activeFilter === "archive";

  if (activeFilter === "all") {
    const items = topLevelItems();
    items.forEach((item, i) => {
      const size = sizeFor(i, items.length);
      mosaicEl.appendChild(
        item.type === "folder" ? folderTile(item.folder, size, i) : projectTile(item.project, size, i, false)
      );
    });
  } else {
    const projects = inArchive
      ? archivedProjects()
      : activeProjects().filter((p) => p.category === activeFilter);
    projects.forEach((p, i) => {
      const size = inArchive ? "small" : sizeFor(i, projects.length);
      mosaicEl.appendChild(projectTile(p, size, i, inArchive));
    });
  }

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
  const globalIds = orderedIds();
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
  // hide any section with no content instead of showing a dash
  const setField = (ddId, value) => {
    const dd = document.getElementById(ddId);
    dd.textContent = value || "";
    dd.hidden = !value;
    dd.previousElementSibling.hidden = !value;
  };
  setField("cardWhat", p.what);
  setField("cardProblem", p.problem);
  setField("cardWhy", p.why);
  setField("cardStack", p.stack);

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

/* ——— folder view + form ——— */

const folderDialog = document.getElementById("folderDialog");
const folderFormDialog = document.getElementById("folderFormDialog");
const folderForm = document.getElementById("folderForm");
let currentFolder = null;
let editingFolderId = null;

function openFolder(f) {
  currentFolder = f;
  const members = folderMembers(f);
  document.getElementById("folderTitle").textContent = f.name;
  document.getElementById("folderCount").textContent =
    `${members.length} ${members.length === 1 ? "project" : "projects"}`;
  const grid = document.getElementById("folderGrid");
  grid.innerHTML = "";
  if (!members.length) {
    grid.innerHTML = `<p class="mini-empty">Nothing inside yet — use "Edit folder" to add projects.</p>`;
  }
  members.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `mini-tile${isDarkInk(p) ? " ink-dark" : ""}`;
    btn.style.setProperty("--tile", p.tile.color);
    btn.innerHTML =
      `<span class="mini-num">${numberFor(p)}</span>` +
      `<span class="mini-name">${escapeHtml(p.title)}</span>`;
    btn.addEventListener("click", () => {
      folderDialog.close();
      openCard(p);
    });
    grid.appendChild(btn);
  });
  folderDialog.showModal();
}

document.getElementById("folderClose").addEventListener("click", () => folderDialog.close());
folderDialog.addEventListener("click", (e) => {
  if (e.target === folderDialog) folderDialog.close();
});

document.getElementById("btnFolderEdit").addEventListener("click", () => {
  const f = currentFolder;
  folderDialog.close();
  openFolderForm(f);
});

function openFolderForm(f) {
  editingFolderId = f ? f.id : null;
  folderForm.reset();
  document.getElementById("folderFormTitle").textContent = f ? `Edit ${f.name}` : "New folder";
  document.getElementById("folderFormSubmit").textContent = f ? "Save folder" : "Create folder";
  document.getElementById("btnFolderDelete").hidden = !f;
  folderForm.elements.name.value = f ? f.name : "";

  const list = document.getElementById("memberChecklist");
  list.innerHTML = "";
  orderedProjects()
    .filter((p) => projectState(p) !== "deleted")
    .forEach((p) => {
      const other = folderOf(p.id);
      const taken = other && other.id !== editingFolderId;
      const label = document.createElement("label");
      label.className = "member-check";
      label.innerHTML =
        `<input type="checkbox" name="member" value="${p.id}" ${other && !taken ? "checked" : ""} ${taken ? "disabled" : ""}>` +
        `<span class="member-dot" style="--sw:${p.tile.color}"></span>` +
        `<span>${escapeHtml(p.title)}${taken ? ` <small>(in ${escapeHtml(other.name)})</small>` : ""}</span>`;
      list.appendChild(label);
    });

  folderFormDialog.showModal();
}

document.getElementById("btnNewFolder").addEventListener("click", () => openFolderForm(null));
document.getElementById("folderFormClose").addEventListener("click", () => folderFormDialog.close());
folderFormDialog.addEventListener("click", (e) => {
  if (e.target === folderFormDialog) folderFormDialog.close();
});

folderForm.addEventListener("submit", () => {
  const name = folderForm.elements.name.value.trim();
  const projectIds = [...folderForm.querySelectorAll('input[name="member"]:checked')].map((i) => i.value);
  const locals = localFolders();

  if (editingFolderId) {
    const idx = locals.findIndex((f) => f.id === editingFolderId);
    const baked = (typeof FOLDERS !== "undefined" ? FOLDERS : []).find((f) => f.id === editingFolderId);
    const updated = { ...(idx >= 0 ? locals[idx] : baked), name, projectIds };
    if (idx >= 0) locals[idx] = updated;
    else locals.push(updated); // edited baked folder: local copy wins
    saveLocalFolders(locals);
  } else {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "folder";
    locals.push({ id: `folder-${slug}-${Date.now().toString(36)}`, name, projectIds });
    saveLocalFolders(locals);
  }

  editingFolderId = null;
  renderTabs();
  renderMosaic();
});

document.getElementById("btnFolderDelete").addEventListener("click", () => {
  const id = editingFolderId;
  if (!id) return;
  const f = foldersAll().find((x) => x.id === id);
  const locals = localFolders();
  const idx = locals.findIndex((x) => x.id === id);
  const wasLocal = idx >= 0;
  const priorLocal = wasLocal ? locals[idx] : null;
  if (wasLocal) locals.splice(idx, 1);
  const isBaked = (typeof FOLDERS !== "undefined" ? FOLDERS : []).some((x) => x.id === id);
  if (isBaked) locals.push({ id, deleted: true }); // tombstone a baked folder
  saveLocalFolders(locals);

  editingFolderId = null;
  folderFormDialog.close();
  renderTabs();
  renderMosaic();
  showToast(`Folder "${f.name}" deleted — its projects are back on the grid`, () => {
    const l = localFolders().filter((x) => x.id !== id);
    if (priorLocal) l.push(priorLocal);
    saveLocalFolders(l);
  });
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
  addForm.elements.what.value = p.what || "";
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
  // hook/problem/why aren't in the form — leaving them out of the patch
  // preserves whatever projects.js already says for baked-in projects
  const fields = {
    title,
    category: data.get("category"),
    status: data.get("status"),
    url: data.get("url")?.trim() || null,
    what: data.get("what").trim(),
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

/* ——— off-the-grid notes: numbered free-text lines under the mosaic ——— */

const NOTES_KEY = "ng-library-notes";
const notesList = document.getElementById("notesList");

function savedNotes() {
  const local = readJson(NOTES_KEY, null);
  if (local !== null) return local;
  return typeof NOTES !== "undefined" ? NOTES : [];
}

function persistNotes() {
  const values = [...notesList.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
  localStorage.setItem(NOTES_KEY, JSON.stringify(values));
}

function renumberNotes() {
  notesList.querySelectorAll(".note-num").forEach((el, i) => { el.textContent = `${i + 1})`; });
  // arrows: hide on empty rows, disable at the ends of the list
  const rows = [...notesList.children];
  rows.forEach((row, i) => {
    const hasText = row.querySelector("input").value.trim() !== "";
    const actions = row.querySelector(".note-actions");
    actions.classList.toggle("is-hidden", !hasText);
    actions.querySelector(".note-up").disabled = i === 0;
    actions.querySelector(".note-down").disabled =
      i >= rows.length - 1 || rows[i + 1].querySelector("input").value.trim() === "";
  });
}

function moveNoteRow(row, dir) {
  const target = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
  if (!target) return;
  const a = row.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (dir < 0) target.before(row);
  else target.after(row);
  renumberNotes();
  persistNotes();
  if (!PREFERS_REDUCED_MOTION) {
    row.animate([{ transform: `translateY(${a.top - row.getBoundingClientRect().top}px)` }, { transform: "none" }],
      { duration: 200, easing: "ease-out" });
    target.animate([{ transform: `translateY(${b.top - target.getBoundingClientRect().top}px)` }, { transform: "none" }],
      { duration: 200, easing: "ease-out" });
  }
}

function noteRow(value) {
  const row = document.createElement("div");
  row.className = "note-row";
  row.innerHTML = `<span class="note-num"></span>`;
  const input = document.createElement("input");
  input.type = "text";
  input.value = value;
  input.placeholder = "Type another…";
  input.setAttribute("aria-label", "Off-the-grid project");

  input.addEventListener("input", () => {
    persistNotes();
    renumberNotes(); // arrows appear once the line has text
  });
  input.addEventListener("keydown", (e) => {
    const rows = [...notesList.children];
    const idx = rows.indexOf(row);
    const isLast = idx === rows.length - 1;

    if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey && isLast && input.value.trim())) {
      e.preventDefault();
      const next = noteRow("");
      row.after(next);
      renumberNotes();
      next.querySelector("input").focus();
    } else if (e.key === "Backspace" && !input.value && rows.length > 1) {
      e.preventDefault();
      const neighbor = rows[idx - 1] || rows[idx + 1];
      row.remove();
      renumberNotes();
      persistNotes();
      const ni = neighbor.querySelector("input");
      ni.focus();
      ni.setSelectionRange(ni.value.length, ni.value.length);
    }
  });

  row.appendChild(input);

  const actions = document.createElement("span");
  actions.className = "note-actions";
  const up = document.createElement("button");
  up.type = "button";
  up.className = "note-move note-up";
  up.textContent = "▲";
  up.setAttribute("aria-label", "Move up — more important");
  up.addEventListener("click", () => moveNoteRow(row, -1));
  const down = document.createElement("button");
  down.type = "button";
  down.className = "note-move note-down";
  down.textContent = "▼";
  down.setAttribute("aria-label", "Move down — less important");
  down.addEventListener("click", () => moveNoteRow(row, 1));
  actions.append(up, down);
  row.appendChild(actions);

  return row;
}

function renderNotes() {
  notesList.innerHTML = "";
  const notes = savedNotes();
  notes.forEach((n) => notesList.appendChild(noteRow(n)));
  notesList.appendChild(noteRow("")); // always one open line to type into
  renumberNotes();
}

/* ——— boot ——— */

migrateLegacyState();
buildAddForm();
renderTabs();
renderMosaic();
renderNotes();

// design-check hooks: #debug-card / #debug-add open dialogs, #debug-archive fills the archive
if (location.hash === "#debug-card") openCard(PROJECTS[3]);
if (location.hash === "#debug-add") openAddDialog();
if (location.hash === "#debug-folder" || location.hash === "#debug-folder-open") {
  saveLocalFolders([{
    id: "folder-debug",
    name: "Free Signals Funnel",
    projectIds: ["top-ten-free-signals", "signals-desk", "nationgraph-aeo-blog", "pressroom"],
  }]);
  renderTabs();
  renderMosaic();
  if (location.hash === "#debug-folder-open") openFolder(foldersAll()[0]);
  localStorage.removeItem(FOLDER_KEY); // screenshot helper only — don't persist
}
if (location.hash === "#debug-archive") {
  setState("alpr-bid-feed-brief", "archived");
  setState("pressroom", "archived");
  activeFilter = "archive";
  renderTabs();
  renderMosaic();
  setState("alpr-bid-feed-brief", null); // screenshot helper only — don't persist
  setState("pressroom", null);
}
