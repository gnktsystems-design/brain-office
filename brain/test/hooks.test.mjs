import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { projectOf } from '../lib/notes.mjs';
import { findSecrets } from '../lib/secrets.mjs';

const script = (n) => fileURLToPath(new URL(`../hooks/${n}`, import.meta.url));
const T = mkdtempSync(join(tmpdir(), 'brain-hooks-'));
after(() => rmSync(T, { recursive: true, force: true }));
const brain = join(T, 'My Brain'); const proj = join(T, 'proj'); const note = join(brain, 'projects', 'proj.md');
mkdirSync(join(brain, 'projects'), { recursive: true }); mkdirSync(proj);
writeFileSync(note, `---\nstatus: test\npath: ${proj}\n---\n# Proj\n`);
const now = Date.now();
const age = (s) => utimesSync(note, new Date(now - s * 1000), new Date(now - s * 1000));
const hook = (lines, extra = {}) => {
  const t = join(T, 't.jsonl'); writeFileSync(t, lines.map((l) => JSON.stringify({ timestamp: new Date(now).toISOString(), ...l })).join('\n'));
  return execFileSync(process.execPath, [script('stop.mjs'), '--brain', brain], { input: JSON.stringify({ transcript_path: t, cwd: proj, ...extra }), encoding: 'utf8' });
};
const user = { type: 'user', message: { content: 'do it' } };
const edits = (p) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: p } }] } });

test('speaks when the project changed and the note did not', () => { age(60); assert.equal(JSON.parse(hook([user, edits(join(proj, 'a.js'))])).decision, 'block'); });
test('does not repeat: stop_hook_active', () => { age(60); assert.equal(hook([user, edits(join(proj, 'a.js'))], { stop_hook_active: true }), ''); });
test('quiet when the note is current', () => { age(-5); assert.equal(hook([user, edits(join(proj, 'a.js'))]), ''); });
test('quiet outside a project and for an older question', () => { age(60); assert.equal(hook([user, edits(join(T, 'x.js'))]), ''); assert.equal(hook([user, edits(join(proj, 'a.js')), user]), ''); });
test('sees edits made in the terminal', () => {
  age(60);
  const before = { ...user, timestamp: new Date(now - 30000).toISOString() };
  const bash = (command) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command } }] } });
  const unix = proj.replaceAll('\\', '/').replace(/^([A-Za-z]):/, (_m, d) => `/${d.toLowerCase()}`);
  assert.equal(hook([before, bash(`ls ${unix}`)], { cwd: T }), '');
  writeFileSync(join(proj, 'b.py'), 'x');
  assert.match(hook([before, bash(`cd ${unix} && echo x > b.py`)], { cwd: T }), /proj\.md/);
  assert.equal(hook([before, bash('ls /tmp')], { cwd: T }), '');
  assert.match(hook([before, bash('echo x > b.py')]), /proj\.md/);
  age(-5); assert.equal(hook([before, bash('echo x > b.py')]), '');
});
test('sees a Codex patch', () => {
  age(60);
  const p = { type: 'response_item', payload: { type: 'custom_tool_call', name: 'apply_patch', input: '*** Begin Patch\n*** Update File: a.js\n*** End Patch' } };
  assert.match(hook([{ type: 'response_item', payload: { type: 'message', role: 'user' } }, p]), /proj\.md/);
});
test('broken input does not fail', () => { const r = spawnSync(process.execPath, [script('stop.mjs')], { input: 'junk' }); assert.equal(r.status, 0); assert.equal(String(r.stdout), ''); });
test('compaction keeps the checklist and the decisions', () => {
  const run = (...a) => execFileSync(process.execPath, [script('compact.mjs'), '--brain', brain, ...a], { encoding: 'utf8' });
  assert.match(run(), /My Brain.*checklist.*next step.*decisions/);
  assert.equal(JSON.parse(run('--codex')).hookSpecificOutput.hookEventName, 'SessionStart');
});
test('secrets', () => {
  assert.deepEqual(findSecrets('all fine on 2026-12-23, 16:29, $ 263.55, batch 50082020808, v1.10.200, port 4747'), []);
  assert.deepEqual(findSecrets(['gh' + 'p_abcdefghij1234', 'password: abc12345xyz', '(212) 555-0142', '4111 1111 1111 1111'].join('\n')).map((s) => s.kind), ['a token', 'a password', 'a phone number', 'a card number']);
});
test('the most specific project owns the path', () => {
  assert.equal(projectOf(join(T, 'a', 'b', 'c'), [{ path: join(T, 'a') }, { path: join(T, 'a', 'b') }, { path: join(T, 'a', 'bc') }]).path, join(T, 'a', 'b'));
});
