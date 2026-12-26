// The whole note in a dialog: read, tick, edit and the project's actions.
import { isLinksLine, sectionKind } from '../../../brain/lib/words.mjs';
import { type General, type Project, type Situation, type State, t } from './data';
import { icon } from './icons';
import { blocks, clean, el, sections } from './text';
import { labelOf, progressOf, tagsOf } from './tiles';

export interface Target { type: 'project' | 'general'; name: string }
export interface Hooks { ask(action: string, body: Record<string, unknown>): Promise<unknown>; state(): State | null; situation(p: Project): Situation }

const box = document.getElementById('note') as HTMLDialogElement;
const dialog = document.getElementById('confirm') as HTMLDialogElement;
let current: Target | null = null;
let draft: { version: string; field: HTMLTextAreaElement; original: string } | null = null;
let hooks: Hooks;
export const connectNote = (h: Hooks): void => { hooks = h; };

const button = (text: string, onclick: () => void, extra: Partial<HTMLButtonElement> = {}) => el('button', { type: 'button', className: 'button', textContent: text, onclick, ...extra });
const alertLine = () => { const e = el('p', { className: 'error' }); e.setAttribute('role', 'alert'); return e; };
const dirty = () => !!draft && draft.field.value !== draft.original;
const discard = (then: () => void) => confirmBox(t('Discard what you wrote?', 'Descartar o que você escreveu?'), [el('p', { textContent: t('The note stays as it was.', 'A nota continua como estava.') })], t('Discard', 'Descartar'), async () => then());

function close(): void {
  if (dirty()) return discard(() => { draft = null; box.close(); });
  box.close();
}
box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
box.addEventListener('close', () => { current = null; draft = null; box.replaceChildren(); });
box.addEventListener('click', (e) => { if (e.target === box) close(); });

export function openNote(a: Target): void { draft = null; current = a; draw(true); }
/** Called when something changes on disk or in the office. Whoever is writing is not interrupted. */
export function refreshNote(): void { if (current && !draft) draw(false); }

const ORDER = { stopped: 0, next: 1, goal: 2, decisions: 4 } as const;
const order = (title: string) => { const k = sectionKind(title); return k ? ORDER[k] : title ? 5 : 3; };

function draw(top: boolean): void {
  const s = hooks.state(); if (!s || !current) return;
  const target = current;
  const p = target.type === 'project' ? s.projects.find((x) => x.name === target.name) : undefined;
  const g = target.type === 'general' ? s.general.find((x) => x.name === target.name) : undefined;
  if (!p && !g) return box.close();
  const label = g && labelOf(g);
  const note: Project | General = (p ?? g)!;
  const scroll = top ? 0 : box.querySelector('.sheet')?.scrollTop ?? 0;
  const focus = top ? null : (document.activeElement as HTMLElement | null)?.dataset.focus;
  const error = alertLine();
  const act = (action: string, body: Record<string, unknown>) => { error.textContent = ''; return hooks.ask(action, { name: note.name, ...body }).catch((x: Error) => { error.textContent = x.message; }); };

  const x = button('×', close, { className: 'button close' }); x.setAttribute('aria-label', t('Close', 'Fechar'));
  const sub = p ? `${p.status || t('No status yet', 'Situação a preencher')}${p.protected ? t(', protected', ', protegido') : ''}` : label!.when;
  const header = el('header', { className: 'band' }, icon(p ? p.icon : label!.icon), el('div', {}, el('h2', { id: 'note-title', textContent: p ? p.title : label!.title }), el('p', { textContent: sub })),
    el('span', { className: 'tags' }, ...(p ? tagsOf(hooks.situation(p)) : [])), x);
  box.dataset.color = p ? p.color : label!.color;

  const item = (text: string, done: boolean) => {
    const c = el('input', { type: 'checkbox', checked: done, disabled: !p });
    c.dataset.focus = `item:${text}`;
    c.onchange = () => { void act('check', { item: text, done: c.checked }).then(() => { if (error.textContent) c.checked = done; }); };
    return el('li', { className: done ? 'ticked' : '' }, el('label', {}, c, el('span', { textContent: clean(text) })));
  };
  const sheet = el('div', { className: 'sheet' });
  // Where it stopped and the next step come first; the rest keeps the order of the note.
  const parts = sections(note.text).map((q, i) => ({ ...q, i }));
  if (p) {
    // A subheading moves together with the heading it belongs to.
    let owner = 0; const weight = parts.map((q) => { if (q.level <= 2) owner = order(q.title); return owner; });
    parts.sort((a, b) => weight[a.i] - weight[b.i] || a.i - b.i);
    const bar = progressOf(p); if (bar) sheet.append(bar);
  }
  for (const q of parts) {
    const main = !!p && order(q.title) < 2;
    const body = blocks(q.lines.filter((l) => !p || !isLinksLine(l)), item);
    if (!body.length && !main) continue;
    sheet.append(el('section', { className: main ? 'callout' : '' }, q.title ? el(q.level > 2 ? 'h4' : 'h3', { textContent: q.title }) : null, ...(body.length ? body : [el('p', { className: 'empty', textContent: t('Not filled in yet', 'A preencher') })])));
  }
  if (p) {
    const linked = p.links.map((l) => s.projects.find((o) => o.name === l)).filter((o): o is Project => !!o);
    if (linked.length) sheet.append(el('p', { className: 'linked' }, t('Linked to: ', 'Ligado a: '), ...linked.flatMap((o, i) => [i ? ', ' : '', el('button', { type: 'button', className: 'link', textContent: o.title, onclick: () => openNote({ type: 'project', name: o.name }) })])));
  }
  const footer = el('footer', {}, error, el('div', { className: 'actions' },
    button(t('Edit note', 'Editar nota'), () => edit(target)),
    p && button(t('Open folder', 'Abrir pasta'), () => void act('open', {}), { disabled: !p.hasFolder }),
    p && button(p.pinned ? t('Unpin', 'Soltar do topo') : t('Pin to top', 'Fixar no topo'), () => void act('pin', { pinned: !p.pinned })),
    p && button(p.hidden ? t('Show again', 'Mostrar de novo') : t('Hide', 'Ocultar'), () => void act('hide', { hidden: !p.hidden }).then(() => { if (!p.hidden && !error.textContent) box.close(); })),
    el('span', { className: 'gap' }),
    p && !p.protected && button(t('Forget', 'Esquecer'), () => forget(p), { className: 'button danger' })));
  footer.querySelectorAll('button').forEach((b, i) => { b.dataset.focus = `action:${i}`; });
  x.dataset.focus = 'close';
  box.replaceChildren(header, sheet, footer);
  if (!box.open) box.showModal();
  sheet.scrollTop = scroll;
  const back = focus ? [...box.querySelectorAll<HTMLElement>('[data-focus]')].find((b) => b.dataset.focus === focus) : top ? x : null;
  back?.focus({ preventScroll: true });
}

function edit(target: Target): void {
  const s = hooks.state()!;
  const note = target.type === 'project' ? s.projects.find((x) => x.name === target.name) : s.general.find((x) => x.name === target.name);
  if (!note) return;
  const error = alertLine();
  const original = note.text.replace(/\r\n/g, '\n');
  const field = el('textarea', { value: original, spellcheck: false });
  field.setAttribute('aria-label', t('Note text', 'Texto da nota'));
  draft = { version: note.version, field, original };
  const leave = () => { draft = null; draw(true); };
  const save = button(t('Save', 'Salvar'), () => {
    save.disabled = true; error.textContent = '';
    hooks.ask('save', { name: target.name, general: target.type === 'general', text: field.value, version: draft!.version }).then(leave, (x: Error & { status?: number }) => {
      save.disabled = false; error.textContent = x.message;
      copy.hidden = x.status !== 409;
    });
  }, { className: 'button strong' });
  const copy = button(t('Copy my text and see the new version', 'Copiar meu texto e ver a versão nova'), () => {
    void navigator.clipboard.writeText(field.value).then(leave, () => { error.textContent = t('Copying did not work. Select the text and use Ctrl+C.', 'Não deu para copiar. Selecione o texto e use Ctrl+C.'); });
  }, { hidden: true });
  const cancel = button(t('Cancel', 'Cancelar'), () => { if (dirty()) discard(leave); else leave(); });
  box.querySelector('.sheet')!.replaceWith(el('div', { className: 'sheet editor' }, field));
  box.querySelector('footer')!.replaceChildren(error, el('div', { className: 'actions' }, cancel, copy, el('span', { className: 'gap' }), save));
  field.focus(); field.setSelectionRange(0, 0); field.scrollTop = 0;
}

function confirmBox(title: string, body: Node[], yesText: string, run: () => Promise<unknown>): void {
  const error = alertLine();
  const yes = button(yesText, () => {
    yes.disabled = no.disabled = true; error.textContent = '';
    run().then(() => dialog.close(), (e: Error) => { error.textContent = e.message; yes.disabled = no.disabled = false; });
  }, { className: 'button danger' });
  const no = button(t('Cancel', 'Cancelar'), () => dialog.close());
  dialog.replaceChildren(el('h2', { id: 'confirm-title', textContent: title }), ...body, error, el('div', { className: 'actions' }, no, el('span', { className: 'gap' }), yes));
  if (!dialog.open) dialog.showModal();
  no.focus();
}

function forget(p: Project): void {
  confirmBox(t(`Forget ${p.title}?`, `Esquecer ${p.title}?`), [
    el('p', { textContent: t('The note leaves your brain. The files of the project are not touched.', 'A nota sai do seu cérebro. Os arquivos do projeto não são tocados.') }),
    el('p', { textContent: t('A copy stays in the Git history of the notes folder.', 'Uma cópia fica no histórico do Git da pasta de notas.') }),
  ], t('Forget', 'Esquecer'), () => hooks.ask('forget', { name: p.name, version: p.version }).then(() => box.close()));
}
