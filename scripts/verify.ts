// npm test: proves every level is solvable and that its par is the true minimum.
// npm run par: writes the proven par of every level into src/levels.json.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Game, parse, rate, type Level } from '../src/engine.ts';
import { solve } from '../src/solver.ts';
import { text } from '../src/i18n.ts';

const file = new URL('../src/levels.json', import.meta.url);
const levels = JSON.parse(readFileSync(file, 'utf8')) as Level[];
const write = process.argv.includes('--write');

// Rules
{
  const game = new Game({ id: 't', tier: 'easy', par: 0, map: ['########', '#@$ $. #', '#  .   #', '########'] });
  assert.equal(game.move('l'), null, 'walls block');
  assert.equal(game.move('r')?.crate, 0, 'pushes a crate');
  assert.equal(game.move('r'), null, 'never pushes two crates');
  assert.equal(game.move('l')?.crate, -1, 'walking away does not pull');
  assert.deepEqual([game.crates[0], game.moves, game.pushes], [11, 2, 1]);
  assert.equal(game.path(game.crates[0]!), null, 'cannot walk onto a crate');
  const saved = game.toString();
  game.undo();
  game.undo();
  assert.equal(game.undo(), null);
  assert.deepEqual([game.player, game.crates, game.moves, game.pushes], [game.board.player, game.board.crates, 0, 0]);
  game.replay(saved);
  assert.equal(game.toString(), saved);
  assert.deepEqual([rate(10, 10), rate(13, 10), rate(14, 10)], [3, 2, 1]);
  assert.throws(() => parse(['####', '#@$.', '####']), /not closed/);
}

// Both languages cover the same strings
assert.deepEqual(Object.keys(text.fi).sort(), Object.keys(text.en).sort(), 'fi and en have the same keys');

// Levels
assert.equal(new Set(levels.map((l) => l.id)).size, levels.length, 'level ids are unique');
assert.equal(new Set(levels.map((l) => l.map.join('\n'))).size, levels.length, 'level maps are unique');
const tiers = ['easy', 'medium', 'hard', 'expert'];
let lastTier = 0;
for (const [i, level] of levels.entries()) {
  const label = `${i + 1} (${level.id})`;
  assert.ok(tiers.indexOf(level.tier) >= lastTier, `${label}: tiers go from easy to expert`);
  lastTier = tiers.indexOf(level.tier);

  const game = new Game(level);
  assert.ok(!game.solved, `${label} starts solved`);
  const solution = solve(game.board);
  assert.ok(solution, `${label} has no solution`);
  // Play the solution through the real game rules, then undo all of it.
  for (const dir of solution.moves) assert.ok(game.move(dir), `${label}: illegal move`);
  assert.ok(game.solved, `${label}: solution does not solve it`);
  assert.equal(game.pushes, solution.pushes);
  while (game.undo());
  assert.deepEqual([game.crates, game.player], [game.board.crates, game.board.player], `${label}: undo`);

  if (write) level.par = solution.pushes;
  assert.equal(level.par, solution.pushes, `${label}: par should be ${solution.pushes}; run npm run par`);
  console.log(`${label}: ${game.crates.length} crates, par ${level.par}, ${solution.moves.length} moves`);
}

if (write) writeFileSync(file, JSON.stringify(levels, null, 2) + '\n');
console.log(`${levels.length} levels verified`);
