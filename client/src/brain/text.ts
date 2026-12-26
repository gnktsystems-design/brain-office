// Markdown of the notes as page elements. Everything goes in as text: a note never becomes HTML.
type Child = Node | string | null | undefined | false;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter((f): f is Node | string => !!f));
  return e;
}
export const clean = (s: string) => s.replace(/\*\*|`/g, '').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/^\d+\.\s+/, '');

/** Bold, code and [[link]] inside a line. */
export function inline(s: string): (Node | string)[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\])/).filter(Boolean).map((x) => (
    x.startsWith('**') ? el('strong', {}, ...inline(x.slice(2, -2))) : x.startsWith('`') ? el('code', { textContent: x.slice(1, -1) }) : x.startsWith('[[') ? x.slice(2, -2) : x));
}

export interface Section { title: string; level: number; lines: string[] }
/** Cuts the note at its headings. The header between --- and the main title stay out. */
export function sections(text: string): Section[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let i = 0;
  if (lines[0]?.trim() === '---') i = lines.findIndex((l, n) => n > 0 && l.trim() === '---') + 1;
  const out: Section[] = [{ title: '', level: 2, lines: [] }];
  let fence = false;
  for (; i < lines.length; i++) {
    if (lines[i].startsWith('```')) fence = !fence;
    const h = !fence && /^(#{1,4})\s+(.*)$/.exec(lines[i]);
    if (!h) out.at(-1)!.lines.push(lines[i]);
    else if (h[1].length > 1) out.push({ title: h[2].trim(), level: h[1].length, lines: [] });
  }
  return out;
}

/** Paragraphs, lists, checklist items, tables and code blocks. */
export function blocks(lines: readonly string[], item: (text: string, done: boolean) => HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  const list = (tag: 'ul' | 'ol') => { const u = out.at(-1); if (u?.tagName === tag.toUpperCase()) return u; const n = el(tag); out.push(n); return n; };
  let fresh = true;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) { fresh = true; continue; }
    if (l.startsWith('```')) {
      const c: string[] = [];
      while (++i < lines.length && !lines[i].startsWith('```')) c.push(lines[i]);
      out.push(el('pre', { textContent: c.join('\n') })); fresh = true; continue;
    }
    if (l.trim().startsWith('|')) {
      const cells = (x: string) => x.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const table = el('table', {}, el('thead', {}, el('tr', {}, ...cells(l).map((c) => el('th', {}, ...inline(c))))));
      const body = el('tbody');
      while (lines[i + 1]?.trim().startsWith('|')) { const c = cells(lines[++i]); if (!c.every((x) => /^:?-+:?$/.test(x))) body.append(el('tr', {}, ...c.map((x) => el('td', {}, ...inline(x))))); }
      table.append(body); out.push(el('div', { className: 'table' }, table)); fresh = true; continue;
    }
    const c = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(l); const b = /^\s*[-*]\s+(.*)$/.exec(l); const n = /^\s*\d+\.\s+(.*)$/.exec(l);
    if (c) { const u = list('ul'); u.classList.add('items'); u.append(item(c[2].trim(), c[1] !== ' ')); }
    else if (b) list('ul').append(el('li', {}, ...inline(b[1])));
    else if (n) list('ol').append(el('li', {}, ...inline(n[1])));
    else if (!fresh && out.at(-1)?.tagName === 'P') out.at(-1)!.append(el('br'), ...inline(l));
    else out.push(el('p', {}, ...inline(l)));
    fresh = false;
  }
  return out;
}
