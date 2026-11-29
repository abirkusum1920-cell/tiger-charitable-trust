/* T.I.G.E.R COLLECTION MANAGER — shared helpers */
const SB_URL = "https://vtdbiaqelymjrdtajvdc.supabase.co";
const SB_KEY = "sb_publishable_hMFryXIeYrHvJZVd1rfb4g_X3w4Xe47";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function toEnDigits(s) { return String(s ?? "").replace(/[০-৯]/g, d => BN_DIGITS.indexOf(d)); }
function bnNum(n) { return Number(n).toLocaleString("bn-IN"); }
function rupees(paise) {
  const p = Number(paise) || 0;
  return "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
}
function fmtLong(d) {
  if (!d) return "";
  return new Date(d + "T12:00:00Z").toLocaleDateString("bn-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
function fmtShort(d) {
  if (!d) return "";
  return new Date(d + "T12:00:00Z").toLocaleDateString("bn-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function todayIST() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
function parseRupeesToPaise(v) {
  const s = toEnDigits(v).replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [a, b = ""] = s.split(".");
  const p = Number(a) * 100 + Number((b + "00").slice(0, 2));
  return p > 0 ? p : null;
}
function cleanPhone(v) { return toEnDigits(v).replace(/[^0-9]/g, ""); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function showPhone(wa) { const s = String(wa || ""); return s.length === 12 && s.startsWith("91") ? s.slice(2) : "+" + s; }

const ERR_BN = {
  PHONE_INVALID: "WhatsApp নম্বর ঠিক নয়। ১০ সংখ্যার মোবাইল নম্বর লিখুন।",
  AMOUNT_INVALID: "টাকার পরিমাণ ঠিক নয়।",
  DATE_INVALID: "তারিখ ঠিক নয়। আগামী দিনের তারিখ বা এক বছরের বেশি পুরনো তারিখ চলবে না।",
  NAME_REQUIRED: "দাতার নাম লিখুন।",
  POSSIBLE_DUPLICATE: "DUP",
  NOT_MEMBER: "আপনার অ্যাকাউন্ট চালু নেই। সভাপতি মহাশয়ের সঙ্গে যোগাযোগ করুন।",
  NOT_ADMIN: "এই কাজ শুধু Admin করতে পারেন।",
  MEMBER_EXISTS: "এই মোবাইল নম্বরে আগেই একজন সদস্য আছেন।",
  LOGIN_EXISTS: "এই নম্বরে আগেই লগইন তৈরি আছে।",
  PASSWORD_SHORT: "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।",
  DEPOSIT_TOO_HIGH: "এই সদস্যের কাছে যত টাকা বাকি, জমার পরিমাণ তার চেয়ে বেশি হচ্ছে।",
  BALANCE_NEGATIVE: "এটা করলে সদস্যের জমা তাঁর কালেকশনের চেয়ে বেশি হয়ে যাবে। আগে জমার হিসাব ঠিক করুন।",
  NOT_COLLECTOR: "সঠিক টিম সদস্য বেছে নিন।",
  "23505": "এই WhatsApp নম্বরে আগেই অন্য একজন দাতা আছেন।",
  "42501": "এই কাজের অনুমতি আপনার নেই।",
};
function errText(e) {
  const m = (e && (e.message || e.msg || e.error_description)) || "";
  for (const k in ERR_BN) if (m.includes(k) || (e && e.code === k)) return ERR_BN[k];
  if (/Invalid login credentials/i.test(m)) return "মোবাইল নম্বর/ইমেইল বা পাসওয়ার্ড ভুল।";
  if (/banned/i.test(m)) return "এই অ্যাকাউন্ট বন্ধ করা আছে। সভাপতি মহাশয়ের সঙ্গে যোগাযোগ করুন।";
  if (e && e.offline) return "ইন্টারনেট সংযোগ নেই। একটু পরে আবার চেষ্টা করুন।";
  return "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

/* ---- tiny Supabase client (auth + REST) ---- */
const SES_KEY = "tcm_session_v1";
let SES = null;
try { SES = JSON.parse(localStorage.getItem(SES_KEY) || "null"); } catch { SES = null; }
function saveSes(s) { SES = s; try { s ? localStorage.setItem(SES_KEY, JSON.stringify(s)) : localStorage.removeItem(SES_KEY); } catch {} }

async function rawFetch(url, opt) {
  let r;
  try { r = await fetch(url, opt); } catch { throw { offline: true, message: "offline" }; }
  const txt = await r.text();
  let body = null; try { body = txt ? JSON.parse(txt) : null; } catch { body = txt; }
  if (!r.ok) { const e = (body && typeof body === "object") ? body : { message: String(body) }; e.status = r.status; throw e; }
  return body;
}
async function authPost(path, payload) {
  return rawFetch(SB_URL + "/auth/v1/" + path, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
}
function keepSes(r) { saveSes({ access_token: r.access_token, refresh_token: r.refresh_token, expires_at: r.expires_at || (Math.floor(Date.now() / 1000) + (r.expires_in || 3600)), user_id: r.user && r.user.id }); }
async function signIn(loginId, password) {
  const id = String(loginId || "").trim();
  let email;
  if (id.includes("@")) email = id.toLowerCase();
  else {
    let d = cleanPhone(id); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); d = d.replace(/^0+/, "");
    if (d.length !== 10) throw { message: "PHONE_INVALID" };
    email = "m" + d + "@tiger.team";
  }
  const r = await authPost("token?grant_type=password", { email, password });
  keepSes(r);
}
let refreshing = null;
async function refreshSes() {
  if (!SES) throw { status: 401, message: "no session" };
  if (!refreshing) refreshing = authPost("token?grant_type=refresh_token", { refresh_token: SES.refresh_token })
    .then(keepSes).catch(e => { if (!e.offline) saveSes(null); throw e; }).finally(() => { refreshing = null; });
  return refreshing;
}
async function accessToken() {
  if (!SES) throw { status: 401, message: "no session" };
  if (SES.expires_at * 1000 < Date.now() + 60000) await refreshSes();
  return SES.access_token;
}
async function api(method, path, body, prefer) {
  const go = async () => {
    const h = { apikey: SB_KEY, Authorization: "Bearer " + await accessToken(), "Content-Type": "application/json" };
    if (prefer) h.Prefer = prefer;
    return rawFetch(SB_URL + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  };
  try { return await go(); }
  catch (e) {
    if (e && e.status === 401 && SES) { await refreshSes(); return go(); }
    throw e;
  }
}
const rpc = (fn, args) => api("POST", "/rest/v1/rpc/" + fn, args || {});
async function signOut() {
  try { if (SES) await rawFetch(SB_URL + "/auth/v1/logout", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + SES.access_token } }); } catch {}
  saveSes(null);
}
async function changePassword(pw) {
  return rawFetch(SB_URL + "/auth/v1/user", { method: "PUT", headers: { apikey: SB_KEY, Authorization: "Bearer " + await accessToken(), "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
}
function receiptUrl(token) { return new URL("receipt.html?t=" + encodeURIComponent(token), location.href).href; }
function waLink(waPhone, name, amountPaise, receiptNo, token) {
  const text = "শ্রদ্ধেয় " + name + ",\n" +
    "T.I.G.E.R The Charitable Trust-কে " + rupees(amountPaise) + " দান করার জন্য আন্তরিক ধন্যবাদ ও কৃতজ্ঞতা।\n" +
    "রসিদ নং: " + receiptNo + "\n\n" +
    "আপনার কৃতজ্ঞতা পত্র (সার্টিফিকেট) দেখতে নিচের লিংকে চাপুন:\n" + receiptUrl(token) + "\n\n" +
    "মানুষের পাশে, মানুষের জন্য।";
  return "https://wa.me/" + waPhone + "?text=" + encodeURIComponent(text);
}
