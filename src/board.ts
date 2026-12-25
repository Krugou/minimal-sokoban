import { delta, type Board, type Dir, type Game } from './engine.ts';

const COLOR = {
  floor: '#2a2d2c',
  seam: '#232625',
  wall: '#535955',
  wallEdge: '#626964',
  wallSide: '#363b38',
  crate: '#b18c5f',
  crateFrame: '#836544',
  crateSide: '#5d472f',
  locked: '#86b394',
  lockedFrame: '#5a8268',
  lockedSide: '#3d5a48',
  mark: '#d8b13f',
  body: '#e4e2d8',
  bodySide: '#8f8e85',
  dark: '#2b2f2e',
};

const ANGLE: Record<Dir, number> = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 };
/** Time to slide one cell. */
const SLIDE_MS = 80;

interface Point { x: number; y: number }

/** Draws a game on the canvas and slides pieces toward where the game says they are. */
export class BoardView {
  private canvas: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private room = document.createElement('canvas');
  private game: Game | null = null;
  private crates: Point[] = [];
  private lit: number[] = [];
  private player: Point = { x: 0, y: 0 };
  private angle = 0;
  private bumper = 0;
  private cell = 40;
  private left = 0;
  private top = 0;
  private ratio = 1;
  private frame = 0;
  private last = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  /** Shows a game with every piece already in place. */
  show(game: Game): void {
    this.game = game;
    this.crates = game.crates.map((i) => this.point(i));
    this.lit = game.crates.map((i) => (game.board.goal[i] ? 1 : 0));
    this.player = this.point(game.player);
    this.angle = ANGLE[game.facing];
    this.bumper = 0;
    this.resize();
  }

  /** Starts sliding toward the current game state. */
  update(pushing = false): void {
    if (pushing) this.bumper = 1;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** The cell under a point in the page, or -1. */
  cellAt(clientX: number, clientY: number): number {
    if (!this.game) return -1;
    const box = this.canvas.getBoundingClientRect();
    const { w, h } = this.game.board;
    const x = Math.floor((clientX - box.left - this.left) / this.cell);
    const y = Math.floor((clientY - box.top - this.top) / this.cell);
    return x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1;
  }

  private point(i: number): Point {
    const w = this.game!.board.w;
    return { x: i % w, y: Math.floor(i / w) };
  }

  private resize(): void {
    if (!this.game || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
    const { w, h } = this.game.board;
    this.ratio = Math.min(devicePixelRatio || 1, 3);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.round(width * this.ratio);
    this.canvas.height = Math.round(height * this.ratio);
    // The lowest wall needs a little room for its side face.
    this.cell = Math.max(12, Math.floor(Math.min(width / w, height / (h + 0.25), 92)));
    this.left = Math.floor((width - this.cell * w) / 2);
    this.top = Math.floor((height - this.cell * (h + 0.2)) / 2);
    this.drawRoom();
    this.draw();
  }

  private tick = (now: number): void => {
    this.frame = 0;
    const game = this.game;
    if (!game) return;
    const dt = this.still.matches ? 1e6 : Math.min(now - this.last, 50) || 1;
    this.last = now;
    let busy = false;

    const slide = (from: Point, cell: number) => {
      const to = this.point(cell);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      if (distance === 0) return;
      const share = Math.min(1, (dt / SLIDE_MS) * Math.max(1, distance) / distance);
      if (share === 1) Object.assign(from, to);
      else {
        from.x += dx * share;
        from.y += dy * share;
        busy = true;
      }
    };
    slide(this.player, game.player);
    game.crates.forEach((cell, i) => {
      const shown = this.crates[i]!;
      slide(shown, cell);
      const to = this.point(cell);
      const home = game.board.goal[cell] && shown.x === to.x && shown.y === to.y ? 1 : 0;
      const gap = home - this.lit[i]!;
      if (gap) {
        this.lit[i]! += Math.sign(gap) * Math.min(Math.abs(gap), dt / 130);
        busy = true;
      }
    });
    let turn = ANGLE[game.facing] - this.angle;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) > 0.01) {
      this.angle += turn * Math.min(1, dt / 45);
      busy = true;
    }
    if (this.bumper > 0) {
      this.bumper = Math.max(0, this.bumper - dt / 220);
      busy = true;
    }

    this.draw();
    if (busy) this.frame = requestAnimationFrame(this.tick);
  };

  /** Walls, floor and targets never change during a level, so they are drawn once. */
  private drawRoom(): void {
    const { board } = this.game!;
    this.room.width = this.canvas.width;
    this.room.height = this.canvas.height;
    const c = this.room.getContext('2d')!;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.translate(this.left, this.top);
    const s = this.cell;
    const each = (cells: boolean[], draw: (x: number, y: number, i: number) => void) =>
      cells.forEach((on, i) => on && draw((i % board.w) * s, Math.floor(i / board.w) * s, i));

    each(board.floor, (x, y) => {
      c.fillStyle = COLOR.seam;
      c.fillRect(x, y, s, s);
      c.fillStyle = COLOR.floor;
      c.fillRect(x + 1, y + 1, s - 2, s - 2);
    });

    const side = Math.round(s * 0.2);
    c.fillStyle = COLOR.wallSide;
    each(board.wall, (x, y, i) => {
      if (!board.wall[i + board.w]) c.fillRect(x, y + s, s, side);
    });
    // Painted over the wall's shadow so no mark is ever half hidden.
    each(board.goal, (x, y) => this.drawTarget(c, x, y));
    c.fillStyle = COLOR.wall;
    each(board.wall, (x, y) => c.fillRect(x, y, s, s));
    c.fillStyle = COLOR.wallEdge;
    const line = Math.max(1, Math.round(s * 0.04));
    each(board.wall, (x, y, i) => {
      if (!board.wall[i + board.w]) c.fillRect(x, y + s - line, s, line);
    });
  }

  private drawTarget(c: CanvasRenderingContext2D, x: number, y: number): void {
    const s = this.cell;
    const a = s * 0.13;
    const b = s - a;
    const arm = s * 0.2;
    c.strokeStyle = COLOR.mark;
    c.lineWidth = Math.max(2, s * 0.06);
    c.beginPath();
    for (const [px, py, sx, sy] of [[a, a, 1, 1], [b, a, -1, 1], [b, b, -1, -1], [a, b, 1, -1]] as const) {
      c.moveTo(x + px + sx * arm, y + py);
      c.lineTo(x + px, y + py);
      c.lineTo(x + px, y + py + sy * arm);
    }
    const m = s * 0.07;
    c.moveTo(x + s / 2 - m, y + s / 2);
    c.lineTo(x + s / 2 + m, y + s / 2);
    c.moveTo(x + s / 2, y + s / 2 - m);
    c.lineTo(x + s / 2, y + s / 2 + m);
    c.stroke();
  }

  private draw(): void {
    const { c, cell: s } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.room, 0, 0);
    c.setTransform(this.ratio, 0, 0, this.ratio, this.left * this.ratio, this.top * this.ratio);
    const order = this.crates.map((_, i) => i).sort((a, b) => this.crates[a]!.y - this.crates[b]!.y);
    for (const i of order) {
      const p = this.crates[i]!;
      this.drawCrate(p.x * s, p.y * s, 0);
      if (this.lit[i]! > 0) {
        c.globalAlpha = this.lit[i]!;
        this.drawCrate(p.x * s, p.y * s, 1);
        c.globalAlpha = 1;
      }
    }
    this.drawPlayer();
  }

  private drawCrate(x: number, y: number, locked: 0 | 1): void {
    const { c, cell: s } = this;
    const [face, frame, side] = locked
      ? [COLOR.locked, COLOR.lockedFrame, COLOR.lockedSide]
      : [COLOR.crate, COLOR.crateFrame, COLOR.crateSide];
    const m = s * 0.09;
    const size = s - 2 * m;
    const r = s * 0.04;
    c.fillStyle = side;
    c.beginPath();
    c.roundRect(x + m, y + m + s * 0.05, size, size, r);
    c.fill();
    c.fillStyle = frame;
    c.beginPath();
    c.roundRect(x + m, y + m - s * 0.03, size, size, r);
    c.fill();
    c.fillStyle = face;
    const i = s * 0.21;
    const inner = s - 2 * i;
    const top = y + i - s * 0.03;
    if (locked) {
      c.fillRect(x + i, top, inner, inner);
      c.strokeStyle = side;
      c.lineWidth = s * 0.085;
      c.lineCap = 'square';
      c.beginPath();
      c.moveTo(x + s * 0.37, top + inner * 0.52);
      c.lineTo(x + s * 0.47, top + inner * 0.7);
      c.lineTo(x + s * 0.65, top + inner * 0.3);
      c.stroke();
      c.lineCap = 'butt';
    } else {
      const gap = s * 0.035;
      const plank = (inner - 2 * gap) / 3;
      for (let n = 0; n < 3; n++) c.fillRect(x + i, top + n * (plank + gap), inner, plank);
    }
  }

  /** A small warehouse robot seen from above, with a push plate on its front. */
  private drawPlayer(): void {
    const { c, cell: s } = this;
    c.save();
    c.translate((this.player.x + 0.5) * s, (this.player.y + 0.5) * s);
    const plate = (dy: number, color: string, wheel: string) => {
      c.save();
      c.translate(0, dy);
      c.rotate(this.angle);
      c.fillStyle = wheel;
      c.fillRect(-s * 0.2, -s * 0.34, s * 0.3, s * 0.68);
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(-s * 0.3, -s * 0.26, s * 0.52, s * 0.52, s * 0.12);
      c.fill();
      const out = s * (0.27 + this.bumper * 0.09);
      c.fillRect(s * 0.1, -s * 0.05, out - s * 0.08, s * 0.1);
      c.beginPath();
      c.roundRect(out, -s * 0.28, s * 0.08, s * 0.56, s * 0.03);
      c.fill();
      c.restore();
    };
    plate(s * 0.05, COLOR.bodySide, '#151716');
    plate(-s * 0.02, COLOR.body, COLOR.dark);
    c.translate(0, -s * 0.02);
    c.rotate(this.angle);
    c.fillStyle = COLOR.dark;
    c.beginPath();
    c.arc(-s * 0.05, 0, s * 0.13, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = COLOR.mark;
    c.fillRect(-s * 0.02, -s * 0.03, s * 0.09, s * 0.06);
    c.restore();
  }
}

/** Small flat plan of a level for the level list. */
export function drawThumb(canvas: HTMLCanvasElement, board: Board): void {
  const size = 136;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const s = Math.floor(size / Math.max(board.w, board.h));
  const left = Math.floor((size - s * board.w) / 2);
  const top = Math.floor((size - s * board.h) / 2);
  const inset = Math.round(s * 0.15);
  for (let i = 0; i < board.wall.length; i++) {
    const x = left + (i % board.w) * s;
    const y = top + Math.floor(i / board.w) * s;
    const fill = (color: string, m = 0) => {
      c.fillStyle = color;
      c.fillRect(x + m, y + m, s - 2 * m, s - 2 * m);
    };
    if (board.wall[i]) fill('#6b726d');
    else if (board.floor[i]) fill('#1f2221');
    if (board.goal[i]) fill(COLOR.mark, Math.round(s * 0.32));
    if (board.crates.includes(i)) fill(board.goal[i] ? COLOR.locked : COLOR.crate, inset);
    if (board.player === i) fill(COLOR.body, Math.round(s * 0.28));
  }
}

/** Direction from one cell to a neighbouring one, or null. */
export function towards(board: Board, from: number, to: number): Dir | null {
  return (['u', 'd', 'l', 'r'] as const).find((d) => from + delta(board, d) === to) ?? null;
}
