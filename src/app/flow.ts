// 画面の進行。React から切り離した純粋関数で、状態を受け取って新しい状態を返す。
import {
  findTeamOf,
  getFigureCardStock,
  getNextRoles,
  getRedWhiteRevealGroups,
  getStandardRevealOrder,
  isDuetTotalOk,
  isGameComplete,
  isValidStrokes,
  validateRound,
  type Game,
  type ModeId,
  type PlayerId,
  type RevealGroup,
  type Round,
  type TeamId,
} from '../domain';

export type Screen = 'home' | 'players' | 'setup' | 'play' | 'score' | 'result';

/** 入力や判定の途中経過。Game とは別に保存する */
export type Draft =
  | {
      mode: 'standard';
      phase: 'input' | 'judge';
      strokes: Record<PlayerId, number>;
      /** 不正解だった枚数 */
      wrongCount: number;
    }
  | {
      mode: 'team';
      strokes: Record<TeamId, number>;
      correct: Record<TeamId, boolean>;
    }
  | {
      mode: 'redwhite';
      phase: 'input' | 'judge';
      figureCardUsed: Record<TeamId, boolean>;
      strokes: Record<PlayerId, number>;
      /** 不正解だった絵（押した順） */
      wrongIds: PlayerId[];
    }
  | {
      mode: 'duet';
      strokes: Record<PlayerId, number>;
      guessed: Record<PlayerId, boolean>;
    };

export interface AppState {
  screen: Screen;
  /** 参加者画面の名前（時計回りの席順） */
  names: string[];
  game: Game | null;
  draft: Draft | null;
  /** 直前に確定したお題の、確定する前の途中経過（得点表の「1手戻す」用） */
  undoDraft: Draft | null;
  /** 前回のモード（「同じメンバーでもう一度」用） */
  lastMode: ModeId | null;
}

export const initialState = (): AppState => ({
  screen: 'home',
  names: ['', '', ''],
  game: null,
  draft: null,
  undoDraft: null,
  lastMode: null,
});

export function newDraft(game: Game): Draft {
  switch (game.mode) {
    case 'standard':
      return { mode: 'standard', phase: 'input', strokes: {}, wrongCount: 0 };
    case 'team':
      return { mode: 'team', strokes: {}, correct: {} };
    case 'redwhite': {
      const figureCardUsed: Record<TeamId, boolean> = {};
      for (const t of game.teams) figureCardUsed[t.id] = false;
      return { mode: 'redwhite', phase: 'input', figureCardUsed, strokes: {}, wrongIds: [] };
    }
    case 'duet':
      return { mode: 'duet', strokes: {}, guessed: {} };
  }
}

export function startGame(state: AppState, game: Game): AppState {
  return {
    ...state,
    game,
    draft: newDraft(game),
    undoDraft: null,
    lastMode: game.mode,
    screen: 'play',
  };
}

// ---- 入力 ----

/** その人（チーム戦ではチーム）の画数で 0 を許可するか */
export function allowsZero(game: Game, draft: Draft, id: string): boolean {
  if (draft.mode === 'redwhite') {
    const team = findTeamOf(game.teams, id);
    return !!team && !!draft.figureCardUsed[team.id];
  }
  if (draft.mode === 'duet') return false;
  return game.useFigureCards;
}

/** 今回、画数を入力する人（チーム戦ではチーム）のID */
export function getStrokeTargets(game: Game): string[] {
  const roles = getNextRoles(game);
  return roles.mode === 'team' ? game.teams.map((t) => t.id) : roles.drawerIds;
}

export function setStroke(state: AppState, id: string, value: number | null): AppState {
  const { draft } = state;
  if (!draft) return state;
  const strokes = { ...draft.strokes };
  if (value === null) delete strokes[id];
  else strokes[id] = value;
  return { ...state, draft: { ...draft, strokes } as Draft };
}

export function setFigureCard(state: AppState, teamId: TeamId, used: boolean): AppState {
  const { game, draft } = state;
  if (!game || draft?.mode !== 'redwhite') return state;
  if (used && getFigureCardStock(game)[teamId] <= 0) return state;
  const strokes = { ...draft.strokes };
  if (!used) {
    // 図形カードをやめたら、0画は入力し直してもらう
    const team = game.teams.find((t) => t.id === teamId);
    for (const id of team?.memberIds ?? []) if (strokes[id] === 0) delete strokes[id];
  }
  return {
    ...state,
    draft: { ...draft, strokes, figureCardUsed: { ...draft.figureCardUsed, [teamId]: used } },
  };
}

/** 必要な人数分の画数がそろったか */
export function areStrokesReady(game: Game, draft: Draft): boolean {
  const targets = getStrokeTargets(game);
  if (!targets.every((id) => isValidStrokes(draft.strokes[id], allowsZero(game, draft, id)))) {
    return false;
  }
  return draft.mode !== 'duet' || isDuetTotalOk(targets.map((id) => draft.strokes[id]));
}

/** スタンダードと紅白：入力から判定へ */
export function toJudge(state: AppState): AppState {
  const { game, draft } = state;
  if (!game || !draft || (draft.mode !== 'standard' && draft.mode !== 'redwhite')) return state;
  if (!areStrokesReady(game, draft)) return state;
  return { ...state, draft: { ...draft, phase: 'judge' } };
}

// ---- 判定 ----

export function getStandardOrder(game: Game, draft: Draft): PlayerId[] {
  const roles = getNextRoles(game);
  if (roles.mode !== 'standard' || draft.mode !== 'standard') return [];
  return getStandardRevealOrder(game.players, roles.answererId, draft.strokes);
}

export function getRedWhiteGroups(game: Game, draft: Draft): RevealGroup[] {
  if (draft.mode !== 'redwhite') return [];
  return getRedWhiteRevealGroups(game.players, draft.strokes);
}

/** 紅白：今公開しているグループの番号。全部不正解なら groups.length */
export function getCurrentGroupIndex(groups: RevealGroup[], wrongIds: PlayerId[]): number {
  const i = groups.findIndex((g) => g.drawerIds.some((id) => !wrongIds.includes(id)));
  return i === -1 ? groups.length : i;
}

function pick<T>(record: Record<string, T>, ids: string[]): Record<string, T> {
  const out: Record<string, T> = {};
  for (const id of ids) out[id] = record[id];
  return out;
}

/** 途中経過からお題の記録を作る。correctDrawerId はスタンダードと紅白だけ使う */
export function buildRound(game: Game, draft: Draft, correctDrawerId: PlayerId | null): Round {
  const roles = getNextRoles(game);
  switch (draft.mode) {
    case 'standard':
      if (roles.mode !== 'standard') break;
      return {
        mode: 'standard',
        answererId: roles.answererId,
        strokes: pick(draft.strokes, roles.drawerIds),
        correctDrawerId,
      };
    case 'team': {
      if (roles.mode !== 'team') break;
      const results: Record<TeamId, { strokes: number; correct: boolean }> = {};
      for (const t of game.teams) {
        results[t.id] = { strokes: draft.strokes[t.id], correct: draft.correct[t.id] };
      }
      return { mode: 'team', drawerIds: roles.drawerIds, results };
    }
    case 'redwhite':
      if (roles.mode !== 'redwhite') break;
      return {
        mode: 'redwhite',
        answererIds: roles.answererIds,
        strokes: pick(draft.strokes, roles.drawerIds),
        correctDrawerId,
        figureCardUsed: { ...draft.figureCardUsed },
      };
    case 'duet': {
      const ids = game.players.map((p) => p.id);
      return {
        mode: 'duet',
        strokes: pick(draft.strokes, ids),
        guessedCorrectly: pick(draft.guessed, ids),
      };
    }
  }
  throw new Error('モードと途中経過が合っていません');
}

/** お題を確定して得点表へ進む */
function commit(state: AppState, correctDrawerId: PlayerId | null): AppState {
  const { game, draft } = state;
  if (!game || !draft) return state;
  const round = buildRound(game, draft, correctDrawerId);
  if (validateRound(game, round, game.rounds.length).length > 0) return state;
  return {
    ...state,
    game: { ...game, rounds: [...game.rounds, round] },
    draft: null,
    undoDraft: draft,
    screen: 'score',
  };
}

/** 「正解」。紅白はどの絵かを drawerId で渡す */
export function judgeCorrect(state: AppState, drawerId?: PlayerId): AppState {
  const { game, draft } = state;
  if (!game || !draft) return state;
  if (draft.mode === 'standard' && draft.phase === 'judge') {
    const id = getStandardOrder(game, draft)[draft.wrongCount];
    return id ? commit(state, id) : state;
  }
  if (draft.mode === 'redwhite' && draft.phase === 'judge' && drawerId) {
    const groups = getRedWhiteGroups(game, draft);
    const current = groups[getCurrentGroupIndex(groups, draft.wrongIds)];
    if (!current?.drawerIds.includes(drawerId) || draft.wrongIds.includes(drawerId)) return state;
    return commit(state, drawerId);
  }
  return state;
}

/** 「不正解」。最後の絵も不正解なら、全員0点で確定する */
export function judgeWrong(state: AppState, drawerId?: PlayerId): AppState {
  const { game, draft } = state;
  if (!game || !draft) return state;
  if (draft.mode === 'standard' && draft.phase === 'judge') {
    const order = getStandardOrder(game, draft);
    if (draft.wrongCount >= order.length) return state;
    const next: Draft = { ...draft, wrongCount: draft.wrongCount + 1 };
    const s = { ...state, draft: next };
    return next.wrongCount >= order.length ? commit(s, null) : s;
  }
  if (draft.mode === 'redwhite' && draft.phase === 'judge' && drawerId) {
    const groups = getRedWhiteGroups(game, draft);
    const current = groups[getCurrentGroupIndex(groups, draft.wrongIds)];
    if (!current?.drawerIds.includes(drawerId) || draft.wrongIds.includes(drawerId)) return state;
    const next: Draft = { ...draft, wrongIds: [...draft.wrongIds, drawerId] };
    const s = { ...state, draft: next };
    return getCurrentGroupIndex(groups, next.wrongIds) >= groups.length ? commit(s, null) : s;
  }
  return state;
}

/** 判定画面の「1手戻す」。最初の1手なら入力に戻る */
export function undoStep(state: AppState): AppState {
  const { draft } = state;
  if (!draft) return state;
  if (draft.mode === 'standard' && draft.phase === 'judge') {
    return draft.wrongCount > 0
      ? { ...state, draft: { ...draft, wrongCount: draft.wrongCount - 1 } }
      : { ...state, draft: { ...draft, phase: 'input' } };
  }
  if (draft.mode === 'redwhite' && draft.phase === 'judge') {
    return draft.wrongIds.length > 0
      ? { ...state, draft: { ...draft, wrongIds: draft.wrongIds.slice(0, -1) } }
      : { ...state, draft: { ...draft, phase: 'input' } };
  }
  return state;
}

/** チーム戦：チームの正誤 */
export function setTeamCorrect(state: AppState, teamId: TeamId, correct: boolean): AppState {
  const { draft } = state;
  if (draft?.mode !== 'team') return state;
  return { ...state, draft: { ...draft, correct: { ...draft.correct, [teamId]: correct } } };
}

/** デュエット：その人が相手のお題を当てたか */
export function setGuess(state: AppState, playerId: PlayerId, correct: boolean): AppState {
  const { draft } = state;
  if (draft?.mode !== 'duet') return state;
  return { ...state, draft: { ...draft, guessed: { ...draft.guessed, [playerId]: correct } } };
}

/** チーム戦とデュエット：「確定」を押せるか */
export function canConfirm(game: Game, draft: Draft): boolean {
  if (!areStrokesReady(game, draft)) return false;
  if (draft.mode === 'team') {
    return game.teams.every((t) => typeof draft.correct[t.id] === 'boolean');
  }
  if (draft.mode === 'duet') {
    return game.players.every((p) => typeof draft.guessed[p.id] === 'boolean');
  }
  return false;
}

/** チーム戦とデュエット：「確定」 */
export function confirmRound(state: AppState): AppState {
  const { game, draft } = state;
  if (!game || !draft || !canConfirm(game, draft)) return state;
  return commit(state, null);
}

// ---- 得点表 ----

/** 得点表の「1手戻す」。確定を取り消し、確定する直前の場面に戻る */
export function undoRound(state: AppState): AppState {
  const { game, undoDraft } = state;
  if (!game || !undoDraft || game.rounds.length === 0) return state;
  let draft = undoDraft;
  // 最後の絵の「不正解」で確定していた場合は、その1手も戻す
  if (draft.mode === 'standard' && draft.phase === 'judge') {
    const last = game.rounds[game.rounds.length - 1];
    if (last.mode === 'standard' && last.correctDrawerId === null && draft.wrongCount > 0) {
      draft = { ...draft, wrongCount: draft.wrongCount - 1 };
    }
  }
  if (draft.mode === 'redwhite' && draft.phase === 'judge') {
    const last = game.rounds[game.rounds.length - 1];
    if (last.mode === 'redwhite' && last.correctDrawerId === null) {
      draft = { ...draft, wrongIds: draft.wrongIds.slice(0, -1) };
    }
  }
  return {
    ...state,
    game: { ...game, rounds: game.rounds.slice(0, -1), status: 'playing', endedEarly: false },
    draft,
    undoDraft: null,
    screen: 'play',
  };
}

/** 「次のお題へ」。終了条件を満たしていれば最終結果へ */
export function nextRound(state: AppState): AppState {
  const { game } = state;
  if (!game) return state;
  if (isGameComplete(game)) {
    return {
      ...state,
      game: { ...game, status: 'finished', endedEarly: false },
      draft: null,
      undoDraft: null,
      screen: 'result',
    };
  }
  return { ...state, draft: newDraft(game), undoDraft: null, screen: 'play' };
}

/** 「途中で終了」。その時点の得点で結果を出す */
export function endEarly(state: AppState): AppState {
  const { game } = state;
  if (!game) return state;
  return {
    ...state,
    game: { ...game, status: 'finished', endedEarly: !isGameComplete(game) },
    draft: null,
    undoDraft: null,
    screen: 'result',
  };
}

/** 途中のお題に戻る画面を決める（再開用） */
export function resumeScreen(state: AppState): Screen {
  const { game, draft } = state;
  if (!game) return 'home';
  if (game.status === 'finished') return 'result';
  return draft ? 'play' : 'score';
}

// ---- 過去の記録の修正 ----

/** 過去のお題の記録を直す。チェックに通らなければ何もしない */
export function editRound(state: AppState, index: number, round: Round): AppState {
  const { game } = state;
  if (!game || index < 0 || index >= game.rounds.length) return state;
  const rounds = game.rounds.map((r, i) => (i === index ? round : r));
  const nextGame = { ...game, rounds };
  if (validateRound(nextGame, round, index).length > 0) return state;

  // 図形カードの残りが減って、入力中のお題で使えなくなった場合は外す
  let draft = state.draft;
  if (draft?.mode === 'redwhite') {
    let rw: Extract<Draft, { mode: 'redwhite' }> = draft;
    const stock = getFigureCardStock(nextGame);
    for (const t of nextGame.teams) {
      if (rw.figureCardUsed[t.id] && stock[t.id] <= 0) {
        const strokes: Record<PlayerId, number> = { ...rw.strokes };
        for (const id of t.memberIds) if (strokes[id] === 0) delete strokes[id];
        rw = {
          ...rw,
          phase: 'input',
          wrongIds: [],
          strokes,
          figureCardUsed: { ...rw.figureCardUsed, [t.id]: false },
        };
      }
    }
    draft = rw;
  }
  // 直前のお題を直したら、得点表の「1手戻す」は使えなくする（古い途中経過に戻さない）
  const undoDraft = index === rounds.length - 1 ? null : state.undoDraft;
  return { ...state, game: nextGame, draft, undoDraft };
}

/**
 * 画数を直したあとも「正解の絵」をそのまま使えるか。
 * 公開順（紅白はグループ）が変わったら、選び直してもらう。
 */
export function isRevealOrderSame(game: Game, before: Round, after: Round): boolean {
  if (before.mode === 'standard' && after.mode === 'standard') {
    const a = getStandardRevealOrder(game.players, before.answererId, before.strokes);
    const b = getStandardRevealOrder(game.players, after.answererId, after.strokes);
    return a.join() === b.join();
  }
  if (before.mode === 'redwhite' && after.mode === 'redwhite') {
    const key = (r: typeof before) =>
      getRedWhiteRevealGroups(game.players, r.strokes)
        .map((g) => g.drawerIds.join('+'))
        .join('>');
    return key(before) === key(after);
  }
  return true;
}
