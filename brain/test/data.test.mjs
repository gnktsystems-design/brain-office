import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLORS, dress } from '../lib/look.mjs';
import { parseNote, setHidden, setItem } from '../lib/notes.mjs';
import { LoadWatch, projectOfAgent, search, situationOf, sortProjects } from '../../client/src/brain/data.ts';

const P = (name, path, x = {}) => ({ name, title: name, path, checklist: [], links: [], status: '', stopped: '', next: '', text: '', pinned: false, ...x });
const agent = (roomId, recent = []) => ({ id: '1', name: 'x', status: 'working', roomId, recent });
const edit = (detail, at = 1000) => [{ kind: 'edit', detail, at }];

test('an agent only gets a project with proof (Windows paths)', () => {
  const s = { dir: 'C:\\Users\\ana\\Brain', home: 'C:\\Users\\ana', projects: [P('a', 'C:\\Users\\ana\\dev\\a'), P('ab', 'C:\\Users\\ana\\dev\\ab')] };
  const rooms = [{ id: 's', path: 'C:\\Users\\ana' }, { id: 'a', path: 'c:/users/ANA/dev/ab/src' }, { id: 't', path: '~\\dev\\a' }];
  assert.equal(projectOfAgent(agent('s'), rooms, s, 1000), undefined);
  assert.equal(projectOfAgent(agent('a'), rooms, s, 1000).name, 'ab');
  assert.equal(projectOfAgent(agent('t'), rooms, s, 1000).name, 'a');
  assert.equal(projectOfAgent(agent('s', edit('C:\\Users\\ana\\dev\\a\\x.js')), rooms, s, 1000).name, 'a');
  assert.equal(projectOfAgent(agent('s', edit('C:\\Users\\ana\\Brain\\projects\\ab.md')), rooms, s, 1000).name, 'ab');
  assert.equal(projectOfAgent(agent('s', edit('C:\\Users\\ana\\dev\\a\\x.js')), rooms, s, 1000 + 11 * 60000), undefined);
});
test('an agent only gets a project with proof (macOS and Linux paths)', () => {
  const s = { dir: '/home/ana/Brain', home: '/home/ana', projects: [P('a', '/home/ana/dev/a'), P('ab', '/home/ana/dev/ab')] };
  const rooms = [{ id: 's', path: '/home/ana' }, { id: 'a', path: '/home/ana/dev/ab/src' }];
  assert.equal(projectOfAgent(agent('s'), rooms, s, 1000), undefined);
  assert.equal(projectOfAgent(agent('a'), rooms, s, 1000).name, 'ab');
  assert.equal(projectOfAgent(agent('s', edit('~/dev/a/x.js')), rooms, s, 1000).name, 'a');
  assert.equal(projectOfAgent(agent('s', edit('/home/ana/Brain/projects/ab.md')), rooms, s, 1000).name, 'ab');
});
test('light mode comes and goes with some slack', () => {
  const v = new LoadWatch();
  const steps = [[95, 5000, 0, false], [95, 5000, 10000, false], [95, 5000, 15000, true], [20, 5000, 20000, true], [80, 5000, 40000, true], [20, 5000, 60000, true], [20, 5000, 70000, false],
    [10, 1400, 80000, true], [10, 1800, 200000, true], [10, 3000, 229000, true], [10, 3000, 231000, false], [10, null, 240000, false]];
  for (const [cpu, freeMb, t, want] of steps) assert.equal(v.measure({ cpu, freeMb }, t + 1), want, `t=${t}`);
});
test('search ignores accents and finds the right line', () => {
  const t = '---\npath: C:\\x\n---\n# Shop\n- [ ] **Aviso** de orçamento\n';
  assert.equal(search('orcamento aviso', 'Shop', t), '**Aviso** de orçamento');
  assert.equal(search('shop', 'Shop', t), 'Shop'); assert.equal(search('path', 'Shop', t), ''); assert.equal(search('none of it', 'Shop', t), null);
});
test('situation: agent, your turn and done, in both languages', () => {
  const a = (status, provider) => ({ ...agent('s'), status, provider });
  const full = P('x', '', { checklist: [{ text: 'a', done: true }] });
  assert.deepEqual(situationOf(full, []), { kind: 'done' });
  assert.deepEqual(situationOf(full, [a('working', 'codex'), a('working'), a('shell')]), { kind: 'work', who: ['Claude', 'Codex'] });
  assert.deepEqual(situationOf(full, [a('working'), a('waiting')]), { kind: 'turn' });
  for (const status of ['waiting for you', 'aguardando você', 'Aguardando conferência']) assert.deepEqual(situationOf(P('x', '', { status }), []), { kind: 'turn' }, status);
  assert.equal(situationOf(P('x', '', { status: 'waiting for the bank' }), []), null);
  assert.deepEqual(sortProjects([{ p: full, s: { kind: 'done' } }, { p: P('b', ''), s: null }, { p: P('c', ''), s: { kind: 'turn' } }, { p: P('d', '', { pinned: true }), s: null }]).map((x) => x.p.name), ['d', 'c', 'b', 'x']);
});
test('looks: known subjects, no repeated colors, and nobody changes', () => {
  const xs = ['web-shop', 'payments-api', 'pet-hotel', 'sleep-diary', 'new-one', 'new-two', 'new-three'].map((n) => P(n, ''));
  const g = {};
  assert.equal(dress(xs, g), true);
  assert.deepEqual(xs.slice(0, 4).map((x) => g[x.name].icon), ['shop', 'bank', 'paw', 'moon']);
  const before = structuredClone(g);
  dress(Array.from({ length: 9 }, (_, i) => P(`p${i}`, '')).concat(xs), g);
  for (const n in before) assert.deepEqual(g[n], before[n]);
  assert.equal(new Set(Object.values(g).map((x) => x.color)).size, COLORS.length);
  assert.equal(dress(xs, g), false);
});
test('hiding touches only the header line, and showing gives the same note back', () => {
  for (const t of ['---\nstatus: x\nprotected: yes\n---\n# A\nhidden: yes in the body\n', '\uFEFF---\r\nstatus: x\r\n---\r\n# A\r\n']) {
    const o = setHidden(t, true);
    assert.equal(parseNote(o, 'a').hidden, true); assert.equal(setHidden(o, true), o); assert.equal(setHidden(o, false), t);
  }
  assert.equal(parseNote('# A\nhidden: yes\n', 'a').hidden, false);
  assert.equal(parseNote(setHidden('# A\n', true), 'a').hidden, true);
});
test('ticking touches only the line of the item', () => {
  const t = '# A\r\n- [ ] one\r\n- [x] two\r\nloose [ ] text\r\n';
  assert.equal(setItem(t, 'one', true), t.replace('- [ ] one', '- [x] one'));
  assert.equal(setItem(t, 'two', false), t.replace('- [x] two', '- [ ] two'));
  assert.equal(setItem(t, 'gone', true), null); assert.equal(setItem(`${t}- [ ] one`, 'one', true), null);
});
test('notes read the same in English and in Portuguese', () => {
  const en = parseNote('---\npath: /a\nprotected: yes\n---\n# A\n## Goal\n- [x] one\n- [ ] two [[b]]\n## Where I stopped\nhere\n## Next step\nthere\nLinks: [[c]]\n', 'a');
  const pt = parseNote('---\r\ncaminho: /a\r\nprotegido: sim\r\n---\r\n# A\r\n## Objetivo\r\n- [x] one\r\n- [ ] two [[b]]\r\n## Onde parou\r\nhere\r\n## Próximo passo\r\nthere\r\nLigações: [[c]]\r\n', 'a');
  assert.deepEqual(pt, en);
  assert.deepEqual([en.protected, en.checklist.map((c) => c.done), en.stopped, en.next, en.links], [true, [true, false], 'here', 'there', ['b', 'c']]);
});
