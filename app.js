/* NationGraph Project Library — shelf rendering, catalog cards, checkout flow. */

const LS_KEY = "ng-library-added";

const STATUS_LABELS = {
  live: { text: "Live", blue: false },
  wip: { text: "In progress", blue: true },
  repo: { text: "Repo", blue: true },
  internal: { text: "Internal", blue: true },
};

const SWATCH_COLORS = ["#7E3B32", "#46688A", "#5D6B44", "#B98A2E", "#3E6E6A", "#6C4A6D", "#A9562F", "#3B3B3B"];

const stacksEl = document.getElementById("stacks");
const cardDialog = document.getElementById("cardDialog");
const addDialog = document.getElementById("addDialog");
const addForm = document.getElementById("addForm");
const checkoutOverlay = document.getElementById("checkoutOverlay");

let currentProject = null;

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

function shelfLabel(id) {
  const shelf = SHELVES.find((s) => s.id === id);
  return shelf ? shelf.label : id;
}

/* ——— rendering ——— */

function render() {
  stacksEl.innerHTML = '<div class="stacks-top" aria-hidden="true"></div>';
  const projects = allProjects();

  SHELVES.forEach((shelf, shelfIndex) => {
    const books = projects.filter((p) => p.shelf === shelf.id);
    if (!books.length && shelfIndex !== SHELVES.length - 1) return;

    const section = document.createElement("section");
    section.className = "shelf-section";
    section.innerHTML = `<h2 class="shelf-plaque">${shelf.label}</h2>`;

    const row = document.createElement("div");
    row.className = "shelf-row";

    books.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "book";
      btn.style.setProperty("--spine", p.spine.color);
      btn.style.setProperty("--w", p.spine.w + "px");
      btn.style.setProperty("--h", p.spine.h + "px");
      btn.setAttribute("aria-label", `${p.title} — open catalog card`);
      btn.innerHTML = `<span class="book-title">${escapeHtml(p.title)}</span><span class="book-callno">${escapeHtml(p.callNo)}</span>`;
      btn.addEventListener("click", () => openCard(p));
      row.appendChild(btn);
    });

    // ghost slot for the next acquisition lives on the last shelf
    if (shelfIndex === SHELVES.length - 1) {
      const ghost = document.createElement("button");
      ghost.type = "button";
      ghost.className = "book book-ghost";
      ghost.style.setProperty("--w", "52px");
      ghost.style.setProperty("--h", "210px");
      ghost.innerHTML = `<span class="book-title">＋ Next project</span>`;
      ghost.addEventListener("click", openAddDialog);
      row.appendChild(ghost);
    }

    const bookend = document.createElement("div");
    bookend.className = "bookend";
    bookend.setAttribute("aria-hidden", "true");
    row.appendChild(bookend);

    section.appendChild(row);
    const board = document.createElement("div");
    board.className = "shelf-board";
    section.appendChild(board);
    stacksEl.appendChild(section);
  });

  const n = projects.length;
  document.getElementById("bookCount").textContent = `${n} ${n === 1 ? "volume" : "volumes"} in circulation`;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ——— catalog card ——— */

function openCard(p) {
  currentProject = p;
  const status = STATUS_LABELS[p.status] || STATUS_LABELS.live;

  document.getElementById("cardCallNo").textContent = p.callNo;
  const stamp = document.getElementById("cardStamp");
  stamp.textContent = status.text;
  stamp.classList.toggle("is-blue", status.blue);
  document.getElementById("cardTitle").textContent = p.title;
  document.getElementById("cardShelfLine").textContent = shelfLabel(p.shelf);
  document.getElementById("cardWhat").textContent = p.what || "—";
  document.getElementById("cardProblem").textContent = p.problem || "—";
  document.getElementById("cardWhy").textContent = p.why || "—";
  document.getElementById("cardStack").textContent = p.stack || "—";

  const note = document.getElementById("cardNote");
  note.hidden = !p.note;
  note.textContent = p.note || "";

  const checkout = document.getElementById("btnCheckout");
  const urlEl = document.getElementById("cardUrl");
  if (p.url) {
    checkout.disabled = false;
    checkout.textContent = "Check it out ↗";
    urlEl.textContent = p.url.replace(/^https?:\/\//, "");
  } else {
    checkout.disabled = true;
    checkout.textContent = "No public link";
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
  render();
});

/* ——— checkout flow: loading slip, then a new tab ——— */

document.getElementById("btnCheckout").addEventListener("click", () => {
  const p = currentProject;
  if (!p?.url) return;

  // Open the tab inside the click gesture so popup blockers allow it,
  // park it on an interstitial, and send it to the project after the stamp lands.
  const tab = window.open("", "_blank");
  if (tab) {
    tab.document.write(
      `<body style="background:#171310;color:#C9A15C;font-family:monospace;display:grid;place-items:center;height:100vh;margin:0">` +
      `<p>Retrieving ${escapeHtml(p.title)}…</p></body>`
    );
  }

  cardDialog.close();
  document.getElementById("checkoutTitle").textContent = p.title;
  checkoutOverlay.hidden = false;
  checkoutOverlay.classList.add("stamping");

  setTimeout(() => {
    if (tab) tab.location.href = p.url;
    else window.open(p.url, "_blank"); // fallback if the interstitial was blocked
    checkoutOverlay.classList.remove("stamping");
    checkoutOverlay.hidden = true;
  }, 1400);
});

/* ——— add a project ——— */

function openAddDialog() {
  addForm.reset();
  document.querySelector(".swatch-row input")?.click();
  addDialog.showModal();
}

function buildAddForm() {
  const select = document.getElementById("addShelfSelect");
  select.innerHTML = SHELVES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");

  const fieldset = addForm.querySelector(".swatches");
  const row = document.createElement("div");
  row.className = "swatch-row";
  row.innerHTML = SWATCH_COLORS.map(
    (c, i) =>
      `<input type="radio" name="spineColor" value="${c}" style="--sw:${c}" aria-label="Spine color ${c}" ${i === 0 ? "checked" : ""}>`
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
    callNo: "NG-" + String(num).padStart(3, "0"),
    title: data.get("title").trim(),
    shelf: data.get("shelf"),
    status: data.get("status"),
    url: data.get("url")?.trim() || null,
    what: data.get("what").trim(),
    problem: data.get("problem")?.trim() || "",
    why: data.get("why")?.trim() || "",
    stack: data.get("stack")?.trim() || "",
    spine: {
      color: data.get("spineColor") || SWATCH_COLORS[0],
      h: 205 + Math.floor(Math.random() * 45),
      w: 44 + Math.floor(Math.random() * 20),
    },
    _local: true,
  });

  saveAdded(added);
  render();
});

/* ——— boot ——— */

buildAddForm();
render();

// design-check hooks: #debug-card / #debug-add open dialogs on load
if (location.hash === "#debug-card") openCard(PROJECTS[3]);
if (location.hash === "#debug-add") openAddDialog();
