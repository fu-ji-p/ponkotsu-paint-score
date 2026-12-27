import { getStandardRevealOrder } from './reveal';
import {
  DUET_BOTH_POINTS,
  DUET_KEY,
  DUET_ONE_POINTS,
  REDWHITE_POINTS,
  STANDARD_DRAWER_POINTS,
  TEAM_BEST_POINTS,
  TEAM_CORRECT_POINTS,
} from './rules';
import type { Game, PlayerId, Round, Scores, Team } from './types';

type GameShape = Pick<Game, 'mode' | 'players' | 'teams'>;

/** スタンダードの回答者の得点。position は 1 始まりの公開順 */
export const answererPoints = (position: number) =>
  position === 1 ? 3 : position <= 3 ? 2 : 1;

/** 得点を持つ単位（人・チーム・デュエットのペア）のID一覧 */
export function getScoreKeys(game: GameShape): string[] {
  switch (game.mode) {
    case 'standard':
      return game.players.map((p) => p.id);
    case 'team':
    case 'redwhite':
      return game.teams.map((t) => t.id);
    case 'duet':
      return [DUET_KEY];
  }
}

export function findTeamOf(teams: Team[], playerId: PlayerId): Team | undefined {
  return teams.find((t) => t.memberIds.includes(playerId));
}

/** 1つのお題の得点を人またはチームごとに返す（0点も含む） */
export function scoreRound(game: GameShape, round: Round): Scores {
  const scores: Scores = {};
  for (const key of getScoreKeys(game)) scores[key] = 0;

  switch (round.mode) {
    case 'standard': {
      if (round.correctDrawerId === null) break;
      const order = getStandardRevealOrder(game.players, round.answererId, round.strokes);
      const position = order.indexOf(round.correctDrawerId) + 1;
      if (position === 0) break;
      scores[round.correctDrawerId] = STANDARD_DRAWER_POINTS;
      scores[round.answererId] = answererPoints(position);
      break;
    }
    case 'team': {
      // 最少画数は正解したチームだけで比べる
      const correct = Object.entries(round.results).filter(([, r]) => r.correct);
      if (correct.length === 0) break;
      const best = Math.min(...correct.map(([, r]) => r.strokes));
      for (const [teamId, r] of correct) {
        scores[teamId] = r.strokes === best ? TEAM_BEST_POINTS : TEAM_CORRECT_POINTS;
      }
      break;
    }
    case 'redwhite': {
      if (round.correctDrawerId === null) break;
      const team = findTeamOf(game.teams, round.correctDrawerId);
      if (team) scores[team.id] = REDWHITE_POINTS;
      break;
    }
    case 'duet': {
      const hits = Object.values(round.guessedCorrectly).filter(Boolean).length;
      scores[DUET_KEY] = hits >= 2 ? DUET_BOTH_POINTS : hits === 1 ? DUET_ONE_POINTS : 0;
      break;
    }
  }
  return scores;
}

/** 全お題の合計を返す */
export function getTotals(game: Pick<Game, 'mode' | 'players' | 'teams' | 'rounds'>): Scores {
  const totals: Scores = {};
  for (const key of getScoreKeys(game)) totals[key] = 0;
  for (const round of game.rounds) {
    const s = scoreRound(game, round);
    for (const key of Object.keys(totals)) totals[key] += s[key] ?? 0;
  }
  return totals;
}

/** 最高得点の人またはチームをすべて返す。デュエットは勝敗がないので空 */
export function getWinners(game: Pick<Game, 'mode' | 'players' | 'teams' | 'rounds'>): string[] {
  if (game.mode === 'duet') return [];
  const totals = getTotals(game);
  const keys = Object.keys(totals);
  if (keys.length === 0) return [];
  const max = Math.max(...keys.map((k) => totals[k]));
  return keys.filter((k) => totals[k] === max);
}

export interface RankedEntry {
  key: string;
  total: number;
  /** 同点は同じ順位（1, 1, 3 …） */
  rank: number;
}

/** 得点の高い順に並べ、順位を付ける */
export function getRanking(totals: Scores): RankedEntry[] {
  const sorted = Object.keys(totals)
    .map((key) => ({ key, total: totals[key] }))
    .sort((a, b) => b.total - a.total);
  return sorted.map((e) => ({
    ...e,
    rank: sorted.findIndex((x) => x.total === e.total) + 1,
  }));
}

export type DuetRank = 'best' | 'great' | 'normal' | 'retry';

/** デュエットの合計点から4段階の評価を返す */
export function getDuetRank(total: number): DuetRank {
  if (total >= 21) return 'best';
  if (total >= 16) return 'great';
  if (total >= 6) return 'normal';
  return 'retry';
}

export const DUET_RANK_LABEL: Record<DuetRank, string> = {
  best: '最高のコンビ',
  great: '一流',
  normal: 'ふつう',
  retry: 'もう一度挑戦',
};
