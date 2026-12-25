/* Schaaklogica zonder interface: zettenboom, PGN, zetverwisselingen en herhaalschema. */
(() => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const NAGS = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' };
  const NAG_OF = Object.fromEntries(Object.entries(NAGS).map(([n, s]) => [s, +n]));
  // Dagen tot de volgende herhaling, per niveau.
  const STEPS = [0, 1, 3, 7, 14, 30, 90];

  let ids = 0;
  // Een knoop: s=zet (SAN), c=notitie, n=waardering (NAG), k=vervolgzetten (eerste is hoofdvariant).
  const mk = (parent, move) => ({
    id: ++ids, parent, s: move?.san || '', from: move?.from, to: move?.to,
    fen: move ? move.after : START, ply: parent ? parent.ply + 1 : 0, c: '', n: 0, k: [],
  });
  const newTree = () => mk(null, null);
  const turn = n => n.fen.split(' ')[1];
  const key = n => n.fen.split(' ').slice(0, 4).join(' ');

  // Nederlandse stukletters (P T L D) botsen niet met de Engelse (N R B Q).
  const EN = { P: 'N', T: 'R', L: 'B', D: 'Q' }, NL = { N: 'P', R: 'T', B: 'L', Q: 'D' };
  const toEn = s => s.replace(/^[PTLD](?=[a-h1-8x])/, m => EN[m]).replace(/=([PTLD])/, (_, m) => '=' + EN[m]);
  const toNl = s => s.replace(/[NRBQ]/g, m => NL[m]);

  function tryMove(node, m) {
    if (typeof m === 'string') {
      m = toEn(m.replace(/[!?]+$/, '')).replace(/^[0oO]-[0oO]-[0oO]/, 'O-O-O').replace(/^[0oO]-[0oO](?!-)/, 'O-O');
    }
    try { return new Chess(node.fen).move(m); } catch { return null; }
  }
  // Voegt een zet toe of geeft de bestaande terug.
  function add(node, m) {
    if (typeof m === 'string') { const known = node.k.find(c => c.s === m); if (known) return { node: known, isNew: false }; }
    const move = tryMove(node, m);
    if (!move) return null;
    const old = node.k.find(c => c.s === move.san);
    if (old) return { node: old, isNew: false };
    const child = mk(node, move);
    node.k.push(child);
    return { node: child, isNew: true };
  }

  const line = n => { const out = []; for (; n.parent; n = n.parent) out.unshift(n); return out; };
  const path = n => line(n).map(x => x.s);
  const follow = (root, sans) => { let n = root; for (const s of sans) { const c = n.k.find(x => x.s === s); if (!c) break; n = c; } return n; };
  function* walk(node) { // volgorde: hoofdvariant eerst
    const st = [node];
    while (st.length) { const n = st.pop(); yield n; for (let i = n.k.length - 1; i >= 0; i--) st.push(n.k[i]); }
  }
  const count = n => { let c = -1; for (const _ of walk(n)) c++; return c; };

  const pack = n => { const o = { s: n.s }; if (n.c) o.c = n.c; if (n.n) o.n = n.n; if (n.k.length) o.k = n.k.map(pack); return o; };
  const dump = root => JSON.stringify(pack(root));
  function load(json) {
    const root = newTree();
    const fill = (n, o) => {
      n.c = o.c || ''; n.n = o.n || 0;
      for (const k of o.k || []) { const r = add(n, k.s); if (r) fill(r.node, k); }
    };
    fill(root, JSON.parse(json || '{}'));
    return root;
  }

  // Zelfde stelling via een andere zetvolgorde.
  function index(root) {
    const m = new Map();
    for (const n of walk(root)) { const k = key(n); m.has(k) ? m.get(k).push(n) : m.set(k, [n]); }
    return m;
  }
  const isMine = (n, color) => turn(n) === color;
  // Stellingen waarin jij aan zet bent en nog geen antwoord hebt.
  function gaps(root, color, idx = index(root)) {
    const out = [];
    for (const [, ns] of idx) if (isMine(ns[0], color) && ns.every(n => !n.k.length) && !new Chess(ns[0].fen).isGameOver()) out.push(ns[0]);
    return out;
  }

  const num = (n, force) => n.ply % 2 ? (n.ply + 1) / 2 + '.' : force ? n.ply / 2 + '...' : '';

  function toPgn(root, name, color) {
    const esc = s => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const note = n => n.c ? '{' + n.c.replace(/\}/g, ')').replace(/\s+/g, ' ') + '}' : '';
    const mv = (n, f) => [(num(n, f) + ' ' + n.s).trim(), n.n ? '$' + n.n : '', note(n)].filter(Boolean).join(' ');
    const seq = (p, force) => {
      const out = [];
      while (p.k.length) {
        const [main, ...alts] = p.k;
        out.push(mv(main, force));
        for (const a of alts) out.push('(' + [mv(a, true), ...seq(a, !!a.c)].join(' ') + ')');
        force = !!(alts.length || main.c);
        p = main;
      }
      return out;
    };
    const body = [note(root), ...seq(root, true), '*'].filter(Boolean).join(' ');
    return `[Event "${esc(name)}"]\n[Site "?"]\n[Result "*"]\n[Orientation "${color === 'w' ? 'white' : 'black'}"]\n\n${body}\n`;
  }

  // Leest een of meer partijen (met varianten) en voegt ze samen in de boom.
  function fromPgn(root, text) {
    const re = /\{([^}]*)\}|;([^\n]*)|\[\s*(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]|(\()|(\))|\$(\d+)|([^\s(){};$[\]]+)/g;
    const res = { games: 0, added: 0, errors: [] };
    let cur = root, stack = [], bad = false, skip = false, inHead = false, moved = false;
    const fresh = () => { cur = root; stack = []; bad = skip = moved = false; };
    for (const t of text.replace(/^\uFEFF/, '').matchAll(re)) {
      if (t[3]) {
        if (!inHead) { fresh(); inHead = true; }
        if ((t[3] === 'FEN' && t[4].split(' ').slice(0, 4).join(' ') !== key(root)) || (t[3] === 'Variant' && !/^(standard|chess|from position)$/i.test(t[4]))) {
          if (!skip) res.errors.push('Partij met een afwijkende beginstelling of variant overgeslagen.');
          skip = true;
        }
        continue;
      }
      inHead = false;
      if (skip) continue;
      const com = t[1] ?? t[2];
      if (com !== undefined) {
        const c = com.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
        if (c && !bad && !cur.c) cur.c = c;
      } else if (t[5]) { stack.push([cur, bad]); if (!bad) cur = cur.parent || cur; }
      else if (t[6]) { if (stack.length) [cur, bad] = stack.pop(); }
      else if (t[7]) { if (!bad && NAGS[t[7]] && cur.parent) cur.n = +t[7]; }
      else {
        let w = t[8];
        if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(w)) { if (!stack.length) fresh(); continue; }
        w = w.replace(/^\d+\.*(?![-\d/])/, '').replace(/^[.…]+/, '');
        if (!w || bad || w === 'e.p.') continue;
        const suf = w.match(/[!?]+$/)?.[0];
        if (suf && suf === w) { if (cur.parent && NAG_OF[suf]) cur.n = NAG_OF[suf]; continue; }
        const r = add(cur, w);
        if (!r) { bad = true; res.errors.push(`Zet “${w.slice(0, 20)}” na ${cur.s ? num(cur, true) + ' ' + cur.s : 'de beginstelling'} kan niet; de rest van die variant is overgeslagen.`); continue; }
        if (!moved && !stack.length) { moved = true; res.games++; }
        if (r.isNew) res.added++;
        cur = r.node;
        if (suf && NAG_OF[suf]) cur.n = NAG_OF[suf];
      }
    }
    return res;
  }

  let names;
  function opening(node) { // laatst bekende naam op de weg hierheen
    if (!names) {
      names = new Map();
      for (const [name, moves] of OPENINGS) {
        const c = new Chess();
        for (const m of moves.split(' ')) c.move(m);
        names.set(c.fen().split(' ').slice(0, 4).join(' '), name);
      }
    }
    for (let n = node; n; n = n.parent) { const x = names.get(key(n)); if (x) return x; }
    return '';
  }

  // Oefenen: een kaart per stelling waarin jij aan zet bent. Opslag: {hash: [niveau, dag]}.
  function hash(s) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const today = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  function cards(root, color, from = root) {
    const idx = index(root), seen = new Set(), out = [];
    for (const n of walk(from)) {
      if (!n.k.length || !isMine(n, color)) continue;
      const k = key(n);
      if (seen.has(k)) continue;
      seen.add(k);
      const answers = [];
      for (const x of idx.get(k)) for (const c of x.k) if (!answers.some(a => a.s === c.s)) answers.push(c);
      out.push({ h: hash(k), node: n, answers });
    }
    return out;
  }
  const isDue = (st, day) => !st || st[1] <= day;
  const grade = (st, ok, day) => {
    if (!ok) return [0, day];
    if (!isDue(st, day)) return st; // eerder geoefend dan nodig: schema blijft staan
    const box = Math.min((st ? st[0] : 0) + 1, STEPS.length - 1);
    return [box, day + STEPS[box]];
  };

  globalThis.Core = { NAGS, STEPS, newTree, turn, key, toNl, toEn, tryMove, add, line, path, follow, walk, count, dump, load, index, isMine, gaps, num, toPgn, fromPgn, opening, today, cards, isDue, grade };
})();
