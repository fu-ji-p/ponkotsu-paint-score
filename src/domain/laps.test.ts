// 何周するかの選択（仕様書への追加）
import { describe, expect, it } from 'vitest';
import { createGame, getDefaultTotalRounds, getLapOptions, getLapSize, getNextRoles, type ModeId, type Player } from './index';

const people = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `${i + 1}` }));
const make = (mode: ModeId, n: number, laps?: number) =>
  createGame({
    id: 'g', mode, players: people(n), teams: [], firstAnswererId: 'p1', totalRounds: 0, laps, useFigureCards: false,
  });

describe('何周するか', () => {
  it('スタンダードは 人数×周数。省略や範囲外は1周', () => {
    expect(make('standard', 4).totalRounds).toBe(4);
    expect(make('standard', 4, 3).totalRounds).toBe(12);
    expect(make('standard', 6, 5).totalRounds).toBe(30);
    for (const bad of [0, 6, 1.5]) expect(make('standard', 4, bad).totalRounds).toBe(4);
  });

  it('2周なら、全員がちょうど2回ずつ回答者になる', () => {
    const g = make('standard', 3, 2);
    const ids = Array.from({ length: g.totalRounds }, (_, i) => {
      const r = getNextRoles(g, i);
      return r.mode === 'standard' ? r.answererId : '';
    });
    expect(ids).toEqual(['p1', 'p2', 'p3', 'p1', 'p2', 'p3']);
  });

  it('チーム戦の1周は多いチームの人数。初期値は2周のまま', () => {
    expect(getLapSize('redwhite', 7, [4, 3])).toBe(4);
    expect(getDefaultTotalRounds('redwhite', 7, [4, 3])).toBe(8);
  });

  it('選べる周数は、お題数が30を超えない範囲。デュエットは選べず7セット', () => {
    expect(getLapOptions('team', 6)).toEqual([1, 2, 3, 4, 5]);
    expect(getLapOptions('team', 10)).toEqual([1, 2, 3]);
    expect(getLapOptions('duet', 7)).toEqual([]);
    expect(make('duet', 2, 3).totalRounds).toBe(7);
  });
});
