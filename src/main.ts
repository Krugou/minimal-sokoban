import '@fontsource/saira-stencil-one/latin-400.css';
import '@fontsource/saira-semi-condensed/latin-500.css';
import '@fontsource/saira-semi-condensed/latin-600.css';
import './style.css';
import { play, setMuted } from './audio.ts';
import { BoardView, drawThumb, towards } from './board.ts';
import { Game, parse, rate, type Dir, type Level } from './engine.ts';
import { applyLang, getLang, t } from './i18n.ts';
import data from './levels.json';
import { save, store } from './storage.ts';

const levels = data as Level[];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const levelsDialog = $<HTMLDialogElement>('levels');
const winDialog = $<HTMLDialogElement>('win');
const stage = $('stage');
const view = new BoardView($<HTMLCanvasElement>('board'));
const touch = matchMedia('(pointer: coarse)');

let index = Math.max(0, levels.findIndex((l) => l.id === save.current));
let game = new Game(levels[index]!);
let winTimer = 0;

// ---------- Game flow ----------

function open(next: number, progress = ''): void {
  halt();
  clearTimeout(winTimer);
  index = next;
  game = new Game(levels[index]!);
  game.replay(progress);
  if (game.solved) game = new Game(levels[index]!);
  view.show(game);
  remember();
  refresh();
  announce(t('announceLevel', { n: index + 1, tier: t(game.level.tier), par: game.level.par }));
}

function remember(): void {
  save.current = game.level.id;
  save.progress = game.solved ? '' : game.toString();
  store();
}

function step(dir: Dir): boolean {
  if (game.solved) return false;
  const moved = game.move(dir);
  if (!moved) {
    play('bump');
    view.update();
    return false;
  }
  const pushed = moved.crate >= 0;
  save.totalMoves++;
  if (pushed) save.totalPushes++;
  const locked = pushed && game.board.goal[game.crates[moved.crate]!];
  play(locked ? 'lock' : pushed ? 'push' : 'step');
  view.update(pushed);
  if (game.solved) win();
  else if (locked) announce(t('announceLocked', { left: game.crates.filter((c) => !game.board.goal[c]).length }));
  remember();
  refresh();
  return true;
}

function undo(): void {
  halt();
  clearTimeout(winTimer);
  if (!game.undo()) return;
  play('undo');
  view.update();
  remember();
  refresh();
}

function restart(): void {
  if (game.moves) play('undo');
  open(index);
}

function win(): void {
  halt();
  const { level, pushes, moves } = game;
  const old = save.best[level.id];
  const better = !old || pushes < old.pushes || (pushes === old.pushes && moves < old.moves);
  if (better) save.best[level.id] = { pushes, moves };
  play('win');
  announce(t('announceSolved', { pushes }));
  $('win-best').hidden = !old || pushes >= old.pushes;
  winTimer = window.setTimeout(() => {
    levelsDialog.close();
    refreshWin();
    winDialog.showModal();
    $('win-next').focus();
  }, 550);
}

function advance(): void {
  winDialog.close();
  if (index < levels.length - 1) open(index + 1);
  else openLevels();
}

// ---------- Text on the page ----------

function starsHtml(count: number): string {
  return [1, 2, 3].map((n) => `<i${n <= count ? ' class="on"' : ''}></i>`).join('');
}

function starsOf(level: Level): number {
  const best = save.best[level.id];
  return best ? rate(best.pushes, level.par) : 0;
}

function refresh(): void {
  const { level } = game;
  $('number').textContent = String(index + 1);
  $('tier').textContent = t(level.tier);
  $('stars').innerHTML = starsHtml(starsOf(level));
  $('pushes').textContent = String(game.pushes);
  $('pushes').classList.toggle('over', game.pushes > level.par);
  $('moves').textContent = String(game.moves);
  $('par').textContent = String(level.par);
  $('best').textContent = String(save.best[level.id]?.pushes ?? '–');
  $<HTMLButtonElement>('undo').disabled = game.moves === 0;
  $<HTMLButtonElement>('restart').disabled = game.moves === 0;
  $<HTMLButtonElement>('prev').disabled = index === 0;
  $<HTMLButtonElement>('next').disabled = index === levels.length - 1;
  const hint = $('hint');
  hint.textContent = t(game.stuck ? 'stuck' : touch.matches ? 'hintTouch' : 'hintKeys');
  hint.classList.toggle('stuck', game.stuck);
}

function refreshWin(): void {
  const { pushes, level } = game;
  const stars = rate(pushes, level.par);
  $('win-stars').innerHTML = starsHtml(stars);
  $('win-stars').ariaLabel = t('starsLabel', { stars });
  const last = index === levels.length - 1;
  $('win-text').textContent = t(stars === 3 ? 'winPar' : 'winOver', { pushes, par: level.par }) + (last ? ` ${t('allDone')}` : '');
  $('win-next').textContent = t(last ? 'allLevels' : 'next');
}

function openLevels(): void {
  halt();
  const number = new Intl.NumberFormat(getLang());
  $('total').textContent = t('totalSolved', { n: levels.filter((l) => save.best[l.id]).length, total: levels.length });
  $('total-stars').textContent = `${levels.reduce((sum, l) => sum + starsOf(l), 0)}/${levels.length * 3}`;
  $('total-pushes').textContent = number.format(save.totalPushes);
  $('total-moves').textContent = number.format(save.totalMoves);

  const list = $('level-list');
  list.replaceChildren();
  let tiles: HTMLElement | null = null;
  levels.forEach((level, i) => {
    if (!tiles || level.tier !== levels[i - 1]!.tier) {
      const heading = document.createElement('h3');
      heading.textContent = t(level.tier);
      tiles = document.createElement('div');
      tiles.className = 'tiles';
      list.append(heading, tiles);
    }
    const best = save.best[level.id];
    const stars = starsOf(level);
    const tile = document.createElement('button');
    tile.className = best ? 'tile done' : 'tile';
    tile.ariaLabel = best ? t('tileDone', { n: i + 1, stars, best: best.pushes }) : t('tileNew', { n: i + 1 });
    if (i === index) tile.setAttribute('aria-current', 'true');
    const thumb = document.createElement('canvas');
    drawThumb(thumb, parse(level.map));
    const foot = document.createElement('span');
    foot.className = 'foot';
    foot.innerHTML = `<span>${i + 1}</span><span class="stars">${starsHtml(stars)}</span>`;
    tile.append(thumb, foot);
    tile.addEventListener('click', () => {
      levelsDialog.close();
      if (i !== index || game.solved) open(i);
    });
    tiles.append(tile);
  });
  if (!levelsDialog.open) levelsDialog.showModal();
  list.querySelector<HTMLElement>('[aria-current]')?.focus();
}

function announce(message: string): void {
  $('live').textContent = message;
}

// ---------- Continuous movement: held keys and walking to a clicked cell ----------

let timer = 0;
let held: { key: string; dir: Dir }[] = [];
let route: Dir[] = [];

function halt(): void {
  clearTimeout(timer);
  held = [];
  route = [];
}

function repeat(wait: number): void {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const next = held.at(-1);
    // A held key stops at a wall quietly instead of thudding on and on.
    if (next && step(next.dir)) repeat(105);
  }, wait);
}

function follow(): void {
  const dir = route.shift();
  if (dir && step(dir) && route.length) timer = window.setTimeout(follow, 75);
}

const KEYS: Record<string, Dir> = {
  arrowup: 'u', arrowdown: 'd', arrowleft: 'l', arrowright: 'r', w: 'u', s: 'd', a: 'l', d: 'r',
};

addEventListener('keydown', (e) => {
  if (levelsDialog.open || winDialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  const dir = KEYS[key];
  if (dir) {
    e.preventDefault();
    if (e.repeat) return;
    route = [];
    held = held.filter((h) => h.key !== key);
    held.push({ key, dir });
    step(dir);
    if (held.length) repeat(190);
  } else if (key === 'z' || key === 'u' || key === 'backspace') {
    e.preventDefault();
    undo();
  } else if (e.repeat) {
    return;
  } else if (key === 'r') restart();
  else if (key === 'l') openLevels();
  else if (key === 'm') toggleMute();
  else return;
  e.preventDefault();
});

addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (!held.some((h) => h.key === key)) return;
  held = held.filter((h) => h.key !== key);
  if (held.length) repeat(105);
  else clearTimeout(timer);
});
addEventListener('blur', halt);

// ---------- Pointer: swipe or tap ----------

let drag: { id: number; x: number; y: number; swiped: boolean } | null = null;

stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || drag) return;
  halt();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, swiped: false };
  stage.setPointerCapture(e.pointerId);
});

stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  // The first step comes quickly; each further one needs a deliberate drag.
  if (Math.max(Math.abs(dx), Math.abs(dy)) < (drag.swiped ? 42 : 22)) return;
  step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u');
  drag = { id: drag.id, x: e.clientX, y: e.clientY, swiped: true };
});

stage.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const tapped = !drag.swiped;
  drag = null;
  if (!tapped || game.solved) return;
  const cell = view.cellAt(e.clientX, e.clientY);
  if (cell < 0) return;
  const beside = towards(game.board, game.player, cell);
  if (beside) step(beside);
  else {
    route = game.path(cell) ?? [];
    if (route.length) follow();
    else if (cell !== game.player && game.board.floor[cell]) play('bump');
  }
});
stage.addEventListener('pointercancel', () => (drag = null));

// ---------- Buttons ----------

function toggleMute(): void {
  save.muted = !save.muted;
  setMuted(save.muted);
  $('mute').ariaPressed = String(save.muted);
  store();
  play('step');
}

function setLang(lang: 'en' | 'fi'): void {
  applyLang(lang);
  $('lang').textContent = lang === 'en' ? 'FI' : 'EN';
  $('lang').lang = lang === 'en' ? 'fi' : 'en';
  refresh();
}

$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', restart);
$('prev').addEventListener('click', () => index > 0 && open(index - 1));
$('next').addEventListener('click', () => index < levels.length - 1 && open(index + 1));
$('open-levels').addEventListener('click', openLevels);
$('close-levels').addEventListener('click', () => levelsDialog.close());
$('reset-scores').addEventListener('click', () => {
  if (!confirm(t('resetConfirm'))) return;
  save.best = {};
  save.totalPushes = 0;
  save.totalMoves = 0;
  store();
  refresh();
  openLevels();
});
$('replay').addEventListener('click', () => {
  winDialog.close();
  open(index);
});
$('win-next').addEventListener('click', advance);
$('mute').addEventListener('click', toggleMute);
$('lang').addEventListener('click', () => {
  save.lang = getLang() === 'en' ? 'fi' : 'en';
  setLang(save.lang);
  store();
});
for (const dialog of [levelsDialog, winDialog]) {
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  dialog.addEventListener('close', () => $('board').focus({ preventScroll: true }));
}
touch.addEventListener('change', refresh);

// ---------- Start ----------

setMuted(save.muted);
$('mute').ariaPressed = String(save.muted);
setLang(save.lang ?? (navigator.language.toLowerCase().startsWith('fi') ? 'fi' : 'en'));
open(index, save.progress);
