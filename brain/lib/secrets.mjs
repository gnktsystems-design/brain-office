// Looks for what must never be in a note. Returns only the kind and the line, never the value.
const luhn = (d) => { let s = 0; [...d].reverse().forEach((c, i) => { let n = +c; if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; }); return s % 10 === 0; };
const RULES = [
  ['a token', /\b(?:gh[pousr]_|github_pat_|sk-|xox[abpr]-|AKIA|APP_USR-|AIza|ya29\.|glpat-)[\w-]{8,}/],
  ['a token', /\beyJ[\w-]{10,}\.[\w-]{10,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  ['an authorization header', /\bBearer\s+[\w.~+/-]{16,}/i],
  ['a password', /\b(?:senha|password|passwd|secret|token|api[_ -]?key)\b["'`*]*\s*[:=]\s*["'`]?(?=\S*\d)[^\s"'`]{8,}/i],
  ['an ID number', /\b(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}-\d{2}-\d{4})\b/],
  ['a phone number', /(?:\+55\s?)?\(?\b\d{2}\)?\s?9\d{4}[-\s]\d{4}\b/],
  ['a phone number', /(?:\(\d{3}\)\s?|\b\d{3}[.-])\d{3}[.-]\d{4}\b/],
];
export function findSecrets(text) {
  const out = [];
  text.split(/\r?\n/).forEach((l, i) => {
    for (const [kind, re] of RULES) if (re.test(l)) out.push({ kind, line: i + 1 });
    for (const m of l.matchAll(/\b(?:\d[ -]?){15}\d\b/g)) if (luhn(m[0].replace(/\D/g, ''))) out.push({ kind: 'a card number', line: i + 1 });
  });
  return out;
}
