# Instructions for agents

Minimal Sokoban ("Laatikkopeli") is a crate-pushing puzzle built with Vite, TypeScript and Canvas. No framework, no backend.

## Shipping

- **Always push all completed changes directly to the `main` branch.** Do not leave finished work uncommitted, on a feature branch or in an unmerged pull request.
- **Ensure changes build cleanly and deploy automatically to GitHub Pages.** Before pushing, run `npm test` and `npm run build`; both must pass.
- Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and deploys. After pushing, check that the run succeeded (`gh run watch`) and that the live site works: https://krugou.github.io/minimal-sokoban/
- If a deployment fails, fix it straight away. Do not skip or weaken the level check to get it through.

## Layout

| File | Purpose |
| --- | --- |
| `src/levels.json` | The levels, in play order |
| `src/engine.ts` | Rules: map parsing, moves, undo, walking, star rating |
| `src/solver.ts` | Fewest-push solver, and the reverse search used to make levels |
| `src/board.ts` | Canvas drawing and animation |
| `src/main.ts` | Input, game flow and dialogs |
| `src/audio.ts`, `src/storage.ts` | Synthesised sounds, `localStorage` |
| `src/i18n.ts` | All English and Finnish text |
| `scripts/verify.ts` | `npm test`: rules, translations, and proof that each level is solvable at par |
| `scripts/generate.ts` | `npm run generate`: prints candidate levels |

## Adding levels

1. Add an entry to `src/levels.json` with a new unique `id`, a `tier` (`easy`, `medium`, `hard`, `expert`; tiers stay in that order), `par: 0` and a `map` in standard notation: `#` wall, `@` player, `+` player on target, `$` crate, `*` crate on target, `.` target.
2. Run `npm run par`. It solves every level and writes the proven par.
3. Run `npm test`.

For ideas, run `npm run generate -- <tier> <crates> <min par> <max par> <seconds> <count>`.

## Rules to keep

- Put every player-facing string, including screen reader text, in `src/i18n.ts` in both languages.
- Par counts pushes, not moves. It must be the true minimum.
- Saved progress is keyed by level `id`. Never reuse or rename an id.
- `engine.ts`, `solver.ts` and `i18n.ts` run directly in Node: use `.ts` import extensions, no DOM code at module level, and no TypeScript syntax that needs compiling (enums, parameter properties).
- Keep `base: './'` in `vite.config.ts`; the site is served from a subfolder.
- Check UI changes at phone (375 x 812), landscape phone (812 x 375) and desktop sizes.
