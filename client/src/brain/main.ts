// The screen: Habblaud's office in a frame and the panel of note tiles.
// The panel only touches the page when data changes. Closed, it drops the connection and its elements.
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import './brain.css';
import { type Agent, type Load, LoadWatch, projectOfAgent, PT, type Project, type Room, situationOf, sortProjects, type State, t } from './data';
import { HEIGHT, WIDTH } from './icons';
import { connectNote, openNote, refreshNote } from './note';
import { el } from './text';
import { generalTiles, projectTiles } from './tiles';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screen = $('screen'); const list = $('tiles'); const notice = $('notice'); const field = $<HTMLInputElement>('search');
const frame = document.querySelector('iframe')!;

interface Office {
  store: { snapshot: { agents: Agent[]; rooms: Room[] } | null; on(e: 'snapshot', cb: () => void): void };
  world: { setFrameCap?(n: number): void };
}
const office = () => (frame.contentWindow as unknown as { habblaud?: Office } | null)?.habblaud;

document.documentElement.lang = PT ? 'pt-BR' : 'en';
$('b-main').textContent = t('Main', 'Principal');
$('b-projects').textContent = t('Projects', 'Projetos');
$('search-label').textContent = t('Search the notes', 'Buscar nas notas');
field.placeholder = t('Search', 'Buscar');
frame.title = t('Office of the agents', 'Escritório dos agentes');

// ---- Last choice
interface Choice { tab: 'main' | 'projects'; mode: 'split' | 'wide' | 'closed' }
const choice: Choice = { tab: 'projects', mode: 'split' };
try {
  const c = JSON.parse(localStorage.getItem('brain:panel') ?? '{}') as Partial<Choice>;
  if (c.tab === 'main') choice.tab = c.tab;
  if (c.mode === 'wide' || c.mode === 'closed') choice.mode = c.mode;
} catch { /* keeps the default */ }
const remember = () => { try { localStorage.setItem('brain:panel', JSON.stringify(choice)); } catch { /* no storage */ } };

let state: State | null = null;
let code = '';
let source: EventSource | null = null;
let online = false;
const watch = new LoadWatch();
let active: { agent: Agent; name: string }[] = [];
let showHidden = false;

async function ask(action: string, body: Record<string, unknown>): Promise<unknown> {
  const r = await fetch(`/api/brain/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Brain': code }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw Object.assign(new Error(typeof j.error === 'string' ? j.error : t('It did not work. Try again.', 'Não funcionou. Tente de novo.')), { status: r.status });
  return j;
}
const situation = (p: Project) => situationOf(p, active.filter((a) => a.name === p.name).map((a) => a.agent));
connectNote({ ask, state: () => state, situation });

// ---- Tiles
function draw(): void {
  if (!state || choice.mode === 'closed') return;
  const q = field.value.trim(); const focus = (document.activeElement as HTMLElement | null)?.dataset?.id;
  const xs = choice.tab === 'projects'
    ? projectTiles(sortProjects(state.projects.filter((p) => !p.hidden).map((p) => ({ p, s: situation(p) }))), q, (name) => openNote({ type: 'project', name }))
    : generalTiles(state, q, (name) => openNote({ type: 'general', name }));
  const nothing = q ? t(`Nothing with “${q}” in this tab. Try a single word or the other tab.`, `Nada com “${q}” nesta aba. Tente uma palavra só ou a outra aba.`)
    : t('No notes here yet. Ask Claude Code or Codex to create one: "save progress".', 'Nenhuma nota aqui ainda. Peça ao Claude Code ou ao Codex: "salvar progresso".');
  list.replaceChildren(...(xs.length ? xs : [el('p', { className: 'nothing', textContent: nothing })]));
  spreadColors(xs);
  if (choice.tab === 'projects' && !q) list.append(...hiddenOnes(state.projects.filter((p) => p.hidden)));
  if (focus) list.querySelector<HTMLElement>(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  tell();
}
/** A quiet button at the end of the Projects tab that opens the hidden ones right there. */
function hiddenOnes(ps: readonly Project[]): HTMLElement[] {
  if (!ps.length) { showHidden = false; return []; }
  const b = el('button', { type: 'button', className: 'hidden-toggle', textContent: t(`Hidden (${ps.length})`, `Ocultos (${ps.length})`), onclick: () => { showHidden = !showHidden; draw(); if (showHidden) list.scrollTop = list.scrollHeight; } });
  b.dataset.id = 'hidden'; b.setAttribute('aria-expanded', String(showHidden));
  if (!showHidden) return [b];
  return [b, el('ul', { className: 'hidden-list' }, ...ps.map((p) => {
    const again = t('Show again', 'Mostrar de novo');
    const back = el('button', { type: 'button', className: 'button', textContent: again });
    back.dataset.id = `show:${p.name}`; back.setAttribute('aria-label', `${again}: ${p.title}`);
    back.onclick = () => { back.disabled = true; ask('hide', { name: p.name, hidden: false }).catch((e: Error) => { back.disabled = false; notice.textContent = e.message; notice.hidden = false; }); };
    return el('li', {}, el('button', { type: 'button', className: 'link', textContent: p.title, onclick: () => openNote({ type: 'project', name: p.name }) }), back);
  }))];
}
/** With more projects than colors, two alike can end up side by side: the second one changes. */
function spreadColors(xs: readonly HTMLElement[]): void {
  const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
  const all = [...new Set(xs.map((x) => x.dataset.color!))];
  xs.forEach((x, i) => {
    const near = [i % columns ? i - 1 : -1, i - columns, i % columns ? i - columns - 1 : -1, (i + 1) % columns ? i - columns + 1 : -1].filter((k) => k >= 0).map((k) => xs[k].dataset.color);
    if (near.includes(x.dataset.color)) x.dataset.color = all.find((c) => !near.includes(c)) ?? x.dataset.color;
  });
}
/** Icons always at a whole multiple of the screen pixel, so they never blur. */
function measureIcon(): void {
  const wanted = matchMedia('(orientation: portrait)').matches ? 42 : 56; const d = devicePixelRatio || 1;
  const k = Math.max(1, Math.round((wanted * d) / WIDTH));
  document.documentElement.style.setProperty('--icon-w', `${(k * WIDTH) / d}px`);
  document.documentElement.style.setProperty('--icon-h', `${(k * HEIGHT) / d}px`);
}
function tell(): void {
  const text = !online ? t('No connection to the server. Trying again.', 'Sem conexão com o servidor. Tentando de novo.')
    : state && !state.exists ? t(`The folder ${state.dir} was not found. Run "npm run brain:init".`, `A pasta ${state.dir} não foi encontrada. Rode "npm run brain:init".`)
    : state?.conflicts.length ? t(`Two versions of the same note: ${state.conflicts[0]}. Merge them and delete the copy.`, `Duas versões da mesma nota: ${state.conflicts[0]}. Junte as duas e apague a cópia.`) : '';
  notice.textContent = text; notice.hidden = !text;
}

function connect(): void {
  if (source) return;
  const es = source = new EventSource('/api/brain/live');
  es.addEventListener('code', (e) => { code = JSON.parse(e.data) as string; });
  es.addEventListener('state', (e) => { state = JSON.parse(e.data) as State; online = true; match(); draw(); refreshNote(); });
  es.addEventListener('load', (e) => load(JSON.parse(e.data) as Load));
  es.onerror = () => { online = false; tell(); };
}

// ---- Busy machine: the panel drops shadows and transitions; the office keeps going with fewer frames.
function load(c: Load): void { const before = watch.light; watch.measure(c, Date.now()); if (before !== watch.light) applyPace(); }
function applyPace(): void {
  document.body.classList.toggle('light', watch.light);
  office()?.world.setFrameCap?.(choice.mode === 'wide' ? 1 : watch.light ? 15 : 30);
}

// ---- Office
const THEME = `
.ui-root{--ui-bg:rgba(27,6,13,.9);--ui-bg-solid:rgba(27,6,13,.98);--ui-line:rgba(212,175,55,.18);--ui-line-strong:rgba(212,175,55,.34);--ui-text:#f6e9e6;--ui-muted:#c9a8a1;--ui-faint:#b3928c;--ui-accent:#ffd166;--ui-accent-soft:rgba(255,209,102,.14)}
html,body{background:#120409!important}`;
/** Links each active agent to its project. Returns true if anything changed. */
function match(): boolean {
  const snap = office()?.store.snapshot; const s = state;
  const fresh = !snap || !s ? [] : snap.agents.filter((a) => ['working', 'waiting', 'shell'].includes(a.status))
    .flatMap((agent) => { const p = projectOfAgent(agent, snap.rooms, s, Date.now()); return p ? [{ agent, name: p.name }] : []; });
  const key = (l: typeof active) => l.map((x) => `${x.agent.id}|${x.agent.status}|${x.name}`).join();
  const changed = key(fresh) !== key(active);
  active = fresh;
  return changed;
}
function checkAgents(): void { if (choice.mode !== 'closed' && match()) { draw(); refreshNote(); } }
function connectOffice(): void {
  const o = office();
  if (!o) return void setTimeout(connectOffice, 200);
  const d = frame.contentDocument!;
  if (!d.getElementById('brain-theme')) d.head.append(Object.assign(d.createElement('style'), { id: 'brain-theme', textContent: THEME }));
  applyPace();
  o.store.on('snapshot', checkAgents);
  checkAgents();
}
frame.addEventListener('load', connectOffice);
if (frame.contentDocument?.readyState === 'complete') connectOffice();
// A recent edit stops counting with time, even with nothing new in the office.
setInterval(checkAgents, 30_000);

// ---- Controls
function show(): void {
  const { tab, mode } = choice;
  screen.className = mode;
  $('b-hide').textContent = mode === 'closed' ? t('Show panel', 'Mostrar painel') : t('Hide panel', 'Esconder painel');
  $('b-widen').textContent = mode === 'wide' ? t('Shrink', 'Reduzir') : t('Expand', 'Ampliar');
  $('b-main').setAttribute('aria-pressed', String(tab === 'main'));
  $('b-projects').setAttribute('aria-pressed', String(tab === 'projects'));
  applyPace();
  if (mode === 'closed') {
    source?.close(); source = null; state = null; active = []; field.value = '';
    list.replaceChildren(); notice.hidden = true;
    if (watch.light) { watch.light = false; applyPace(); }
  } else { connect(); draw(); }
}
function choose(n: Partial<Choice>): void { Object.assign(choice, n); remember(); show(); }
$('b-hide').onclick = () => choose({ mode: choice.mode === 'closed' ? 'split' : 'closed' });
$('b-widen').onclick = () => choose({ mode: choice.mode === 'wide' ? 'split' : 'wide' });
$('b-main').onclick = () => { choose({ tab: 'main' }); list.scrollTop = 0; };
$('b-projects').onclick = () => { choose({ tab: 'projects' }); list.scrollTop = 0; };
field.oninput = draw;
let wait = 0;
addEventListener('resize', () => { clearTimeout(wait); wait = window.setTimeout(() => { measureIcon(); draw(); }, 150); });
measureIcon();
show();
