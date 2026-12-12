/* =========================================================
   SAKURA PROOFS - script.js
   1) PASTE your Supabase URL + Publishable key below (Supabase > Project Settings > API Keys).
      Use the PUBLISHABLE key (sb_publishable_...) ONLY. NEVER paste the SECRET key (sb_secret_...).
   2) PASTE Sakura's Facebook / Messenger link in FACEBOOK_LINK.
   ========================================================= */
const SUPABASE_URL = "https://qnbuaeidvdpqvlujovtp.supabase.co/rest/v1/";          // e.g. https://abcdxyz.supabase.co
const SUPABASE_ANON_KEY = "sb_publishable_ipXx64MfmzMoHtk9gDxjdQ_3_IBM2Q1"; // the key starting with sb_publishable_
const FACEBOOK_LINK = "https://m.me/YOUR_FACEBOOK_USERNAME";  // e.g. https://m.me/sakura.roblox

const CATEGORIES = ["Payments", "Feedback", "Accounts Sold", "Deliveries"]; // edit to add/remove categories
const BUCKET = "proof-images";
const MAX_MB = 5;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (d) => new Date(d).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });

document.querySelectorAll("[data-fb]").forEach((a) => (a.href = FACEBOOK_LINK));

const configured = !SUPABASE_URL.startsWith("PASTE");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
let proofs = [], filter = "All", editingId = null;

/* ---------- Helpers ---------- */
function fillSelect(sel) { sel.innerHTML = CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join(""); }
fillSelect($("upCat")); fillSelect($("edCat"));
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
function msg(el, text, type) { el.textContent = text; el.className = "msg " + (type || ""); }

/* ---------- Load proofs (anyone can read) ---------- */
async function loadProofs() {
  if (!db) { $("empty").hidden = false; $("empty").textContent = "Site not connected yet. Add the Supabase keys in script.js."; return; }
  const { data, error } = await db.from("proofs").select("*").order("created_at", { ascending: false });
  if (error) { $("empty").hidden = false; $("empty").textContent = "Could not load proofs. Please refresh."; return; }
  proofs = data || [];
  renderFilters(); renderGallery(); renderDashboardList();
}

/* ---------- Buyer gallery ---------- */
function renderFilters() {
  $("filters").innerHTML = ["All", ...CATEGORIES].map((c) => `<button type="button" class="chip${c === filter ? " is-on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
}
$("filters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  filter = b.dataset.cat; renderFilters(); renderGallery();
});
function renderGallery() {
  const list = filter === "All" ? proofs : proofs.filter((p) => p.category === filter);
  $("count").textContent = `Showing ${list.length} ${list.length === 1 ? "Proof" : "Proofs"}`;
  $("empty").hidden = list.length > 0;
  $("empty").textContent = proofs.length ? "No proofs in this category yet." : "No proofs uploaded yet. Check back soon!";
  $("grid").innerHTML = list.map((p) => `
    <button type="button" class="card" data-id="${esc(p.id)}">
      <img src="${esc(p.image_url)}" alt="${esc(p.title)}" loading="lazy" />
      <div class="card__b"><span class="badge">${esc(p.category)}</span><h3>${esc(p.title)}</h3><span class="small">${fmt(p.created_at)}</span></div>
    </button>`).join("");
}
$("grid").addEventListener("click", (e) => {
  const c = e.target.closest("[data-id]"); if (!c) return;
  const p = proofs.find((x) => x.id === c.dataset.id); if (!p) return;
  $("lbImg").src = p.image_url; $("lbImg").alt = p.title;
  $("lbCat").textContent = p.category; $("lbTitle").textContent = p.title;
  $("lbDate").textContent = fmt(p.created_at); $("lbDesc").textContent = p.description || "";
  $("lightbox").showModal();
});
$("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox")) $("lightbox").close(); }); // click outside closes

/* ---------- Owner login (Supabase Auth; accounts are created manually in Supabase) ---------- */
$("ownerBtn").addEventListener("click", () => { msg($("lgMsg"), ""); $("loginDialog").showModal(); });
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!db) return msg($("lgMsg"), "Add your Supabase keys in script.js first.", "err");
  msg($("lgMsg"), "Logging in...");
  const { error } = await db.auth.signInWithPassword({ email: $("lgEmail").value.trim(), password: $("lgPass").value });
  if (error) return msg($("lgMsg"), "Wrong email or password.", "err");
  $("loginForm").reset(); $("loginDialog").close();
});
$("logoutBtn").addEventListener("click", () => db.auth.signOut());
$("viewSiteBtn").addEventListener("click", () => showView(false));

function showView(isOwner) {
  $("dashboard").hidden = !isOwner; $("publicSite").hidden = isOwner; window.scrollTo(0, 0);
}
if (db) {
  db.auth.getSession().then(({ data }) => showView(!!data.session));
  db.auth.onAuthStateChange((_evt, session) => showView(!!session));
}

/* ---------- Owner dashboard ---------- */
function renderDashboardList() {
  $("total").textContent = proofs.length;
  $("list").innerHTML = proofs.map((p) => `
    <div class="row">
      <img src="${esc(p.image_url)}" alt="" loading="lazy" />
      <div><h3>${esc(p.title)}</h3><span class="badge">${esc(p.category)}</span> <span class="small">${fmt(p.created_at)}</span></div>
      <div class="row__btns"><button class="btn btn--ghost" data-edit="${esc(p.id)}" type="button">Edit</button><button class="btn btn--del" data-del="${esc(p.id)}" type="button">Delete</button></div>
    </div>`).join("") || `<p class="small">Nothing uploaded yet.</p>`;
}

$("uploadForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = $("upFile").files[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return msg($("upMsg"), "Please choose a JPG, PNG or WEBP image.", "err");
  if (file.size > MAX_MB * 1024 * 1024) return msg($("upMsg"), `Image is too big. Max ${MAX_MB} MB.`, "err");
  $("upBtn").disabled = true; msg($("upMsg"), "Uploading...");
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (up.error) { $("upBtn").disabled = false; return msg($("upMsg"), "Upload failed: " + up.error.message, "err"); }
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const ins = await db.from("proofs").insert({ title: $("upTitle").value.trim(), description: $("upDesc").value.trim(), category: $("upCat").value, image_url: url, image_path: path });
  $("upBtn").disabled = false;
  if (ins.error) { await db.storage.from(BUCKET).remove([path]); return msg($("upMsg"), "Save failed: " + ins.error.message, "err"); }
  $("uploadForm").reset(); msg($("upMsg"), "Uploaded! ✅", "ok"); loadProofs();
});

$("list").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  if (ed) {
    const p = proofs.find((x) => x.id === ed.dataset.edit); if (!p) return;
    editingId = p.id; $("edTitle").value = p.title; $("edDesc").value = p.description || ""; $("edCat").value = p.category;
    msg($("edMsg"), ""); $("editDialog").showModal();
  }
  if (del) {
    if (!confirm("Are you sure you want to delete this proof?")) return;
    const p = proofs.find((x) => x.id === del.dataset.del); if (!p) return;
    const r = await db.from("proofs").delete().eq("id", p.id);
    if (r.error) return alert("Delete failed: " + r.error.message);
    if (p.image_path) await db.storage.from(BUCKET).remove([p.image_path]);
    loadProofs();
  }
});

$("editForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const r = await db.from("proofs").update({ title: $("edTitle").value.trim(), description: $("edDesc").value.trim(), category: $("edCat").value }).eq("id", editingId);
  if (r.error) return msg($("edMsg"), "Save failed: " + r.error.message, "err");
  $("editDialog").close(); loadProofs();
});

loadProofs();
