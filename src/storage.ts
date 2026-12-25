import type { Lang } from './i18n.ts';

export interface Best {
  pushes: number;
  moves: number;
}

export interface Save {
  lang: Lang | null;
  muted: boolean;
  /** Id of the open level and the moves made in it. */
  current: string;
  progress: string;
  best: Record<string, Best>;
  totalMoves: number;
  totalPushes: number;
}

const KEY = 'minimal-sokoban';
const count = (v: unknown): number => (Number.isFinite(v) && (v as number) > 0 ? Math.floor(v as number) : 0);

function load(): Save {
  let raw: Partial<Save> = {};
  try {
    raw = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save> | null) ?? {};
  } catch {
    // Storage blocked or damaged: start fresh.
  }
  const best: Record<string, Best> = {};
  for (const [id, b] of Object.entries(raw.best ?? {})) {
    if (count(b?.pushes)) best[id] = { pushes: count(b.pushes), moves: count(b.moves) };
  }
  return {
    lang: raw.lang === 'fi' || raw.lang === 'en' ? raw.lang : null,
    muted: raw.muted === true,
    current: typeof raw.current === 'string' ? raw.current : '',
    progress: typeof raw.progress === 'string' ? raw.progress : '',
    best,
    totalMoves: count(raw.totalMoves),
    totalPushes: count(raw.totalPushes),
  };
}

export const save = load();

export function store(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode or full storage: the game still works, it just forgets.
  }
}
