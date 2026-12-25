/* Interface: bord, opbouwen, oefenen en beheer. */
{
const C = Core, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('schaak-pref:' + k); localStorage.setItem('schaak-pref:' + k, v); } catch { return null; } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const img = p => `url("data:image/svg+xml,${encodeURIComponent(PIECES[p])}")`;
const PIC = Object.fromEntries(Object.keys(PIECES).map(p => [p, img(p)]));
const WORD = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };

let data = new Map();      // alles uit de opslag, op id
let rep = null;            // {id, name, color, created, root}
let treeJson = '';         // laatst bekende vorm van de boom
let cur = null, idx = null, byId = new Map(), undo = [];
let flip = false, tab = 'build', nl = pref('nota') !== 'en';
let stats = {}, drill = null;
let sel = null, drag = null, promo = null, marks = {};

const san = s => nl ? C.toNl(s) : s;
const label = (n, force = true) => (C.num(n, force) + ' ' + san(n.s) + (C.NAGS[n.n] || '')).trim();
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* ---------- Bord ---------- */
const FILES = 'abcdefgh';
let shown = null; // knoop die op het bord staat
const canMove = () => rep && (tab === 'build' || (drill?.state === 'ask'));
function squares() { const o = []; for (let r = 8; r; r--) for (const f of FILES) o.push(f + r); return flip ? o.reverse() : o; }

function drawBoard(node, animate) {
  shown = node;
  const g = new Chess(node.fen), t = g.turn();
  const legal = sel ? g.moves({ square: sel, verbose: true }) : [];
  const chk = g.isCheck() && g.findPiece({ type: 'k', color: t })[0];
  $('board').classList.toggle('off', !canMove());
  $('board').innerHTML = squares().map((s, i) => {
    const p = g.get(s), dark = (FILES.indexOf(s[0]) + +s[1]) % 2 === 1, m = legal.find(x => x.to === s);
    const cls = ['sq', dark && 'd', (s === node.from || s === node.to) && 'last', s === sel && 'sel', m && 'to', m?.captured && 'cap', s === chk && 'chk', marks[s]].filter(Boolean).join(' ');
    return `<div class="${cls}" data-s="${s}">${i % 8 === 0 ? `<b class="r">${s[1]}</b>` : ''}${i > 55 ? `<b class="f">${s[0]}</b>` : ''}${p ? `<div class="pc" data-p="${p.color + p.type}"></div>` : ''}</div>`;
  }).join('') + arrows(node);
  for (const e of $('board').querySelectorAll('.pc')) e.style.backgroundImage = PIC[e.dataset.p];
  $('board').setAttribute('role', 'img');
  $('board').setAttribute('aria-label', describe(g));
  if (animate && node.from && !calm.matches) {
    const a = cell(node.from), b = cell(node.to), pc = b?.querySelector('.pc');
    if (pc) {
      const x = a.offsetLeft - b.offsetLeft, y = a.offsetTop - b.offsetTop;
      b.style.zIndex = 4;
      pc.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }).onfinish = () => { b.style.zIndex = ''; };
    }
  }
}
const cell = s => $('board').querySelector(`[data-s="${s}"]`);
function describe(g) {
  const by = { w: [], b: [] };
  for (const row of g.board()) for (const p of row) if (p) by[p.color].push(WORD[p.type] + ' ' + p.square);
  return `Schaakbord. ${g.turn() === 'w' ? 'Wit' : 'Zwart'} aan zet. Wit: ${by.w.join(', ')}. Zwart: ${by.b.join(', ')}.`;
}
function arrows(node) {
  if (tab !== 'build' || !rep || sel) return '';
  const at = s => { let x = FILES.indexOf(s[0]) + .5, y = 8.5 - s[1]; return flip ? [8 - x, 8 - y] : [x, y]; };
  return '<svg id="arrows" viewBox="0 0 8 8" aria-hidden="true">' + node.k.map((c, i) => {
    const [x1, y1] = at(c.from), [x2, y2] = at(c.to), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const hx = x2 - ux * .42, hy = y2 - uy * .42, w = i ? .1 : .16, h = i ? .2 : .27;
    return `<g fill="#1c55c9" stroke="none" opacity="${i ? .55 : .8}"><path d="M${x1 + ux * .3 - uy * w / 2} ${y1 + uy * .3 + ux * w / 2}L${hx - uy * w / 2} ${hy + ux * w / 2}L${hx - uy * h} ${hy + ux * h}L${x2 - ux * .05} ${y2 - uy * .05}L${hx + uy * h} ${hy - ux * h}L${hx + uy * w / 2} ${hy - ux * w / 2}L${x1 + ux * .3 + uy * w / 2} ${y1 + uy * .3 - ux * w / 2}Z"/></g>`;
  }).join('') + '</svg>';
}

function tryPlay(from, to) {
  const g = new Chess(shown.fen), ms = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
  if (!ms.length) return false;
  sel = null;
  if (ms[0].promotion) {
    drawBoard(shown);
    const c = g.turn(), box = document.createElement('div');
    box.id = 'promo';
    box.innerHTML = ['q', 'r', 'b', 'n'].map(p => `<button data-pr="${p}" aria-label="Promoveer tot ${WORD[p]}"></button>`).join('');
    for (const b of box.children) b.style.backgroundImage = PIC[c + b.dataset.pr];
    promo = { from, to };
    $('board').append(box);
    box.firstChild.focus();
  } else played({ from, to });
  return true;
}
const played = m => tab === 'build' ? playBuild(m) : answer(m);

$('board').addEventListener('pointerdown', e => {
  if (promo) {
    const p = e.target.dataset.pr;
    if (!p) { promo = null; drawBoard(shown); }
    return; // keuze zelf loopt via click, zodat het toetsenbord ook werkt
  }
  if (!canMove() || e.button || drag) return;
  const s = e.target.closest('.sq')?.dataset.s;
  if (!s) return;
  if (sel && sel !== s && tryPlay(sel, s)) { e.preventDefault(); return; }
  const g = new Chess(shown.fen), p = g.get(s);
  if (!p || p.color !== g.turn()) { if (sel) { sel = null; drawBoard(shown); } return; }
  e.preventDefault();
  drag = { from: s, again: sel === s, x: e.clientX, y: e.clientY, id: e.pointerId, p: p.color + p.type };
  sel = s;
  drawBoard(shown);
  $('board').setPointerCapture(e.pointerId);
});
$('board').addEventListener('click', e => {
  const p = e.target.dataset.pr;
  if (p && promo) { const m = { ...promo, promotion: p }; promo = null; played(m); }
});
$('board').addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.g) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    const w = cell(drag.from).offsetWidth * 1.15;
    drag.g = document.createElement('div');
    drag.g.id = 'ghost';
    Object.assign(drag.g.style, { width: w + 'px', height: w + 'px', backgroundImage: PIC[drag.p], backgroundSize: '100%' });
    drag.w = w;
    document.body.append(drag.g);
    cell(drag.from).querySelector('.pc')?.classList.add('held');
  }
  drag.g.style.left = e.clientX - drag.w / 2 + 'px';
  drag.g.style.top = e.clientY - drag.w / 2 + 'px';
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  d.g?.remove();
  if (e.type === 'pointercancel') { sel = null; return drawBoard(shown); }
  const s = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq')?.dataset.s;
  if (d.g && s && s !== d.from && tryPlay(d.from, s)) return;
  if (d.again && s === d.from) sel = null;
  drawBoard(shown);
}
$('board').addEventListener('pointerup', drop);
$('board').addEventListener('pointercancel', drop);

/* ---------- Opslaan en laden ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const reps = () => [...data].filter(([id, d]) => id.startsWith('r-') && d).sort((a, b) => a[1].created - b[1].created);
const readStats = id => { try { return JSON.parse(data.get('s-' + id)?.cards || '{}'); } catch { return {}; } };

function saveRep() {
  treeJson = C.dump(rep.root);
  const d = { name: rep.name, color: rep.color, created: rep.created, updated: Date.now(), tree: treeJson };
  data.set('r-' + rep.id, d);
  if (treeJson.length > 250000) return status('error', { big: true });
  Store.set('r-' + rep.id, d);
}
function saveStats() {
  const d = { cards: JSON.stringify(stats) };
  data.set('s-' + rep.id, d);
  Store.set('s-' + rep.id, d);
}
let slow = false;
function status(kind, e) {
  const el = $('save');
  el.className = kind === 'error' || kind === 'lost' ? 'err' : '';
  if (kind === 'slow') { slow = true; $('load').textContent = 'Je repertoires zijn nog niet bereikbaar. Zodra de verbinding er is, verschijnen ze hier.'; return; }
  el.textContent = kind === 'saving' ? 'Opslaan…'
    : kind === 'saved' ? (Store.kind === 'local' ? 'Opgeslagen in deze browser.' : 'Opgeslagen.')
    : kind === 'lost' ? 'De verbinding met de opslag is weg. Herlaad de pagina voordat je verdergaat.'
    : e?.big ? 'Dit repertoire is te groot om op te slaan. Splits het in meerdere repertoires.'
    : e?.code === 'quota_exceeded' ? 'De opslag is vol; je laatste wijzigingen zijn niet bewaard.'
    : 'Je laatste wijzigingen zijn niet bewaard. Kopieer je PGN via Beheer voordat je de pagina sluit.';
  if (kind === 'lost') $('load').textContent = 'De opslag is niet bereikbaar. Herlaad de pagina.';
}
let booted = false, back = null;
function onData(map) {
  data = map;
  if (!booted) {
    booted = true;
    $('load').hidden = true;
    const list = reps(), want = back?.rid || pref('rep');
    openRep(list.find(([id]) => id === 'r-' + want)?.[0].slice(2) || list[0]?.[0].slice(2), back?.path);
    if (back?.tab === 'drill') setTab('drill');
    return;
  }
  // Wijziging vanaf een ander apparaat of tabblad.
  if (!rep) { const f = reps()[0]; if (f) openRep(f[0].slice(2)); return; }
  const d = data.get('r-' + rep.id);
  if (!d) return openRep(reps()[0]?.[0].slice(2));
  stats = readStats(rep.id);
  rep.name = d.name;
  if (d.tree !== treeJson) {
    const p = C.path(cur);
    rep.root = C.load(d.tree);
    treeJson = d.tree; undo = [];
    if (drill?.state && drill.state !== 'done') drill = null;
    cur = C.follow(rep.root, p);
    treeChanged();
    if (tab === 'drill') setTab('drill');
  }
  drawReps(); drawDue();
}
function openRep(id, path) {
  endDrill();
  const d = id && data.get('r-' + id);
  $('pick').hidden = $('tabs').hidden = !d;
  $('empty').hidden = !!d;
  $('nav').style.visibility = d ? '' : 'hidden';
  if (!d) { rep = null; cur = C.newTree(); $('build').hidden = $('drill').hidden = true; $('name').textContent = 'Beginstelling'; flip = false; return drawBoard(cur); }
  rep = { id, name: d.name, color: d.color, created: d.created, root: C.load(d.tree) };
  treeJson = d.tree;
  stats = readStats(id);
  undo = [];
  flip = rep.color === 'b';
  pref('rep', id);
  cur = C.follow(rep.root, path || []);
  tab = 'build';
  drawReps(); treeChanged(); setTab('build');
}
function create(name, color, pgn) {
  const id = uid(), root = C.newTree();
  if (pgn) C.fromPgn(root, pgn);
  const d = { name, color, created: Date.now(), updated: Date.now(), tree: C.dump(root) };
  data.set('r-' + id, d);
  Store.set('r-' + id, d);
  openRep(id);
}
function drawReps() {
  $('rep').innerHTML = reps().map(([id, d]) => `<option value="${esc(id.slice(2))}">${esc(d.name)} (${d.color === 'w' ? 'wit' : 'zwart'})</option>`).join('');
  $('rep').value = rep.id;
}
const today = () => C.today();
function drawDue() {
  const n = C.cards(rep.root, rep.color).filter(c => C.isDue(stats[c.h], today())).length;
  $('due').hidden = !n;
  $('due').textContent = n;
}

/* ---------- Opbouwen ---------- */
function setTab(t) {
  if (t === 'build') endDrill();
  tab = t; sel = null; marks = {}; promo = null;
  for (const [b, k] of [['tBuild', 'build'], ['tDrill', 'drill']]) { $(b).setAttribute('aria-selected', k === t); $(k).hidden = k !== t; }
  $('nStart').parentNode.classList.toggle('drilling', t === 'drill');
  if (t === 'build') go(cur); else drillHome();
  navState();
}
function navState() {
  const b = tab === 'build' && cur;
  $('nStart').disabled = $('nBack').disabled = !b || !cur.parent;
  $('nFwd').disabled = $('nEnd').disabled = !b || !cur.k.length;
  $('nUndo').disabled = !b || !undo.length;
}
function snap() { undo.push([treeJson, C.path(cur)]); if (undo.length > 60) undo.shift(); }
function changed() { saveRep(); treeChanged(); }
function treeChanged() {
  idx = C.index(rep.root);
  byId = new Map([...C.walk(rep.root)].map(n => [n.id, n]));
  drawTree(); drawDue();
  if (tab === 'build') go(cur);
}
function go(n, animate) {
  const step = animate && n.parent === cur;
  cur = n; sel = null; promo = null;
  drawBoard(n, step);
  drawPanel();
  navState();
}
function playBuild(m) {
  const before = treeJson, r = C.add(cur, m);
  if (!r) return false;
  $('sanErr').textContent = '';
  if (r.isNew) { undo.push([before, C.path(cur)]); if (undo.length > 60) undo.shift(); const n = r.node; cur = n; changed(); }
  else go(r.node);
  return true;
}
const twins = n => idx.get(C.key(n)).filter(x => x !== n && x.k.length);

function drawPanel() {
  const mine = C.isMine(cur, rep.color), k = cur.k, tw = k.length ? [] : twins(cur);
  $('name').textContent = C.opening(cur) || (cur.parent ? 'Eigen variant' : 'Beginstelling');
  const over = new Chess(cur.fen).isGameOver();
  let h = '';
  if (over) h = 'De partij is hier afgelopen.';
  else if (tw.length) h = `Zetverwisseling: deze stelling gaat verder na <button class="link" data-go="${tw[0].id}">${esc(moves(tw[0]))}</button>`;
  else if (mine) h = !k.length ? '<b>Jij bent aan zet.</b> Speel op het bord wat jij hier wilt spelen.' : k.length > 1 ? '<b>Jouw zetten.</b> De bovenste is je hoofdkeuze; bij het oefenen is elk van deze zetten goed.' : '<b>Jouw zet in deze stelling</b>';
  else h = !k.length ? '<b>De tegenstander is aan zet.</b> Speel een zet waarop je voorbereid wilt zijn.' : '<b>Zetten van de tegenstander</b> waarop je bent voorbereid';
  $('hint').innerHTML = h;
  $('next').innerHTML = k.map(c => {
    const n = C.count(c), name = C.opening(c);
    return `<button data-go="${c.id}" class="${mine ? 'mine' : ''}"><strong>${esc(label(c))}</strong><span>${esc([name !== C.opening(cur) && name, n ? 'nog ' + plural(n, 'zet', 'zetten') : ''].filter(Boolean).join(' · '))}</span></button>`;
  }).join('');
  $('nags').hidden = $('aMain').hidden = $('aDel').hidden = !cur.parent;
  $('aMain').hidden ||= cur.parent.k[0] === cur;
  $('aDel').textContent = cur.k.length ? 'Verwijder vanaf hier' : 'Verwijder zet';
  $('aDrill').hidden = !C.cards(rep.root, rep.color, cur).length;
  $('noteL').textContent = cur.parent ? 'Notitie bij ' + label(cur) : 'Notitie bij het repertoire';
  if ($('note').value !== cur.c) $('note').value = cur.c;
  for (const b of $('nags').children) b.setAttribute('aria-pressed', +b.dataset.n === cur.n);
  $('aLi').href = 'https://lichess.org/analysis/standard/' + cur.fen.replace(/ /g, '_') + (flip ? '?color=black' : '');
  $('tree').querySelector('.cur')?.classList.remove('cur');
  const el = $('tree').querySelector(`[data-go="${cur.id}"]`);
  el?.classList.add('cur');
}
const moves = n => C.line(n).map((x, i) => label(x, !i)).join(' ') || 'de beginstelling';

function drawTree() {
  const out = [];
  const mv = (n, f) => out.push(`<button data-go="${n.id}">${esc(label(n, f))}</button>${n.c ? `<em>${esc(n.c)}</em>` : ' '}`);
  const seq = (p, f) => {
    while (p.k.length) {
      const [m, ...alts] = p.k;
      mv(m, f);
      for (const a of alts) { out.push('<div class="var">'); mv(a, true); seq(a, !!a.c); out.push('</div>'); }
      f = !!(alts.length || m.c); p = m;
    }
  };
  seq(rep.root, true);
  $('tree').innerHTML = out.join('') || 'Nog geen zetten. Speel de eerste zet op het bord.';
  const g = C.gaps(rep.root, rep.color, idx).filter(n => n.parent);
  $('gaps').innerHTML = g.length ? `<button class="link" id="gap">${plural(g.length, 'stelling', 'stellingen')} zonder antwoord van jou. Ga naar de volgende</button>` : '';
  if (g.length) $('gap').onclick = () => { go(g[(g.indexOf(cur) + 1) % g.length]); $('name').scrollIntoView({ block: 'nearest' }); };
}
document.querySelector('#build').addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) go(byId.get(+b.dataset.go), true);
});
$('nags').innerHTML = [3, 1, 5, 6, 2, 4].map(n => `<button data-n="${n}" aria-label="Waardering ${C.NAGS[n]}">${C.NAGS[n]}</button>`).join('');
$('nags').onclick = e => { const n = +e.target.dataset.n; if (!n) return; snap(); cur.n = cur.n === n ? 0 : n; changed(); };
let noteFor = null;
$('note').addEventListener('focus', () => { noteFor = null; });
$('note').addEventListener('input', () => {
  if (noteFor !== cur) { snap(); noteFor = cur; }
  cur.c = $('note').value.slice(0, 2000);
  saveRep(); navState();
  clearTimeout(noteT); noteT = setTimeout(() => rep && drawTreeKeep(), 500); // niet bij blur: dan mist een klik in de boom zijn doel
});
let noteT;
function drawTreeKeep() { drawTree(); $('tree').querySelector(`[data-go="${cur.id}"]`)?.classList.add('cur'); }
$('aMain').onclick = () => { snap(); const k = cur.parent.k; k.splice(k.indexOf(cur), 1); k.unshift(cur); changed(); };
$('aDel').onclick = () => { snap(); const p = cur.parent; p.k.splice(p.k.indexOf(cur), 1); cur = p; changed(); };
$('aDrill').onclick = () => { const n = cur; setTab('drill'); startDrill('all', n); };
$('nStart').onclick = () => go(rep.root);
$('nBack').onclick = () => cur.parent && go(cur.parent);
$('nFwd').onclick = () => cur.k[0] && go(cur.k[0], true);
$('nEnd').onclick = () => { let n = cur; while (n.k.length) n = n.k[0]; go(n); };
$('nFlip').onclick = () => { flip = !flip; sel = null; promo = null; drawBoard(shown); };
$('nUndo').onclick = () => {
  const [json, p] = undo.pop();
  rep.root = C.load(json); cur = C.follow(rep.root, p); noteFor = null;
  changed();
};
$('typed').onsubmit = e => {
  e.preventDefault();
  const v = $('san').value.trim();
  if (!v) return;
  if (playBuild(v)) $('san').value = '';
  else $('sanErr').textContent = `“${v}” is hier geen geldige zet.`;
};
$('san').oninput = () => { $('sanErr').textContent = ''; };
addEventListener('keydown', e => {
  if (!rep || tab !== 'build' || e.target.closest('input,textarea,select,dialog') || document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); if (undo.length) $('nUndo').click(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const b = { ArrowLeft: 'nBack', ArrowRight: 'nFwd', Home: 'nStart', End: 'nEnd', f: 'nFlip' }[e.key];
  if (b) { e.preventDefault(); $(b).click(); }
});

/* ---------- Oefenen ---------- */
let timer;
const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
function endDrill() { clearTimeout(timer); drill = null; marks = {}; }
function drillHome() {
  endDrill();
  const cs = C.cards(rep.root, rep.color), d = today(), due = cs.filter(c => C.isDue(stats[c.h], d)).length;
  flip = rep.color === 'b';
  $('name').textContent = rep.name;
  drawBoard(rep.root);
  if (!cs.length) { $('drill').innerHTML = '<h2>Nog niets te oefenen</h2><p>Voeg bij Opbouwen eerst zetten van jezelf toe. Elke stelling waarin jij aan zet bent, wordt een oefenvraag.</p>'; return; }
  const lv = [0, 0, 0, 0];
  for (const c of cs) { const s = stats[c.h]; lv[!s ? 0 : s[0] < 2 ? 1 : s[0] < 4 ? 2 : 3]++; }
  const nextDay = Math.min(...cs.map(c => stats[c.h]?.[1] ?? d));
  $('drill').innerHTML = `<h2>${due ? 'Wat speel jij hier?' : 'Je bent bij voor vandaag'}</h2>
    <p>${due ? 'De app speelt de tegenstander, jij geeft de zet uit je repertoire. Wat je goed weet, komt steeds minder vaak terug.' : `De volgende herhaling is ${nextDay - d === 1 ? 'morgen' : 'over ' + (nextDay - d) + ' dagen'}. Je kunt nu ook alles nog eens doorlopen.`}</p>
    <ul class="big"><li><strong>${due}</strong>nu te oefenen</li><li><strong>${cs.length}</strong>${cs.length === 1 ? 'stelling' : 'stellingen'} totaal</li></ul>
    <div class="lvl">${['Nieuw', 'Net geleerd', 'Gaat goed', 'Zit erin'].map((t, i) => `<span>${t}</span><i style="width:${lv[i] / cs.length * 100}%"></i><span>${lv[i]}</span>`).join('')}</div>
    <div class="row">${due ? `<button class="main" id="dDue">Oefen ${due}</button>` : ''}<button id="dAll">Oefen alles</button></div>`;
  if (due) $('dDue').onclick = () => startDrill('due');
  $('dAll').onclick = () => startDrill('all');
}
function startDrill(mode, from = rep.root) {
  const d = today();
  const q = C.cards(rep.root, rep.color, from).filter(c => mode === 'all' || C.isDue(stats[c.h], d));
  drill = { q, all: new Map(q.map(c => [C.key(c.node), c])), total: q.length, ok: 0, miss: new Set(), state: 'wait' };
  $('drill').innerHTML = `<progress id="dBar" max="${q.length}" value="0" aria-label="Voortgang"></progress>
    <p class="msg" id="dMsg" role="status"></p><p class="why" id="dWhy" hidden></p><p class="sofar" id="dLine"></p>
    <div class="row"><button id="dHint">Hint</button><button id="dShow">Toon zet</button><button id="dStop">Stop</button></div>`;
  $('dHint').onclick = () => { if (drill?.state !== 'ask') return; miss(); marks = { [drill.card.answers[0].from]: 'good' }; drawBoard(shown); };
  $('dShow').onclick = () => { if (drill?.state !== 'ask') return; miss(); const a = drill.card.answers[0]; marks = { [a.from]: 'good', [a.to]: 'good' }; say('Speel ' + san(a.s) + '.'); drawBoard(shown); };
  $('dStop').onclick = drillHome;
  const c = drill.q[0];
  pose(c, c.node);
}
const say = (t, cls = '') => { $('dMsg').textContent = t; $('dMsg').className = 'msg ' + cls; };
// Zet de vraag klaar; speelt eerst de laatste zet van de tegenstander.
function pose(card, node) {
  drill.card = card; drill.node = node; drill.state = 'wait'; marks = {}; sel = null;
  const ask = () => {
    drill.state = 'ask';
    drawBoard(node, true);
    $('name').textContent = C.opening(node) || rep.name;
    $('dLine').textContent = node.parent ? moves(node) : '';
    say(node.parent ? `${label(node)}. Wat speel jij?` : 'Met welke zet begin jij?');
  };
  if (node.parent && shown !== node.parent) { drawBoard(node.parent); later(ask, 500); } else ask();
}
function miss() {
  const c = drill.card;
  if (drill.miss.has(c)) return;
  drill.miss.add(c); c.redo = true;
  stats[c.h] = C.grade(stats[c.h], false, today());
  saveStats(); drawDue();
}
function answer(m) {
  const mv = C.tryMove(shown, m), c = drill.card, hit = c.answers.find(a => a.s === mv.san);
  if (!hit) {
    miss();
    marks = { [mv.from]: 'wrong', [mv.to]: 'wrong' };
    say(`${san(mv.san)} staat niet in je repertoire. Probeer het nog eens.`, 'no');
    return drawBoard(shown);
  }
  drill.state = 'wait';
  drill.q.splice(drill.q.indexOf(c), 1);
  if (c.redo) { c.redo = false; drill.q.push(c); } // straks nog een keer, zonder hulp
  else {
    if (!drill.miss.has(c)) drill.ok++;
    stats[c.h] = C.grade(stats[c.h], true, today());
    saveStats(); drawDue();
  }
  $('dBar').value = drill.total - drill.q.length;
  say(san(hit.s) + ' is goed.', 'ok');
  $('dWhy').hidden = !hit.c;
  $('dWhy').textContent = hit.c;
  marks = { [hit.to]: 'good' };
  // Toon de zet op de plek in de boom waar we zijn, of waar de lijn doorloopt.
  const here = drill.node.k.find(x => x.s === hit.s) || hit;
  drawBoard(here, true);
  later(() => {
    if (!drill.q.length) return finish();
    for (const n of [here, ...twins(here)]) for (const r of n.k) {
      const nc = drill.all.get(C.key(r));
      if (nc && nc !== c && drill.q.includes(nc) && !drill.miss.has(nc)) { shown = r.parent; return pose(nc, r); }
    }
    pose(drill.q[0], drill.q[0].node);
  }, hit.c ? 1800 : 800);
}
function finish() {
  const { ok, total } = drill;
  drill.state = 'done'; marks = {};
  drawBoard(shown);
  $('drill').innerHTML = `<h2>Klaar</h2><ul class="big"><li><strong>${ok} van ${total}</strong>in één keer goed</li></ul><p>${ok === total ? 'Alles zat er meteen in.' : 'De zetten die je miste, komen morgen terug.'}</p><div class="row"><button class="main" id="dBack">Naar het overzicht</button></div>`;
  $('dBack').onclick = drillHome;
}

/* ---------- Beheer ---------- */
const SAMPLE = `{Voorbeeldrepertoire voor wit met de Italiaanse partij.} 1. e4 {Pak het centrum en maak lijnen open voor loper en dame.} e5
(1... c5 2. Nf3 d6 (2... Nc6 3. Bb5 {Rossolimo: minder theorie dan de open varianten.}) 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3)
(1... e6 2. d4 d5 3. Nd2 {Tarrasch: vermijdt de penning met Lb4.}) (1... c6 2. d4 d5 3. e5 Bf5 4. Nf3 {Rustig ontwikkelen, daarna Le2 en 0-0.})
2. Nf3 Nc6 (2... Nf6 3. Nxe5 d6 4. Nf3 {Niet 4.Pxf7 als je het rustig wilt houden.} Nxe4 5. d4) (2... d6 3. d4)
3. Bc4 {De loper kijkt naar f7.} Bc5 (3... Nf6 4. d3 Bc5 5. c3) 4. c3 {Bereidt d4 voor.} Nf6 5. d3 d6 6. O-O *`;
for (const e of document.querySelectorAll('.ico')) e.style.backgroundImage = PIC[e.dataset.p];
$('bSample').onclick = () => create('Voorbeeld: Italiaans', 'w', SAMPLE);
for (const b of document.querySelectorAll('[data-new]')) b.onclick = () => askNew(b.dataset.new);
function askNew(c = 'w') { $('newName').value = ''; $(c === 'w' ? 'colW' : 'colB').checked = true; $('dNew').showModal(); $('newName').focus(); }
$('bNew').onclick = () => askNew();
$('fNew').onsubmit = () => { const c = $('colW').checked ? 'w' : 'b'; create($('newName').value.trim() || (c === 'w' ? 'Mijn wit-repertoire' : 'Mijn zwart-repertoire'), c); };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('rep').onchange = () => openRep($('rep').value);
$('tBuild').onclick = () => setTab('build');
$('tDrill').onclick = () => setTab('drill');
let sure = false;
const calmDel = () => { sure = false; $('bDel').textContent = 'Verwijder repertoire'; };
const drawOut = () => { $('pgnOut').value = C.toPgn(rep.root, rep.name, rep.color); };
$('bManage').onclick = () => { setTab('build'); $('manName').value = rep.name; $('nota').value = nl ? 'nl' : 'en'; $('impMsg').textContent = ''; $('bCopy').textContent = 'Kopieer'; calmDel(); drawOut(); $('dMan').showModal(); };
$('manName').onchange = () => { const v = $('manName').value.trim(); if (v) { rep.name = v; saveRep(); drawReps(); drawOut(); } else $('manName').value = rep.name; };
$('nota').onchange = () => { nl = $('nota').value === 'nl'; pref('nota', nl ? 'nl' : 'en'); treeChanged(); };
$('bImp').onclick = () => {
  const t = $('pgnIn').value;
  if (!t.trim()) { $('impMsg').textContent = 'Plak eerst een PGN in het veld.'; return; }
  const before = treeJson, p = C.path(cur), r = C.fromPgn(rep.root, t);
  if (C.dump(rep.root) !== before) { undo.push([before, p]); changed(); drawOut(); }
  $('impMsg').textContent = `${plural(r.added, 'nieuwe zet', 'nieuwe zetten')} toegevoegd uit ${plural(r.games, 'partij', 'partijen')}.` + (r.errors.length ? ` Let op: ${r.errors.slice(0, 3).join(' ')}${r.errors.length > 3 ? ` En nog ${r.errors.length - 3} andere.` : ''}` : '');
  if (r.added && !r.errors.length) $('pgnIn').value = '';
};
$('pgnFile').onchange = async e => { const f = e.target.files[0]; if (f) { $('pgnIn').value = await f.text(); $('bImp').click(); } e.target.value = ''; };
$('bCopy').onclick = async () => {
  try { await navigator.clipboard.writeText($('pgnOut').value); $('bCopy').textContent = 'Gekopieerd'; }
  catch { $('pgnOut').focus(); $('pgnOut').select(); $('bCopy').textContent = 'Geselecteerd: kopieer zelf'; }
};
$('bDel').onclick = () => {
  if (!sure) { sure = true; $('bDel').textContent = `Echt verwijderen (${plural(C.count(rep.root), 'zet', 'zetten')})?`; return; }
  const id = rep.id;
  data.delete('r-' + id); data.delete('s-' + id);
  Store.set('r-' + id, null); Store.set('s-' + id, null);
  $('dMan').close();
  openRep(reps()[0]?.[0].slice(2));
};
$('dMan').addEventListener('close', calmDel);

/* ---------- Start ---------- */
const boot = d => { back = d && d.rid ? d : null; cur = C.newTree(); $('nav').style.visibility = 'hidden'; drawBoard(cur); Store.open(onData, status).catch(e => status('lost', e)); };
const hot = globalThis.claude?.hot;
hot?.snapshot?.(() => { Store.flushAll(); return rep ? { rid: rep.id, path: C.path(cur), tab } : {}; });
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
