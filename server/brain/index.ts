// Brain routes (/api/brain/*): reads the notes, tells the page when they change and runs the actions it asks for.
// Habblaud's guard (Host, Origin, JSON) runs first. Here: this machine only, plus a per-run code on every action.
import { spawn } from 'node:child_process';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, unlinkSync, watch, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cpus, freemem, homedir } from 'node:os';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { dress, type Look } from '../../brain/lib/look.mjs';
import { BRAIN_DIR, type General, git, type Project, readGeneral, readProjects, setHidden, setItem, validName } from '../../brain/lib/notes.mjs';
import { findSecrets } from '../../brain/lib/secrets.mjs';
import { getLocale } from '../../shared/i18n';
import { HttpError, readJson, sendJson } from '../http/app';
import { isLoopbackHost } from '../http/guard';

const ACTIONS = ['open', 'save', 'check', 'pin', 'hide', 'forget'];
/** Identifies the text the page showed: if it changed on disk, nothing is written. */
const versionOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 24);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const t = (en: string, pt: string) => (getLocale() === 'pt-BR' ? pt : en);
const loadJson = <T>(f: string, fallback: T): T => { try { return JSON.parse(readFileSync(f, 'utf8')) as T; } catch { return fallback; } };

export function createBrain(opts: { dataDir: string; log: { warn(m: string): void } }) {
  const stateDir = join(opts.dataDir, 'brain');
  mkdirSync(stateDir, { recursive: true });
  const code = randomBytes(24).toString('hex');
  const clients = new Set<ServerResponse>();
  /** Swaps the file in one go: nobody ever reads half of it. A linked note keeps its link. */
  function writeWhole(file: string, text: string): void {
    const real = existsSync(file) ? realpathSync(file) : file;
    const tmp = join(dirname(real), `.${basename(real)}.${process.pid}.tmp`);
    try { writeFileSync(tmp, text); renameSync(tmp, real); } finally { rmSync(tmp, { force: true }); }
  }
  const saveJson = (f: string, v: unknown) => writeWhole(join(stateDir, f), JSON.stringify(v));

  let projects: Project[] = [];
  let general: General[] = [];
  const looks = loadJson<Record<string, Look>>(join(stateDir, 'looks.json'), {});
  let pinned = loadJson<string[]>(join(stateDir, 'pinned.json'), []);
  let last = '';

  function reload(): void {
    projects = readProjects(); general = readGeneral();
    if (dress(projects, looks)) saveJson('looks.json', looks);
  }
  function snapshot() {
    let conflicts: string[] = [];
    try { conflicts = readdirSync(join(BRAIN_DIR, 'projects')).filter((f) => /\.sync-conflict-|conflicted copy/i.test(f)); } catch { /* no folder yet */ }
    return {
      dir: BRAIN_DIR, home: homedir(), exists: existsSync(BRAIN_DIR), conflicts,
      general: general.map(({ name, title, when, text }) => ({ name, title, when, text, version: versionOf(text) })),
      projects: projects.map(({ file: _file, ...p }) => ({ ...p, hasFolder: !!p.path && existsSync(p.path), version: versionOf(p.text), pinned: pinned.includes(p.name), ...looks[p.name] })),
    };
  }
  const send = (res: ServerResponse, ev: string, data: string) => void res.write(`event: ${ev}\ndata: ${data}\n\n`);
  function publish(): void {
    const s = JSON.stringify(snapshot());
    if (s === last) return;
    last = s;
    for (const c of clients) send(c, 'state', s);
  }

  // ---- Watcher: reads again only when a note changes.
  let wait: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => { clearTimeout(wait); wait = setTimeout(() => { try { reload(); publish(); } catch (e) { opts.log.warn(`Brain: ${errMsg(e)}`); } }, 250); wait.unref?.(); };
  function watchNotes(): void {
    const again = () => setTimeout(() => { watchNotes(); schedule(); }, 5000).unref?.();
    try {
      const w = watch(BRAIN_DIR, { recursive: true }, (_e, f) => { const n = String(f ?? ''); if (n.endsWith('.md') && !n.startsWith('.git')) schedule(); });
      w.on('error', () => { w.close(); again(); });
      w.unref?.();
    } catch { again(); }
  }
  reload();
  watchNotes();

  // ---- Machine load, read inside Node and only while the page is open.
  let before = cpus();
  const load = setInterval(() => {
    const now = cpus();
    let idle = 0; let total = 0;
    now.forEach((x, i) => {
      const a = before[i]?.times;
      if (!a) return;
      const sum = (k: typeof a) => k.user + k.nice + k.sys + k.idle + k.irq;
      idle += x.times.idle - a.idle; total += sum(x.times) - sum(a);
    });
    before = now;
    if (!clients.size) return;
    // On macOS and Linux "free" leaves out the cache the system can give back, so only Windows reports memory.
    const s = JSON.stringify({ cpu: total ? Math.round(100 * (1 - idle / total)) : 0, freeMb: process.platform === 'win32' ? Math.round(freemem() / 1048576) : null });
    for (const c of clients) send(c, 'load', s);
  }, 5000);
  load.unref?.();

  // ---- Actions
  const find = (name: unknown): Project => {
    const p = typeof name === 'string' && validName(name) ? readProjects().find((x) => x.name === name) : undefined;
    if (!p) throw new HttpError(404, t('Project not found.', 'Projeto não encontrado.'));
    return p;
  };
  const str = (v: unknown): string => { if (typeof v !== 'string') throw new HttpError(400, t('Incomplete request.', 'Pedido incompleto.')); return v; };
  const replace = (file: string, text: string) => { writeWhole(file, text); reload(); publish(); };

  function openFolder(p: Project): void {
    // Local folders only: a tampered path in a note must not run a program or reach the network.
    if (!isAbsolute(p.path) || /^[\\/]{2}/.test(p.path) || !statSync(p.path, { throwIfNoEntry: false })?.isDirectory()) throw new HttpError(409, t('This folder does not exist anymore.', 'Esta pasta não existe mais.'));
    // On macOS an app is a folder too: -R shows it in the Finder instead of running it.
    const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [p.path]] : process.platform === 'darwin' ? ['open', ['-R', p.path]] : ['xdg-open', [p.path]];
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  }

  async function act(action: string, b: Record<string, unknown>): Promise<unknown> {
    if (action === 'save') {
      const target = b.general === true ? readGeneral().find((g) => g.name === b.name) : find(b.name);
      if (!target) throw new HttpError(404, t('Note not found.', 'Nota não encontrada.'));
      const next = str(b.text).replace(/\r?\n/g, target.text.includes('\r\n') ? '\r\n' : '\n');
      if (!next.trim()) throw new HttpError(400, t('The note would be empty. To remove it, use Forget.', 'A nota ficaria vazia. Para removê-la, use Esquecer.'));
      const s = findSecrets(next);
      if (s.length > findSecrets(target.text).length) {
        const { kind, line } = s.at(-1)!;
        throw new HttpError(400, t(`Line ${line} looks like it has ${kind}. Notes never keep secrets or personal data.`, `A linha ${line} parece ter um segredo ou dado pessoal. As notas não guardam isso.`));
      }
      if (b.version !== versionOf(target.text)) throw new HttpError(409, t('An agent changed this note while you were editing. Nothing was saved.', 'Um agente mudou esta nota enquanto você editava. Nada foi gravado.'));
      replace(target.file, next);
      return { ok: true };
    }
    const p = find(b.name);
    if (action === 'check') {
      const next = setItem(p.text, str(b.item), b.done === true);
      if (next === null) throw new HttpError(409, t('This item changed in the note. Check the current version.', 'Este item mudou na nota. Confira a versão atual.'));
      replace(p.file, next);
    } else if (action === 'hide') {
      const next = setHidden(p.text, b.hidden === true);
      if (next !== p.text) replace(p.file, next);
    } else if (action === 'pin') {
      pinned = [...pinned.filter((n) => n !== p.name), ...(b.pinned === true ? [p.name] : [])];
      saveJson('pinned.json', pinned); publish();
    } else if (action === 'open') openFolder(p);
    else {
      // Forget: only the note goes, and only after Git has it. The project's files are never touched.
      if (p.protected) throw new HttpError(409, t('This project is protected.', 'Projeto protegido.'));
      if (b.version !== versionOf(p.text)) throw new HttpError(409, t('The note changed while you were confirming. Check it and try again.', 'A nota mudou enquanto você confirmava. Confira e tente de novo.'));
      const rel = `projects/${p.name}.md`;
      try {
        await git(['add', '--', rel]);
        if (await git(['status', '--porcelain', '--', rel])) await git(['commit', '-q', '-m', `Before forgetting ${p.name}`, '--', rel]);
        await git(['cat-file', '-e', `HEAD:${rel}`]);
      } catch (e) { throw new HttpError(409, t(`Nothing was removed, because Git could not keep a copy: ${errMsg(e)}`, `Nada foi removido, porque o Git não guardou uma cópia: ${errMsg(e)}`)); }
      unlinkSync(p.file);
      delete looks[p.name]; saveJson('looks.json', looks);
      pinned = pinned.filter((n) => n !== p.name); saveJson('pinned.json', pinned);
      await git(['commit', '-q', '-m', `Forget ${p.name}`, '--', rel]);
      reload(); publish();
    }
    return { ok: true };
  }

  /** true = it was a Brain route and it has been (or will be) answered. */
  function handle(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
    if (!url.pathname.startsWith('/api/brain/')) return false;
    const route = url.pathname.slice('/api/brain/'.length);
    if (!isLoopbackHost(req.headers.host)) { sendJson(res, 403, { error: t('Only on this computer.', 'Só neste computador.') }); return true; }
    if (req.method === 'GET' && route === 'live') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      send(res, 'code', JSON.stringify(code));
      send(res, 'state', JSON.stringify(snapshot()));
      clients.add(res);
      res.on('close', () => clients.delete(res));
      return true;
    }
    if (req.method !== 'POST' || !ACTIONS.includes(route)) { sendJson(res, 404, { error: 'Not found.' }); return true; }
    const given = Buffer.from(String(req.headers['x-brain'] ?? ''));
    if (given.length !== code.length || !timingSafeEqual(given, Buffer.from(code))) { sendJson(res, 403, { error: t('Invalid code. Reload the page.', 'Código inválido. Recarregue a página.') }); return true; }
    void readJson(req).then((b) => act(route, (b ?? {}) as Record<string, unknown>)).then((r) => sendJson(res, 200, r), (e: unknown) => {
      sendJson(res, e instanceof HttpError ? e.status : 500, { error: errMsg(e) });
    });
    return true;
  }
  return { handle };
}
