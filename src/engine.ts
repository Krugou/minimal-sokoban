// Sokoban rules. No DOM access here: the scripts run this file directly in Node.

export type Tier = 'easy' | 'medium' | 'hard' | 'expert';

export interface Level {
  id: string;
  tier: Tier;
  /** Fewest pushes that solve the level. `npm run par` fills this in. */
  par: number;
  /** Standard notation: # wall, @ player, + player on target, $ crate, * crate on target, . target. */
  map: string[];
}

export type Dir = 'u' | 'd' | 'l' | 'r';
export const DIRS: readonly Dir[] = ['u', 'd', 'l', 'r'];

export interface Board {
  w: number;
  h: number;
  wall: boolean[];
  /** Cells the player could ever stand on; everything else is outside the room. */
  floor: boolean[];
  goal: boolean[];
  /** Cells from which a crate can never reach a target. */
  dead: boolean[];
  crates: number[];
  player: number;
}

export const delta = (board: { w: number }, dir: Dir): number =>
  dir === 'u' ? -board.w : dir === 'd' ? board.w : dir === 'l' ? -1 : 1;

export function parse(map: string[]): Board {
  const h = map.length;
  const w = Math.max(...map.map((row) => row.length));
  const cells = map.flatMap((row) => [...row.padEnd(w, ' ')]);
  const bad = cells.find((c) => !'#@+$*. '.includes(c));
  if (bad) throw new Error(`Unknown map symbol "${bad}"`);

  const pick = (symbols: string) => cells.flatMap((c, i) => (symbols.includes(c) ? [i] : []));
  const players = pick('@+');
  if (players.length !== 1) throw new Error('A map needs exactly one player');
  const player = players[0]!;

  const wall = cells.map((c) => c === '#');
  const floor = cells.map(() => false);
  const stack = [player];
  floor[player] = true;
  while (stack.length) {
    const at = stack.pop()!;
    const x = at % w;
    const y = Math.floor(at / w);
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) throw new Error('The room is not closed by walls');
    for (const next of [at - w, at + w, at - 1, at + 1]) {
      if (!wall[next] && !floor[next]) {
        floor[next] = true;
        stack.push(next);
      }
    }
  }

  const goal = cells.map((c) => '.+*'.includes(c));
  const crates = pick('$*');
  if (crates.length === 0 || crates.length !== goal.filter(Boolean).length) {
    throw new Error('A map needs as many crates as targets');
  }
  if ([...crates, ...pick('.')].some((i) => !floor[i])) throw new Error('A crate or target is out of reach');

  return { w, h, wall, floor, goal, dead: findDead(w, floor, goal), crates, player };
}

/** Pull a crate backwards from every target; cells it never visits are dead. */
function findDead(w: number, floor: boolean[], goal: boolean[]): boolean[] {
  const dead = floor.map((f) => f);
  const stack = goal.flatMap((g, i) => (g ? [i] : []));
  for (const i of stack) dead[i] = false;
  while (stack.length) {
    const at = stack.pop()!;
    for (const d of [-w, w, -1, 1]) {
      if (floor[at + d] && floor[at + 2 * d] && dead[at + d]) {
        dead[at + d] = false;
        stack.push(at + d);
      }
    }
  }
  return dead;
}

export interface Step {
  dir: Dir;
  /** Index into `crates` of the crate that was pushed, or -1. */
  crate: number;
}

export class Game {
  readonly level: Level;
  readonly board: Board;
  player: number;
  crates: number[];
  facing: Dir = 'd';
  history: Step[] = [];
  pushes = 0;

  constructor(level: Level) {
    this.level = level;
    this.board = parse(level.map);
    this.player = this.board.player;
    this.crates = [...this.board.crates];
  }

  get moves(): number {
    return this.history.length;
  }

  get solved(): boolean {
    return this.crates.every((c) => this.board.goal[c]);
  }

  /** True when a crate sits where it can never reach a target. */
  get stuck(): boolean {
    return this.crates.some((c) => this.board.dead[c]);
  }

  /** Walk or push one cell. Returns null when blocked. */
  move(dir: Dir): Step | null {
    const d = delta(this.board, dir);
    const to = this.player + d;
    this.facing = dir;
    if (!this.board.floor[to]) return null;
    const crate = this.crates.indexOf(to);
    if (crate >= 0) {
      const beyond = to + d;
      if (!this.board.floor[beyond] || this.crates.includes(beyond)) return null;
      this.crates[crate] = beyond;
      this.pushes++;
    }
    this.player = to;
    const step = { dir, crate };
    this.history.push(step);
    return step;
  }

  undo(): Step | null {
    const step = this.history.pop();
    if (!step) return null;
    if (step.crate >= 0) {
      this.crates[step.crate] = this.player;
      this.pushes--;
    }
    this.player -= delta(this.board, step.dir);
    this.facing = step.dir;
    return step;
  }

  /** Shortest walk to a cell without pushing, or null if there is none. */
  path(to: number): Dir[] | null {
    return walk(this.board, this.crates, this.player, to);
  }

  /** History as a string of u/d/l/r, for saving. */
  toString(): string {
    return this.history.map((s) => s.dir).join('');
  }

  replay(moves: string): void {
    for (const c of moves) if ((DIRS as readonly string[]).includes(c)) this.move(c as Dir);
  }
}

export function walk(board: Board, crates: readonly number[], from: number, to: number): Dir[] | null {
  if (!board.floor[to] || crates.includes(to)) return null;
  const came = new Map<number, Dir | null>([[from, null]]);
  const queue = [from];
  for (const at of queue) {
    if (at === to) break;
    for (const dir of DIRS) {
      const next = at + delta(board, dir);
      if (board.floor[next] && !came.has(next) && !crates.includes(next)) {
        came.set(next, dir);
        queue.push(next);
      }
    }
  }
  if (!came.has(to)) return null;
  const path: Dir[] = [];
  for (let at = to; at !== from; ) {
    const dir = came.get(at)!;
    path.unshift(dir);
    at -= delta(board, dir);
  }
  return path;
}

/** 3 = par, 2 = within 25 %, 1 = solved. */
export function rate(pushes: number, par: number): 1 | 2 | 3 {
  return pushes <= par ? 3 : pushes <= Math.ceil(par * 1.25) ? 2 : 1;
}
