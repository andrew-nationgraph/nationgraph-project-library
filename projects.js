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
    id: "mopec-demand-segmentation",
    title: "Mopec Demand Segmentation",
    category: "demand",
    status: "live",
    url: "https://mopec-demand-segmentation-seven.vercel.app",
    note: "Password-gated client sandbox — ask Andrew for the shared password.",
    hook: "Which agencies need forensic equipment — before the RFP.",
    what: "A client-facing sandbox for Mopec: verified early forensic-equipment demand signals pulled from public-sector records, mapped to Mopec's product lines and segmented by buying stage — every account traceable to an exact NationGraph source.",
    problem: "Bid platforms only show posted RFPs. By then the vendor is one of many. Mopec had no way to see a morgue-cooler or autopsy-suite need while it was still forming.",
    why: "Proves NationGraph turns public meeting discussion into ranked, source-verified account intelligence — and does it honestly, labelling closed and lost deals instead of padding the pipeline.",
    stack: "NationGraph API · Claude · Next.js · Vercel",
    tile: { color: "#2E6B5E" },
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
    id: "pressroom-design",
    title: "Pressroom Design",
    category: "internal",
    status: "internal",
    url: "https://github.com/aboston678/press-room-design",
    hook: "Any Press Room link becomes a house spec-doc PDF.",
    what: "The design renderer behind Pressroom: Claude writes a report.json for any Press Room link, and a render script turns it into the house spec-doc format as HTML and PDF — one amber accent, dashed visual boxes, em-dash guard built in.",
    problem: "Branded microsites read as noisy, and hand-building each report in the house format burned design time on every single report.",
    why: "Every report ships in the same clean spec-doc format with zero per-report design work.",
    stack: "Claude · Node render script · HTML + PDF",
    tile: { color: "#6C4A6D" },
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
    id: "proposal-review-automation",
    title: "Proposal Review Automation",
    category: "internal",
    status: "live",
    url: "https://proposal-review-automation.vercel.app",
    hook: "Contract sent isn't closed won — keep them warm until they sign.",
    what: "A post-contract nurture desk for AEs: every HubSpot deal at Contract Sent gets value touches on a fixed cadence — live-generated NationGraph signals, data studies, product releases — each drafted by Claude and sent with one AE-approved click until the deal closes.",
    problem: "Deals stall between proposal and signature, and manual follow-up is either forgotten or reads as 'just checking in' noise.",
    why: "Every waiting prospect gets something genuinely useful on schedule — the signal engine from Signals Desk, rebuilt inside, with a human approval gate on every send.",
    stack: "HubSpot · NationGraph · Claude · Vercel",
    tile: { color: "#2F6B5E" },
  },
];

// Folders group projects into one grid tile. User-created folders live in
// localStorage; bake one in here (and remove it from the browser) to make it
// permanent: { id: "folder-...", name: "...", projectIds: ["...", ...] }
const FOLDERS = [];

// Off-the-grid notes: numbered lines under the mosaic for work with no link.
// The browser saves typed notes locally; bake them in here to show for everyone.
const NOTES = [];
