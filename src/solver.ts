import { DIRS, delta, walk, type Board, type Dir } from './engine.ts';

/** Marks every cell the player can reach and returns the lowest one. */
function flood(board: Board, crateAt: Uint8Array, from: number, seen: Uint8Array): number {
  seen.fill(0);
  seen[from] = 1;
  const stack = [from];
  let low = from;
  while (stack.length) {
    const at = stack.pop()!;
    if (at < low) low = at;
    for (const next of [at - board.w, at + board.w, at - 1, at + 1]) {
      if (board.floor[next] && !crateAt[next] && !seen[next]) {
        seen[next] = 1;
        stack.push(next);
      }
    }
  }
  return low;
}

interface Node {
  crates: number[];
  player: number;
  parent: number;
  /** Cell the crate was pushed from, and the direction. */
  from: number;
  dir: Dir;
}

const key = (crates: number[], low: number) => String.fromCharCode(low, ...crates);

/**
 * Breadth-first search over pushes, so the result has the fewest pushes possible.
 * Returns the full move list, or null when there is no solution within `limit` positions.
 */
export function solve(board: Board, limit = 5_000_000): { pushes: number; moves: Dir[] } | null {
  const size = board.w * board.h;
  const crateAt = new Uint8Array(size);
  const seen = new Uint8Array(size);
  const start = [...board.crates].sort((a, b) => a - b);
  const nodes: Node[] = [{ crates: start, player: board.player, parent: -1, from: -1, dir: 'u' }];
  const visited = new Set<string>();
  for (const c of start) crateAt[c] = 1;
  visited.add(key(start, flood(board, crateAt, board.player, seen)));
  const probe = new Uint8Array(size);

  for (let n = 0; n < nodes.length && nodes.length < limit; n++) {
    const { crates, player } = nodes[n]!;
    if (crates.every((c) => board.goal[c])) return unwind(board, nodes, n);
    crateAt.fill(0);
    for (const c of crates) crateAt[c] = 1;
    flood(board, crateAt, player, seen);
    for (const c of crates) {
      for (const dir of DIRS) {
        const d = delta(board, dir);
        const to = c + d;
        if (!seen[c - d] || !board.floor[to] || crateAt[to] || board.dead[to]) continue;
        crateAt[c] = 0;
        crateAt[to] = 1;
        const next = crates.map((x) => (x === c ? to : x)).sort((a, b) => a - b);
        const k = key(next, flood(board, crateAt, c, probe));
        if (!visited.has(k)) {
          visited.add(k);
          nodes.push({ crates: next, player: c, parent: n, from: c, dir });
        }
        crateAt[c] = 1;
        crateAt[to] = 0;
      }
    }
  }
  return null;
}

function unwind(board: Board, nodes: Node[], end: number): { pushes: number; moves: Dir[] } {
  const chain: Node[] = [];
  for (let n = end; n >= 0; n = nodes[n]!.parent) chain.unshift(nodes[n]!);
  const moves: Dir[] = [];
  for (let i = 1; i < chain.length; i++) {
    const before = chain[i - 1]!;
    const { from, dir } = chain[i]!;
    moves.push(...walk(board, before.crates, before.player, from - delta(board, dir))!, dir);
  }
  return { pushes: chain.length - 1, moves };
}

/**
 * Pulls crates backwards from the solved position and returns the position that
 * needs the most pushes, or null if the search outgrows `limit`.
 */
export function hardest(board: Board, limit: number): { crates: number[]; player: number; pushes: number } | null {
  const size = board.w * board.h;
  const crateAt = new Uint8Array(size);
  const seen = new Uint8Array(size);
  const probe = new Uint8Array(size);
  const goals = board.goal.flatMap((g, i) => (g ? [i] : []));
  const queue: { crates: number[]; player: number; pushes: number }[] = [];
  const visited = new Set<string>();
  for (const c of goals) crateAt[c] = 1;
  for (let i = 0; i < size; i++) {
    if (!board.floor[i] || crateAt[i]) continue;
    const k = key(goals, flood(board, crateAt, i, probe));
    if (!visited.has(k)) {
      visited.add(k);
      queue.push({ crates: goals, player: i, pushes: 0 });
    }
  }
  for (let n = 0; n < queue.length; n++) {
    if (queue.length > limit) return null;
    const { crates, player, pushes } = queue[n]!;
    crateAt.fill(0);
    for (const c of crates) crateAt[c] = 1;
    flood(board, crateAt, player, seen);
    for (const c of crates) {
      for (const d of [-board.w, board.w, -1, 1]) {
        const to = c + d;
        const stand = to + d;
        if (!seen[to] || !board.floor[stand] || crateAt[stand]) continue;
        crateAt[c] = 0;
        crateAt[to] = 1;
        const next = crates.map((x) => (x === c ? to : x)).sort((a, b) => a - b);
        const k = key(next, flood(board, crateAt, stand, probe));
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ crates: next, player: stand, pushes: pushes + 1 });
        }
        crateAt[c] = 1;
        crateAt[to] = 0;
      }
    }
  }
  // Prefer a start where no crate is already home.
  const max = queue.at(-1)!.pushes;
  const last = queue.filter((q) => q.pushes >= max - 2 && q.pushes > 0);
  const home = (q: { crates: number[] }) => q.crates.filter((c) => board.goal[c]).length;
  return last.sort((a, b) => home(a) - home(b) || b.pushes - a.pushes)[0] ?? null;
}
