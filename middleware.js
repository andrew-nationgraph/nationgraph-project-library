// Edge middleware: every path except the login page and login API requires a
// valid signed cookie. The cookie is email|expiry (hex) + HMAC-SHA256 signature,
// minted by /api/login using AUTH_SECRET (Vercel env var — not in the repo).

const COOKIE = "ng_library_auth";

function hexToStr(hex) {
  let out = "";
  for (let i = 0; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  return out;
}

async function hmacHex(data, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hasValidCookie(req, secret) {
  const cookies = req.headers.get("cookie") || "";
  const match = cookies.match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!match) return false;
  const [payload, sig] = match[1].split(".");
  if (!payload || !sig) return false;
  const expected = await hmacHex(payload, secret);
  if (!timingSafeEqual(sig, expected)) return false;
  const [, exp] = hexToStr(payload).split("|");
  return Number(exp) > Date.now();
}

export default async function middleware(req) {
  const { pathname } = new URL(req.url);
  if (pathname === "/login.html" || pathname === "/api/login") return; // open

  const secret = process.env.AUTH_SECRET;
  if (secret && (await hasValidCookie(req, secret))) return; // signed in — continue

  return Response.redirect(new URL("/login.html", req.url), 302);
}
