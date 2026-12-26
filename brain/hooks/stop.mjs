// Stop hook (Claude Code and Codex): if files of a project changed during this answer and its note did not, tells the agent
// once. `stop_hook_active` prevents a loop. Any error means silence: it never gets in the way of a session.
import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { BRAIN_DIR, inside, projectOf, readProjects } from '../lib/notes.mjs';

const TAIL = 2 * 1024 * 1024;
function tail(file) {
  const h = openSync(file, 'r');
  try {
    const size = fstatSync(h).size;
    const n = Math.min(size, TAIL);
    const b = Buffer.alloc(n);
    readSync(h, b, 0, n, size - n);
    const t = b.toString('utf8');
    return (n < size ? t.slice(t.indexOf('\n') + 1) : t).split('\n');
  } finally { closeSync(h); }
}

const SOURCE = /\.(m?[jt]sx?|cjs|py|lua|luau|html?|css|s[ac]ss|json|md|mdx|toml|ya?ml|ps1|sh|bat|cmd|sql|txt|csv|xlsx|docx|vue|svelte|astro|go|rs|java|kt|swift|cs|cpp|c|h|php|rb|ex|exs)$/i;
const SKIP = /^(node_modules|dist|build|out|target|venv.*|__pycache__|logs?|cache|coverage|\..*)$/i;
/** When the first working file changed since `start`. A bounded search: in doubt, nothing. */
function changedSince(dir, start) {
  const end = Date.now() + 1200; const queue = [dir]; let n = 0; let found = 0;
  while (queue.length && n < 6000 && Date.now() < end) {
    const d = queue.shift();
    let es; try { es = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of es) {
      n++;
      if (e.isDirectory()) { if (!SKIP.test(e.name)) queue.push(join(d, e.name)); } else if (SOURCE.test(e.name)) {
        try { const m = statSync(join(d, e.name)).mtimeMs; if (m >= start && (!found || m < found)) found = m; } catch { /* gone */ }
      }
    }
  }
  return found;
}

/** What happened since the user's last message: edited files (with the time of the first edit), commands and the start. */
export function editsIn(lines, cwd) {
  let files = new Map(); let commands = ''; let start = 0;
  const reset = (when) => { files = new Map(); commands = ''; start = when; };
  const add = (p, when) => { const a = resolve(cwd, p); if (!files.has(a)) files.set(a, when); };
  for (const l of lines) {
    let j;
    try { j = JSON.parse(l); } catch { continue; }
    if (j.isSidechain) continue;
    const when = Date.parse(j.timestamp) || 0;
    const c = j.message?.content;
    if (j.type === 'user' && !j.isMeta && (typeof c === 'string' || (Array.isArray(c) && c.some((x) => x.type === 'text') && !c.some((x) => x.type === 'tool_result')))) { reset(when); continue; }
    if (j.type === 'assistant' && Array.isArray(c)) {
      for (const x of c) {
        if (x.type !== 'tool_use') continue;
        if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(x.name)) { const p = x.input?.file_path ?? x.input?.notebook_path; if (p) add(p, when); } else if (/^(Bash|PowerShell)$/.test(x.name)) commands += `\n${x.input?.command ?? ''}`;
      }
      continue;
    }
    // Codex: an edit comes as patch text inside the tool call.
    const p = j.payload;
    if (p?.type === 'message' && p.role === 'user') { reset(when); continue; }
    if (p?.type === 'custom_tool_call' || p?.type === 'function_call') {
      const t = String(p.input ?? p.arguments ?? '').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
      commands += `\n${t}`;
      for (const m of t.matchAll(/^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm)) add(m[1].trim(), when);
    }
  }
  return { files, commands, start };
}

export function check(input, dir = BRAIN_DIR) {
  if (input.stop_hook_active || !input.transcript_path) return null;
  const cwd = input.cwd || process.cwd();
  const { files, commands, start } = editsIn(tail(input.transcript_path), cwd);
  if (!files.size && !commands) return null;
  const projects = readProjects(dir);
  const late = new Set();
  for (const [file, when] of files) {
    if (inside(file, dir)) continue;
    const p = projectOf(file, projects);
    if (p && statSync(p.file).mtimeMs < when) late.add(p.file);
  }
  // An edit made in the terminal does not say which file changed: check the projects named in the commands, or the session's folder.
  if (commands && start) {
    const home = homedir().replace(/\\/g, '/').toLowerCase();
    const text = commands.toLowerCase().replace(/\\+/g, '/').replace(/(^|[\s"'=(])(?:~|\$home)(?=\/)/g, `$1${home}`).replace(/(^|[\s"'=(])\/([a-z])\//g, '$1$2:/');
    const raw = commands.toLowerCase();
    for (const p of projects) {
      if (!p.path || late.has(p.file) || inside(p.path, dir)) continue;
      const c = p.path.replace(/\\/g, '/').toLowerCase();
      const named = [text, raw].some((s) => { const i = s.indexOf(c); return i >= 0 && !/[\w-]/.test(s[i + c.length] ?? ''); });
      if (!inside(cwd, p.path) && !named) continue;
      const m = changedSince(p.path, start);
      if (m && statSync(p.file).mtimeMs < m) late.add(p.file);
    }
  }
  if (!late.size) return null;
  return { decision: 'block', reason: `The project changed but its note did not: ${[...late].join(', ')}. Read the note again, tick what is finished, update where it stopped and the next step, and finish without repeating your answer.` };
}

if (process.argv[1]?.endsWith('stop.mjs')) {
  const i = process.argv.indexOf('--brain');
  try { const r = check(JSON.parse(readFileSync(0, 'utf8')), i > 0 ? process.argv[i + 1] : undefined); if (r) process.stdout.write(JSON.stringify(r)); } catch { /* silence */ }
}
