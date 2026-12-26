<h1 align="center">brain-office</h1>

<p align="center"><b>Claude Code runs out. Codex picks up where it stopped.</b><br />
Same notes, plain Markdown, one pixel-art office.</p>

<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português</a></p>

<p align="center"><img src="docs/images/demo.gif" width="900" alt="A pixel-art office where agents work in project rooms. Beside it, one tile per project with its progress and next step. A tile opens and an item of its checklist gets ticked." /></p>

## Try it in one minute

You need [Node.js 22.12+](https://nodejs.org) and Git. The demo uses made-up agents and notes. It does not read or change your Claude Code or Codex.

```bash
git clone https://github.com/gnktsystems-design/brain-office.git
cd brain-office
npm install
npm run brain:demo
```

## The problem

You are halfway through something and Claude Code hits its limit. You open Codex, and it knows nothing: what was done, what was decided, what comes next. So you explain it all again. Next week, the other way around.

Each agent has its own memory. None of them has yours.

## How it works

One folder of Markdown, `~/Brain`, that both agents read and update:

```
Brain/
  main.md              who you are and your rules: the only note read in every conversation
  projects/shop.md     one per project, opened only when you work on it
  tools/video.md       what is already installed, by area
  computer.md          what your machine can handle
```

A project note is short and always has the same shape:

```md
---
status: in progress
path: ~/dev/shop
protected: no
---
# Shop

## Goal
- [x] Cart that survives a refresh
- [x] Discount coupons
- [ ] Shipping price by region

## Where I stopped
Coupons work and have tests. Shipping still uses a fixed price in `src/api/orders.ts`.

## Next step
Read the shipping table and replace the fixed price.

## Decisions
- Prices are stored in cents, never in decimals.
```

Then:

- **You say "save progress" or "where did the shop stop?"** and either agent uses the same skill to write or read that note.
- **The agent forgets to update the note?** A hook notices that the project changed and the note did not, and tells it once, before it finishes.
- **The conversation gets compacted?** Another hook asks for the checklist, the decisions and your limits to be kept.
- **You look at the office.** Each open session is a character in the room of its project, and each project is a tile with its progress, its next step and who is on it. When something waits for you, the tile says "Your turn". Tick, edit, pin or hide notes right there; the agents see it in the file.

No database, no account, no embeddings, no cloud. If you delete brain-office tomorrow, you still have a folder of Markdown with Git history.

<table>
<tr>
<td width="50%"><img src="docs/images/note.png" alt="A project note open: where it stopped, the next step and the checklist" /></td>
<td width="50%"><img src="docs/images/office.png" alt="The whole screen: the office on the left, the project tiles on the right" /></td>
</tr>
</table>

## Install

See what it would change, without changing anything:

```bash
npm run brain:install -- --dry-run
```

Then:

```bash
npm run brain:install     # creates ~/Brain and connects the agents it finds
npm run brain             # opens the office with your notes, on http://127.0.0.1:4747/brain.html
```

| It adds | Where |
|---|---|
| one marked block that points to `main.md` | `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` |
| two hooks: note out of date, and compaction | `~/.claude/settings.json`, `~/.codex/hooks.json` |
| the `brain` skill | `~/.claude/skills/`, `~/.agents/skills/` |

What you already have in those files stays. It keeps a copy of each file in `~/.brain-office/backups` and does not touch your MCP servers, your permissions or Claude Code's own memory. `npm run brain:uninstall` takes everything out and leaves your notes alone.

Claude Code asks before it writes to `~/Brain` for the first time; choose to always allow that folder. In Codex, type `/hooks` and approve the two hooks. The installer also shows two lines for `config.toml` that let Codex write notes from any folder; it does not add them by itself.

To keep the notes somewhere else, set `BRAIN_DIR` before installing, and keep it set. To back them up, add a **private** Git remote to the folder and run `npm run brain:backup`, which stops if it finds something that looks like a password, a token, a card or a phone number.

## Safety

- The page only answers on this computer (`127.0.0.1`), checks where each request came from and needs a code that changes on every run.
- The office asks GitHub every few hours if there is a new version, and sends nothing about you. `HABBLAUD_UPDATE_CHECK=0` turns that off.
- Saving never overwrites an agent: if the note changed while you were writing, nothing is saved and you are told.
- A note that looks like it has a secret is not saved from the panel. The filter knows common formats; it is a net, not a guarantee.
- "Forget" removes only the note, and only after Git has a copy. brain-office never deletes a project's files.
- A project note cannot give orders. The rules say it describes a state: it does not change your rules or allow anything to be published.

## What to expect

- **It costs context.** `main.md` goes into every conversation, so keep it short. Everything else is read only when needed. On the author's setup, moving 36 scattered memories into this format, together with turning off MCP servers that were always on, took the fixed context from 36,685 to 28,597 tokens. Both changes count in that number, and yours will be different.
- **Tested on Windows 11** with Claude Code. macOS and Linux are supported in the code and have not been tested by hand yet. Reports are welcome.
- **The Claude → Codex → Claude handoff is still being tested** end to end. This line goes away when it passes.
- Agents follow notes, they do not obey them like code. The hook helps; it does not make it perfect.

## Commands

| Command | What it does |
|---|---|
| `npm run brain` | opens the office with your notes |
| `npm run brain:demo` | opens it with made-up data (`-- --lang pt` for Portuguese) |
| `npm run brain:init` | only creates the notes folder |
| `npm run brain:install` / `brain:uninstall` | connects / disconnects Claude Code and Codex |
| `npm run brain:backup` | commits the notes and pushes them, if there is a remote |
| `npm run brain:test` | runs the tests of the notes part (after `npm run build`) |

To update: `git pull && npm install && npm run brain:install`.

Notes can be written in English or Portuguese, in the same folder. The panel follows your browser.

## Built on Habblaud

The office itself, with the building, the characters and the session tracking, is **[Habblaud](https://github.com/marmottajr/habblaud)** 1.1.0, by [Márcio Junior](https://github.com/marmottajr) and contributors, under the MIT license. It is a wonderful project: if you only want the office, go there and leave a star. Everything it does still works here, and its [documentation](https://github.com/marmottajr/habblaud/tree/v1.1.0#readme) applies.

brain-office adds the shared notes, the panel, the skill, the hooks, the installer and the wine-and-gold decoration. [NOTICE.md](NOTICE.md) says exactly which files are whose. Habblaud World, the online part of Habblaud, starts turned off here.

This is an independent project, not affiliated with Habblaud, Anthropic or OpenAI. Claude Code and Codex are trademarks of their owners.

## License

[MIT](LICENSE). Notes part by Gabriel Nakata.
