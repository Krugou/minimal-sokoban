// Prints candidate levels as JSON, best first.
//   npm run generate -- <tier> <crates> <min par> <max par> <seconds> <count>
// Paste the ones you like into src/levels.json, then run `npm run par`.
import { Game, delta, parse, type Board, type Tier } from '../src/engine.ts';
import { hardest, solve } from '../src/solver.ts';

const [tier = 'medium', crates = '3', min = '15', max = '30', seconds = '30', count = '8'] = process.argv.slice(2);
const int = (n: number) => Math.floor(Math.random() * n);

/** Carves overlapping corridors and small rooms out of solid wall. */
function room(cells: number): { w: number; h: number; open: boolean[] } | null {
  const w = 7 + int(4);
  const h = 6 + int(4);
  const open = Array<boolean>(w * h).fill(false);
  let x = 1 + int(w - 2);
  let y = 1 + int(h - 2);
  let carved = 0;
  const carve = (cx: number, cy: number) => {
    if (cx < 1 || cy < 1 || cx > w - 2 || cy > h - 2 || open[cy * w + cx]) return;
    open[cy * w + cx] = true;
    carved++;
  };
  for (let guard = 0; carved < cells && guard < 200; guard++) {
    if (Math.random() < 0.4) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) carve(x + a, y + b);
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[int(4)]!;
    for (let n = 1 + int(4); n > 0; n--) {
      const nx = Math.min(w - 2, Math.max(1, x + dx));
      const ny = Math.min(h - 2, Math.max(1, y + dy));
      carve(nx, ny);
      [x, y] = [nx, ny];
    }
  }
  // Reject wide open halls: they play loose.
  for (let r = 1; r < h - 3; r++) {
    for (let c = 1; c < w - 3; c++) {
      let full = 0;
      for (let i = 0; i < 9; i++) if (open[(r + Math.floor(i / 3)) * w + c + (i % 3)]) full++;
      if (full === 9 && Math.random() < 0.85) return null;
    }
  }
  return { w, h, open };
}

function render(b: Pick<Board, 'w' | 'h' | 'goal'>, open: boolean[], boxes: number[], player: number): string[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && open[y * b.w + x];
  const rows: string[] = [];
  for (let y = 0; y < b.h; y++) {
    let row = '';
    for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x;
      if (open[i]) {
        row += boxes.includes(i) ? (b.goal[i] ? '*' : '$') : i === player ? (b.goal[i] ? '+' : '@') : b.goal[i] ? '.' : ' ';
      } else {
        const edge = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => at(x + dx, y + dy)));
        row += edge ? '#' : ' ';
      }
    }
    rows.push(row);
  }
  const used = rows.filter((r) => r.trim());
  const indent = Math.min(...used.map((r) => r.search(/\S/)));
  return used.map((r) => r.slice(indent).trimEnd());
}

interface Candidate { score: number; par: number; map: string[] }
const found: Candidate[] = [];
const until = Date.now() + Number(seconds) * 1000;

while (Date.now() < until) {
  const k = Number(crates);
  const base = room(12 + k * 3 + int(8));
  if (!base) continue;
  const { w, h, open } = base;
  const cells = open.flatMap((o, i) => (o ? [i] : []));
  // Targets sit together more often than not, like a loading bay.
  const seed = cells[int(cells.length)]!;
  const spread = Math.random() < 0.7 ? 1 : 6;
  const distance = (i: number) => Math.abs((i % w) - (seed % w)) + Math.abs(Math.floor(i / w) - Math.floor(seed / w));
  const goals = cells.map((i) => [distance(i) + Math.random() * spread, i] as const).sort((a, b) => a[0] - b[0]).slice(0, k).map((g) => g[1]);
  const goal = open.map((_, i) => goals.includes(i));
  const board: Board = { w, h, wall: open.map((o) => !o), floor: open, goal, dead: [], crates: goals, player: -1 };
  const start = hardest(board, 250_000);
  if (!start || start.pushes < Number(min) || start.pushes > Number(max)) continue;
  if (start.crates.some((c) => goal[c]) && Math.random() < 0.8) continue;

  // Replay the best solution to judge it: switching between crates is what makes a level think.
  const game = new Game({ id: '', tier: tier as Tier, par: 0, map: render(board, open, start.crates, start.player) });
  const solution = solve(game.board);
  if (!solution) continue;
  const visited = new Set<number>([game.player]);
  let last = -1;
  let switches = 0;
  let turns = 0;
  let lastDir = '';
  for (const dir of solution.moves) {
    const step = game.move(dir)!;
    visited.add(game.player);
    if (step.crate >= 0) {
      visited.add(game.crates[step.crate]!);
      if (step.crate !== last) switches++;
      else if (dir !== lastDir) turns++;
      last = step.crate;
      lastDir = dir;
    }
  }

  // Brick up dead ends that no solution step touches. The solution survives, so par is unchanged.
  const g = game.board;
  const floor = [...g.floor];
  for (let changed = true; changed; ) {
    changed = false;
    floor.forEach((f, i) => {
      if (!f || visited.has(i) || g.goal[i]) return;
      if ((['u', 'd', 'l', 'r'] as const).filter((d) => floor[i + delta(g, d)]).length <= 1) {
        floor[i] = false;
        changed = true;
      }
    });
  }
  const map = render(g, floor, g.crates, g.player);
  parse(map);
  found.push({ score: switches * 3 + turns + solution.pushes * 0.15 - floor.filter(Boolean).length * 0.25, par: solution.pushes, map });
}

found.sort((a, b) => b.score - a.score);
const picked = found.slice(0, Number(count)).sort((a, b) => a.par - b.par);
console.error(`${found.length} candidates`);
console.log(JSON.stringify(picked.map((c) => ({ tier, par: c.par, score: Math.round(c.score), map: c.map })), null, 1));
