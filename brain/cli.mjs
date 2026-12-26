// npm run brain            opens the office with your notes
// npm run brain:demo       opens it with made-up agents and notes, away from your real ones
// npm run brain:init       creates the notes folder
// npm run brain:install    connects Claude Code and Codex to the notes   (-- --dry-run shows it first)
// npm run brain:uninstall  undoes it and leaves the notes alone
// npm run brain:backup     commits the notes and pushes them, if the folder has a remote
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BRAIN_DIR, git, inside, readProjects, setItem } from './lib/notes.mjs';
import { findSecrets } from './lib/secrets.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const HOME = homedir();
const CLAUDE = process.env.CLAUDE_CONFIG_DIR?.trim() || join(HOME, '.claude');
const CODEX = process.env.CODEX_HOME?.trim() || join(HOME, '.codex');
const slash = (p) => p.replace(/\\/g, '/');
const stop = (m) => { console.error(m); process.exit(1); };
const [START, END] = ['<!-- brain-office:start -->', '<!-- brain-office:end -->'];

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean' }, 'no-open': { type: 'boolean' }, lang: { type: 'string' }, port: { type: 'string' } },
});
const locale = opt.lang ?? process.env.HABBLAUD_LANG ?? Intl.DateTimeFormat().resolvedOptions().locale;
const LANG = /^pt/i.test(locale) ? 'pt' : 'en';

// ---- Notes folder
async function init(dir = BRAIN_DIR, from = join(HERE, 'templates', LANG)) {
  if (existsSync(join(dir, 'main.md'))) return console.log(`${dir} already has notes. Nothing was changed.`);
  mkdirSync(join(dir, 'projects'), { recursive: true });
  cpSync(from, dir, { recursive: true, force: false });
  for (const f of ['main.md', 'projects/my-first-project.md'].map((x) => join(dir, x)).filter(existsSync)) writeFileSync(f, readFileSync(f, 'utf8').replaceAll('{{BRAIN_DIR}}', slash(dir)));
  if (!existsSync(join(dir, '.git'))) {
    const r = spawnSync('git', ['init', '-q', '-b', 'main', dir], { encoding: 'utf8', windowsHide: true });
    if (r.status !== 0) return console.log(`Notes created in ${dir}, without history: Git did not run.`);
  }
  await git(['add', '-A'], dir); await git(['commit', '-q', '-m', 'First notes'], dir);
  console.log(`Notes created in ${dir}`);
}

// ---- Install and uninstall: the whole plan is ready before the first file changes.
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
function withoutBlock(text) {
  const i = text.indexOf(START); const j = text.indexOf(END);
  if (i < 0 || j < i) return text;
  const after = text.slice(j + END.length).replace(/^\r?\n/, '');
  return text.slice(0, i).replace(/\r?\n$/, '') + after;
}
function withBlock(text, body) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const base = withoutBlock(text);
  return `${base}${base && nl}${[START, body, END].join(nl)}${nl}`;
}
const ours = (group) => group?.hooks?.some((h) => /brain[\\/]hooks[\\/](stop|compact)\.mjs/.test(h.command ?? ''));
/** Hooks with ours taken out, and with `mine` put in. Every other setting stays as it is. */
function hooksText(file, text, mine) {
  let j;
  try { j = text?.trim() ? JSON.parse(text.replace(/^\uFEFF/, '')) : {}; } catch { stop(`${file} is not valid JSON. Fix it and run this again. Nothing was changed.`); }
  const h = { ...(j.hooks ?? {}) };
  let had = false;
  for (const ev of Object.keys(h)) {
    if (!Array.isArray(h[ev])) continue;
    const rest = h[ev].filter((x) => !ours(x));
    if (rest.length === h[ev].length) continue;
    had = true;
    if (rest.length) h[ev] = rest; else delete h[ev];
  }
  for (const [ev, group] of Object.entries(mine)) h[ev] = [...(h[ev] ?? []), group];
  if (!had && !Object.keys(mine).length) return text;
  if (Object.keys(h).length) j.hooks = h; else delete j.hooks;
  if (!Object.keys(j).length) return null;
  const indent = /^\{\r?\n([ \t]+)"/.exec(text ?? '')?.[1] ?? '  ';
  const out = (text?.startsWith('\uFEFF') ? '\uFEFF' : '') + JSON.stringify(j, null, indent) + (text === null || text.endsWith('\n') ? '\n' : '');
  return text?.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out;
}
function plan(on) {
  const steps = [];
  const add = (file, make) => { const before = read(file); const after = make(before); if (after !== before && !(after === '' && before === null)) steps.push({ file, before, after: after === '' ? null : after }); };
  const custom = process.env.BRAIN_DIR?.trim() ? ` --brain "${slash(BRAIN_DIR)}"` : '';
  const hook = (name, extra = '') => ({ type: 'command', command: `node "${slash(join(HERE, 'hooks', name))}"${extra}${custom}`, timeout: 10 });
  const main = slash(join(BRAIN_DIR, 'main.md'));
  // Claude Code reads "@path" up to the first space, unless the space is escaped.
  const imported = (inside(BRAIN_DIR, HOME) ? `~/${slash(relative(HOME, join(BRAIN_DIR, 'main.md')))}` : main).replace(/ /g, '\\ ');
  const skill = (dir) => add(join(dir, 'skills', 'brain', 'SKILL.md'), (t) => {
    if (t !== null && !t.includes('installed by brain-office')) { if (on) stop(`${join(dir, 'skills', 'brain')} is another skill with the same name. Rename it and run this again. Nothing was changed.`); return t; }
    return on ? readFileSync(join(HERE, 'skill', 'SKILL.md'), 'utf8').replaceAll('{{BRAIN_DIR}}', slash(BRAIN_DIR)) : null;
  });
  const found = [];
  if (existsSync(CLAUDE)) {
    found.push('Claude Code');
    add(join(CLAUDE, 'CLAUDE.md'), (t) => (on ? withBlock(t ?? '', `@${imported}`) : t && withoutBlock(t)));
    add(join(CLAUDE, 'settings.json'), (t) => hooksText(join(CLAUDE, 'settings.json'), t, on ? { Stop: { hooks: [hook('stop.mjs')] }, PreCompact: { hooks: [hook('compact.mjs')] } } : {}));
    skill(CLAUDE);
  }
  if (existsSync(CODEX)) {
    found.push('Codex');
    add(join(CODEX, 'AGENTS.md'), (t) => (on ? withBlock(t ?? '', `Before you answer or act, read ${main} in full and follow it. It holds the rules of the user and says where the notes of each project are. If you cannot read it, say so in one line.`) : t && withoutBlock(t)));
    add(join(CODEX, 'hooks.json'), (t) => hooksText(join(CODEX, 'hooks.json'), t, on ? { Stop: { hooks: [hook('stop.mjs')] }, SessionStart: { matcher: '^compact$', hooks: [hook('compact.mjs', ' --codex')] } } : {}));
    skill(join(HOME, '.agents'));
  }
  return { steps, found };
}
/** Writes in one go. A linked file (dotfiles) keeps its link. */
function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const real = existsSync(file) ? realpathSync(file) : file;
  const tmp = `${real}.${process.pid}.tmp`;
  try { writeFileSync(tmp, text); renameSync(tmp, real); } finally { rmSync(tmp, { force: true }); }
}
function apply({ steps, found }, on) {
  if (!found.length) stop(`Neither Claude Code (${CLAUDE}) nor Codex (${CODEX}) was found on this machine.`);
  console.log(`Found: ${found.join(' and ')}\n`);
  if (!steps.length) return console.log(on ? 'Already installed. Nothing to change.' : 'Nothing to undo.');
  const verb = (s) => (s.after === null ? 'remove' : s.before === null ? 'create' : 'change');
  for (const s of steps) {
    console.log(`${opt['dry-run'] ? 'would ' : ''}${verb(s)}  ${s.file}`);
    if (!opt['dry-run'] || s.after === null) continue;
    const old = new Set((s.before ?? '').split(/\r?\n/));
    for (const l of s.after.split(/\r?\n/)) if (l.trim() && !old.has(l)) console.log(`    + ${l}`);
  }
  if (opt['dry-run']) return console.log('\nDry run: nothing was changed.');
  const backup = join(HOME, '.brain-office', 'backups', new Date().toISOString().replace(/[:.]/g, '-'));
  steps.forEach((s, i) => { if (s.before === null) return; mkdirSync(backup, { recursive: true }); writeFileSync(join(backup, `${i}-${basename(dirname(s.file))}-${basename(s.file)}`), s.before, { mode: 0o600 }); });
  for (const s of steps) {
    if (s.after !== null) { write(s.file, s.after); continue; }
    unlinkSync(s.file);
    if (basename(s.file) === 'SKILL.md') try { rmdirSync(dirname(s.file)); } catch { /* someone else's file is in there */ }
  }
  if (existsSync(backup)) console.log(`\nThe files as they were: ${backup}`);
  if (!on) return console.log(`Your notes are still in ${BRAIN_DIR}`);
  console.log(`\nOpen a new session to use it. Keep this folder where it is: the hooks run from ${ROOT}`);
  if (found.includes('Codex')) {
    console.log(`\nCodex asks for two things from you:\n  1. Type /hooks in Codex and approve the two hooks.\n  2. To let it write notes from any folder, add this to ${join(CODEX, 'config.toml')}:\n\n     [sandbox_workspace_write]\n     writable_roots = ['${BRAIN_DIR}']`);
  }
}

// ---- Backup
async function backup() {
  const files = (d) => readdirSync(d).filter((n) => !n.startsWith('.')).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : [p]; });
  const hits = files(BRAIN_DIR).flatMap((f) => findSecrets(readFileSync(f, 'utf8')).map((s) => `  ${f}:${s.line} looks like it has ${s.kind}`));
  if (hits.length) stop(`Backup stopped, nothing was sent:\n${hits.slice(0, 10).join('\n')}`);
  await git(['add', '-A']);
  if (await git(['status', '--porcelain'])) await git(['commit', '-q', '-m', `Notes of ${new Date().toISOString().slice(0, 10)}`]);
  const remote = (await git(['remote'])).split('\n')[0];
  if (!remote) return console.log('Notes saved in the local history. Add a PRIVATE remote to back them up elsewhere.');
  await git(['push', '-q', remote, 'HEAD']);
  console.log('Notes backed up.');
}

// ---- Office
const freePort = (p) => new Promise((ok) => { const s = createServer().once('error', () => ok(freePort(p + 1))).listen(p, '127.0.0.1', () => s.close(() => ok(p))); });
function openBrowser(url) {
  if (opt['no-open']) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd.exe', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref();
}
async function serve(env, port) {
  if (!existsSync(join(ROOT, 'node_modules', 'vite'))) stop('Run "npm install" first.');
  // Only when something changed: rebuilding would pull the page from under an office that is already open.
  const newest = (d) => readdirSync(d, { withFileTypes: true, recursive: true }).reduce((m, e) => (e.isFile() ? Math.max(m, statSync(join(e.parentPath, e.name)).mtimeMs) : m), 0);
  const built = join(ROOT, 'dist', 'build.json');
  const sources = Math.max(statSync(join(ROOT, 'package.json')).mtimeMs, ...['client', 'server', 'shared', 'brain/lib'].map((d) => newest(join(ROOT, d))));
  if (!existsSync(built) || statSync(built).mtimeMs < sources) {
    console.log('Building the office...');
    for (const a of [['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.config.ts', '--logLevel', 'error'], ['scripts/build-server.mjs']]) {
      const r = spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', windowsHide: true });
      if (r.status !== 0) stop(`The build failed.\n${r.stdout}${r.stderr}`);
    }
  }
  const url = `http://127.0.0.1:${port}/brain.html`;
  // Habblaud's own default for an English system is Portuguese: here it follows the system, or English.
  const child = spawn(process.execPath, ['dist/server/index.js'], { cwd: ROOT, stdio: 'inherit', env: { HABBLAUD_LANG: normalLang(), HABBLAUD_WORLD: '0', ...process.env, HABBLAUD_PORT: String(port), HABBLAUD_HOST: '127.0.0.1', ...env } });
  child.on('exit', (c) => process.exit(c ?? 0));
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
  for (let i = 0; i < 150; i++) {
    if (await fetch(`http://127.0.0.1:${port}/api/health`).then((r) => r.ok, () => false)) { console.log(`\n  brain-office: ${url}\n`); openBrowser(url); return child; }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill(); stop('The office did not answer in 30 seconds.');
}
const normalLang = () => (LANG === 'pt' ? 'pt-BR' : opt.lang ?? (/^(es|fr)/i.test(locale) ? locale.slice(0, 2).toLowerCase() : 'en'));

async function demo() {
  const dir = mkdtempSync(join(tmpdir(), 'brain-office-demo-'));
  const notes = join(dir, 'Brain');
  await init(notes, join(HERE, 'examples', LANG));
  await serve({
    BRAIN_DIR: notes, HABBLAUD_LANG: LANG === 'pt' ? 'pt-BR' : 'en', HABBLAUD_DEMO: '1', HABBLAUD_DATA_DIR: join(dir, 'data'), HABBLAUD_USAGE_DIR: join(dir, 'usage'), HABBLAUD_CLAUDE_DIRS: join(dir, 'none'),
    HABBLAUD_CODEX: '0', HABBLAUD_GROK: '0', HABBLAUD_WORLD: '0', HABBLAUD_TERMINAL: '0', HABBLAUD_UPDATE_CHECK: '0', HABBLAUD_EXTERNAL: '0',
  }, await freePort(Number(opt.port) || 4848));
  console.log(`  Demo: made-up agents and notes in ${dir}\n  Press Ctrl+C to stop.\n`);
  // The made-up agents "work": every few seconds an open item gets ticked, and a finished project starts over.
  const tick = setInterval(() => {
    const ps = readProjects(notes).filter((p) => !p.status.startsWith(LANG === 'pt' ? 'aguardando' : 'waiting') && p.checklist.length > 4);
    const p = ps[Math.floor(Math.random() * ps.length)];
    if (!p) return;
    const open = p.checklist.find((c) => !c.done);
    const text = open && p.checklist.filter((c) => !c.done).length > 1 ? setItem(p.text, open.text, true) : p.checklist.slice(2).reduce((t, c) => setItem(t, c.text, false) ?? t, p.text);
    if (text) writeFileSync(p.file, text);
  }, 7000);
  process.on('exit', () => { clearInterval(tick); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the system cleans its temporary folder */ } });
}

const run = {
  start: async () => { if (!existsSync(BRAIN_DIR)) console.log(`No notes yet in ${BRAIN_DIR}. Create them with "npm run brain:init".\n`); await serve({ BRAIN_DIR }, Number(opt.port) || Number(process.env.HABBLAUD_PORT) || 4747); },
  demo, backup,
  init: () => init(),
  install: async () => { if (!opt['dry-run']) await init(); apply(plan(true), true); },
  uninstall: () => apply(plan(false), false),
}[positionals[0] ?? 'start'];
if (!run) stop(`Unknown command: ${positionals[0]}`);
try { await run(); } catch (e) { stop(e instanceof Error ? e.message : String(e)); }
