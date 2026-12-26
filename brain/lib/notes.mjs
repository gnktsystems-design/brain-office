// Reads and edits the notes. No dependencies: shared by the hooks, the CLI and the server.
// Headings and header keys work in English and in Portuguese, so either language can be used in the same folder.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { isLinksLine, plain, sectionKind } from './words.mjs';

export const BRAIN_DIR = resolve(process.env.BRAIN_DIR?.trim() || join(homedir(), 'Brain'));
const yes = (s) => /^(yes|sim|true)$/.test(plain(s));

/** Lowercase, digits and hyphens. Keeps out separators, leading dots and sync conflict copies. */
export const validName = (n) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(n);

const KEYS = { status: 'status', path: 'path', caminho: 'path', protected: 'protected', protegido: 'protected', hidden: 'hidden', oculto: 'hidden', when: 'when', quando: 'when' };

export function parseNote(text, name) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const note = { name, title: name, status: '', path: '', protected: false, hidden: false, when: '', checklist: [], stopped: '', next: '', links: [] };
  let i = 0;
  if (lines[0]?.trim() === '---') {
    for (i = 1; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^([^:]+):\s*(.*)$/.exec(lines[i]);
      const key = m && KEYS[plain(m[1])];
      if (key) note[key] = key === 'protected' || key === 'hidden' ? yes(m[2]) : m[2].trim();
    }
    i++;
  }
  if (/^~[\\/]/.test(note.path)) note.path = join(homedir(), note.path.slice(2));
  const found = { stopped: [], next: [] };
  let section = '';
  for (; i < lines.length; i++) {
    const l = lines[i];
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) {
      if (h[1].length === 1) note.title = h[2].trim();
      else section = sectionKind(h[2]);
      continue;
    }
    const c = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(l);
    if (c) { note.checklist.push({ text: c[2].trim(), done: c[1] !== ' ' }); continue; }
    if (found[section] && l.trim() && !isLinksLine(l)) found[section].push(l.trim());
  }
  note.stopped = found.stopped.join(' ');
  note.next = found.next.join(' ');
  for (const m of text.matchAll(/\[\[([^\]|]+)\]\]/g)) {
    const to = m[1].trim();
    if (to !== name && !note.links.includes(to)) note.links.push(to);
  }
  return note;
}

/** Every project note. An unreadable note is skipped: one bad file must not take the others down. */
export function readProjects(dir = BRAIN_DIR) {
  let files = [];
  try { files = readdirSync(join(dir, 'projects')); } catch { return []; }
  return files.sort().flatMap((f) => {
    const name = basename(f, '.md');
    if (!f.endsWith('.md') || !validName(name)) return [];
    try {
      const file = join(dir, 'projects', f);
      const text = readFileSync(file, 'utf8');
      return [{ ...parseNote(text, name), text, file, changed: statSync(file).mtimeMs }];
    } catch { return []; }
  });
}

/** General notes: main.md first, then tools/, then the other notes in the root. */
export function readGeneral(dir = BRAIN_DIR) {
  const list = (d, prefix) => {
    try { return readdirSync(d).filter((f) => f.endsWith('.md') && validName(basename(f, '.md'))).sort().map((f) => prefix + basename(f, '.md')); } catch { return []; }
  };
  const root = list(dir, '').filter((n) => n !== 'main' && n !== 'readme');
  return ['main', ...list(join(dir, 'tools'), 'tools/'), ...root].flatMap((name) => {
    const file = join(dir, `${name}.md`);
    try {
      const text = readFileSync(file, 'utf8');
      const { title, when } = parseNote(text, name.split('/').pop());
      return [{ name, title, when, file, text }];
    } catch { return []; }
  });
}

const ANY_CASE = process.platform === 'win32' || process.platform === 'darwin';
export const normal = (p) => (ANY_CASE ? resolve(p).toLowerCase() : resolve(p));
export const inside = (p, base) => { const a = normal(p); const b = normal(base); return a === b || a.startsWith(b.endsWith(sep) ? b : b + sep); };

/** The project a path belongs to: the most specific one wins. */
export function projectOf(path, projects) {
  let best;
  for (const p of projects) if (p.path && inside(path, p.path) && (!best || p.path.length > best.path.length)) best = p;
  return best;
}

/** Adds or removes "hidden: yes" in the header and leaves the rest of the note alone. */
export function setHidden(text, hidden) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const lines = text.slice(bom.length).split(/\r?\n/);
  const end = lines[0].trim() === '---' ? lines.findIndex((l, i) => i > 0 && l.trim() === '---') : -1;
  if (end < 0) return hidden ? bom + ['---', 'hidden: yes', '---', ...lines].join(nl) : text;
  const head = lines.slice(1, end).filter((l) => !/^\s*(hidden|oculto)\s*:/i.test(l));
  if (hidden) head.push('hidden: yes');
  return bom + [lines[0], ...head, ...lines.slice(end)].join(nl);
}

/** Ticks or unticks one item, found by its text, touching only that line. null = the item is gone or appears twice. */
export function setItem(text, item, done) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const hits = lines.flatMap((l, i) => (/^\s*[-*]\s+\[[ xX]\]\s+(.*)$/.exec(l)?.[1].trim() === item ? [i] : []));
  if (hits.length !== 1) return null;
  lines[hits[0]] = lines[hits[0]].replace(/\[[ xX]\]/, done ? '[x]' : '[ ]');
  return lines.join(nl);
}

/** Runs Git in the notes folder. Refuses when the folder is not its own repository: a parent one must never be committed. */
export async function git(args, dir = BRAIN_DIR) {
  if (!existsSync(join(dir, '.git'))) throw new Error(`${dir} is not a Git repository. Run "npm run brain:init".`);
  const run = (a) => new Promise((ok, fail) => {
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
    execFile('git', ['-C', dir, ...a], { windowsHide: true, timeout: 60_000, env }, (e, out, err) => (e ? fail(new Error(String(err || e.message).trim().split('\n')[0])) : ok(out.trim())));
  });
  // A machine with no Git identity can still keep history.
  const anonymous = args[0] === 'commit' && !(await run(['config', 'user.email']).catch(() => ''));
  return run([...(anonymous ? ['-c', 'user.name=brain-office', '-c', 'user.email=brain-office@localhost'] : []), ...args]);
}
