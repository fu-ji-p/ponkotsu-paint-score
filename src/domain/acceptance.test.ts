// 仕様書 6.1「得点計算」の受け入れテスト
import { describe, expect, it } from 'vitest';
import {
  DUET_KEY,
  DUET_RANK_LABEL,
  buildTeams,
  createGame,
  getAvailableModes,
  getDuetRank,
  getFigureCardStock,
  getNextRoles,
  getRedWhiteRevealGroups,
  getStandardRevealOrder,
  getTeamCountOptions,
  getTotals,
  getWinners,
  isDuetTotalOk,
  isGameComplete,
  scoreRound,
  validateRound,
  type DuetRound,
  type Game,
  type Player,
  type RedWhiteRound,
  type StandardRound,
  type TeamRound,
} from './index';

const people = (names: string): Player[] => [...names].map((n) => ({ id: n, name: n }));

function standardGame(names = 'ABCDE', first = 'A'): Game {
  return createGame({
    id: 'g',
    mode: 'standard',
    players: people(names),
    teams: [],
    firstAnswererId: first,
    totalRounds: 0,
    useFigureCards: false,
  });
}

const S_STROKES = { B: 3, C: 9, D: 14, E: 20 };
const sRound = (correctDrawerId: string | null): StandardRound => ({
  mode: 'standard',
  answererId: 'A',
  strokes: S_STROKES,
  correctDrawerId,
});

describe('スタンダード', () => {
  const game = standardGame();

  it('S1: Dの絵で正解 → 公開順B→C→D、D+2、A+2、他は0', () => {
    const order = getStandardRevealOrder(game.players, 'A', S_STROKES);
    expect(order).toEqual(['B', 'C', 'D', 'E']);
    expect(order.slice(0, order.indexOf('D') + 1)).toEqual(['B', 'C', 'D']);
    expect(scoreRound(game, sRound('D'))).toEqual({ A: 2, B: 0, C: 0, D: 2, E: 0 });
  });

  it('S2: Bの絵で正解 → B+2、A+3', () => {
    expect(scoreRound(game, sRound('B'))).toEqual({ A: 3, B: 2, C: 0, D: 0, E: 0 });
  });

  it('S3: Eの絵で正解 → E+2、A+1', () => {
    expect(scoreRound(game, sRound('E'))).toEqual({ A: 1, B: 0, C: 0, D: 0, E: 2 });
  });

  it('S4: 最後まで不正解 → 全員0', () => {
    expect(scoreRound(game, sRound(null))).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 0 });
  });

  it('S5: 回答者C、残り全員5画 → 公開順D→E→A→B', () => {
    const order = getStandardRevealOrder(game.players, 'C', { A: 5, B: 5, D: 5, E: 5 });
    expect(order).toEqual(['D', 'E', 'A', 'B']);
  });

  it('S6: 5人、最初の回答者がD → D→E→A→B→Cの5回で終了', () => {
    const g = standardGame('ABCDE', 'D');
    expect(g.totalRounds).toBe(5);
    const answerers: string[] = [];
    while (!isGameComplete(g)) {
      const roles = getNextRoles(g);
      if (roles.mode !== 'standard') throw new Error('mode');
      answerers.push(roles.answererId);
      g.rounds.push({
        mode: 'standard',
        answererId: roles.answererId,
        strokes: Object.fromEntries(roles.drawerIds.map((id) => [id, 5])),
        correctDrawerId: null,
      });
    }
    expect(answerers).toEqual(['D', 'E', 'A', 'B', 'C']);
  });

  it('同点の最高得点は全員が勝者（C1）', () => {
    const g = standardGame();
    g.rounds.push(sRound('D')); // A+2, D+2
    expect(getWinners(g).sort()).toEqual(['A', 'D']);
  });
});

describe('みんなでチーム戦', () => {
  const players = people('ABCDEF');
  const teams = buildTeams(players, { A: 0, B: 0, C: 1, D: 1, E: 2, F: 2 }, ['赤', '青', '黄']);
  const game = createGame({
    id: 'g',
    mode: 'team',
    players,
    teams,
    firstAnswererId: null,
    totalRounds: 4,
    useFigureCards: false,
  });
  const [red, blue, yellow] = teams.map((t) => t.id);
  const tRound = (r: [number, boolean][]): TeamRound => ({
    mode: 'team',
    drawerIds: { [red]: 'A', [blue]: 'C', [yellow]: 'E' },
    results: {
      [red]: { strokes: r[0][0], correct: r[0][1] },
      [blue]: { strokes: r[1][0], correct: r[1][1] },
      [yellow]: { strokes: r[2][0], correct: r[2][1] },
    },
  });

  it('T1: 赤5正解、青5正解、黄8正解 → 赤2、青2、黄1', () => {
    expect(scoreRound(game, tRound([[5, true], [5, true], [8, true]]))).toEqual({
      [red]: 2,
      [blue]: 2,
      [yellow]: 1,
    });
  });

  it('T2: 赤3不正解、青7正解、黄9正解 → 赤0、青2、黄1', () => {
    expect(scoreRound(game, tRound([[3, false], [7, true], [9, true]]))).toEqual({
      [red]: 0,
      [blue]: 2,
      [yellow]: 1,
    });
  });

  it('T3: 全チーム不正解 → 全チーム0', () => {
    expect(scoreRound(game, tRound([[3, false], [7, false], [9, false]]))).toEqual({
      [red]: 0,
      [blue]: 0,
      [yellow]: 0,
    });
  });

  it('描く人はお題ごとにチーム内で交代する', () => {
    expect(getNextRoles(game, 0)).toMatchObject({ drawerIds: { [red]: 'A', [blue]: 'C' } });
    expect(getNextRoles(game, 1)).toMatchObject({ drawerIds: { [red]: 'B', [blue]: 'D' } });
    expect(getNextRoles(game, 2)).toMatchObject({ drawerIds: { [red]: 'A', [blue]: 'C' } });
  });

  it('チーム数は 6〜7人で2〜3、8人以上で2〜4', () => {
    expect(getTeamCountOptions('team', 6)).toEqual([2, 3]);
    expect(getTeamCountOptions('team', 7)).toEqual([2, 3]);
    expect(getTeamCountOptions('team', 8)).toEqual([2, 3, 4]);
    expect(getTeamCountOptions('team', 12)).toEqual([2, 3, 4]);
  });
});

function redWhiteGame(names: string, split: Record<string, number>, useFigureCards = false): Game {
  const players = people(names);
  return createGame({
    id: 'g',
    mode: 'redwhite',
    players,
    teams: buildTeams(players, split, ['チーム1', 'チーム2']),
    firstAnswererId: null,
    totalRounds: 6,
    useFigureCards,
  });
}

describe('紅白チーム戦', () => {
  const split = { A: 0, B: 0, C: 0, D: 1, E: 1, F: 1 };
  const game = redWhiteGame('ABCDEF', split);

  it('R1: 公開は[B]→[C・E]。チーム2 +1、チーム1は0、Fは公開しない', () => {
    const roles = getNextRoles(game, 0);
    expect(roles).toMatchObject({ answererIds: { t1: 'A', t2: 'D' }, drawerIds: ['B', 'C', 'E', 'F'] });

    const strokes = { B: 3, C: 4, E: 4, F: 5 };
    const groups = getRedWhiteRevealGroups(game.players, strokes);
    expect(groups.map((g) => g.drawerIds)).toEqual([['B'], ['C', 'E'], ['F']]);

    const round: RedWhiteRound = {
      mode: 'redwhite',
      answererIds: { t1: 'A', t2: 'D' },
      strokes,
      correctDrawerId: 'E',
      figureCardUsed: { t1: false, t2: false },
    };
    expect(scoreRound(game, round)).toEqual({ t1: 0, t2: 1 });
    // Eは2グループ目なので、3グループ目のFは公開しない
    const revealed = groups.slice(0, groups.findIndex((g) => g.drawerIds.includes('E')) + 1);
    expect(revealed.flatMap((g) => g.drawerIds)).not.toContain('F');
  });

  it('R2: 全員4画 → 4枚を同時に公開。AとDは2回ずつ答えられる', () => {
    const groups = getRedWhiteRevealGroups(game.players, { B: 4, C: 4, E: 4, F: 4 });
    expect(groups).toEqual([{ strokes: 4, drawerIds: ['B', 'C', 'E', 'F'] }]);
    const inTeam = (teamIdx: number) =>
      groups[0].drawerIds.filter((id) => game.teams[teamIdx].memberIds.includes(id)).length;
    expect(inTeam(0)).toBe(2);
    expect(inTeam(1)).toBe(2);
  });

  it('R3: 5人（3対2） → 図形カードは自動でオン。3人チームに2枚、2人チームに6枚', () => {
    const g = redWhiteGame('ABCDE', { A: 0, B: 0, C: 0, D: 1, E: 1 }, false);
    expect(g.useFigureCards).toBe(true);
    expect(getFigureCardStock(g)).toEqual({ t1: 2, t2: 6 });
  });

  it('R4: 6人（3対3）、図形カードあり → 4枚ずつ', () => {
    const g = redWhiteGame('ABCDEF', split, true);
    expect(getFigureCardStock(g)).toEqual({ t1: 4, t2: 4 });
  });

  it('使った図形カードは戻らず、0枚になったら使えない', () => {
    const g = redWhiteGame('ABCDE', { A: 0, B: 0, C: 0, D: 1, E: 1 });
    const round = (i: number): RedWhiteRound => {
      const roles = getNextRoles(g, i);
      if (roles.mode !== 'redwhite') throw new Error('mode');
      return {
        mode: 'redwhite',
        answererIds: roles.answererIds,
        strokes: Object.fromEntries(roles.drawerIds.map((id) => [id, 0])),
        correctDrawerId: null,
        figureCardUsed: { t1: true, t2: true },
      };
    };
    g.rounds.push(round(0), round(1));
    expect(getFigureCardStock(g)).toEqual({ t1: 0, t2: 4 });
    expect(validateRound(g, round(2), 2)).toContain('図形カードが足りません');
    // 図形カードを使ったチームだけ 0画を許可する
    expect(validateRound(g, { ...round(2), figureCardUsed: { t1: false, t2: true } }, 2)).toContain(
      '画数が正しくない人がいます',
    );
  });

  it('図形カードなしで人数が同じなら、残りは0枚', () => {
    expect(getFigureCardStock(game)).toEqual({ t1: 0, t2: 0 });
  });
});

describe('デュエット', () => {
  const game = createGame({
    id: 'g',
    mode: 'duet',
    players: people('AB'),
    teams: [],
    firstAnswererId: null,
    totalRounds: 0,
    useFigureCards: true,
  });
  const dRound = (a: boolean, b: boolean): DuetRound => ({
    mode: 'duet',
    strokes: { A: 8, B: 7 },
    guessedCorrectly: { A: a, B: b },
  });
  const play = (rounds: DuetRound[]) => getTotals({ ...game, rounds })[DUET_KEY];
  const times = (n: number, r: DuetRound) => Array.from({ length: n }, () => r);

  it('7セットで、図形カードは使わない', () => {
    expect(game.totalRounds).toBe(7);
    expect(game.useFigureCards).toBe(false);
  });

  it('D1: 8画と7画 → 合計15で進める', () => {
    expect(isDuetTotalOk([8, 7])).toBe(true);
    expect(validateRound(game, dRound(true, true), 0)).toEqual([]);
  });

  it('D2: 8画と8画 → 合計16で進めない', () => {
    expect(isDuetTotalOk([8, 8])).toBe(false);
    const round = { ...dRound(true, true), strokes: { A: 8, B: 8 } };
    expect(validateRound(game, round, 0)).not.toEqual([]);
  });

  it('D3: 7セットすべて2人とも正解 → 21点、最高のコンビ', () => {
    const total = play(times(7, dRound(true, true)));
    expect(total).toBe(21);
    expect(DUET_RANK_LABEL[getDuetRank(total)]).toBe('最高のコンビ');
  });

  it('D4: 2人とも正解6回、1人だけ正解1回 → 19点、一流', () => {
    const total = play([...times(6, dRound(true, true)), dRound(true, false)]);
    expect(total).toBe(19);
    expect(DUET_RANK_LABEL[getDuetRank(total)]).toBe('一流');
  });

  it('D5: 1人だけ正解5回、2人とも不正解2回 → 5点、もう一度挑戦', () => {
    const total = play([...times(5, dRound(false, true)), ...times(2, dRound(false, false))]);
    expect(total).toBe(5);
    expect(DUET_RANK_LABEL[getDuetRank(total)]).toBe('もう一度挑戦');
  });

  it('評価の境界', () => {
    expect(getDuetRank(20)).toBe('great');
    expect(getDuetRank(16)).toBe('great');
    expect(getDuetRank(15)).toBe('normal');
    expect(getDuetRank(6)).toBe('normal');
    expect(getDuetRank(0)).toBe('retry');
  });
});

describe('設定', () => {
  it('C5: 7人ならチーム戦と紅白だけを選べる', () => {
    expect(getAvailableModes(7)).toEqual(['team', 'redwhite']);
  });

  it('人数ごとの遊べるモード', () => {
    expect(getAvailableModes(2)).toEqual(['duet']);
    expect(getAvailableModes(3)).toEqual(['standard']);
    expect(getAvailableModes(4)).toEqual(['standard', 'redwhite']);
    expect(getAvailableModes(6)).toEqual(['standard', 'team', 'redwhite']);
    expect(getAvailableModes(8)).toEqual(['team']);
  });
});
