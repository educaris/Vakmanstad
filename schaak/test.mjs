// Draaien met: node --test schaak/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
for (const f of ['vendor/chess.js', 'openings.js', 'core.js']) vm.runInThisContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), f);
const C = globalThis.Core;
const read = pgn => { const root = C.newTree(); return { root, res: C.fromPgn(root, pgn) }; };

test('alle openingen bevatten legale zetten', () => {
  const { root } = read('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. h3');
  assert.equal(C.opening(C.follow(root, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'h3'])), 'Italiaans, Giuoco Piano');
  assert.equal(C.opening(root), '');
});
test('PGN heen en terug met varianten, notities en waarderingen', () => {
  const pgn = '{begin} 1.e4! {goed (echt)} e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6 $5) (1...e6) 2. Nf3 Nc6 3. Bb5 a6 *';
  const { root, res } = read(pgn);
  assert.deepEqual(res.errors, []);
  assert.equal(res.games, 1);
  assert.equal(root.c, 'begin');
  assert.deepEqual(root.k[0].k.map(n => n.s), ['e5', 'c5', 'e6']);
  assert.equal(root.k[0].n, 1);
  const again = read(C.toPgn(root, 'Test "x"', 'w'));
  assert.deepEqual(again.res.errors, []);
  assert.equal(C.dump(again.root), C.dump(root));
  assert.equal(C.dump(C.load(C.dump(root))), C.dump(root));
});
test('meerdere partijen worden samengevoegd; fouten breken de rest niet', () => {
  const { root, res } = read('[Event "a"]\n\n1. e4 e5 1-0\n\n[Event "b"]\n\n1. e4 c5 2. Ke3 Nf6 (2. Nf3) 0-1\n\n[Event "c"]\n[FEN "8/8/8/8/8/8/8/K1k5 w - - 0 1"]\n\n1. Ka2 *\n\n[Event "d"]\n\n1. d4 1/2-1/2');
  assert.deepEqual(root.k.map(n => n.s), ['e4', 'd4']);
  assert.deepEqual(root.k[0].k.map(n => n.s), ['e5', 'c5']);
  assert.equal(res.errors.length, 2);
  assert.equal(res.games, 3);
});
test('Nederlandse notatie, rokade met nullen en promotie', () => {
  const { root, res } = read('1. e4 e5 2. Pf3 Pc6 3. Lc4 Lc5 4. 0-0 Pf6 5. Te1 0-0');
  assert.deepEqual(res.errors, []);
  assert.equal(C.path([...C.walk(root)].at(-1)).join(' '), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Re1 O-O');
  assert.equal(C.toNl('Nbd7'), 'Pbd7'); assert.equal(C.toNl('e8=Q+'), 'e8=D+'); assert.equal(C.toEn('exd8=D'), 'exd8=Q');
});
test('zetverwisselingen: geen gat, gedeelde antwoorden', () => {
  const { root } = read('1. d4 Nf6 2. c4 e6 3. Nc3 (3. Nf3) *\n\n[Event "2"]\n\n1. c4 Nf6 2. d4 e6 *\n\n[Event "3"]\n\n1. d4 d5 *');
  assert.deepEqual(C.gaps(root, 'w').map(n => C.path(n).join(' ')), ['d4 d5']);
  const card = C.cards(root, 'w').find(c => C.path(c.node).join(' ') === 'd4 Nf6 c4 e6');
  assert.deepEqual(card.answers.map(a => a.s), ['Nc3', 'Nf3']);
  assert.equal(C.gaps(C.newTree(), 'b').length, 0);
});
test('mat is geen gat', () => {
  assert.equal(C.gaps(read('1. f3 e5 2. g4 Qh4#').root, 'w').length, 0);
});
test('herhaalschema', () => {
  let s = C.grade(undefined, true, 100);
  assert.deepEqual(s, [1, 101]);
  assert.deepEqual(C.grade(s, true, 100), s);
  assert.deepEqual(C.grade(s, true, 101), [2, 104]);
  assert.deepEqual(C.grade([5, 90], false, 100), [0, 100]);
  assert.deepEqual(C.grade([6, 90], true, 100), [6, 190]);
});
