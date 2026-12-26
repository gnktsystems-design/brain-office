// The tiles of both tabs.
import { subject } from '../../../brain/lib/look.mjs';
import { type General, type Project, search, type Situation, type State, t } from './data';
import { icon } from './icons';
import { clean, el } from './text';

export interface Label { title: string; icon: string; color: string; when: string }
/** A general note says when it is read in its own header ("when: ..."). main.md is always read. */
export function labelOf(g: General): Label {
  const area = g.name.split('/').pop()!;
  const title = g.title === area ? area.charAt(0).toUpperCase() + area.slice(1).replace(/-/g, ' ') : g.title;
  if (g.name === 'main') return { title, icon: 'crown', color: 'wine', when: g.when || t('Read by the AI in every conversation', 'A IA lê em toda conversa') };
  const known: Record<string, [string, string]> = { computer: ['monitor', 'blue'], recipes: ['chef', 'brick'], server: ['server', 'navy'], development: ['terminal', 'slate'], video: ['clapper', 'purple'] };
  const s = subject(area);
  const [ico, color] = known[area] ?? (s ? [s[1], s[2]] : ['book', 'coffee']);
  return { title, icon: ico, color, when: g.when || t('Read by the AI when it is needed', 'A IA lê quando precisa') };
}

export function tagsOf(s: Situation): HTMLElement[] {
  if (!s) return [];
  if (s.kind === 'turn') return [el('span', { className: 'tag turn', textContent: t('Your turn', 'Sua vez') })];
  if (s.kind === 'done') return [el('span', { className: 'tag done', textContent: t('Done', 'Pronto') })];
  return s.who.map((q) => el('span', { className: 'tag', textContent: q }));
}
export function progressOf(p: Project): HTMLElement | false {
  const total = p.checklist.length; const done = p.checklist.filter((c) => c.done).length;
  if (!total) return false;
  const bar = el('i'); bar.style.width = `${(100 * done) / total}%`;
  return el('span', { className: 'progress' }, el('span', { className: 'rail' }, bar), el('b', { textContent: t(`${done} of ${total}`, `${done} de ${total}`) }));
}
function tile(id: string, color: string, ico: string, title: string, tags: HTMLElement[], body: (HTMLElement | false)[], open: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', className: 'tile', onclick: open },
    el('span', { className: 'band' }, icon(ico), el('span', { className: 'tags' }, ...tags)), el('b', { className: 'name', textContent: title }), ...body);
  b.dataset.id = id; b.dataset.color = color;
  return b;
}

export function projectTiles(xs: readonly { p: Project; s: Situation }[], q: string, open: (name: string) => void): HTMLElement[] {
  return xs.flatMap(({ p, s }) => {
    const hit = q ? search(q, p.title, p.text) : '';
    if (hit === null) return [];
    const tags = tagsOf(s);
    if (p.pinned) tags.push(el('span', { className: 'tag pinned', textContent: t('Pinned', 'Fixo') }));
    const step = clean(hit || p.next) || t('No next step in the note', 'Sem próximo passo na nota');
    const b = tile(p.name, p.color, p.icon, p.title, tags, [progressOf(p), el('span', { className: 'step', textContent: step })], () => open(p.name));
    if (s?.kind === 'turn') b.classList.add('turn'); else if (s?.kind === 'work') b.classList.add('live');
    return [b];
  });
}
export function generalTiles(state: State, q: string, open: (name: string) => void): HTMLElement[] {
  return state.general.flatMap((g) => {
    const l = labelOf(g); const hit = q ? search(q, l.title, g.text) : '';
    if (hit === null) return [];
    const tags = g.name.startsWith('tools/') ? [el('span', { className: 'tag pinned', textContent: t('Tools', 'Ferramentas') })] : [];
    return [tile(g.name, l.color, l.icon, l.title, tags, [el('span', { className: 'step', textContent: hit ? clean(hit) : l.when })], () => open(g.name))];
  });
}
