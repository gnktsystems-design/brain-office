// Installs, installs again and uninstalls in a made-up home. The real one is never touched.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../cli.mjs', import.meta.url));
const made = [];
after(() => made.forEach((d) => rmSync(d, { recursive: true, force: true, maxRetries: 5 })));
function home(files) {
  const h = mkdtempSync(join(tmpdir(), 'brain home-')); made.push(h);
  for (const [f, t] of Object.entries(files)) { mkdirSync(join(h, f, '..'), { recursive: true }); if (t !== null) writeFileSync(join(h, f), t); }
  return h;
}
function run(h, cmd, env = {}) {
  const clean = { ...process.env }; for (const k of ['BRAIN_DIR', 'CLAUDE_CONFIG_DIR', 'CODEX_HOME']) delete clean[k];
  return spawnSync(process.execPath, [CLI, ...cmd.split(' '), '--lang', 'en'], { encoding: 'utf8', env: { ...clean, HOME: h, USERPROFILE: h, GIT_CONFIG_GLOBAL: join(h, 'none'), GIT_CONFIG_NOSYSTEM: '1', ...env } });
}
const tree = (d, base = d) => Object.fromEntries(readdirSync(d).sort().flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? Object.entries(tree(p, base)) : [[relative(base, p), readFileSync(p, 'utf8')]]; }));
const settings = JSON.stringify({ model: 'x', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine.sh' }] }] }, permissions: { allow: ['Read'] } }, null, 4);

test('install, again, and uninstall gives every file back as it was', () => {
  for (const [md, json] of [['# Mine\n\n- rule\n', settings], ['no newline at the end', `${settings}\n`], ['# Mine\r\nrule\r\n', settings.replace(/\n/g, '\r\n')]]) {
    const h = home({ '.claude/CLAUDE.md': md, '.claude/settings.json': json, '.codex/AGENTS.md': md });
    const before = { claude: tree(join(h, '.claude')), codex: tree(join(h, '.codex')) };
    const dry = run(h, 'install --dry-run'); assert.equal(dry.status, 0, dry.stderr); assert.match(dry.stdout, /would change/);
    assert.deepEqual(tree(join(h, '.claude')), before.claude); assert.ok(!existsSync(join(h, 'Brain')));
    const r = run(h, 'install'); assert.equal(r.status, 0, r.stderr);
    const s = JSON.parse(readFileSync(join(h, '.claude', 'settings.json'), 'utf8'));
    assert.equal(s.hooks.Stop.length, 2); assert.equal(s.hooks.Stop[0].hooks[0].command, 'mine.sh'); assert.equal(s.hooks.PreCompact.length, 1); assert.deepEqual(s.permissions, { allow: ['Read'] });
    assert.ok(readFileSync(join(h, '.claude', 'CLAUDE.md'), 'utf8').startsWith(md)); assert.match(readFileSync(join(h, '.claude', 'CLAUDE.md'), 'utf8'), /\n@~\/Brain\/main\.md\r?\n/);
    assert.match(readFileSync(join(h, '.codex', 'AGENTS.md'), 'utf8'), /read .*Brain\/main\.md in full/);
    assert.match(readFileSync(join(h, '.agents', 'skills', 'brain', 'SKILL.md'), 'utf8'), /Brain\/projects/);
    assert.ok(existsSync(join(h, 'Brain', '.git'))); assert.ok(!readFileSync(join(h, 'Brain', 'main.md'), 'utf8').includes('{{'));
    const once = tree(join(h, '.claude')); assert.match(run(h, 'install').stdout, /Already installed/); assert.deepEqual(tree(join(h, '.claude')), once);
    const u = run(h, 'uninstall'); assert.equal(u.status, 0, u.stderr);
    assert.deepEqual({ claude: tree(join(h, '.claude')), codex: tree(join(h, '.codex')) }, before);
    assert.ok(existsSync(join(h, 'Brain', 'main.md'))); assert.match(run(h, 'uninstall').stdout, /Nothing to undo/);
  }
});
test('files that did not exist are gone after uninstalling', () => {
  const h = home({ '.claude/x': null });
  assert.equal(run(h, 'install').status, 0); assert.ok(existsSync(join(h, '.claude', 'CLAUDE.md'))); assert.ok(!existsSync(join(h, '.codex')));
  assert.equal(run(h, 'uninstall').status, 0); assert.deepEqual(tree(join(h, '.claude')), {});
});
test('broken settings or a skill with the same name stop it before anything changes', () => {
  for (const extra of [{ '.claude/settings.json': '{ broken' }, { '.claude/skills/brain/SKILL.md': 'someone else' }]) {
    const h = home({ '.claude/CLAUDE.md': 'x', ...extra }); const before = tree(join(h, '.claude'));
    const r = run(h, 'install'); assert.equal(r.status, 1); assert.match(r.stderr, /Nothing was changed/); assert.deepEqual(tree(join(h, '.claude')), before);
  }
  const h = home({ '.claude/skills/brain/SKILL.md': 'someone else' }); run(h, 'uninstall'); assert.equal(readFileSync(join(h, '.claude/skills/brain/SKILL.md'), 'utf8'), 'someone else');
});
test('another folder for the notes reaches the hooks', () => {
  const h = home({ '.claude/x': null }); const dir = join(h, 'my notes');
  assert.equal(run(h, 'install', { BRAIN_DIR: dir }).status, 0);
  assert.match(readFileSync(join(h, '.claude', 'settings.json'), 'utf8'), /--brain \\".*my notes\\"/); assert.match(readFileSync(join(h, '.claude', 'CLAUDE.md'), 'utf8'), /@~\/my\\ notes\/main\.md/);
});
test('backup commits, pushes to the remote and stops at a secret', () => {
  const h = home({ '.claude/x': null }); run(h, 'init'); const note = join(h, 'Brain', 'projects', 'my-first-project.md');
  writeFileSync(note, `${readFileSync(note, 'utf8')}\nmore\n`); assert.match(run(h, 'backup').stdout, /local history/);
  const remote = join(h, 'remote.git'); spawnSync('git', ['init', '-q', '--bare', remote]); spawnSync('git', ['-C', join(h, 'Brain'), 'remote', 'add', 'origin', remote]);
  const r = run(h, 'backup'); assert.match(r.stdout, /backed up/, r.stderr);
  assert.match(spawnSync('git', ['-C', remote, 'log', '--all', '--oneline'], { encoding: 'utf8' }).stdout, /Notes of/);
  writeFileSync(note, 'password: abc12345xyz'); const s = run(h, 'backup'); assert.equal(s.status, 1); assert.match(s.stderr, /nothing was sent[\s\S]*:1 looks like/);
});
