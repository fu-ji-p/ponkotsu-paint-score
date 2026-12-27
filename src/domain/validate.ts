import { getFigureCardStock, getNextRoles } from './roles';
import { DUET_MAX_TOTAL_STROKES, STROKES_MAX, STROKES_MIN } from './rules';
import { findTeamOf } from './score';
import type { Game, Round } from './types';

/** 画数の下限。図形カードを使ったお題は、図形だけの絵がありえるので 0 */
export const minStrokes = (figureCard: boolean) => (figureCard ? 0 : STROKES_MIN);

/** 画数は 1〜99 の整数（図形カードを使ったお題は 0 も可） */
export function isValidStrokes(value: unknown, figureCard = false): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minStrokes(figureCard) &&
    value <= STROKES_MAX
  );
}

/** デュエットの画数の合計が上限以内か */
export function isDuetTotalOk(strokes: number[]): boolean {
  return strokes.reduce((a, b) => a + b, 0) <= DUET_MAX_TOTAL_STROKES;
}

/**
 * 1つのお題の記録が正しいかを調べる。問題がなければ空配列。
 * roundIndex はそのお題の番号（0始まり）。過去の記録の修正でも同じチェックを使う。
 */
export function validateRound(game: Game, round: Round, roundIndex: number): string[] {
  const errors: string[] = [];
  if (round.mode !== game.mode) return ['モードが違います'];
  const roles = getNextRoles(game, roundIndex);

  switch (round.mode) {
    case 'standard': {
      if (roles.mode !== 'standard') break;
      for (const id of roles.drawerIds) {
        if (!isValidStrokes(round.strokes[id], game.useFigureCards)) {
          errors.push('画数が正しくない人がいます');
          break;
        }
      }
      if (round.correctDrawerId !== null && !roles.drawerIds.includes(round.correctDrawerId)) {
        errors.push('正解の絵を選び直してください');
      }
      break;
    }
    case 'team': {
      for (const t of game.teams) {
        const r = round.results[t.id];
        if (!r || !isValidStrokes(r.strokes, game.useFigureCards) || typeof r.correct !== 'boolean') {
          errors.push('画数か正誤が入っていないチームがあります');
          break;
        }
      }
      break;
    }
    case 'redwhite': {
      if (roles.mode !== 'redwhite') break;
      const stock = getFigureCardStock(game, roundIndex);
      for (const t of game.teams) {
        if (round.figureCardUsed[t.id] && stock[t.id] <= 0) {
          errors.push('図形カードが足りません');
          break;
        }
      }
      for (const id of roles.drawerIds) {
        const team = findTeamOf(game.teams, id);
        const figure = !!team && !!round.figureCardUsed[team.id];
        if (!isValidStrokes(round.strokes[id], figure)) {
          errors.push('画数が正しくない人がいます');
          break;
        }
      }
      if (round.correctDrawerId !== null && !roles.drawerIds.includes(round.correctDrawerId)) {
        errors.push('正解の絵を選び直してください');
      }
      break;
    }
    case 'duet': {
      const values = game.players.map((p) => round.strokes[p.id]);
      if (!values.every((v) => isValidStrokes(v))) {
        errors.push('画数が正しくありません');
      } else if (!isDuetTotalOk(values)) {
        errors.push(`画数の合計は${DUET_MAX_TOTAL_STROKES}までです`);
      }
      if (!game.players.every((p) => typeof round.guessedCorrectly[p.id] === 'boolean')) {
        errors.push('正誤が入っていません');
      }
      break;
    }
  }
  return errors;
}
