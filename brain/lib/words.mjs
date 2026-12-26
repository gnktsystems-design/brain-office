// The words the notes use, in English and in Portuguese. No Node imports: the page uses this file too.
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** What a heading means, whatever the language. '' = nothing special. */
export function sectionKind(title) {
  const t = plain(title);
  if (/^(where (i|it|we) stopped|onde parou)$/.test(t)) return 'stopped';
  if (/^(next steps?|proximos? passos?)$/.test(t)) return 'next';
  if (/^(goals?|checklist|objetivos?)\b/.test(t)) return 'goal';
  if (/^(decisions?|decis(ao|oes))\b/.test(t)) return 'decisions';
  return '';
}

export const isLinksLine = (l) => /^(links?|related|liga[cç][oõ]es):/i.test(l);
