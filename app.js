import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, addDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, ALLOWED_DOMAIN } from "./firebase-config.js";

const TEAMS = [
  { id: "pontoon", name: "Pontoons", d: "Hull floats, buoyancy and waterproofing" },
  { id: "hydrofoil", name: "Hydrofoils", d: "Foil design, mounting and lift testing" },
  { id: "electrical", name: "Electrical", d: "Solar panels, battery, voltage regulator and wiring" },
  { id: "propeller", name: "Propellers", d: "Motor, propeller and drivetrain" },
  { id: "steering", name: "Steering", d: "Rudder, turntable and driver controls" },
  { id: "design", name: "Design and looks", d: "CAD, paint, branding and the Best Video entry" }
];
const COLS = [["todo", "To do"], ["doing", "In progress"], ["test", "Needs testing"], ["done", "Done"]];
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tm = (id) => TEAMS.find((t) => t.id === id) || { name: "Unknown" };
const say = (m) => { $("msg").textContent = m || ""; };
const ICON = { back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>', trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>', next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' };
// "2027-01-05" -> "Jan 5" (adds the year when it isn't this year)
function fmtDate(iso) {
  const [y, m, d] = iso.split("-").map(Number); if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(y !== new Date().getFullYear() ? { year: "numeric" } : {}) });
}

// ---- Theme toggle (Auto → Light → Dark) ----
const THEMES = ["", "light", "dark"], TNAMES = { "": "Auto", light: "Light", dark: "Dark" };
function showTheme() { $("theme").textContent = "Theme: " + TNAMES[document.documentElement.dataset.theme || ""]; }
$("theme").onclick = () => {
  const cur = document.documentElement.dataset.theme || "";
  const next = THEMES[(THEMES.indexOf(cur) + 1) % 3];
  if (next) { document.documentElement.dataset.theme = next; localStorage.setItem("theme", next); }
  else { delete document.documentElement.dataset.theme; localStorage.removeItem("theme"); }
  showTheme();
};
showTheme();

// ---- Firebase ----
if (firebaseConfig.apiKey === "PASTE_HERE") {
  $("me").textContent = "Setup needed: paste your Firebase config into firebase-config.js (see SETUP.md).";
  throw new Error("Firebase config missing");
}
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
if (ALLOWED_DOMAIN) provider.setCustomParameters({ hd: ALLOWED_DOMAIN });

let me = null, members = {}, tasks = [], posts = [], editing = null, unsub = [];
const nm = (id) => (id ? members[id]?.name || "Someone" : "");
const myTeams = () => members[me]?.teams || [];

$("t-team").innerHTML = TEAMS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
TEAMS.forEach((t) => $("filter").insertAdjacentHTML("beforeend", `<option value="${t.id}">${esc(t.name)}</option>`));

$("signin").onclick = async () => {
  try { await signInWithPopup(auth, provider); }
  catch (e) { if (e.code !== "auth/popup-closed-by-user") $("gate-msg").textContent = "Sign-in didn't work: " + (e.message || e.code); }
};
$("signout").onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  unsub.forEach((f) => f()); unsub = []; members = {}; tasks = []; posts = []; editing = null;
  if (u && ALLOWED_DOMAIN && !(u.email || "").toLowerCase().endsWith("@" + ALLOWED_DOMAIN.toLowerCase())) {
    await signOut(auth);
    showGate(`Please sign in with your @${ALLOWED_DOMAIN} school account.`);
    return;
  }
  if (!u) { me = null; showGate(); return; }
  me = u.uid;
  $("gate").hidden = true; $("app").hidden = false; $("signout").hidden = false; $("tabs").hidden = false;
  // Save my display name so teammates can see who I am (keeps my subteams as they are).
  setDoc(doc(db, "members", me), { name: (u.displayName || u.email || "Teammate").slice(0, 80), updated: Date.now() }, { merge: true })
    .catch(() => say("Couldn't save your profile. Check the Firestore rules (SETUP.md step 5)."));
  unsub.push(onSnapshot(collection(db, "members"), (s) => {
    members = {}; s.docs.forEach((x) => { members[x.id] = x.data(); }); renderAll();
  }, () => say("Couldn't load subteams.")));
  unsub.push(onSnapshot(collection(db, "tasks"), (s) => {
    tasks = s.docs.map((x) => ({ ...x.data(), id: x.id })); renderAll();
  }, () => say("Couldn't load tasks.")));
  unsub.push(onSnapshot(collection(db, "announcements"), (s) => {
    posts = s.docs.map((x) => ({ ...x.data(), id: x.id })); renderAll();
  }, () => say("Couldn't load announcements.")));
  showTab();
  renderAll();
});

function showGate(msg) {
  $("app").hidden = true; $("signout").hidden = true; $("tabs").hidden = true; $("gate").hidden = false;
  $("me").textContent = "Not signed in.";
  if (msg) $("gate-msg").textContent = msg;
}

// ---- Rendering ----
function renderMe() {
  const mt = myTeams(), u = auth.currentUser;
  $("me").innerHTML = `<span>Signed in as <b>${esc(u?.displayName || u?.email || "")}</b></span>` +
    (mt.length ? ` <span>· Your subteams</span> ` + mt.map((id) => `<span class="chip">${esc(tm(id).name)}</span>`).join("")
      : ` <span>· No subteams yet</span>`);
}
function renderTeams() {
  const mt = myTeams();
  $("teams").innerHTML = TEAMS.map((t) => {
    const ppl = Object.entries(members).filter(([, m]) => (m.teams || []).includes(t.id)).map(([id]) => id);
    const inn = mt.includes(t.id);
    return `<div class="team${inn ? " in" : ""}"><h3>${esc(t.name)}<span>${ppl.length} ${ppl.length === 1 ? "member" : "members"}</span></h3><p>${esc(t.d)}</p><div class="ppl">${ppl.map((id) => `<span>${esc(nm(id))}</span>`).join("") || '<span style="color:var(--mute)">No one yet</span>'}</div><button class="join" data-team="${t.id}">${inn ? "Leave" : "Join"} ${esc(t.name)}</button></div>`;
  }).join("");
}
function renderBoard() {
  const f = $("filter").value, mt = myTeams();
  const shown = tasks.filter((t) => !f || (f === "mine" ? mt.includes(t.team) : t.team === f));
  const n = new Date();
  const td = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  $("board").innerHTML = COLS.map(([k, label], ci) => {
    const list = shown.filter((t) => (t.status || "todo") === k).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
    return `<div class="col"><h4>${label}<span>${list.length}</span></h4>${list.map((t) => {
      const late = t.due && t.due < td && k !== "done";
      return `<div class="task"><b>${esc(t.title)}</b><div class="meta"><span>${esc(tm(t.team).name)}</span>${t.due ? `<span class="${late ? "late" : ""}">${late ? "Overdue" : "Due"} ${esc(fmtDate(t.due))}</span>` : ""}<span>${t.assignee ? esc(nm(t.assignee)) : "Unassigned"}</span></div><div class="acts">${ci > 0 ? `<button data-mv="${esc(t.id)}" data-to="${COLS[ci - 1][0]}" aria-label="Move back">${ICON.back}Back</button>` : ""}${ci < 3 ? `<button data-mv="${esc(t.id)}" data-to="${COLS[ci + 1][0]}" aria-label="Move forward">Next${ICON.next}</button>` : ""}${t.assignee !== me ? `<button data-take="${esc(t.id)}">Take it</button>` : `<button data-drop="${esc(t.id)}">Unassign</button>`}<button class="del" data-del="${esc(t.id)}" aria-label="Delete task" title="Delete">${ICON.trash}</button></div></div>`;
    }).join("") || '<div class="empty">No tasks</div>'}</div>`;
  }).join("");
}
function renderPosts() {
  const list = [...posts].sort((a, b) => (b.created || 0) - (a.created || 0));
  $("posts").innerHTML = list.map((p) => {
    const when = new Date(p.created || 0).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const mine = p.author === me;
    return `<article class="post">${p.title ? `<h3>${esc(p.title)}</h3>` : ""}<div class="meta"><span>${esc(nm(p.author))}</span><span>${esc(when)}${p.edited ? " (edited)" : ""}</span></div><div class="body">${esc(p.body)}</div>${mine ? `<div class="acts"><button data-pedit="${esc(p.id)}">Edit</button><button class="del" data-pdel="${esc(p.id)}">Delete</button></div>` : ""}</article>`;
  }).join("") || '<div class="empty">No announcements yet</div>';
}
function renderAll() { if (!me) return; renderMe(); renderTeams(); renderBoard(); renderPosts(); }

// ---- Tabs ----
const TABS = ["tasks", "teams", "news"];
function showTab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "tasks";
  TABS.forEach((x) => { $("tab-" + x).hidden = x !== t; });
  document.querySelectorAll("[data-tab]").forEach((a) => {
    if (a.dataset.tab === t) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}
addEventListener("hashchange", showTab);

// ---- Actions ----
async function guard(p) { say(""); try { await p; } catch (e) { console.error(e); say("That didn't save. Try again, or sign out and back in."); } }

$("teams").addEventListener("click", (e) => {
  const b = e.target.closest("[data-team]"); if (!b || !me) return;
  const id = b.dataset.team, cur = myTeams();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  guard(setDoc(doc(db, "members", me), { teams: next, updated: Date.now() }, { merge: true }));
});
$("board").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || !me) return;
  const d = b.dataset;
  if (d.mv) guard(updateDoc(doc(db, "tasks", d.mv), { status: d.to }));
  else if (d.take) guard(updateDoc(doc(db, "tasks", d.take), { assignee: me }));
  else if (d.drop) guard(updateDoc(doc(db, "tasks", d.drop), { assignee: "" }));
  else if (d.del) {
    if (d.sure) guard(deleteDoc(doc(db, "tasks", d.del)));
    else { d.sure = 1; b.style.width = "auto"; b.style.padding = "0 8px"; b.textContent = "Tap again to delete"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.removeAttribute("style"); b.innerHTML = ICON.trash; } }, 3000); }
  }
});
$("filter").addEventListener("change", renderBoard);
$("addf").addEventListener("submit", (e) => {
  e.preventDefault(); if (!me) return;
  const title = $("t-title").value.trim(); if (!title) return;
  guard(addDoc(collection(db, "tasks"), { title, team: $("t-team").value, due: $("t-due").value || "", status: "todo", assignee: "", createdBy: me, created: Date.now() }));
  $("t-title").value = ""; $("t-due").value = "";
});

function resetPostForm() {
  editing = null; $("p-title").value = ""; $("p-body").value = "";
  $("p-submit").textContent = "Post"; $("p-cancel").hidden = true;
}
$("p-cancel").onclick = resetPostForm;
$("postf").addEventListener("submit", (e) => {
  e.preventDefault(); if (!me) return;
  const title = $("p-title").value.trim(), body = $("p-body").value.trim(); if (!body) return;
  if (editing) guard(updateDoc(doc(db, "announcements", editing), { title, body, edited: Date.now() }));
  else guard(addDoc(collection(db, "announcements"), { title, body, author: me, created: Date.now() }));
  resetPostForm();
});
$("posts").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || !me) return;
  const d = b.dataset;
  if (d.pedit) {
    const p = posts.find((x) => x.id === d.pedit); if (!p) return;
    editing = p.id; $("p-title").value = p.title || ""; $("p-body").value = p.body || "";
    $("p-submit").textContent = "Save changes"; $("p-cancel").hidden = false; $("p-body").focus();
  } else if (d.pdel) {
    if (d.sure) { guard(deleteDoc(doc(db, "announcements", d.pdel))); if (editing === d.pdel) resetPostForm(); }
    else { d.sure = 1; b.textContent = "Tap again to delete"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Delete"; } }, 3000); }
  }
});
