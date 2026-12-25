"use strict";
{
const KEY = "zoutwind-v1";
const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const any = a => a[rnd(a.length)];
const by = (list, id) => list.find(x => x.id === id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Math.random().toString(36).slice(2, 10);
const LOCKS = ["who", "origin", "role", "look", "attrs", "talents", "story"];
const TEXT = { name: 50, pron: 30, trait: 200, drive: 200, secret: 200, notes: 4000 };
let state, history = [], lastTyped = null;

const spent = a => ATTRS.reduce((n, [k]) => n + a[k] - 1, 0);
const newName = () => `${any(FIRST)} ${any(LAST)}`;

function randomAttrs() {
  const a = Object.fromEntries(ATTRS.map(([k]) => [k, 1]));
  while (spent(a) < POINTS) { const [k] = any(ATTRS); if (a[k] < MAX_ATTR) a[k]++; }
  return a;
}
// Vult alles wat niet vaststaat; `old` levert de vastgehouden onderdelen.
function randomChar(old, locks = {}) {
  const c = old ? structuredClone(old) : { id: uid(), notes: "" };
  if (!locks.who) Object.assign(c, { name: newName(), pron: any(["die/hun", "zij/haar", "hij/hem"]), age: 18 + rnd(55) });
  if (!locks.origin) c.origin = any(ORIGINS).id;
  if (!locks.role) c.role = any(ROLES).id;
  if (!locks.look) c.look = Object.fromEntries(LOOKS.map(l => [l.id, rnd((l.colors || l.opts).length)]));
  if (!locks.attrs) c.attrs = randomAttrs();
  if (!locks.talents) {
    const pool = TALENTS.map(t => t[0]);
    c.talents = Array.from({ length: MAX_TALENTS }, () => pool.splice(rnd(pool.length), 1)[0]);
  }
  if (!locks.story) Object.assign(c, { trait: any(TRAITS), drive: any(DRIVES), secret: any(SECRETS) });
  return c;
}
// Maakt ingelezen of opgeslagen gegevens veilig en compleet.
function clean(d) {
  if (!d || typeof d !== "object" || typeof d.name !== "string") return null;
  const c = randomChar();
  if (typeof d.id === "string" && /^[a-z0-9]{1,20}$/.test(d.id)) c.id = d.id;
  for (const k in TEXT) c[k] = typeof d[k] === "string" ? d[k].slice(0, TEXT[k]) : "";
  c.age = d.age === "" ? "" : Math.min(120, Math.max(18, Math.round(Number(d.age)) || 18));
  if (by(ORIGINS, d.origin)) c.origin = d.origin;
  if (by(ROLES, d.role)) c.role = d.role;
  for (const l of LOOKS) if (Number.isInteger(d.look?.[l.id]) && (l.colors || l.opts)[d.look[l.id]]) c.look[l.id] = d.look[l.id];
  const a = Object.fromEntries(ATTRS.map(([k]) => [k, d.attrs?.[k]]));
  if (Object.values(a).every(v => Number.isInteger(v) && v >= 1 && v <= MAX_ATTR) && spent(a) <= POINTS) c.attrs = a;
  if (Array.isArray(d.talents)) c.talents = [...new Set(d.talents)].filter(t => TALENTS.some(x => x[0] === t)).slice(0, MAX_TALENTS);
  return c;
}
function cleanState(s) {
  const list = (Array.isArray(s?.list) ? s.list : []).map(clean).filter(Boolean);
  if (!list.length) return null;
  const seen = new Set();
  for (const c of list) { while (seen.has(c.id)) c.id = uid(); seen.add(c.id); }
  return { list, cur: by(list, s.cur) ? s.cur : list[0].id, locks: Object.fromEntries(LOCKS.map(k => [k, s.locks?.[k] === true])) };
}
function load() {
  try { return cleanState(JSON.parse(localStorage.getItem(KEY))); } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { say("Bewaren lukt niet in deze browser. Kopieer de code als reservekopie."); }
}
const cur = () => by(state.list, state.cur);
const say = t => { $("status").textContent = t; };

function change(fn) {
  history.push(JSON.stringify(state));
  if (history.length > 60) history.shift();
  lastTyped = null;
  say("");
  fn(cur());
  save(); render();
}

function story(c) {
  const n = c.name.trim() || "Dit personage", o = by(ORIGINS, c.origin), r = by(ROLES, c.role);
  return `${n} ${o.past}. Tegenwoordig ${r.now.replace(/^(\S+)/, `$1 ${n.split(" ")[0]}`)}.`;
}
const sub = c => [by(ROLES, c.role).name, by(ORIGINS, c.origin).name, c.age && `${c.age} jaar`, c.pron].filter(Boolean).join(", ");

function asText(c) {
  const o = by(ORIGINS, c.origin);
  return [c.name || "Naamloos", sub(c), "", story(c), "",
    "Eigenschappen: " + ATTRS.map(([k, n]) => `${n} ${c.attrs[k] + (o.bonus === k ? 1 : 0)}`).join(", "),
    "Talenten: " + (c.talents.map(t => TALENTS.find(x => x[0] === t)[1]).join(", ") || "geen"),
    "Uitrusting: " + by(ROLES, c.role).gear,
    "Karakter: " + c.trait, "Drijfveer: " + c.drive, "Geheim: " + c.secret,
    ...(c.notes ? ["", c.notes] : [])].join("\n");
}

const tile = (act, id, on, name, text, off) => `<button type="button" data-act="${act}" data-v="${id}" aria-pressed="${on}" ${off ? "disabled" : ""}><b>${name}</b>${text}</button>`;
const attrName = k => ATTRS.find(a => a[0] === k)[1];

function renderSummary() {
  const c = cur();
  $("outName").textContent = c.name || "Naamloos";
  $("outSub").textContent = sub(c);
  $("outStory").textContent = story(c);
  $("outGear").textContent = `Uitrusting: ${by(ROLES, c.role).gear}.`;
  $("undo").disabled = !history.length;
  $("list").innerHTML = state.list.map(x => `<button data-act="open" data-v="${x.id}" aria-pressed="${x.id === state.cur}">${portrait(x)}<span><b>${esc(x.name || "Naamloos")}</b>${by(ROLES, x.role).name}, ${by(ORIGINS, x.origin).name}</span></button>`).join("");
}
function render() {
  // Knoppen worden opnieuw getekend: onthoud welke de focus had.
  const f = document.activeElement?.dataset, key = f?.act && `[data-act="${f.act}"][data-v="${f.v}"]${f.i ? `[data-i="${f.i}"]` : ""}`;
  const c = cur(), o = by(ORIGINS, c.origin), left = POINTS - spent(c.attrs), full = c.talents.length >= MAX_TALENTS;
  $("portrait").innerHTML = portrait(c);
  document.querySelectorAll("[data-k]").forEach(e => { if (e.value !== String(c[e.dataset.k])) e.value = c[e.dataset.k]; });
  LOCKS.forEach(k => { $("lock-" + k).checked = state.locks[k]; });
  $("origins").innerHTML = ORIGINS.map(x => tile("origin", x.id, x.id === c.origin, x.name, `${x.text}. +1 ${attrName(x.bonus)}`)).join("");
  $("roles").innerHTML = ROLES.map(x => tile("role", x.id, x.id === c.role, x.name, x.text)).join("");
  $("looks").innerHTML = LOOKS.map(l => `<div class="look" role="group" aria-label="${l.name}"><span>${l.name}</span><div class="row">${(l.colors || l.opts).map((v, i) =>
    `<button type="button" data-act="look" data-v="${l.id}" data-i="${i}" aria-pressed="${c.look[l.id] === i}" ${l.colors ? `class="sw" style="background:${v}" aria-label="${l.name} ${i + 1}"` : ""}>${l.colors ? "" : v}</button>`).join("")}</div></div>`).join("");
  $("points").textContent = `Nog ${left} van ${POINTS} punten te verdelen. Het roze blokje is de bonus van ${o.name}.`;
  $("attrs").innerHTML = ATTRS.map(([k, n]) => {
    const v = c.attrs[k], b = o.bonus === k ? 1 : 0;
    return `<div class="attr"><span>${n}</span><button type="button" data-act="attr" data-v="${k}" data-i="-1" aria-label="${n} lager" ${v <= 1 ? "disabled" : ""}>−</button><div class="pips" aria-hidden="true">${[1,2,3,4,5,6].map(i => `<i class="${i <= v ? "on" : i <= v + b ? "bonus" : ""}"></i>`).join("")}</div><button type="button" data-act="attr" data-v="${k}" data-i="1" aria-label="${n} hoger" ${v >= MAX_ATTR || !left ? "disabled" : ""}>+</button><output>${v + b}</output></div>`;
  }).join("");
  $("talentCount").textContent = `${c.talents.length} van ${MAX_TALENTS} gekozen.${full ? " Klik een gekozen talent uit om te wisselen." : ""}`;
  $("talents").innerHTML = TALENTS.map(([id, n, t]) => { const on = c.talents.includes(id); return tile("talent", id, on, n, t, full && !on); }).join("");
  renderSummary();
  if (key) document.querySelector(key)?.focus({ preventScroll: true });
}

const ACT = {
  origin: v => change(c => { c.origin = v; }),
  role: v => change(c => { c.role = v; }),
  look: (v, i) => change(c => { c.look[v] = i; }),
  attr: (v, i) => change(c => { c.attrs[v] += i; }),
  talent: v => change(c => { c.talents = c.talents.includes(v) ? c.talents.filter(t => t !== v) : [...c.talents, v]; }),
  open: v => { state.cur = v; lastTyped = null; say(""); save(); render(); $("poster").scrollIntoView(); },
};
const add = c => change(() => { state.list.push(c); state.cur = c.id; });
const replace = c => { state.list[state.list.findIndex(x => x.id === c.id)] = c; };

async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); say(ok); }
  catch { // Klembord geweigerd: toon de tekst zodat je hem zelf kunt kopiëren.
    openDlg(text, "Kopiëren lukte niet vanzelf. Kopieer de tekst hierboven.");
  }
}
function openDlg(text = "", msg = "") { $("code").value = text; $("dlgMsg").textContent = msg; $("dlg").showModal(); $("code").select(); }

function start(hot) {
  state = cleanState(hot) || load();
  if (!state) {
    const c = randomChar();
    state = cleanState({ list: [{ ...c, name: "Vesna Nachtzout", pron: "zij/haar", age: 34, origin: "glas", role: "spion", look: { skin: 2, hair: 3, hairc: 0, eye: 1, head: 4, mark: 2 } }] });
  }
  render();

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (b) ACT[b.dataset.act](b.dataset.v, Number(b.dataset.i));
  });
  $("form").addEventListener("submit", e => e.preventDefault());
  $("form").addEventListener("input", e => {
    const k = e.target.dataset.k;
    if (!k) { if (e.target.id.startsWith("lock-")) { state.locks[e.target.id.slice(5)] = e.target.checked; save(); } return; }
    if (lastTyped !== k) { history.push(JSON.stringify(state)); lastTyped = k; }
    cur()[k] = k === "age" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value;
    save(); renderSummary();
  });
  $("age").addEventListener("change", () => { const c = cur(); c.age = clean(c).age; save(); render(); });
  $("random").onclick = () => change(c => replace(randomChar(c, state.locks)));
  $("newName").onclick = () => change(c => { c.name = newName(); });
  $("new").onclick = () => add(randomChar());
  $("dup").onclick = () => { const c = structuredClone(cur()); c.id = uid(); c.name = `${c.name} (kopie)`.slice(0, 50); add(c); };
  $("del").onclick = () => {
    const n = cur().name || "Naamloos";
    change(c => { state.list = state.list.filter(x => x !== c); if (!state.list.length) state.list.push(randomChar()); state.cur = state.list[0].id; });
    say(`${n} is verwijderd. Met ‘Ongedaan maken’ haal je het personage terug.`);
  };
  $("undo").onclick = () => { if (!history.length) return; state = JSON.parse(history.pop()); lastTyped = null; say(""); save(); render(); };
  $("copyText").onclick = () => copy(asText(cur()), "Personage gekopieerd als tekst.");
  $("copyCode").onclick = () => copy(JSON.stringify(cur()), "Code gekopieerd. Bewaar of deel hem.");
  $("import").onclick = () => openDlg();
  $("closeDlg").onclick = () => $("dlg").close();
  $("doImport").onclick = () => {
    let c = null;
    try { c = clean(JSON.parse($("code").value)); } catch { /* melding hieronder */ }
    if (!c) { $("dlgMsg").textContent = "Dit is geen geldige code. Kopieer hem opnieuw en plak alles."; return; }
    c.id = uid(); $("dlg").close(); add(c); say(`${c.name || "Naamloos"} is toegevoegd.`);
  };
  window.claude?.hot?.snapshot?.(() => state);
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
