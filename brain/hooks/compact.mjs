// Claude Code, PreCompact: what is printed becomes an instruction for the summary.
// Codex, SessionStart "compact": it becomes extra context.
import { join } from 'node:path';
import { BRAIN_DIR } from '../lib/notes.mjs';

const i = process.argv.indexOf('--brain');
const dir = join(i > 0 ? process.argv[i + 1] : BRAIN_DIR, 'projects');
const keep = `the path of the project note in ${dir}, the checklist items done and pending, where the work stopped, the next step, the decisions of the user and the limits they set`;
process.stdout.write(process.argv.includes('--codex')
  ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `The conversation was compacted. Before you go on, read the project note in ${dir} again and check ${keep}.` } })
  : `Keep in the summary, without shortening: ${keep}.`);
