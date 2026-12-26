# Contributing

Bugs and ideas are welcome in the [issues](https://github.com/gnktsystems-design/brain-office/issues). The most useful report right now: how it behaves on macOS and Linux.

If it is about the office itself (characters, rooms, session tracking), it probably belongs in [Habblaud](https://github.com/marmottajr/habblaud), where everyone gets the fix.

Before a pull request:

```bash
npm install
npm run build
npm run brain:test    # notes, hooks, installer and server
npm run typecheck
npm test              # Habblaud's own tests
```

- Notes part: `brain/` (no dependencies), `server/brain/`, `client/src/brain/`.
- The tests never touch your real home folder. Keep it that way.
- Never put real notes, names or paths in examples and screenshots. Use the demo.
