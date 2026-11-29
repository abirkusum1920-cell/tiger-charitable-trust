/* T.I.G.E.R COLLECTION MANAGER — app */
{
const app = document.getElementById("app");
const nav = document.getElementById("nav");
const dlg = document.getElementById("dlg");
let ME = null, TAB = null;

/* ---------- DOM helpers (text is always set with textContent) ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
const stat = (l, v, cls) => h("div", { class: "card stat " + (cls || "") }, h("div", { class: "l" }, l), h("div", { class: "v" }, rupees(v)));
function screen(...nodes) { app.replaceChildren(...nodes); window.scrollTo(0, 0); }
function loading() { app.replaceChildren(h("div", { class: "loading" }, "লোড হচ্ছে…")); }
function failBox(e, retry) {
  return h("div", { class: "card center" }, h("p", { class: "err" }, errText(e)), h("button", { class: "btn", onclick: retry }, "আবার চেষ্টা করুন"));
}
function field(label, input, hint) { return h("div", null, h("label", null, label), input, hint ? h("div", { class: "hint" }, hint) : null); }
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const x = [...b].map(v => v.toString(16).padStart(2, "0")).join("");
  return x.slice(0, 8) + "-" + x.slice(8, 12) + "-" + x.slice(12, 16) + "-" + x.slice(16, 20) + "-" + x.slice(20);
}
function openDlg(title, ...nodes) {
  dlg.replaceChildren(h("h2", null, title), ...nodes, h("button", { class: "btn light", type: "button", onclick: () => dlg.close() }, "বন্ধ করুন"));
  dlg.showModal();
}
/* confirmation before every edit / delete / deposit */
function confirmDlg(text, yesLabel, action, danger) {
  const err = h("div", { class: "err" });
  const yes = h("button", { class: "btn " + (danger ? "red" : ""), type: "button" }, yesLabel);
  yes.onclick = async () => {
    yes.disabled = true; err.textContent = "";
    try { await action(); dlg.close(); }
    catch (e) { err.textContent = errText(e); yes.disabled = false; }
  };
  openDlg("নিশ্চিত করুন", h("p", { style: "white-space:pre-line" }, text), err, yes);
}
function moneyInput(id, val) { return h("input", { id, inputmode: "decimal", autocomplete: "off", placeholder: "যেমন: 500", value: val || "" }); }
function dateInput(id, val) { return h("input", { id, type: "date", max: todayIST(), value: val || todayIST() }); }

/* ---------- tabs ---------- */
function setTabs(list) {
  nav.replaceChildren(...list.map(([k, label]) => h("button", { class: k === TAB ? "on" : "", type: "button", onclick: () => go(k) }, label)));
  nav.hidden = false;
}
const C_TABS = [["home", "আমার হিসাব"], ["add", "নতুন দান"], ["list", "আমার দান"]];
const A_TABS = [["home", "হিসাব"], ["deposit", "জমা নিন"], ["donors", "দাতা"], ["members", "সদস্য"], ["more", "আরও"]];
const VIEWS = {};
function go(tab, arg) {
  TAB = tab; setTabs(ME.role === "admin" ? A_TABS : C_TABS);
  const fn = VIEWS[(ME.role === "admin" ? "a_" : "c_") + tab];
  loading(); fn(arg);
}

/* ---------- login ---------- */
function showLogin(msg) {
  document.getElementById("hdr").hidden = true; nav.hidden = true;
  const id = h("input", { id: "login-id", autocomplete: "username", placeholder: "মোবাইল নম্বর বা ইমেইল" });
  const pw = h("input", { id: "login-pw", type: "password", autocomplete: "current-password", placeholder: "পাসওয়ার্ড" });
  const err = h("div", { class: "err" }, msg || "");
  const btn = h("button", { class: "btn", type: "submit" }, "লগইন করুন");
  const form = h("form", { class: "login" },
    h("img", { src: "logo.png", alt: "T.I.G.E.R লোগো" }),
    h("h2", { class: "center" }, "T.I.G.E.R COLLECTION MANAGER"),
    h("p", { class: "center hint" }, "T.I.G.E.R The Charitable Trust · বড়বাগান, সিউড়ি, বীরভূম"),
    field("মোবাইল নম্বর (টিম) / ইমেইল (Admin)", id), field("পাসওয়ার্ড", pw), err, btn);
  form.onsubmit = async ev => {
    ev.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = "অপেক্ষা করুন…";
    try { await signIn(id.value, pw.value); await boot(); }
    catch (e) { err.textContent = errText(e); btn.disabled = false; btn.textContent = "লগইন করুন"; }
  };
  screen(form);
}
async function boot() {
  if (!SES) return showLogin();
  loading();
  try { ME = (await rpc("my_summary")).me; }
  catch (e) {
    if (e && (e.status === 401 || !SES)) return showLogin();
    if (e && /NOT_MEMBER/.test(e.message || "")) { await signOut(); return showLogin(errText(e)); }
    return screen(failBox(e, boot));
  }
  const hdr = document.getElementById("hdr"); hdr.hidden = false;
  const who = document.getElementById("who");
  who.replaceChildren(ME.full_name + (ME.role === "admin" ? " · Admin" : " · টিম সদস্য") + " · ",
    h("a", { href: "#", style: "color:#fff", onclick: ev => { ev.preventDefault(); confirmDlg("লগআউট করবেন?", "হ্যাঁ, লগআউট", async () => { await signOut(); ME = null; showLogin(); }); } }, "লগআউট"));
  go("home");
}

/* ======================= TEAM MEMBER ======================= */
VIEWS.c_home = async () => {
  try {
    const [s, deps] = await Promise.all([rpc("my_summary"),
      api("GET", "/rest/v1/deposits?select=id,amount_paise,deposit_date,note,status&status=eq.confirmed&order=deposit_date.desc,id.desc&limit=60")]);
    screen(
      h("h2", null, "আমার হিসাব"),
      h("h3", null, "আমার কালেকশন"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে (শনি–শুক্র)", s.coll_week), stat("এই মাসে", s.coll_month), stat("সর্বমোট", s.coll_total)),
      h("h3", null, "সভাপতি মহাশয়কে জমা দিয়েছি"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে", s.dep_week, "dep"), stat("এই মাসে", s.dep_month, "dep"), stat("সর্বমোট", s.dep_total, "dep")),
      h("div", { class: "due" }, h("div", null, h("div", { class: "n" }, "এখন জমা বাকি"), h("div", { class: "hint" }, "এই টাকা সভাপতি মহাশয় শ্রী পার্থ সারথী দাসকে জমা দিতে হবে")), h("div", { class: "v" }, rupees(s.pending))),
      h("h3", null, "জমার ইতিহাস"),
      deps.length ? h("div", { class: "list" }, deps.map(d => h("div", { class: "item" },
        h("div", null, h("div", { class: "n" }, fmtLong(d.deposit_date)), d.note ? h("div", { class: "s" }, d.note) : null),
        h("div", { class: "a" }, rupees(d.amount_paise), d.status === "cancelled" ? h("span", { class: "tag" }, "বাতিল") : null))))
        : h("div", { class: "empty" }, "এখনও কোনও জমা নেই।"),
      h("button", { class: "btn", onclick: () => go("add") }, "+ নতুন দান যোগ করুন"));
  } catch (e) { screen(failBox(e, () => go("home"))); }
};

VIEWS.c_add = () => {
  const ref = uuid();
  const phone = h("input", { id: "f-phone", type: "tel", inputmode: "numeric", autocomplete: "off", placeholder: "১০ সংখ্যার মোবাইল নম্বর" });
  const known = h("div", { class: "hint" });
  const name = h("input", { id: "f-name", autocomplete: "off", placeholder: "দাতার পুরো নাম" });
  const amt = moneyInput("f-amt");
  const date = dateInput("f-date");
  const note = h("textarea", { id: "f-note", maxlength: "300", placeholder: "ঐচ্ছিক" });
  const err = h("div", { class: "err" });
  const btn = h("button", { class: "btn", type: "submit" }, "সেভ করুন");
  let lookT = 0, lastLook = "";
  phone.oninput = () => {
    clearTimeout(lookT);
    const d = cleanPhone(phone.value);
    if (d.length < 10) { known.textContent = ""; if (name.readOnly) { name.readOnly = false; name.value = ""; } return; }
    lookT = setTimeout(async () => {
      if (d === lastLook) return; lastLook = d;
      try {
        const r = await rpc("lookup_donor", { p_phone: d });
        if (r && r.length) { name.value = r[0].name; name.readOnly = true; known.textContent = "পুরনো দাতা — নাম আগের রেকর্ড থেকে নেওয়া হয়েছে। নতুন দান এই দাতার হিসাবেই যোগ হবে।"; known.className = "hint ok"; }
        else { if (name.readOnly) { name.readOnly = false; name.value = ""; } known.textContent = "নতুন দাতা"; known.className = "hint"; }
      } catch { known.textContent = ""; }
    }, 350);
  };
  async function submit(force) {
    err.textContent = "";
    const paise = parseRupeesToPaise(amt.value);
    if (cleanPhone(phone.value).length < 10) return err.textContent = ERR_BN.PHONE_INVALID;
    if (!name.value.trim()) return err.textContent = ERR_BN.NAME_REQUIRED;
    if (!paise) return err.textContent = ERR_BN.AMOUNT_INVALID;
    if (!date.value) return err.textContent = ERR_BN.DATE_INVALID;
    btn.disabled = true; btn.textContent = "সেভ হচ্ছে…";
    try {
      const r = await rpc("add_donation", { p_name: name.value.trim(), p_phone: cleanPhone(phone.value), p_amount_paise: paise,
        p_date: date.value, p_note: note.value.trim() || null, p_client_ref: ref, p_force: !!force });
      showSaved(r, paise, date.value);
    } catch (e) {
      btn.disabled = false; btn.textContent = "সেভ করুন";
      if (/POSSIBLE_DUPLICATE/.test(e.message || "")) {
        confirmDlg("এই দাতার কাছ থেকে আজকের তারিখে একই টাকার দান গত ৩০ মিনিটের মধ্যে একবার সেভ হয়েছে।\n\nএটা কি সত্যিই আরেকটা নতুন দান?", "হ্যাঁ, এটা নতুন দান", () => submit(true));
      } else err.textContent = errText(e);
    }
  }
  const form = h("form", null, h("h2", null, "নতুন দান যোগ করুন"),
    field("দাতার WhatsApp নম্বর", phone), known, field("দাতার নাম", name), field("অনুদানের পরিমাণ (টাকা)", amt),
    field("অনুদানের তারিখ", date), field("সংক্ষিপ্ত বিবরণ", note), err, btn);
  form.onsubmit = ev => { ev.preventDefault(); submit(false); };
  screen(form);
};

function showSaved(r, paise, date) {
  screen(h("div", { class: "done" },
    h("h2", { class: "center", style: "color:#14532d" }, "দান সেভ হয়েছে"),
    h("p", { class: "center" }, r.donor_name, h("br"), h("b", null, rupees(paise)), " · ", fmtLong(date), h("br"), "রসিদ নং ", r.receipt_no),
    h("p", { class: "center hint" }, "WhatsApp নম্বর: " + showPhone(r.wa_phone)),
    h("a", { class: "btn wa", href: waLink(r.wa_phone, r.donor_name, paise, r.receipt_no, r.token), target: "_blank", rel: "noopener" }, "দাতাকে সার্টিফিকেট পাঠান (WhatsApp)"),
    h("p", { class: "hint center" }, "WhatsApp খুললে শুধু Send চাপুন। এটা সরাসরি এই দাতার নম্বরেই যাবে।"),
    h("a", { class: "btn navy", href: receiptUrl(r.token), target: "_blank", rel: "noopener" }, "সার্টিফিকেট দেখুন"),
    h("button", { class: "btn light", onclick: () => go("add") }, "আরেকটি দান যোগ করুন")));
}

function donationItem(d, opts) {
  const donor = d.donors || {}, rc = d.receipts || null;
  const btns = h("div", { class: "small-btns" });
  if (rc) {
    btns.append(h("a", { class: "sb wa", href: waLink(donor.wa_phone, donor.name, d.amount_paise, rc.receipt_no, rc.token), target: "_blank", rel: "noopener" }, "WhatsApp-এ পাঠান"),
      h("a", { class: "sb", href: receiptUrl(rc.token), target: "_blank", rel: "noopener" }, "সার্টিফিকেট"));
  }
  if (opts && opts.admin) {
    btns.append(h("button", { class: "sb", type: "button", onclick: () => editDonation(d, opts.reload) }, "সংশোধন"),
      h("button", { class: "sb red", type: "button", onclick: () => deleteDonation(d, opts.reload) }, "মুছুন"));
  }
  return h("div", { class: "item" },
    h("div", null, h("div", { class: "n" }, donor.name || ""),
      h("div", { class: "s" }, fmtShort(d.donation_date) + " · " + showPhone(donor.wa_phone) + (rc ? " · " + rc.receipt_no : "")),
      opts && opts.showCollector && d.profiles ? h("div", { class: "s" }, "সংগ্রহ: " + d.profiles.full_name) : null,
      d.note ? h("div", { class: "s" }, d.note) : null, btns),
    h("div", { class: "a" }, rupees(d.amount_paise)));
}
const DON_SEL = "id,donor_id,collector_id,amount_paise,donation_date,note,created_at,donors(name,wa_phone),receipts(receipt_no,token),profiles(full_name)";

VIEWS.c_list = async () => {
  try {
    const rows = await api("GET", "/rest/v1/donations?select=" + DON_SEL + "&order=created_at.desc&limit=300");
    screen(h("h2", null, "আমার সংগ্রহ করা দান"),
      rows.length ? h("div", { class: "list" }, rows.map(d => donationItem(d))) : h("div", { class: "empty" }, "এখনও কোনও দান যোগ করা হয়নি।"),
      h("p", { class: "hint center" }, "ভুল হলে সভাপতি মহাশয়কে জানান। শুধু তিনিই সংশোধন করতে পারেন।"));
  } catch (e) { screen(failBox(e, () => go("list"))); }
};

/* ======================= ADMIN ======================= */
VIEWS.a_home = async () => {
  try {
    const s = await rpc("admin_summary");
    screen(h("h2", null, "মোট হিসাব"),
      h("h3", null, "মোট কালেকশন"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে (শনি–শুক্র)", s.coll_week), stat("এই মাসে", s.coll_month), stat("সর্বমোট", s.coll_total)),
      h("h3", null, "আমার হাতে জমা পেয়েছি"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে", s.dep_week, "dep"), stat("এই মাসে", s.dep_month, "dep"), stat("সর্বমোট", s.dep_total, "dep")),
      h("div", { class: "due" }, h("div", null, h("div", { class: "n" }, "টিমের কাছে মোট বাকি")), h("div", { class: "v" }, rupees(s.pending))),
      h("h3", null, "সদস্যদের হিসাব"),
      s.members.length ? h("div", { class: "list" }, s.members.map(m => h("div", { class: "item tap", onclick: () => memberDetail(m.id) },
        h("div", null, h("div", { class: "n" }, m.full_name, m.active ? null : h("span", { class: "tag" }, "বন্ধ")),
          h("div", { class: "s" }, "WhatsApp: " + m.phone),
          h("div", { class: "s" }, "কালেকশন " + rupees(m.coll_total) + " · জমা " + rupees(m.dep_total))),
        h("div", { class: "a", style: m.pending > 0 ? "color:#9a3412" : "" }, "বাকি", h("br"), rupees(m.pending)))))
        : h("div", { class: "empty" }, "এখনও কোনও টিম সদস্য নেই। 'সদস্য' ট্যাব থেকে যোগ করুন।"));
  } catch (e) { screen(failBox(e, () => go("home"))); }
};

async function memberDetail(id) {
  loading();
  try {
    const [s, prof, dons, deps] = await Promise.all([rpc("admin_member_summary", { p_id: id }),
      api("GET", "/rest/v1/profiles?select=id,full_name,phone,active&id=eq." + id),
      api("GET", "/rest/v1/donations?select=" + DON_SEL + "&collector_id=eq." + id + "&order=donation_date.desc,id.desc&limit=500"),
      api("GET", "/rest/v1/deposits?select=*&status=eq.confirmed&collector_id=eq." + id + "&order=deposit_date.desc,id.desc&limit=200")]);
    const p = prof[0]; const reload = () => memberDetail(id);
    screen(h("button", { class: "sb", onclick: () => go("home") }, "← সবার হিসাব"),
      h("h2", null, p.full_name), h("div", { class: "hint" }, "WhatsApp: " + p.phone),
      h("h3", null, "কালেকশন"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে", s.coll_week), stat("এই মাসে", s.coll_month), stat("সর্বমোট", s.coll_total)),
      h("h3", null, "জমা দিয়েছেন"),
      h("div", { class: "grid" }, stat("এই সপ্তাহে", s.dep_week, "dep"), stat("এই মাসে", s.dep_month, "dep"), stat("সর্বমোট", s.dep_total, "dep")),
      h("div", { class: "due" }, h("div", { class: "n" }, "এখন বাকি"), h("div", { class: "v" }, rupees(s.pending))),
      h("button", { class: "btn navy", onclick: () => go("deposit", id) }, "এঁর কাছ থেকে টাকা জমা নিন"),
      h("h3", null, "জমার রেকর্ড"),
      deps.length ? h("div", { class: "list" }, deps.map(d => depositItem(d, reload))) : h("div", { class: "empty" }, "কোনও জমা নেই।"),
      h("h3", null, "সংগ্রহ করা দান (" + bnNum(dons.length) + "টি)"),
      dons.length ? h("div", { class: "list" }, dons.map(d => donationItem(d, { admin: true, reload }))) : h("div", { class: "empty" }, "কোনও দান নেই।"));
  } catch (e) { screen(failBox(e, () => memberDetail(id))); }
}

function depositItem(d, reload) {
  const off = d.status === "cancelled";
  return h("div", { class: "item" },
    h("div", null, h("div", { class: "n" }, fmtLong(d.deposit_date), off ? h("span", { class: "tag" }, "বাতিল") : null),
      d.note ? h("div", { class: "s" }, d.note) : null,
      off ? null : h("div", { class: "small-btns" },
        h("button", { class: "sb", type: "button", onclick: () => editDeposit(d, reload) }, "সংশোধন"),
        h("button", { class: "sb red", type: "button", onclick: () => confirmDlg("এই জমা (" + rupees(d.amount_paise) + ", " + fmtLong(d.deposit_date) + ") মুছে ফেলবেন?\nমুছলে টাকাটা আবার সদস্যের 'বাকি' হিসাবে যোগ হবে।", "হ্যাঁ, মুছে ফেলুন",
          async () => { await api("PATCH", "/rest/v1/deposits?id=eq." + d.id, { status: "cancelled" }); reload(); }, true) }, "মুছুন"))),
    h("div", { class: "a", style: off ? "text-decoration:line-through;color:#888" : "color:#1e3a5f" }, rupees(d.amount_paise)));
}

function editDeposit(d, reload) {
  const amt = moneyInput("e-amt", String(d.amount_paise / 100)), date = dateInput("e-date", d.deposit_date);
  const note = h("textarea", { maxlength: "300" }); note.value = d.note || "";
  const err = h("div", { class: "err" });
  openDlg("জমা সংশোধন", field("টাকা", amt), field("তারিখ", date), field("বিবরণ", note), err,
    h("button", { class: "btn", type: "button", onclick: () => {
      const p = parseRupeesToPaise(amt.value); if (!p) return err.textContent = ERR_BN.AMOUNT_INVALID;
      const nd = { amount_paise: p, deposit_date: date.value, note: note.value.trim() || null };
      confirmDlg("জমা পরিবর্তন:\n" + rupees(d.amount_paise) + " → " + rupees(p) + "\n" + fmtLong(d.deposit_date) + " → " + fmtLong(nd.deposit_date), "হ্যাঁ, সেভ করুন",
        async () => { await api("PATCH", "/rest/v1/deposits?id=eq." + d.id, nd); reload(); });
    } }, "সেভ করুন"));
}

function editDonation(d, reload) {
  const amt = moneyInput("e-amt", String(d.amount_paise / 100)), date = dateInput("e-date", d.donation_date);
  const note = h("textarea", { maxlength: "300" }); note.value = d.note || "";
  const err = h("div", { class: "err" });
  openDlg("দান সংশোধন", h("p", null, (d.donors || {}).name + " · " + ((d.receipts || {}).receipt_no || "")),
    field("টাকা", amt), field("তারিখ", date), field("বিবরণ", note),
    h("p", { class: "hint" }, "দাতার নাম বা WhatsApp নম্বর ঠিক করতে 'দাতা' ট্যাবে যান।"), err,
    h("button", { class: "btn", type: "button", onclick: () => {
      const p = parseRupeesToPaise(amt.value); if (!p) return err.textContent = ERR_BN.AMOUNT_INVALID;
      const nd = { amount_paise: p, donation_date: date.value, note: note.value.trim() || null };
      confirmDlg("দান পরিবর্তন:\n" + rupees(d.amount_paise) + " → " + rupees(p) + "\n" + fmtLong(d.donation_date) + " → " + fmtLong(nd.donation_date) + "\n\nআগের ও পরের তথ্য Audit Log-এ থাকবে।", "হ্যাঁ, সেভ করুন",
        async () => { const r = await api("PATCH", "/rest/v1/donations?id=eq." + d.id, nd, "return=representation"); if (!r.length) throw { code: "42501" }; reload(); });
    } }, "সেভ করুন"));
}
function deleteDonation(d, reload) {
  confirmDlg("এই দানটি মুছে ফেলবেন?\n" + (d.donors || {}).name + " · " + rupees(d.amount_paise) + " · " + fmtLong(d.donation_date) +
    "\n\nরসিদের লিংকও আর কাজ করবে না। আগের তথ্য Audit Log-এ থাকবে।", "হ্যাঁ, মুছে ফেলুন",
    async () => { const r = await api("DELETE", "/rest/v1/donations?id=eq." + d.id, undefined, "return=representation"); if (!r.length) throw { code: "42501" }; reload(); }, true);
}

VIEWS.a_deposit = async (preId) => {
  try {
    const s = await rpc("admin_summary");
    const mem = s.members.filter(m => m.pending > 0 || m.id === preId);
    if (!s.members.length) return screen(h("h2", null, "টাকা জমা নিন"), h("div", { class: "empty" }, "এখনও কোনও টিম সদস্য যোগ করা হয়নি। আগে 'সদস্য' ট্যাব থেকে সদস্য যোগ করুন।"), h("button", { class: "btn", onclick: () => go("members") }, "সদস্য যোগ করতে যান"));
    if (!mem.length) return screen(h("h2", null, "টাকা জমা নিন"), h("div", { class: "empty" }, "এখন কোনও সদস্যের কাছে বাকি টাকা নেই। সদস্যরা দান সংগ্রহ করলে তবেই তাঁদের নাম এখানে আসবে।"));
    const sel = h("select", { id: "d-mem" }, h("option", { value: "" }, "— সদস্য বেছে নিন —"),
      mem.map(m => h("option", { value: m.id }, m.full_name + " — বাকি " + rupees(m.pending))));
    if (preId) sel.value = preId;
    const info = h("div", { class: "hint" });
    const amt = moneyInput("d-amt"), date = dateInput("d-date");
    const note = h("textarea", { id: "d-note", maxlength: "300", placeholder: "ঐচ্ছিক" });
    const err = h("div", { class: "err" });
    const cur = () => s.members.find(m => m.id === sel.value);
    const full = h("button", { class: "sb", type: "button", onclick: () => { const m = cur(); if (m) amt.value = String(m.pending / 100); } }, "পুরো বাকি টাকা");
    const upd = () => { const m = cur(); info.textContent = m ? "এখন বাকি: " + rupees(m.pending) : ""; };
    sel.onchange = upd; upd();
    const form = h("form", null, h("h2", null, "টিম সদস্যের কাছ থেকে টাকা জমা নিন"),
      h("p", { class: "hint" }, "টাকা হাতে পাওয়ার পরেই এখানে লিখুন। একবারে পুরো বা আংশিক টাকা নেওয়া যাবে।"),
      field("সদস্য", sel), info, field("কত টাকা জমা পেলেন", amt), h("div", { class: "small-btns" }, full),
      field("জমার তারিখ", date), field("বিবরণ", note), err, h("button", { class: "btn navy", type: "submit" }, "জমা নিশ্চিত করুন"));
    form.onsubmit = ev => {
      ev.preventDefault(); err.textContent = "";
      const m = cur(); const p = parseRupeesToPaise(amt.value);
      if (!m) return err.textContent = "সদস্য বেছে নিন।";
      if (!p) return err.textContent = ERR_BN.AMOUNT_INVALID;
      if (p > m.pending) return err.textContent = ERR_BN.DEPOSIT_TOO_HIGH;
      confirmDlg(m.full_name + "-এর কাছ থেকে " + rupees(p) + " হাতে পেয়েছেন?\nতারিখ: " + fmtLong(date.value) + "\n\nজমার পরে বাকি থাকবে: " + rupees(m.pending - p), "হ্যাঁ, জমা পেয়েছি",
        async () => {
          await api("POST", "/rest/v1/deposits", { collector_id: m.id, amount_paise: p, deposit_date: date.value, note: note.value.trim() || null }, "return=minimal");
          memberDetail(m.id);
        });
    };
    screen(form);
  } catch (e) { screen(failBox(e, () => go("deposit"))); }
};

VIEWS.a_donors = async () => {
  try {
    const rows = await rpc("donor_ranking");
    const q = h("input", { class: "search", placeholder: "নাম বা নম্বর দিয়ে খুঁজুন" });
    const box = h("div");
    const draw = () => {
      const t = toEnDigits(q.value.trim().toLowerCase());
      const list = rows.map((r, i) => [r, i + 1]).filter(([r]) => !t || r.name.toLowerCase().includes(t) || r.wa_phone.includes(t));
      box.replaceChildren(list.length ? h("div", { class: "list" }, list.map(([r, rank]) => h("div", { class: "item tap", onclick: () => donorDetail(r.donor_id) },
        h("div", null, h("div", { class: "n" }, bnNum(rank) + ". " + r.name), h("div", { class: "s" }, showPhone(r.wa_phone) + " · " + bnNum(r.gifts) + " বার দান · শেষ " + fmtShort(r.last_date))),
        h("div", { class: "a" }, rupees(r.total_paise))))) : h("div", { class: "empty" }, "কোনও দাতা পাওয়া যায়নি।"));
    };
    q.oninput = draw; draw();
    screen(h("h2", null, "বড় দাতাদের তালিকা"), h("p", { class: "hint" }, "মোট অনুদান অনুযায়ী সাজানো। একই WhatsApp নম্বরের দাতা একবারই আছেন।"), q, box);
  } catch (e) { screen(failBox(e, () => go("donors"))); }
};

async function donorDetail(id) {
  loading();
  try {
    const [dn, dons] = await Promise.all([api("GET", "/rest/v1/donors?select=*&id=eq." + id),
      api("GET", "/rest/v1/donations?select=" + DON_SEL + "&donor_id=eq." + id + "&order=donation_date.desc,id.desc")]);
    const d = dn[0]; const reload = () => donorDetail(id);
    const total = dons.reduce((a, x) => a + Number(x.amount_paise), 0);
    screen(h("button", { class: "sb", onclick: () => go("donors") }, "← দাতার তালিকা"),
      h("h2", null, d.name), h("div", { class: "hint" }, "WhatsApp: " + showPhone(d.wa_phone)),
      h("div", { class: "due" }, h("div", { class: "n" }, "মোট অনুদান (" + bnNum(dons.length) + " বার)"), h("div", { class: "v", style: "color:#14532d" }, rupees(total))),
      h("button", { class: "btn light", onclick: () => editDonor(d, reload) }, "নাম / WhatsApp নম্বর সংশোধন"),
      h("h3", null, "সব অনুদান"),
      dons.length ? h("div", { class: "list" }, dons.map(x => donationItem(x, { admin: true, reload, showCollector: true }))) : h("div", { class: "empty" }, "কোনও দান নেই।"));
  } catch (e) { screen(failBox(e, () => donorDetail(id))); }
}
function editDonor(d, reload) {
  const name = h("input", { value: d.name }), ph = h("input", { type: "tel", inputmode: "numeric", value: showPhone(d.wa_phone) });
  const err = h("div", { class: "err" });
  openDlg("দাতার তথ্য সংশোধন", field("নাম", name), field("WhatsApp নম্বর", ph), err,
    h("button", { class: "btn", type: "button", onclick: () => {
      if (!name.value.trim()) return err.textContent = ERR_BN.NAME_REQUIRED;
      const nd = { name: name.value.trim(), wa_phone: cleanPhone(ph.value) };
      confirmDlg("দাতার তথ্য পরিবর্তন:\n" + d.name + " → " + nd.name + "\n" + showPhone(d.wa_phone) + " → " + nd.wa_phone, "হ্যাঁ, সেভ করুন",
        async () => { await api("PATCH", "/rest/v1/donors?id=eq." + d.id, nd); reload(); });
    } }, "সেভ করুন"));
}

VIEWS.a_members = async () => {
  try {
    const rows = await api("GET", "/rest/v1/profiles?select=id,full_name,phone,active,role&role=eq.collector&order=full_name");
    const name = h("input", { id: "m-name", placeholder: "সদস্যের নাম" });
    const ph = h("input", { id: "m-phone", type: "tel", inputmode: "numeric", placeholder: "১০ সংখ্যার মোবাইল নম্বর" });
    const pw = h("input", { id: "m-pw", autocomplete: "new-password", placeholder: "অন্তত ৬ অক্ষর" });
    const err = h("div", { class: "err" }), btn = h("button", { class: "btn", type: "submit" }, "সদস্য যোগ করুন");
    const form = h("form", { class: "card" }, h("h3", { style: "margin-top:0" }, "নতুন টিম সদস্য যোগ করুন"),
      field("নাম", name), field("WhatsApp / মোবাইল নম্বর", ph, "এই নম্বর দিয়েই সদস্য লগইন করবেন।"), field("পাসওয়ার্ড", pw), err, btn);
    form.onsubmit = async ev => {
      ev.preventDefault(); err.textContent = "";
      if (!name.value.trim()) return err.textContent = "নাম লিখুন।";
      btn.disabled = true;
      try {
        await rpc("admin_create_member", { p_name: name.value.trim(), p_phone: cleanPhone(ph.value), p_password: pw.value });
        const msg = "সদস্য তৈরি হয়েছে।\nলগইন নম্বর: " + cleanPhone(ph.value).slice(-10) + "\nপাসওয়ার্ড: " + pw.value + "\n\nএই তথ্য সদস্যকে জানিয়ে দিন। সাইটের লিংক: " + new URL(".", location.href).href;
        go("members"); openDlg("সফল", h("p", { style: "white-space:pre-line" }, msg));
      } catch (e) { err.textContent = errText(e); btn.disabled = false; }
    };
    screen(h("h2", null, "টিম সদস্য"), form, h("h3", null, "সদস্য তালিকা (" + bnNum(rows.length) + " জন)"),
      rows.length ? h("div", { class: "list" }, rows.map(m => h("div", { class: "item" },
        h("div", null, h("div", { class: "n" }, m.full_name, m.active ? null : h("span", { class: "tag" }, "বন্ধ")), h("div", { class: "s" }, "লগইন নম্বর: " + m.phone)),
        h("button", { class: "sb", type: "button", onclick: () => editMember(m) }, "পরিবর্তন")))) : h("div", { class: "empty" }, "এখনও কেউ নেই।"));
  } catch (e) { screen(failBox(e, () => go("members"))); }
};
function editMember(m) {
  const name = h("input", { value: m.full_name });
  const act = h("select", null, h("option", { value: "1" }, "চালু — লগইন করতে পারবেন"), h("option", { value: "0" }, "বন্ধ — লগইন করতে পারবেন না"));
  act.value = m.active ? "1" : "0";
  const pw = h("input", { autocomplete: "new-password", placeholder: "খালি রাখলে আগের পাসওয়ার্ডই থাকবে" });
  const err = h("div", { class: "err" });
  openDlg("সদস্য: " + m.full_name, field("নাম", name), field("অবস্থা", act), field("নতুন পাসওয়ার্ড", pw), err,
    h("button", { class: "btn", type: "button", onclick: () => {
      if (!name.value.trim()) return err.textContent = "নাম লিখুন।";
      confirmDlg("সদস্যের তথ্য পরিবর্তন করবেন?" + (pw.value ? "\nনতুন পাসওয়ার্ড: " + pw.value : ""), "হ্যাঁ, সেভ করুন",
        async () => { await rpc("admin_update_member", { p_id: m.id, p_name: name.value.trim(), p_active: act.value === "1", p_password: pw.value || null }); go("members"); });
    } }, "সেভ করুন"));
}

const TBL = { donations: "দান", donors: "দাতা", deposits: "জমা", profiles: "সদস্য" };
const ACT = { INSERT: "নতুন", UPDATE: "সংশোধন", DELETE: "মুছে ফেলা", PASSWORD_RESET: "পাসওয়ার্ড বদল" };
const FLD = { amount_paise: "টাকা", donation_date: "তারিখ", deposit_date: "তারিখ", note: "বিবরণ", name: "নাম", wa_phone: "WhatsApp", status: "অবস্থা", full_name: "নাম", active: "চালু", donor_id: "দাতা" };
function fv(k, v) { return v == null ? "—" : k === "amount_paise" ? rupees(v) : String(v); }
function auditText(a) {
  const o = a.old_data || {}, n = a.new_data || {};
  if (a.action === "UPDATE") {
    const ch = Object.keys(FLD).filter(k => k in n && JSON.stringify(o[k]) !== JSON.stringify(n[k])).map(k => FLD[k] + ": " + fv(k, o[k]) + " → " + fv(k, n[k]));
    return ch.join("\n") || "পরিবর্তন";
  }
  const x = a.action === "DELETE" ? o : n;
  return ["name", "full_name", "amount_paise", "donation_date", "deposit_date", "wa_phone", "phone"].filter(k => x[k] != null).map(k => (FLD[k] || "নম্বর") + ": " + fv(k, x[k])).join(" · ");
}

VIEWS.a_more = async () => {
  try {
    const [logs, people] = await Promise.all([api("GET", "/rest/v1/audit_logs?select=*&action=neq.INSERT&order=at.desc&limit=100"),
      api("GET", "/rest/v1/profiles?select=id,full_name")]);
    const pn = Object.fromEntries(people.map(p => [p.id, p.full_name]));
    const pw = h("input", { type: "password", autocomplete: "new-password", placeholder: "অন্তত ৬ অক্ষর" });
    const perr = h("div", { class: "err" });
    screen(h("h2", null, "আরও"),
      h("button", { class: "btn light", onclick: allDonations }, "সব দানের তালিকা"),
      h("div", { class: "card", style: "margin-top:14px" }, h("h3", { style: "margin-top:0" }, "আমার পাসওয়ার্ড বদলান"), pw, perr,
        h("button", { class: "btn", onclick: () => {
          if (pw.value.length < 6) return perr.textContent = ERR_BN.PASSWORD_SHORT;
          confirmDlg("আপনার Admin পাসওয়ার্ড বদলাবেন?", "হ্যাঁ, বদলান", async () => { await changePassword(pw.value); pw.value = ""; perr.className = "ok"; perr.textContent = "পাসওয়ার্ড বদলানো হয়েছে।"; });
        } }, "পাসওয়ার্ড বদলান")),
      h("h3", null, "Audit Log — সব সংশোধন, মুছে ফেলা ও বাতিল"),
      logs.length ? h("div", { class: "list" }, logs.map(a => h("div", { class: "item" }, h("div", null,
        h("div", { class: "n" }, (TBL[a.table_name] || a.table_name) + " · " + (ACT[a.action] || a.action) + " · #" + (a.record_id || "")),
        h("div", { class: "s", style: "white-space:pre-line" }, auditText(a)),
        h("div", { class: "s" }, new Date(a.at).toLocaleString("bn-IN", { timeZone: "Asia/Kolkata" }) + " · " + (pn[a.actor] || "সিস্টেম")))))) : h("div", { class: "empty" }, "এখনও কোনও সংশোধন হয়নি।"));
  } catch (e) { screen(failBox(e, () => go("more"))); }
};
async function allDonations() {
  loading();
  try {
    const rows = await api("GET", "/rest/v1/donations?select=" + DON_SEL + "&order=created_at.desc&limit=300");
    screen(h("button", { class: "sb", onclick: () => go("more") }, "← আরও"), h("h2", null, "সব দান (সর্বশেষ ৩০০টি)"),
      rows.length ? h("div", { class: "list" }, rows.map(d => donationItem(d, { admin: true, reload: allDonations, showCollector: true }))) : h("div", { class: "empty" }, "এখনও কোনও দান নেই।"));
  } catch (e) { screen(failBox(e, allDonations)); }
}

/* keep the field being typed in above the phone keyboard */
document.addEventListener("focusin", ev => {
  const t = ev.target;
  if (!t.matches || !t.matches("input,textarea,select")) return;
  setTimeout(() => { try { t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch {} }, 350);
});
if (window.visualViewport) {
  const vv = window.visualViewport;
  const onVV = () => {
    const kb = vv.height < window.innerHeight * 0.8;
    document.body.classList.toggle("kb", kb);
    const a = document.activeElement;
    if (kb && a && a.matches && a.matches("input,textarea")) { try { a.scrollIntoView({ block: "center" }); } catch {} }
  };
  vv.addEventListener("resize", onVV);
}

boot();
}
