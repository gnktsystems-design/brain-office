---
name: brain
description: Saves the progress of a project or picks it up again from the shared notes in {{BRAIN_DIR}}. Use when the user says "save progress", "update the note", "resume", "continue project X", "where did X stop?" (or "salvar progresso", "atualiza a nota", "retomar", "onde parou o X?"), and before ending a long task.
---

<!-- installed by brain-office -->
# Brain

Project notes: `{{BRAIN_DIR}}/projects/<name>.md`. One per project, name in lowercase with hyphens. Claude Code and Codex share them. Write in the language the note already uses.

## Resume, or "where did it stop?"
1. Find the note by its file name (list only the names). Do not open the others.
2. Read the whole note. Answer with where it stopped and the next step.
3. If the user wants to go on, start from the next step. With `protected: yes`, change the project only on a direct order.
4. If the note and the files disagree, the files are right: fix the note.

## Save
1. Read the note again now: another agent may have changed it.
2. Tick `[x]` what is finished and checked. Add new items as `[ ]`.
3. Rewrite "Where I stopped" and "Next step". One line for each decision or solved problem.
4. Keep the header as it is, `hidden: yes` included. Replace what changed instead of piling text up. Past 80 lines, move old finished work to `{{BRAIN_DIR}}/archive/<name>.md`.
5. If the next step depends on the user, set `status: waiting for you`: the panel shows "Your turn". Set it back to `in progress` when you resume.
6. Never write a password, token, key, card, phone or ID number. If you do not know something, write "to fill in" or "not sure".

## New note
```md
---
status: in progress
path: /real/path/of/the/project
protected: no
---
# Name

**What it is:**
**How to run it:**

## Goal
- [ ]

## Where I stopped

## Next step

## Decisions

## Problems and solutions

Links: [[another-note]]
```
