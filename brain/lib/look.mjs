// Icon and color of each project: from the subject in its name or, without a hint, the least used. Once given, it stays.
import { plain } from './words.mjs';

export const COLORS = ['wine', 'teal', 'blue', 'purple', 'olive', 'copper', 'plum', 'navy', 'forest', 'brick', 'slate', 'indigo', 'mustard', 'pink', 'coffee', 'jade'];
const SUBJECTS = [
  [/brain|memory|cerebro|memoria/, 'brain', 'wine'], [/chat|support|\bbot\b|suporte|atendimento/, 'chat', 'teal'], [/video|channel|film|canal/, 'video', 'purple'],
  [/shop|store|\bcart\b|market|loja|venda/, 'shop', 'navy'], [/bank|\bpay|invoice|billing|banco|pagamento/, 'bank', 'slate'], [/\bsite\b|page|blog|portal|website|pagina/, 'page', 'blue'],
  [/\bgames?\b|\bjogos?\b/, 'gamepad', 'forest'], [/\b3d\b|printing|impress/, 'cube', 'jade'], [/voice|audio|music|podcast|\bvoz\b/, 'mic', 'pink'], [/\bpets?\b|animal|\bvet\b/, 'paw', 'copper'],
  [/b2b|company|business|empresa/, 'briefcase', 'olive'], [/sales|\bleads?\b|customer|cliente/, 'target', 'mustard'], [/sleep|night|\bsono\b|noite/, 'moon', 'indigo'],
  [/\bdata\b|server|infra|deploy|pipeline|servidor|dados/, 'server', 'plum'], [/recipe|food|receita|comida/, 'chef', 'brick'], [/\btests?\b|\blab\b|experiment|\btestes?\b/, 'flask', 'coffee'],
];
const FREE = ['rocket', 'star', 'leaf', 'mug', 'flag', 'gem', 'book', 'robot', 'gamepad', 'cube', 'flask', 'target'];
export const subject = (text) => SUBJECTS.find(([re]) => re.test(plain(text)));

/** Fills in `saved` for the projects that have no look yet. Returns true if anything changed. */
export function dress(projects, saved) {
  let changed = false;
  const leastUsed = (options, field) => {
    const n = (v) => Object.values(saved).filter((g) => g[field] === v).length;
    return options.reduce((m, v) => (n(v) < n(m) ? v : m));
  };
  for (const p of projects) {
    if (saved[p.name]) continue;
    const s = subject(`${p.name} ${p.title}`);
    const taken = s && Object.values(saved).some((g) => g.color === s[2]);
    saved[p.name] = { icon: s ? s[1] : leastUsed(FREE, 'icon'), color: s && !taken ? s[2] : leastUsed(COLORS, 'color') };
    changed = true;
  }
  return changed;
}
