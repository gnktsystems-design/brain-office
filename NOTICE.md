# Notice

brain-office contains the source code of **Habblaud 1.1.0** (commit `467f102c1cae1a3d439e5a9b68da32bc4545c5c8`), copyright (c) 2026 Márcio Junior and contributors, used under the MIT license in [LICENSE](LICENSE). Source: https://github.com/marmottajr/habblaud

Added by brain-office, copyright (c) 2026 Gabriel Nakata, also MIT:

- `brain/`, `server/brain/`, `client/src/brain/`, `client/brain.html`
- `README.md`, `README.pt-BR.md`, `NOTICE.md`, `CHANGELOG.md` and `docs/images/`

Changed from Habblaud:

- Colors and textures of the building, in `client/src/art/` and `client/src/world/`. The floor plan is the same.
- `server/index.ts`: registers the notes routes on the local port.
- `server/http/static.ts`: the page can be framed by its own origin, which the notes screen needs. Other sites still cannot.
- `server/config.ts`: also accepts this package's name when it looks for its own folder.
- `shared/i18n.ts`: a browser in a language with no translation gets English.
- `shared/demo/simulator.ts` and `shared/locales/`: the names of the demo projects are translated.
- `vite.config.ts` and `package.json`: the second page, its font and the `brain` commands.

Everything else is Habblaud's work, including the characters, the furniture and the session tracking. Habblaud's changelog is at https://github.com/marmottajr/habblaud/blob/v1.1.0/CHANGELOG.md

The panel uses the font Barlow Semi Condensed, under the SIL Open Font License 1.1, installed from `@fontsource`.
