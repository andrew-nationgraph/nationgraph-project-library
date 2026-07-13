// POST { email, password } → sets a signed HttpOnly cookie for 30 days.
// Requires an @nationgraph.com email and the shared password from
// LIBRARY_PASSWORD (Vercel env var). Cookie signing uses AUTH_SECRET.

const crypto = require("crypto");

const COOKIE = "ng_library_auth";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  let body = "";
  for await (const chunk of req) body += chunk;
  let email = "";
  let password = "";
  try {
    ({ email = "", password = "" } = JSON.parse(body || "{}"));
  } catch {
    res.status(400).json({ error: "Bad request" });
    return;
  }

  email = String(email).trim().toLowerCase();
  const emailOk = /^[^\s@]+@nationgraph\.com$/.test(email);
  const expected = process.env.LIBRARY_PASSWORD || "";
  const supplied = String(password);
  const passOk =
    expected.length > 0 &&
    supplied.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));

  if (!emailOk || !passOk) {
    res.status(401).json({ error: "That email or password didn't match." });
    return;
  }

  const payload = Buffer.from(`${email}|${Date.now() + MAX_AGE_MS}`).toString("hex");
  const sig = crypto.createHmac("sha256", process.env.AUTH_SECRET).update(payload).digest("hex");
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${payload}.${sig}; Max-Age=${MAX_AGE_MS / 1000}; Path=/; HttpOnly; Secure; SameSite=Lax`
  );
  res.status(200).json({ ok: true });
};
