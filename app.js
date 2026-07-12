/* NationGraph Project Library — mosaic rendering, detail sheets, launch flow. */

const LS_KEY = "ng-library-added";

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

function addedProjects() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveAdded(list) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

function allProjects() {
  return PROJECTS.concat(addedProjects());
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
  const projects = allProjects();
  const tabs = [{ id: "all", label: "All" }, ...CATEGORIES];
  tabsEl.innerHTML = "";
  tabs.forEach((t) => {
    const count = t.id === "all" ? projects.length : projects.filter((p) => p.category === t.id).length;
    if (t.id !== "all" && count === 0) return;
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

function renderMosaic() {
  mosaicEl.innerHTML = "";
  const projects = allProjects().filter((p) => activeFilter === "all" || p.category === activeFilter);

  projects.forEach((p, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const size = p.tile.size || "small";
    btn.className = `tile size-${size}${isDarkInk(p) ? " ink-dark" : ""}`;
    btn.style.setProperty("--tile", p.tile.color);
    btn.style.setProperty("--stagger", (i * 0.04).toFixed(2) + "s");
    btn.setAttribute("aria-label", `${p.title} — open details`);
    btn.innerHTML =
      `<span class="tile-num">${escapeHtml(p.callNo)}</span>` +
      `<span class="tile-status${p.status === "live" ? " st-live" : ""}">${STATUS_LABELS[p.status] || p.status}</span>` +
      `<h3 class="tile-name">${escapeHtml(p.title)}</h3>` +
      (p.hook ? `<p class="tile-hook">${escapeHtml(p.hook)}</p>` : "");
    btn.addEventListener("click", () => openCard(p));
    mosaicEl.appendChild(btn);
  });

  const ghost = document.createElement("button");
  ghost.type = "button";
  ghost.className = "tile tile-ghost size-small";
  ghost.style.setProperty("--stagger", (projects.length * 0.04).toFixed(2) + "s");
  ghost.textContent = "＋ Next project";
  ghost.addEventListener("click", openAddDialog);
  mosaicEl.appendChild(ghost);

  const n = allProjects().length;
  document.getElementById("tileCount").textContent = `${n} ${n === 1 ? "project" : "projects"} shipped`;
}

/* ——— detail sheet ——— */

function openCard(p) {
  currentProject = p;
  const dark = isDarkInk(p);

  const band = document.getElementById("sheetBand");
  band.style.setProperty("--tile", p.tile.color);
  band.classList.toggle("ink-dark", dark);

  document.getElementById("cardCallNo").textContent = p.callNo;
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

  document.getElementById("btnRemove").hidden = !p._local;

  cardDialog.showModal();
}

document.getElementById("cardClose").addEventListener("click", () => cardDialog.close());
cardDialog.addEventListener("click", (e) => {
  if (e.target === cardDialog) cardDialog.close();
});

document.getElementById("btnRemove").addEventListener("click", () => {
  if (!currentProject?._local) return;
  saveAdded(addedProjects().filter((p) => p.callNo !== currentProject.callNo));
  cardDialog.close();
  renderTabs();
  renderMosaic();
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
  document.getElementById("launchNum").textContent = p.callNo;
  document.getElementById("checkoutTitle").textContent = p.title;
  checkoutOverlay.hidden = false;

  setTimeout(() => {
    if (tab) tab.location.href = p.url;
    else window.open(p.url, "_blank"); // fallback if the interstitial was blocked
    checkoutOverlay.hidden = true;
  }, PREFERS_REDUCED_MOTION ? 300 : 1450);
});

/* ——— add a project ——— */

function openAddDialog() {
  addForm.reset();
  document.querySelector(".swatch-row input")?.click();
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
  const added = addedProjects();
  const num = PROJECTS.length + added.length + 1;

  added.push({
    callNo: String(num).padStart(2, "0"),
    title: data.get("title").trim(),
    category: data.get("category"),
    status: data.get("status"),
    url: data.get("url")?.trim() || null,
    hook: data.get("hook")?.trim() || "",
    what: data.get("what").trim(),
    problem: data.get("problem")?.trim() || "",
    why: data.get("why")?.trim() || "",
    stack: data.get("stack")?.trim() || "",
    tile: { color: data.get("tileColor") || SWATCH_COLORS[0], size: "small" },
    _local: true,
  });

  saveAdded(added);
  renderTabs();
  renderMosaic();
});

/* ——— boot ——— */

buildAddForm();
renderTabs();
renderMosaic();

// design-check hooks: #debug-card / #debug-add open dialogs on load
if (location.hash === "#debug-card") openCard(PROJECTS[3]);
if (location.hash === "#debug-add") openAddDialog();
