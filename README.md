# Minimal Sokoban (Laatikkopeli)

Push every crate onto its mark. You can't pull, and you can only push one crate at a time.

**Play: https://krugou.github.io/minimal-sokoban/**

- 30 levels, from a two-push warm-up to five-crate puzzles. A solver proves that each one can be solved and that its par is the fewest pushes possible.
- Unlimited undo, restart, star ratings, and progress saved in the browser
- Keyboard, swipe, or tap to walk and push
- English and Finnish

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Move |
| Z | Undo |
| R | Restart |
| L | Levels |
| M | Mute |

## Development

Needs Node 24 or newer.

```sh
npm install
npm run dev
npm test        # checks the rules and every level
npm run build
```

Levels live in `src/levels.json`. See [AGENTS.md](AGENTS.md) for how to add more.
