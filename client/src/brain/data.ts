// Types of what the server sends, and the rules with no screen in them: who works on what, order, search and machine load.
import { getLocale } from '../../../shared/i18n';

/** The panel speaks English and Portuguese. Whoever uses Habblaud in another language gets English here. */
export const PT = getLocale() === 'pt-BR';
export const t = (en: string, pt: string): string => (PT ? pt : en);

export interface Item { text: string; done: boolean }
export interface Project {
  name: string; title: string; status: string; path: string; protected: boolean; hidden: boolean; hasFolder: boolean;
  checklist: Item[]; stopped: string; next: string; links: string[];
  text: string; version: string; changed: number; pinned: boolean; icon: string; color: string;
}
export interface General { name: string; title: string; when: string; text: string; version: string }
export interface State { dir: string; home: string; exists: boolean; conflicts: string[]; general: General[]; projects: Project[] }
/** freeMb: null where the system does not say it reliably. */
export interface Load { cpu: number; freeMb: number | null }

export interface Agent { id: string; name: string; status: string; roomId: string; provider?: string; recent: { kind: string; detail?: string; text: string; at: number }[] }
export interface Room { id: string; path: string }

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** One spelling for paths of any system. Only Windows paths ignore case. */
const norm = (p: string) => { const s = p.replace(/\\/g, '/').replace(/\/+$/, ''); return /^[a-z]:/i.test(s) ? s.toLowerCase() : s; };
const inside = (p: string, base: string) => p === base || p.startsWith(`${base}/`);
/** An edit older than this no longer proves what the agent is working on. */
const EDIT_COUNTS_MS = 10 * 60_000;

type Places = Pick<State, 'dir' | 'home' | 'projects'>;
function ownerOf(path: string, s: Places): Project | undefined {
  const c = norm(path);
  const notes = `${norm(s.dir)}/projects/`;
  if (c.startsWith(notes) && c.endsWith('.md')) return s.projects.find((p) => p.name === c.slice(notes.length, -3));
  let best: Project | undefined;
  for (const p of s.projects) if (p.path && inside(c, norm(p.path)) && (!best || p.path.length > best.path.length)) best = p;
  return best;
}

/** The project an agent works on, only with proof: a recent edit or the folder of its session. No proof, no project. */
export function projectOfAgent(a: Agent, rooms: readonly Room[], s: Places, now: number): Project | undefined {
  for (let i = a.recent.length - 1; i >= 0; i--) {
    const x = a.recent[i];
    if (now - x.at > EDIT_COUNTS_MS) break;
    if (x.kind !== 'edit' && x.kind !== 'write') continue;
    const m = /(?:[a-z]:|~)?[\\/][^"<>|*?\n]+/i.exec(x.detail ?? '');
    const p = m && ownerOf(m[0].trim().replace(/^~/, () => s.home), s);
    if (p) return p;
  }
  const room = rooms.find((r) => r.id === a.roomId);
  return room && ownerOf(room.path.replace(/^~/, () => s.home), s);
}

/** The line of the note where the search hits, or null. The title and the name count too. */
export function search(q: string, title: string, text: string): string | null {
  const terms = plain(q).split(/\s+/).filter(Boolean);
  const hits = (s: string) => { const x = plain(s); return terms.every((y) => x.includes(y)); };
  const line = text.split(/\r?\n/).find((l) => !/^(---|(path|caminho|protected|protegido|hidden|oculto|when|quando):|\|?-+\|)/.test(l) && hits(l));
  if (line !== undefined) return line.replace(/^[\s#>|*-]+(\[[ xX]\]\s*)?/, '').trim();
  return hits(`${title} ${text}`) ? '' : null;
}

export type Situation = { kind: 'turn' } | { kind: 'work'; who: string[] } | { kind: 'done' } | null;
/** A note can ask for the user even with no agent open: "status: waiting for you". */
const ASKS = /^(waiting (for|on) (you|review|approval|your)|aguardando (voce|conferencia|aprovacao|resposta sua|decisao))/;
const PROVIDERS: Record<string, string> = { codex: 'Codex', grok: 'Grok', opencode: 'OpenCode' };
export function situationOf(p: Project, mine: readonly Agent[]): Situation {
  if (mine.some((a) => a.status === 'waiting')) return { kind: 'turn' };
  if (mine.length) return { kind: 'work', who: [...new Set(mine.map((a) => PROVIDERS[a.provider ?? ''] ?? 'Claude'))].sort() };
  if (p.checklist.length > 0 && p.checklist.every((c) => c.done)) return { kind: 'done' };
  return ASKS.test(plain(p.status)) ? { kind: 'turn' } : null;
}
/** Pinned, then where something is happening, then the rest; finished ones last. By name inside each group. */
export function sortProjects<T extends { p: Project; s: Situation }>(xs: readonly T[]): T[] {
  const weight = ({ p, s }: T) => (p.pinned ? 0 : s?.kind === 'turn' || s?.kind === 'work' ? 1 : s?.kind === 'done' ? 3 : 2);
  return [...xs].sort((a, b) => weight(a) - weight(b) || a.p.title.localeCompare(b.p.title));
}

/** Turns light mode on when the machine is busy, and off only after it has been calm for a while. */
export class LoadWatch {
  light = false;
  private since = 0;
  private readonly min = 1500;
  private readonly calm = 2200;
  measure(c: Load, now: number): boolean {
    const free = c.freeMb ?? Infinity;
    const bad = free < this.min || c.cpu > 85;
    const good = free > this.calm && c.cpu < 70;
    if (!this.light) {
      if (!bad) this.since = 0;
      else if (free < this.min) { this.light = true; this.since = now; }
      else if (!this.since) this.since = now;
      else if (now - this.since >= 14_000) { this.light = true; this.since = now; }
    } else if (!good) this.since = now;
    else if (now - this.since >= 30_000) { this.light = false; this.since = 0; }
    return this.light;
  }
}
