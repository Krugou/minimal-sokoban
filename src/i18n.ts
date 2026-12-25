export type Lang = 'en' | 'fi';

const en = {
  title: 'Minimal Sokoban',
  description: 'Push every crate onto its mark. Warehouse puzzles, each with a proven minimum push count.',
  level: 'Level',
  levels: 'Levels',
  chooseLevel: 'Choose a level (L)',
  previous: 'Previous level',
  next: 'Next level',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  moves: 'Moves',
  pushes: 'Pushes',
  par: 'Par',
  best: 'Best',
  undo: 'Undo',
  undoTitle: 'Undo (Z)',
  restart: 'Restart',
  restartTitle: 'Restart level (R)',
  mute: 'Mute sound',
  language: 'Vaihda kieleksi suomi',
  close: 'Close',
  resetScores: 'Reset scores',
  resetConfirm: 'Reset all stars, best results and totals?',
  board: 'Warehouse. Move with the arrow keys or W, A, S and D.',
  status: 'Level status',
  hintKeys: 'Arrow keys or WASD to move, Z to undo, R to restart. You can also click a floor tile to walk there.',
  hintTouch: 'Swipe to move, and keep dragging to keep going. Tap a floor tile to walk there, or a crate next to you to push it.',
  stuck: 'A crate is stuck where it can’t reach a mark. Undo to free it.',
  solved: 'Solved',
  totalSolved: '{n} of {total} solved',
  statStars: 'Stars',
  statMoves: 'Total moves',
  statPushes: 'Total pushes',
  tileNew: 'Level {n}, not solved',
  tileDone: 'Level {n}, solved, {stars} of 3 stars, best {best} pushes',
  starsLabel: '{stars} of 3 stars',
  winPar: 'You matched par: {pushes} pushes is the fewest possible.',
  winOver: '{pushes} pushes. Par is {par}.',
  newBest: 'New best',
  replay: 'Replay',
  allLevels: 'All levels',
  allDone: 'That was the last level.',
  announceLevel: 'Level {n}, {tier}. Par {par} pushes.',
  announceLocked: 'Crate on its mark. {left} left.',
  announceSolved: 'Solved in {pushes} pushes.',
};

export type Key = keyof typeof en;

const fi: Record<Key, string> = {
  title: 'Laatikkopeli',
  description: 'Työnnä jokainen laatikko paikalleen. Varastopulmia, joiden pienin työntömäärä on todistettu.',
  level: 'Taso',
  levels: 'Tasot',
  chooseLevel: 'Valitse taso (L)',
  previous: 'Edellinen taso',
  next: 'Seuraava taso',
  easy: 'Helppo',
  medium: 'Keskitaso',
  hard: 'Vaikea',
  expert: 'Mestari',
  moves: 'Siirrot',
  pushes: 'Työnnöt',
  par: 'Tavoite',
  best: 'Paras',
  undo: 'Kumoa',
  undoTitle: 'Kumoa (Z)',
  restart: 'Alusta',
  restartTitle: 'Aloita taso alusta (R)',
  mute: 'Mykistä äänet',
  language: 'Switch to English',
  close: 'Sulje',
  resetScores: 'Nollaa tulokset',
  resetConfirm: 'Nollataanko kaikki tähdet, parhaat tulokset ja yhteislaskurit?',
  board: 'Varasto. Liiku nuolinäppäimillä tai näppäimillä W, A, S ja D.',
  status: 'Tason tilanne',
  hintKeys: 'Liiku nuolinäppäimillä tai WASD-näppäimillä, kumoa Z:lla ja aloita alusta R:llä. Voit myös kävellä napsauttamalla lattiaa.',
  hintTouch: 'Liiku pyyhkäisemällä ja jatka vetämällä pidempään. Napauta lattiaa, niin kävelet sinne, tai viereistä laatikkoa, niin työnnät sitä.',
  stuck: 'Laatikko on jumissa, eikä sitä saa enää paikalleen. Kumoa siirto.',
  solved: 'Ratkaistu',
  totalSolved: '{n}/{total} ratkaistu',
  statStars: 'Tähdet',
  statMoves: 'Siirtoja yhteensä',
  statPushes: 'Työntöjä yhteensä',
  tileNew: 'Taso {n}, ratkaisematta',
  tileDone: 'Taso {n}, ratkaistu, tähtiä {stars}/3, paras tulos {best} työntöä',
  starsLabel: 'Tähtiä {stars}/3',
  winPar: 'Pääsit tavoitteeseen: {pushes} työntöä on pienin mahdollinen määrä.',
  winOver: '{pushes} työntöä. Tavoite on {par}.',
  newBest: 'Uusi ennätys',
  replay: 'Pelaa uudelleen',
  allLevels: 'Kaikki tasot',
  allDone: 'Tämä oli viimeinen taso.',
  announceLevel: 'Taso {n}, {tier}. Tavoite {par} työntöä.',
  announceLocked: 'Laatikko paikallaan. Jäljellä {left}.',
  announceSolved: 'Ratkaistu, {pushes} työntöä.',
};

export const text: Record<Lang, Record<Key, string>> = { en, fi };

let lang: Lang = 'en';
export const getLang = (): Lang => lang;

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return text[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** Switches language and rewrites all static text marked with data-t attributes. */
export function applyLang(next: Lang): void {
  lang = next;
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = t(el.dataset.t as Key);
  for (const el of document.querySelectorAll<HTMLElement>('[data-t-label]')) el.ariaLabel = t(el.dataset.tLabel as Key);
  for (const el of document.querySelectorAll<HTMLElement>('[data-t-title]')) el.title = t(el.dataset.tTitle as Key);
}
