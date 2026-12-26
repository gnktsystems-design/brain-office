// Starts the built server on a test port with made-up notes and tries what is allowed and what is not. Needs "npm run build".
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = 4850;
const T = mkdtempSync(join(tmpdir(), 'brain-server-'));
const N = join(T, 'Brain'); const WORK = join(T, 'work');
const file = (n) => join(N, 'projects', `${n}.md`);
const note = (name, path, x = '') => writeFileSync(file(name), `---\nstatus: test\npath: ${path}\n${x}---\n# ${name}\n\n## Goal\n- [ ] one\n- [ ] two\n`);
const git = (...a) => execFileSync('git', ['-C', N, ...a], { encoding: 'utf8' });
const events = []; let srv; let code;

function ask(action, body, head = {}, method = 'POST') {
  return new Promise((ok, fail) => {
    const r = http.request({ host: '127.0.0.1', port: PORT, path: `/api/brain/${action}`, method, headers: { Host: `127.0.0.1:${PORT}`, 'Content-Type': 'application/json', 'X-Brain': code, ...head } }, (res) => {
      let s = '';
      res.on('data', (d) => { s += d; });
      res.on('end', () => { let j; try { j = JSON.parse(s); } catch { j = s; } ok({ s: res.statusCode, j }); });
    });
    r.on('error', fail); r.end(JSON.stringify(body));
  });
}
async function until(f, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); }
  throw new Error('timed out');
}
const onScreen = (f) => until(() => { const e = events.findLast((x) => x.e === 'state')?.d; return e && f(e); });
const project = (n) => (e) => e.projects.find((p) => p.name === n);

before(async () => {
  mkdirSync(join(N, 'projects'), { recursive: true }); mkdirSync(join(N, 'tools')); mkdirSync(join(T, 'claude')); mkdirSync(join(WORK, 'keep'), { recursive: true });
  writeFileSync(join(WORK, 'keep', 'a.txt'), 'x'); writeFileSync(join(N, 'main.md'), '# Rules'); writeFileSync(join(N, 'tools', 'voice.md'), '# Voice');
  note('one', join(WORK, 'keep')); note('two', join(WORK, 'none')); note('locked', join(WORK, 'keep'), 'protected: yes\n'); note('network', '\\\\server\\x'); note('program', process.execPath); note('three', join(WORK, 'keep'));
  git('init', '-q', '-b', 'main'); git('config', 'user.name', 'test'); git('config', 'user.email', 't@localhost'); git('add', '-A'); git('commit', '-qm', 'base');
  srv = spawn(process.execPath, ['dist/server/index.js'], {
    cwd: ROOT, stdio: 'ignore',
    env: { ...process.env, HABBLAUD_LANG: 'en', HABBLAUD_PORT: String(PORT), HABBLAUD_HOST: '127.0.0.1', HABBLAUD_WORLD: '0', HABBLAUD_TERMINAL: '0', HABBLAUD_UPDATE_CHECK: '0', HABBLAUD_CODEX: '0', HABBLAUD_GROK: '0', HABBLAUD_DATA_DIR: join(T, 'data'), HABBLAUD_USAGE_DIR: join(T, 'usage'), HABBLAUD_CLAUDE_DIRS: join(T, 'claude'), BRAIN_DIR: N },
  });
  await until(() => fetch(`http://127.0.0.1:${PORT}/api/health`).then((r) => r.ok, () => false));
  const r = await fetch(`http://127.0.0.1:${PORT}/api/brain/live`);
  let s = '';
  void (async () => {
    try {
      for await (const c of r.body) {
        s += Buffer.from(c); let i;
        while ((i = s.indexOf('\n\n')) >= 0) { const [e, d] = s.slice(0, i).split('\n'); s = s.slice(i + 2); events.push({ e: e.slice(7), d: JSON.parse(d.slice(6)) }); }
      }
    } catch { /* server gone */ }
  })();
  code = (await until(() => events.find((x) => x.e === 'code'))).d;
});
after(async () => { srv?.kill(); await new Promise((r) => setTimeout(r, 300)); rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

test('another site, no code, a false host and a form are refused', async () => {
  const c = { name: 'one', text: 'x', version: '' };
  assert.equal((await ask('save', c, { Origin: 'https://evil.example' })).s, 403);
  assert.equal((await ask('save', c, { Origin: 'http://127.0.0.1:9999' })).s, 403);
  assert.equal((await ask('save', c, { 'X-Brain': '0'.repeat(48) })).s, 403);
  assert.equal((await ask('save', c, { Host: 'evil.example' })).s, 403);
  assert.equal((await ask('save', c, { Host: `192.168.0.10:${PORT}` })).s, 403);
  assert.equal((await ask('save', c, { 'Content-Type': 'text/plain' })).s, 415);
  assert.equal((await ask('erase', c)).s, 404);
});
test('the panel can only be framed by itself', async () => { assert.equal((await fetch(`http://127.0.0.1:${PORT}/brain.html`)).headers.get('x-frame-options'), 'SAMEORIGIN'); });
test('bad names and bad paths are refused', async () => {
  for (const n of ['../main', 'x\\y', '', 5, 'nope']) assert.equal((await ask('forget', { name: n })).s, 404);
  for (const n of ['network', 'program', 'two']) assert.equal((await ask('open', { name: n })).s, 409, n);
  assert.equal((await ask('save', { name: '../../x', general: true, text: 'x', version: '' })).s, 404);
  assert.equal((await ask('save', { name: 'tools/../projects/one', general: true, text: 'x', version: '' })).s, 404);
});
test('what an agent ticks reaches the screen, and what the screen ticks reaches the note', async () => {
  writeFileSync(file('one'), readFileSync(file('one'), 'utf8').replace('- [ ] one', '- [x] one'));
  assert.ok(await onScreen((e) => project('one')(e).checklist[0].done));
  writeFileSync(file('one'), `${readFileSync(file('one'), 'utf8')}\nA line from another agent\n`);
  assert.equal((await ask('check', { name: 'one', item: 'two', done: true })).s, 200);
  assert.match(readFileSync(file('one'), 'utf8'), /- \[x\] two[\s\S]*A line from another agent/);
  assert.equal((await ask('check', { name: 'one', item: 'gone', done: true })).s, 409);
});
test('saving never overwrites another agent, nor writes a secret or an empty note', async () => {
  const f = file('one');
  const { version, text } = await onScreen((e) => { const p = project('one')(e); return p.text === readFileSync(f, 'utf8') && p; });
  const next = text.replace('# one', '# New one');
  assert.equal((await ask('save', { name: 'one', text: ' ', version })).s, 400);
  assert.equal((await ask('save', { name: 'one', text: `${next}\npassword: abc12345xyz`, version })).s, 400);
  assert.equal(readFileSync(f, 'utf8'), text);
  assert.equal((await ask('save', { name: 'one', text: next, version })).s, 200); assert.equal(readFileSync(f, 'utf8'), next);
  assert.equal((await ask('save', { name: 'one', text: 'over it', version })).s, 409); assert.equal(readFileSync(f, 'utf8'), next);
});
test('general notes can be edited', async () => {
  const voice = await onScreen((e) => e.general.find((g) => g.name === 'tools/voice'));
  assert.equal((await ask('save', { name: 'tools/voice', general: true, text: '# Voice 2', version: voice.version })).s, 200);
  assert.equal(readFileSync(join(N, 'tools', 'voice.md'), 'utf8'), '# Voice 2');
});
test('hide and pin', async () => {
  const before = readFileSync(file('locked'), 'utf8');
  await ask('hide', { name: 'locked', hidden: true }); assert.ok(await onScreen((e) => project('locked')(e).hidden));
  await ask('hide', { name: 'locked', hidden: false }); assert.equal(readFileSync(file('locked'), 'utf8'), before);
  await ask('pin', { name: 'two', pinned: true }); assert.ok(await onScreen((e) => project('two')(e).pinned));
  await ask('pin', { name: 'two', pinned: false }); assert.ok(await onScreen((e) => !project('two')(e).pinned));
});
test('Forget keeps a copy in Git, removes only the note and refuses protected or changed ones', async () => {
  const v = (n) => onScreen((e) => { const p = project(n)(e); return p?.text === readFileSync(file(n), 'utf8') && p.version; });
  assert.equal((await ask('forget', { name: 'locked', version: await v('locked') })).s, 409);
  assert.equal((await ask('forget', { name: 'three', version: 'old' })).s, 409); assert.ok(existsSync(file('three')));
  writeFileSync(file('three'), `${readFileSync(file('three'), 'utf8')}\nnot committed yet\n`);
  const other = readFileSync(file('one'), 'utf8');
  const r = await ask('forget', { name: 'three', version: await v('three') }); assert.equal(r.s, 200, JSON.stringify(r.j));
  assert.ok(!existsSync(file('three'))); assert.ok(existsSync(join(WORK, 'keep', 'a.txt')));
  assert.match(git('show', 'HEAD~1:projects/three.md'), /not committed yet/); assert.match(git('status', '--porcelain'), /one\.md/); assert.equal(readFileSync(file('one'), 'utf8'), other);
  assert.ok(await onScreen((e) => !project('three')(e)));
});
test('without a Git history, Forget removes nothing', async () => {
  renameSync(join(N, '.git'), join(T, 'git-away'));
  try { const r = await ask('forget', { name: 'two', version: (await onScreen(project('two'))).version }); assert.equal(r.s, 409); assert.match(r.j.error, /brain:init/); assert.ok(existsSync(file('two'))); } finally { renameSync(join(T, 'git-away'), join(N, '.git')); }
});
