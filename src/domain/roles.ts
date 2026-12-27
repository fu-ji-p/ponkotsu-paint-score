import {
  FIGURE_CARDS_EVEN,
  FIGURE_CARDS_LARGER_TEAM,
  FIGURE_CARDS_SMALLER_TEAM,
} from './rules';
import type { Game, PlayerId, Team, TeamId } from './types';

export type Roles =
  | { mode: 'standard'; answererId: PlayerId; drawerIds: PlayerId[] }
  | { mode: 'team'; drawerIds: Record<TeamId, PlayerId> }
  | { mode: 'redwhite'; answererIds: Record<TeamId, PlayerId>; drawerIds: PlayerId[] }
  | { mode: 'duet'; drawerIds: PlayerId[] };

type RoleGame = Pick<Game, 'mode' | 'players' | 'teams' | 'firstAnswererId' | 'rounds'>;

/**
 * お題 roundIndex（0始まり）の回答者または描く人を返す。
 * 省略すると次のお題（確定済みのお題数）になる。
 */
export function getNextRoles(game: RoleGame, roundIndex: number = game.rounds.length): Roles {
  const i = roundIndex;
  switch (game.mode) {
    case 'standard': {
      const n = game.players.length;
      const start = Math.max(
        0,
        game.players.findIndex((p) => p.id === game.firstAnswererId),
      );
      const answererId = game.players[(start + i) % n].id;
      return {
        mode: 'standard',
        answererId,
        drawerIds: game.players.filter((p) => p.id !== answererId).map((p) => p.id),
      };
    }
    case 'team': {
      const drawerIds: Record<TeamId, PlayerId> = {};
      for (const t of game.teams) drawerIds[t.id] = t.memberIds[i % t.memberIds.length];
      return { mode: 'team', drawerIds };
    }
    case 'redwhite': {
      // 人数差があっても、チームごとに別々に回す
      const answererIds: Record<TeamId, PlayerId> = {};
      for (const t of game.teams) answererIds[t.id] = t.memberIds[i % t.memberIds.length];
      const answerers = new Set(Object.values(answererIds));
      return {
        mode: 'redwhite',
        answererIds,
        drawerIds: game.players.filter((p) => !answerers.has(p.id)).map((p) => p.id),
      };
    }
    case 'duet':
      return { mode: 'duet', drawerIds: game.players.map((p) => p.id) };
  }
}

/** 紅白で最初に配る図形カードの枚数 */
export function getFigureCardInitial(teams: Team[]): Record<TeamId, number> {
  const result: Record<TeamId, number> = {};
  if (teams.length !== 2) return result;
  const [a, b] = teams;
  if (a.memberIds.length === b.memberIds.length) {
    result[a.id] = FIGURE_CARDS_EVEN;
    result[b.id] = FIGURE_CARDS_EVEN;
  } else {
    const aIsLarger = a.memberIds.length > b.memberIds.length;
    result[a.id] = aIsLarger ? FIGURE_CARDS_LARGER_TEAM : FIGURE_CARDS_SMALLER_TEAM;
    result[b.id] = aIsLarger ? FIGURE_CARDS_SMALLER_TEAM : FIGURE_CARDS_LARGER_TEAM;
  }
  return result;
}

/**
 * 紅白の図形カードの残り枚数をチームごとに返す。
 * 仮決め：使ったカードは戻らない。
 * skipRoundIndex を渡すと、そのお題で使った分は数えない（記録の修正用）。
 */
export function getFigureCardStock(
  game: Pick<Game, 'mode' | 'teams' | 'useFigureCards' | 'rounds'>,
  skipRoundIndex?: number,
): Record<TeamId, number> {
  const stock: Record<TeamId, number> = {};
  for (const t of game.teams) stock[t.id] = 0;
  if (game.mode !== 'redwhite' || !game.useFigureCards) return stock;
  Object.assign(stock, getFigureCardInitial(game.teams));
  game.rounds.forEach((round, i) => {
    if (i === skipRoundIndex || round.mode !== 'redwhite') return;
    for (const t of game.teams) if (round.figureCardUsed[t.id]) stock[t.id] -= 1;
  });
  return stock;
}

/** 終了条件を満たしたか */
export function isGameComplete(game: Pick<Game, 'rounds' | 'totalRounds'>): boolean {
  return game.rounds.length >= game.totalRounds;
}
