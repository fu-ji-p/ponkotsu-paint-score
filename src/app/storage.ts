// 端末内（localStorage）への保存。名前や得点を外部には送らない。
import { MODE_IDS, validateRound, type Game } from '../domain';
import { initialState, newDraft, resumeScreen, type AppState, type Draft, type Screen } from './flow';

/** 同じアカウントの GitHub Pages は localStorage を共有するので、キーの先頭をそろえる */
export const KEY_PREFIX = 'ponkotsu-score:';
export const KEY_GAME = `${KEY_PREFIX}game`;
/** 入力や判定の途中経過（Game とは別に保存する） */
export const KEY_PROGRESS = `${KEY_PREFIX}progress`;
export const KEY_LAST_PLAYERS = `${KEY_PREFIX}last-players`;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface LoadResult {
  state: AppState;
  /** 保存データが壊れていて、一部または全部を捨てたとき true */
  corrupted: boolean;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isGame(v: unknown): v is Game {
  if (!isRecord(v) || v.schemaVersion !== 1) return false;
  if (!MODE_IDS.includes(v.mode as Game['mode'])) return false;
  if (!Array.isArray(v.players) || v.players.length < 2) return false;
  if (!v.players.every((p) => isRecord(p) && typeof p.id === 'string' && typeof p.name === 'string')) {
    return false;
  }
  if (!Array.isArray(v.teams) || !Array.isArray(v.rounds)) return false;
  if (
    !v.teams.every(
      (t) => isRecord(t) && typeof t.id === 'string' && Array.isArray(t.memberIds) && t.memberIds.length > 0,
    )
  ) {
    return false;
  }
  if (typeof v.totalRounds !== 'number' || typeof v.useFigureCards !== 'boolean') return false;
  if (v.status !== 'playing' && v.status !== 'finished') return false;
  const game = v as unknown as Game;
  try {
    return game.rounds.every((r, i) => isRecord(r) && validateRound(game, r, i).length === 0);
  } catch {
    return false;
  }
}

function isDraft(v: unknown, game: Game): v is Draft {
  if (!isRecord(v) || v.mode !== game.mode || !isRecord(v.strokes)) return false;
  if (!Object.values(v.strokes).every((n) => typeof n === 'number')) return false;
  switch (v.mode) {
    case 'standard':
      return (v.phase === 'input' || v.phase === 'judge') && typeof v.wrongCount === 'number';
    case 'team':
      return isRecord(v.correct);
    case 'redwhite':
      return (
        (v.phase === 'input' || v.phase === 'judge') &&
        isRecord(v.figureCardUsed) &&
        Array.isArray(v.wrongIds)
      );
    case 'duet':
      return isRecord(v.guessed);
    default:
      return false;
  }
}

const SCREENS: Screen[] = ['home', 'players', 'setup', 'play', 'score', 'result'];

export function loadState(store: Store): LoadResult {
  const state = initialState();
  let corrupted = false;
  let rawGame: string | null = null;
  let rawProgress: string | null = null;
  try {
    rawGame = store.getItem(KEY_GAME);
    rawProgress = store.getItem(KEY_PROGRESS);
  } catch {
    return { state, corrupted: false };
  }

  if (rawGame) {
    try {
      const parsed: unknown = JSON.parse(rawGame);
      if (isGame(parsed)) state.game = parsed;
      else corrupted = true;
    } catch {
      corrupted = true;
    }
  }

  let screen: Screen = 'home';
  if (rawProgress) {
    try {
      const p: unknown = JSON.parse(rawProgress);
      if (!isRecord(p)) throw new Error('shape');
      if (Array.isArray(p.names) && p.names.every((n) => typeof n === 'string') && p.names.length >= 2) {
        state.names = p.names as string[];
      }
      if (MODE_IDS.includes(p.lastMode as Game['mode'])) state.lastMode = p.lastMode as Game['mode'];
      if (SCREENS.includes(p.screen as Screen)) screen = p.screen as Screen;
      if (state.game) {
        if (p.draft != null) {
          if (isDraft(p.draft, state.game)) state.draft = p.draft;
          else corrupted = true;
        }
        if (p.undoDraft != null && isDraft(p.undoDraft, state.game)) state.undoDraft = p.undoDraft;
      }
    } catch {
      corrupted = true;
    }
  }

  // 画面とデータが食い違っていたら、続けられる場面にそろえる
  const { game } = state;
  if (!game) {
    state.draft = null;
    state.undoDraft = null;
    state.screen = screen === 'players' ? 'players' : 'home';
  } else {
    if (game.status === 'finished') {
      state.draft = null;
      state.undoDraft = null;
    } else if (!state.draft && (game.rounds.length === 0 || screen === 'play')) {
      state.draft = newDraft(game);
    }
    if (screen === 'home' || screen === 'players') state.screen = screen;
    else if (screen === 'setup') state.screen = 'players';
    else state.screen = resumeScreen(state);
  }
  return { state, corrupted };
}

/** 保存する。失敗したら false（アプリは止めない） */
export function saveState(store: Store, state: AppState): boolean {
  try {
    if (state.game) store.setItem(KEY_GAME, JSON.stringify(state.game));
    else store.removeItem(KEY_GAME);
    store.setItem(
      KEY_PROGRESS,
      JSON.stringify({
        screen: state.screen,
        names: state.names,
        lastMode: state.lastMode,
        draft: state.draft,
        undoDraft: state.undoDraft,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadLastPlayers(store: Store): string[] | null {
  try {
    const parsed: unknown = JSON.parse(store.getItem(KEY_LAST_PLAYERS) ?? 'null');
    if (Array.isArray(parsed) && parsed.length >= 2 && parsed.every((n) => typeof n === 'string')) {
      return parsed as string[];
    }
  } catch {
    // 壊れていたら「前回のメンバー」は出さない
  }
  return null;
}

export function saveLastPlayers(store: Store, names: string[]): void {
  try {
    store.setItem(KEY_LAST_PLAYERS, JSON.stringify(names));
  } catch {
    // 保存できなくても遊べる
  }
}

/** localStorage が使えない環境（プライベートモードなど）でも落ちないようにする */
export function getStore(): Store {
  try {
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}
