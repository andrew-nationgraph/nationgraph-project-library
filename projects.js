// NationGraph Project Library — project catalog.
// To add a project permanently (visible to everyone), add an entry here and redeploy.
// The "Add new project" button in the app also works — it saves to your browser
// (localStorage) instantly; ask Claude to bake it into this file to make it permanent.
//
// tile.size is gone: tile shape now comes from grid position (slot pattern in app.js).
// tile.ink: "dark" for light tiles that need dark text (default is white text)

const CATEGORIES = [
  { id: "demand",     label: "Demand & Lead Gen" },
  { id: "content",    label: "Content & AEO" },
  { id: "internal",   label: "Internal Tools" },
  { id: "afterhours", label: "After Hours" },
];

const PROJECTS = [
  {
    id: "top-ten-free-signals",
    title: "Top Ten Free Signals",
    category: "demand",
    status: "live",
    url: "https://top-ten-free-signals.vercel.app",
    hook: "Ten real pre-RFP signals, free, before anyone books a demo.",
    what: "A free-preview lead magnet: a prospect enters their market and gets ten real pre-RFP signals, generated live by a NationGraph + Claude pipeline.",
    problem: "Prospects had to sit through a demo before they could feel what a pre-RFP signal is worth. Most never got that far.",
    why: "Lets the product sell itself — the first ten signals are the pitch. Feeds warm, self-qualified leads into HubSpot.",
    stack: "NationGraph API · Claude · Vercel",
    tile: { color: "#DE5246" },
  },
  {
    id: "alpr-bid-feed-brief",
    title: "ALPR Bid Feed Brief",
    category: "demand",
    status: "live",
    url: "https://alpr-bid-feed-brief.vercel.app",
    hook: "2 out of 3 buyers are invisible to your pipeline.",
    what: "A market brief for ALPR vendors built on one finding: two out of three buyers are invisible to a bid-board pipeline.",
    problem: "Vendors who watch bid platforms only see purchases that already reached RFP — the tail end of the buying process.",
    why: "Quantifies the invisible two-thirds and makes the case for pre-RFP intelligence in the vendor's own market.",
    stack: "NationGraph data · Vercel",
    tile: { color: "#54A29A" },
  },
  {
    id: "sdr-list-builder",
    title: "SDR List Builder",
    category: "demand",
    status: "repo",
    url: "https://github.com/aboston678/sdr-list-builder",
    hook: "A SLED prospect list from a single prompt.",
    what: "Self-serve SLED prospecting lists: describe a target market and it chains Claude, ZoomInfo, and HubSpot to build the list end to end.",
    problem: "Building a targeted SLED list was a manual, per-rep chore — hours of lookup and copy-paste for every campaign.",
    why: "Turns list-building from a chore into a prompt, so reps spend their time selling instead of assembling spreadsheets.",
    stack: "Claude · ZoomInfo · HubSpot",
    tile: { color: "#F0E6D2", ink: "dark" },
  },
  {
    id: "nationgraph-aeo-blog",
    title: "NationGraph AEO Blog",
    category: "content",
    status: "live",
    url: "https://nationgraph-aeo-blog-green.vercel.app",
    hook: "Be the answer AI assistants cite for pre-RFP SLED.",
    what: "Five Tier-1 articles written for answer-engine optimization — built to be the cited answer when buyers ask AI assistants about pre-RFP SLED intelligence.",
    problem: "Buyers increasingly ask ChatGPT and Claude instead of Google. Whoever the assistant cites owns the category answer.",
    why: "Plants NationGraph as the source AI assistants quote for the pre-RFP wedge, before competitors think to compete there.",
    stack: "AEO content system · Vercel",
    tile: { color: "#33507A" },
  },
  {
    id: "pressroom",
    title: "Pressroom",
    category: "content",
    status: "live",
    note: "Behind team SSO — sign in with the NationGraph Vercel account.",
    url: "https://pressroom-kappa.vercel.app",
    hook: "Data briefs on a pipeline, not a project plan.",
    what: "An automated data-brief pipeline: it drafts AEO-ready briefs with myth-bust reframes and designer notes, with two human approval gates before anything publishes.",
    problem: "A publishable data brief took days of analyst and design time, so they shipped rarely.",
    why: "Makes data briefs a repeatable pipeline instead of a project — humans approve, the machine does the assembly.",
    stack: "Automated pipeline · human gates · Vercel Pro",
    tile: { color: "#7D5390" },
  },
  {
    id: "signals-desk",
    title: "Signals Desk",
    category: "internal",
    status: "live",
    url: "https://get-your-ten-free-signals.vercel.app",
    hook: "Every free-signals request, one queue, nothing dropped.",
    what: "The internal dashboard behind the free-signals funnel: every HubSpot intake request lands here as a work item to triage and fulfill.",
    problem: "Free-signal requests were arriving in HubSpot with no queue, no state, and no way to see what had been handled.",
    why: "Gives the team one place to see, work, and clear the intake queue — nothing falls through.",
    stack: "HubSpot intake · Vercel",
    tile: { color: "#4E86B8" },
  },
  {
    id: "rb2b-automation",
    title: "RB2B Automation",
    category: "internal",
    status: "internal",
    url: "https://github.com/aboston678/rb2b-automation",
    hook: "Every identified website visitor becomes a ranked SDR call.",
    what: "The pipeline behind RB2B: each de-anonymized visitor is suppressed or scored for SLED fit, checked against HubSpot deal state, hot pages trigger instant Slack alerts with drafted emails, and the rest ship as a ranked daily call list.",
    problem: "RB2B identifies only a thin slice of traffic — every identified visitor wasted on bad routing or a double-contact burns a scarce, expensive lead.",
    why: "Turns a raw visitor feed into SDR-ready work: suppressed, scored, deduped, cooled down, ranked, and delivered where reps already live — Slack.",
    stack: "RB2B · HubSpot · Claude · ContactOut · Slack · Vercel",
    tile: { color: "#B8542F" },
  },
  {
    id: "demo-build-bot",
    title: "Demo Build Bot",
    category: "internal",
    status: "internal",
    url: null,
    hook: "React 🔨 in Slack, get a deployed demo back.",
    what: "React 🔨 to any Slack message describing a demo, and a pipeline builds it, deploys it, and replies in-thread with the live link.",
    problem: "Demo requests queued behind engineering time — a prospect-specific demo could take days to exist.",
    why: "Collapses demo turnaround from days to minutes, triggered by a single emoji. No public link — it lives in Slack.",
    stack: "Slack · Claude Code routine · Vercel",
    tile: { color: "#2F3237" },
  },
  {
    id: "bike-simulator",
    title: "Bike Simulator",
    category: "afterhours",
    status: "live",
    url: "https://bike-simulator-azure.vercel.app",
    hook: "A ZX-6R in your browser. Turn the sound on.",
    what: "A Kawasaki ZX-6R riding simulator: pseudo-3D road rendered on canvas, engine note synthesized live with the Web Audio API.",
    problem: "No business problem — this one is proof of range. The same tools that ship growth apps can ship a motorcycle.",
    why: "The fun one. Turn the sound on.",
    stack: "Canvas pseudo-3D · Web Audio",
    tile: { color: "#E98A3C" },
  },
];

// Folders group projects into one grid tile. User-created folders live in
// localStorage; bake one in here (and remove it from the browser) to make it
// permanent: { id: "folder-...", name: "...", projectIds: ["...", ...] }
const FOLDERS = [];

// Off-the-grid notes: numbered lines under the mosaic for work with no link.
// The browser saves typed notes locally; bake them in here to show for everyone.
const NOTES = [];
