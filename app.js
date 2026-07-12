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

const PREFERS_REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let currentProject = null;
let pulledBook = null;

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
      btn.addEventListener("click", () => openCard(p, btn));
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

function openCard(p, bookEl) {
  // pull the book off the shelf first, then slide its card out
  if (bookEl && !PREFERS_REDUCED_MOTION) {
    bookEl.classList.add("pulled");
    pulledBook = bookEl;
    setTimeout(() => fillAndShowCard(p), 300);
  } else {
    fillAndShowCard(p);
  }
}

function fillAndShowCard(p) {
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
cardDialog.addEventListener("close", () => {
  // reshelve the book
  pulledBook?.classList.remove("pulled");
  pulledBook = null;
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
  setTimeout(() => sound.thunk(), 450); // when the stamp lands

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

/* ——— atmosphere: dust motes in the lamplight ——— */

function startDust() {
  if (PREFERS_REDUCED_MOTION) return;
  const canvas = document.getElementById("dust");
  const ctx = canvas.getContext("2d");
  let W, H, motes;

  function seed() {
    W = canvas.width = innerWidth * devicePixelRatio;
    H = canvas.height = innerHeight * devicePixelRatio;
    const n = Math.min(90, Math.floor(innerWidth / 14));
    motes = Array.from({ length: n }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: (0.4 + Math.random() * 1.1) * devicePixelRatio,
      vx: (Math.random() - 0.5) * 0.12 * devicePixelRatio,
      vy: (0.02 + Math.random() * 0.1) * devicePixelRatio,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    const lightsOff = document.body.classList.contains("lights-off");
    for (const m of motes) {
      m.x += m.vx + Math.sin(t / 2400 + m.phase) * 0.08 * devicePixelRatio;
      m.y += m.vy;
      if (m.y > H + 4) { m.y = -4; m.x = Math.random() * W; }
      if (m.x < -4) m.x = W + 4;
      if (m.x > W + 4) m.x = -4;
      // motes glow inside the lamp beam (top-center ellipse), fade outside it
      const dx = (m.x - W / 2) / (W * 0.45);
      const dy = m.y / (H * 0.55);
      let beam = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      if (lightsOff) beam *= 0.15;
      if (beam <= 0.01) continue;
      ctx.globalAlpha = beam * (0.28 + 0.16 * Math.sin(t / 900 + m.phase * 3));
      ctx.fillStyle = "#E8D6AA";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  seed();
  addEventListener("resize", seed);
  requestAnimationFrame(frame);
}

/* ——— parallax + flashlight tracking ——— */

function startParallax() {
  const root = document.documentElement;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;

  addEventListener("pointermove", (e) => {
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
    root.style.setProperty("--mx", e.clientX + "px");
    root.style.setProperty("--my", e.clientY + "px");
    if (!raf && !PREFERS_REDUCED_MOTION) raf = requestAnimationFrame(settle);
  }, { passive: true });

  function settle() {
    cx += (tx - cx) * 0.07;
    cy += (ty - cy) * 0.07;
    root.style.setProperty("--px", cx.toFixed(4));
    root.style.setProperty("--py", cy.toFixed(4));
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(settle) : null;
  }
}

/* ——— the lamp chain ——— */

const lampChain = document.getElementById("lampChain");
lampChain.addEventListener("click", () => {
  const off = document.body.classList.toggle("lights-off");
  lampChain.setAttribute("aria-pressed", String(off));
  lampChain.setAttribute("aria-label", off ? "Pull the lamp chain — lights on" : "Pull the lamp chain — lights off");
  sound.click();
});

/* ——— sound: synthesized rain + stamp thunk, off by default ——— */

const SOUND_KEY = "ng-library-sound";
const sound = {
  ctx: null,
  rainNodes: null,
  on: false,

  ensureCtx() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },

  startRain() {
    const ctx = this.ensureCtx();
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 650;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 220;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 1.6);
    // slow swell, like rain against the window coming and going
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();
    src.connect(lp).connect(hp).connect(gain).connect(ctx.destination);
    src.start();
    this.rainNodes = { src, gain, lfo };
  },

  stopRain() {
    if (!this.rainNodes) return;
    const { src, gain, lfo } = this.rainNodes;
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
    setTimeout(() => { src.stop(); lfo.stop(); }, 600);
    this.rainNodes = null;
  },

  thunk() {
    if (!this.on) return;
    const ctx = this.ensureCtx();
    const t = ctx.currentTime;
    // low body of the stamp hitting the slip
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(og).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
    // paper slap
    const n = ctx.createBufferSource();
    const nb = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
    n.buffer = nb;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    const ng2 = ctx.createGain();
    ng2.gain.value = 0.25;
    n.connect(bp).connect(ng2).connect(ctx.destination);
    n.start(t);
  },

  click() {
    if (!this.on) return;
    const ctx = this.ensureCtx();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  },

  toggle() {
    this.on = !this.on;
    if (this.on) this.startRain();
    else this.stopRain();
    localStorage.setItem(SOUND_KEY, this.on ? "1" : "0");
    const btn = document.getElementById("btnSound");
    btn.textContent = this.on ? "Sound: on" : "Sound: off";
    btn.setAttribute("aria-pressed", String(this.on));
  },
};

document.getElementById("btnSound").addEventListener("click", () => sound.toggle());

/* ——— boot ——— */

buildAddForm();
render();
startDust();
startParallax();

// design-check hooks: #debug-card / #debug-add open dialogs, #debug-dark kills the lamp
if (location.hash === "#debug-card") openCard(PROJECTS[3]);
if (location.hash === "#debug-add") openAddDialog();
if (location.hash === "#debug-dark") document.body.classList.add("lights-off");
