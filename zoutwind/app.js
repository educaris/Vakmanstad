/*
Zoutwind, personagemaker voor 2d20-rollenspel
Copyright (C) 2026 sleepruim
SPDX-License-Identifier: GPL-3.0-or-later

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/
"use strict";
{
const KEY = "zoutwind-v1";
const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const any = a => a[rnd(a.length)];
const by = (list, id) => list.find(x => x.id === id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Math.random().toString(36).slice(2, 10);
const LOCKS = ["who", "origin", "role", "skills", "focuses", "drives", "assets", "look", "story"];
const TEXT = { name: 50, pron: 30, faction: 60, roleName: 60, rep: 100, trait: 200, drive: 200, secret: 200, notes: 4000 };
let state, history = [], lastTyped = null;

const nameOf = (list, k) => list.find(x => x[0] === k)[1];
const isSkill = k => SKILLS.some(s => s[0] === k);
const pair = c => c.role === "eigen" ? [c.pri, c.sec] : [by(ROLES, c.role).pri, by(ROLES, c.role).sec];
const base = (c, k) => { const [p, s] = pair(c); return k === p ? BASE.pri : k === s ? BASE.sec : BASE.other; };
const skill = (c, k) => base(c, k) + c.add[k];
const spent = c => SKILLS.reduce((n, [k]) => n + c.add[k], 0);
// Na een ander archetype mag geen vaardigheid boven het maximum uitkomen.
const fit = c => SKILLS.forEach(([k]) => { c.add[k] = Math.min(c.add[k], MAX_SKILL - base(c, k)); });
const roleName = c => c.role === "eigen" ? c.roleName.trim() || "Eigen archetype" : by(ROLES, c.role).name;
const factionName = c => c.faction.trim() || by(ORIGINS, c.origin).name;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const n = rnd(i + 1); [a[i], a[n]] = [a[n], a[i]]; } return a; };
const newName = () => `${any(FIRST)} ${any(LAST)}`;

function randomSkills(c) {
  c.add = Object.fromEntries(SKILLS.map(([k]) => [k, 0]));
  while (spent(c) < POINTS) { const [k] = any(SKILLS); if (skill(c, k) < MAX_SKILL) c.add[k]++; }
}
function randomFocuses(c) {
  const used = new Set();
  return [...pair(c), any(SKILLS)[0], any(SKILLS)[0]].map(s => {
    const name = any(FOCUS_IDEAS[s].filter(n => !used.has(n))); used.add(name); return { skill: s, name };
  });
}
// Vult alles wat niet vaststaat; `old` levert de vastgehouden onderdelen.
function randomChar(old, locks = {}) {
  const c = old ? structuredClone(old) : { id: uid(), notes: "" };
  if (!locks.who) Object.assign(c, { name: newName(), pron: any(["die/hun", "zij/haar", "hij/hem"]), age: 18 + rnd(55) });
  if (!locks.origin) Object.assign(c, { origin: any(ORIGINS).id, faction: "" });
  if (!locks.role) Object.assign(c, { role: any(ROLES.filter(r => r.pri)).id, roleName: "", pri: "battle", sec: "move" });
  if (!locks.skills) randomSkills(c); else fit(c);
  if (!locks.focuses) c.focuses = randomFocuses(c);
  if (!locks.drives) {
    const v = shuffle(DRIVE_VALUES);
    c.drives = Object.fromEntries(DRIVES5.map(([k], i) => [k, v[i]]));
    c.statements = Object.fromEntries(DRIVES5.map(([k]) => [k, c.drives[k] >= STATEMENT_MIN ? any(STATEMENTS[k]) : ""]));
  }
  if (!locks.assets) c.assets = by(ROLES, c.role).gear ? by(ROLES, c.role).gear.split(", ").map(t => t[0].toUpperCase() + t.slice(1)) : Array(ASSETS).fill("");
  c.talents ??= Array(TALENT_COUNT).fill(""); // talenten komen uit het regelboek, dus nooit willekeurig
  if (!locks.look) c.look = Object.fromEntries(LOOKS.map(l => [l.id, rnd((l.colors || l.opts).length)]));
  if (!locks.story) Object.assign(c, { rep: any(REPUTATIONS), trait: any(TRAITS), drive: any(AMBITIONS), secret: any(SECRETS) });
  return c;
}
// Maakt ingelezen of opgeslagen gegevens veilig en compleet.
function clean(d) {
  if (!d || typeof d !== "object" || typeof d.name !== "string") return null;
  const c = randomChar();
  if (typeof d.id === "string" && /^[a-z0-9]{1,20}$/.test(d.id)) c.id = d.id;
  const str = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
  for (const k in TEXT) c[k] = str(d[k], TEXT[k]);
  c.age = d.age === "" ? "" : Math.min(120, Math.max(18, Math.round(Number(d.age)) || 18));
  if (by(ORIGINS, d.origin)) c.origin = d.origin;
  if (by(ROLES, d.role)) c.role = d.role;
  for (const l of LOOKS) if (Number.isInteger(d.look?.[l.id]) && (l.colors || l.opts)[d.look[l.id]]) c.look[l.id] = d.look[l.id];
  if (isSkill(d.pri) && isSkill(d.sec) && d.pri !== d.sec) Object.assign(c, { pri: d.pri, sec: d.sec });
  const add = SKILLS.map(([k]) => [k, d.add?.[k]]);
  if (add.every(([, v]) => Number.isInteger(v) && v >= 0) && add.reduce((n, [, v]) => n + v, 0) <= POINTS) c.add = Object.fromEntries(add); else randomSkills(c);
  fit(c);
  c.focuses = Array.isArray(d.focuses) ? Array.from({ length: FOCUSES }, (_, i) => ({ skill: isSkill(d.focuses[i]?.skill) ? d.focuses[i].skill : "battle", name: str(d.focuses[i]?.name, 80) })) : randomFocuses(c);
  if (DRIVE_VALUES.every(v => DRIVES5.some(([k]) => d.drives?.[k] === v))) {
    c.drives = Object.fromEntries(DRIVES5.map(([k]) => [k, d.drives[k]]));
    c.statements = Object.fromEntries(DRIVES5.map(([k]) => [k, str(d.statements?.[k], 200)]));
  }
  const three = (a, n) => Array.from({ length: n }, (_, i) => str(a?.[i], 120));
  c.talents = three(d.talents, TALENT_COUNT).map(t => Object.hasOwn(OLD_TALENTS, t) ? OLD_TALENTS[t] : t);
  c.assets = Array.isArray(d.assets) ? three(d.assets, ASSETS) : three(by(ROLES, c.role).gear.split(", "), ASSETS);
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
  const past = c.faction.trim() ? `hoort bij ${c.faction.trim()}` : o.past;
  return `${n} ${past}.` + (r.now ? ` Tegenwoordig ${r.now.replace(/^(\S+)/, (w) => `${w} ${n.split(" ")[0]}`)}.` : "");
}
const sub = c => [roleName(c), factionName(c), c.age && `${c.age} jaar`, c.pron].filter(Boolean).join(", ");
const filled = a => a.filter(t => t.trim());
const rows = c => [
  ["Vaardigheden", SKILLS.map(([k, n]) => `${n} ${skill(c, k)}`).join(", ")],
  ["Focussen", c.focuses.filter(f => f.name.trim()).map(f => `${f.name} (${nameOf(SKILLS, f.skill)})`).join(", ")],
  ["Drijfveren", [...DRIVES5].sort((a, b) => c.drives[b[0]] - c.drives[a[0]]).map(([k, n]) => `${n} ${c.drives[k]}`).join(", ")],
  ["Talenten", filled(c.talents).join(", ")], ["Middelen", filled(c.assets).join(", ")],
  ["Traits", filled([roleName(c), c.rep]).join(", ")], ["Determination", "1"],
].map(([k, v]) => [k, v || "nog leeg"]);
// Wat ontbreekt er nog volgens de regels?
function missing(c) {
  const m = [], left = POINTS - spent(c), f = c.focuses.filter(x => x.name.trim());
  if (left) m.push(`Verdeel nog ${left} ${left === 1 ? "punt" : "punten"} over je vaardigheden`);
  if (f.length < FOCUSES) m.push(`Vul nog ${FOCUSES - f.length} focus(sen) in`);
  DRIVES5.filter(([k]) => c.drives[k] >= STATEMENT_MIN && !c.statements[k].trim()).forEach(([, n]) => m.push(`Schrijf een stelling bij ${n}`));
  const t = TALENT_COUNT - filled(c.talents).length, a = ASSETS - filled(c.assets).length;
  if (t) m.push(`Kies nog ${t} ${t === 1 ? "talent" : "talenten"} uit je regelboek`);
  if (a) m.push(`Noteer nog ${a} ${a === 1 ? "middel" : "middelen"}`);
  return m;
}
function asText(c) {
  return [c.name || "Naamloos", sub(c), "", story(c), "", ...rows(c).map(([k, v]) => `${k}: ${v}`), "",
    ...DRIVES5.filter(([k]) => c.drives[k] >= STATEMENT_MIN).map(([k, n]) => `${n} ${c.drives[k]}: ${c.statements[k]}`), "",
    "Karakter: " + c.trait, "Ambitie: " + c.drive, "Geheim: " + c.secret, ...(c.notes ? ["", c.notes] : [])].join("\n");
}

const tile = (act, id, on, name, text, off) => `<button type="button" data-act="${act}" data-v="${id}" aria-pressed="${on}" ${off ? "disabled" : ""}><b>${name}</b>${text}</button>`;
const options = (list, sel, label = x => x[1]) => list.map(x => `<option value="${x[0]}" ${x[0] === sel ? "selected" : ""}>${label(x)}</option>`).join("");
const input = (p, v, label, list = "", max = 120) => `<input id="${p.replace(/\./g, "-")}" data-p="${p}" value="${esc(v)}" aria-label="${label}" placeholder="${label}" maxlength="${max}" ${list ? `list="${list}"` : ""}>`;
const setPath = (o, p, v) => { const a = p.split("."), l = a.pop(); a.reduce((x, k) => x[k], o)[l] = v; };

function renderTest() {
  const c = cur(), s = $("tSkill").value || SKILLS[0][0], d = $("tDrive").value || DRIVES5[0][0];
  $("tSkill").innerHTML = options(SKILLS, s, x => `${x[1]} ${skill(c, x[0])}`);
  $("tDrive").innerHTML = options(DRIVES5, d, x => `${x[1]} ${c.drives[x[0]]}`);
  const can = c.drives[d] >= STATEMENT_MIN;
  $("tDet").disabled = !can; if (!can) $("tDet").checked = false;
  $("target").textContent = `Doelgetal ${skill(c, s) + c.drives[d]}` + (can ? `. Stelling: “${c.statements[d] || "nog leeg"}”` : ". Zonder stelling kun je geen Determination inzetten.");
}
function roll() {
  const c = cur(), s = skill(c, $("tSkill").value), tn = s + c.drives[$("tDrive").value], crit = $("tFocus").checked ? s : 1, diff = Number($("tDiff").value);
  const dice = Array.from({ length: Number($("tDice").value) }, (_, i) => i === 0 && $("tDet").checked ? 1 : 1 + rnd(20));
  const hits = dice.reduce((n, x) => n + (x <= crit ? 2 : x <= tn ? 1 : 0), 0), bad = dice.filter(x => x === 20).length, extra = hits - diff;
  $("result").innerHTML = `<div class="dice">${dice.map(x => `<span class="${x === 20 ? "bad" : x <= crit ? "crit" : x <= tn ? "hit" : ""}">${x}</span>`).join("")}</div>
<p><b>${extra >= 0 ? "Gelukt" : "Mislukt"}</b>: ${hits} ${hits === 1 ? "succes" : "successen"} tegen moeilijkheid ${diff}.${extra > 0 ? ` Je krijgt ${extra} Momentum.` : ""}${bad ? ` ${bad} ${bad === 1 ? "complicatie" : "complicaties"}.` : ""}</p><p>Wit telt dubbel, turquoise telt enkel, roze is een complicatie.</p>`;
}

function renderSummary() {
  const c = cur();
  $("outName").textContent = c.name || "Naamloos";
  $("outSub").textContent = sub(c);
  $("outStory").textContent = story(c);
  $("sheet").innerHTML = rows(c).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
  const m = missing(c);
  $("check").innerHTML = m.length ? `Nog te doen<ul>${m.map(t => `<li>${t}</li>`).join("")}</ul>` : "Compleet volgens de regels.";
  renderTest();
  $("undo").disabled = !history.length;
  $("list").innerHTML = state.list.map(x => `<button data-act="open" data-v="${x.id}" aria-pressed="${x.id === state.cur}">${portrait(x)}<span><b>${esc(x.name || "Naamloos")}</b>${esc(roleName(x))}, ${esc(factionName(x))}</span></button>`).join("");
}
function render() {
  // Knoppen worden opnieuw getekend: onthoud welke de focus had.
  const f = document.activeElement?.dataset, key = f?.act && `[data-act="${f.act}"][data-v="${f.v}"]${f.i ? `[data-i="${f.i}"]` : ""}`;
  const c = cur(), left = POINTS - spent(c), [pri, sec] = pair(c), focusId = document.activeElement?.id;
  $("portrait").innerHTML = portrait(c);
  document.querySelectorAll("[data-k]").forEach(e => { if (e.value !== String(c[e.dataset.k])) e.value = c[e.dataset.k]; });
  LOCKS.forEach(k => { $("lock-" + k).checked = state.locks[k]; });
  $("origins").innerHTML = ORIGINS.map(x => tile("origin", x.id, x.id === c.origin, x.name, x.text)).join("");
  $("roles").innerHTML = ROLES.map(x => tile("role", x.id, x.id === c.role, x.name, x.text + (x.pri ? `<br>${nameOf(SKILLS, x.pri)} 6, ${nameOf(SKILLS, x.sec)} 5` : ""))).join("");
  $("looks").innerHTML = LOOKS.map(l => `<div class="look" role="group" aria-label="${l.name}"><span>${l.name}</span><div class="row">${(l.colors || l.opts).map((v, i) =>
    `<button type="button" data-act="look" data-v="${l.id}" data-i="${i}" aria-pressed="${c.look[l.id] === i}" ${l.colors ? `class="sw" style="background:${v}" aria-label="${l.name} ${i + 1}"` : ""}>${l.colors ? "" : v}</button>`).join("")}</div></div>`).join("");
  $("custom").hidden = c.role !== "eigen";
  $("pri").innerHTML = options(SKILLS, c.pri); $("sec").innerHTML = options(SKILLS, c.sec);
  $("points").textContent = `Nog ${left} van ${POINTS} punten te verdelen. Primair begint op 6, secundair op 5, de rest op 4. Het maximum is ${MAX_SKILL}.`;
  $("skills").innerHTML = SKILLS.map(([k, n, en]) => {
    const v = skill(c, k), b = base(c, k);
    return `<div class="attr"><span title="${en}">${n}</span><button type="button" data-act="skill" data-v="${k}" data-i="-1" aria-label="${n} lager" ${c.add[k] ? "" : "disabled"}>−</button><div class="pips" aria-hidden="true">${[1,2,3,4,5,6,7,8].map(i => `<i class="${i <= b ? "on" : i <= v ? "bonus" : ""}"></i>`).join("")}</div><button type="button" data-act="skill" data-v="${k}" data-i="1" aria-label="${n} hoger" ${v >= MAX_SKILL || !left ? "disabled" : ""}>+</button><output>${v}</output></div>`;
  }).join("");
  $("focuses").innerHTML = c.focuses.map((f, i) => `<div class="focus"><select id="fs-${i}" data-focus="${i}" aria-label="Vaardigheid van focus ${i + 1}">${options(SKILLS, f.skill, x => x[1] + (x[0] === pri ? " (primair)" : x[0] === sec ? " (secundair)" : ""))}</select>${input(`focuses.${i}.name`, f.name, `Focus ${i + 1}`, "idea-" + f.skill, 80)}</div>`).join("");
  $("ideas").innerHTML = SKILLS.map(([k]) => `<datalist id="idea-${k}">${FOCUS_IDEAS[k].map(n => `<option value="${n}">`).join("")}</datalist>`).join("");
  $("drives").innerHTML = DRIVES5.map(([k, n, en]) => `<div class="drive"><b title="${en}">${n}</b><div class="row" role="group" aria-label="${n}">${DRIVE_VALUES.map(v => `<button type="button" data-act="drive" data-v="${k}" data-i="${v}" aria-pressed="${c.drives[k] === v}">${v}</button>`).join("")}</div>${c.drives[k] >= STATEMENT_MIN ? input("statements." + k, c.statements[k], "Stelling bij " + n, "", 200) : ""}</div>`).join("");
  $("talents").innerHTML = c.talents.map((t, i) => input(`talents.${i}`, t, `Talent ${i + 1}`)).join("");
  $("assets").innerHTML = c.assets.map((t, i) => input(`assets.${i}`, t, `Middel ${i + 1}`)).join("");
  renderSummary();
  if (key) document.querySelector(key)?.focus({ preventScroll: true });
  else if (focusId && document.activeElement?.id !== focusId) $(focusId)?.focus({ preventScroll: true });
}

const ACT = {
  origin: v => change(c => { c.origin = v; }),
  role: v => change(c => { c.role = v; fit(c); }),
  look: (v, i) => change(c => { c.look[v] = i; }),
  skill: (v, i) => change(c => { c.add[v] += i; }),
  drive: (v, i) => change(c => { // ruil met de drijfveer die deze waarde nu heeft
    const other = DRIVES5.find(([k]) => c.drives[k] === i)[0];
    [c.drives[v], c.drives[other]] = [i, c.drives[v]];
  }),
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
    state = cleanState({ list: [{ ...c, name: "Vesna Nachtzout", pron: "zij/haar", age: 34, origin: "glas", role: "spion", add: undefined, focuses: undefined, assets: undefined, look: { skin: 2, hair: 3, hairc: 0, eye: 1, head: 4, mark: 2 } }] });
  }
  save(); render();

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (b) ACT[b.dataset.act](b.dataset.v, Number(b.dataset.i));
  });
  $("form").addEventListener("submit", e => e.preventDefault());
  $("form").addEventListener("input", e => {
    const k = e.target.dataset.k, path = e.target.dataset.p, key = k || path;
    if (!key) { if (e.target.id.startsWith("lock-")) { state.locks[e.target.id.slice(5)] = e.target.checked; save(); } return; }
    if (lastTyped !== key) { history.push(JSON.stringify(state)); lastTyped = key; }
    if (path) { setPath(cur(), path, e.target.value); save(); renderSummary(); return; }
    cur()[k] = k === "age" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value;
    save(); renderSummary();
  });
  $("age").addEventListener("change", () => { const c = cur(); c.age = clean(c).age; save(); render(); });
  $("form").addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.focus) change(c => { c.focuses[t.dataset.focus].skill = t.value; });
    if (t.id === "pri" || t.id === "sec") change(c => {
      const other = t.id === "pri" ? "sec" : "pri";
      if (c[other] === t.value) c[other] = c[t.id];
      c[t.id] = t.value; fit(c);
    });
  });
  for (const id of ["tSkill", "tDrive"]) $(id).onchange = renderTest;
  $("roll").onclick = roll;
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
