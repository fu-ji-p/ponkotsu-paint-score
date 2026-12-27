// 仕様書 6.2「進行と保存」のうち、画面を使わずに確かめられる部分
import { describe, expect, it } from 'vitest';
import {
  buildTeams,
  createGame,
  getRanking,
  getTotals,
  getWinners,
  type Game,
  type Player,
  type StandardRound,
} from '../domain';
import {
  editRound,
  endEarly,
  getRedWhiteGroups,
  getCurrentGroupIndex,
  initialState,
  isRevealOrderSame,
  judgeCorrect,
  judgeWrong,
  nextRound,
  setFigureCard,
  setStroke,
  startGame,
  toJudge,
  undoRound,
  undoStep,
  type AppState,
} from './flow';
import { KEY_GAME, KEY_PROGRESS, loadState, saveState } from './storage';

const people = (names: string): Player[] => [...names].map((n) => ({ id: n, name: n }));

function standard(names = 'ABCDE'): Game {
  return createGame({
    id: 'g',
    mode: 'standard',
    players: people(names),
    teams: [],
    firstAnswererId: names[0],
    totalRounds: 0,
    useFigureCards: false,
  });
}

function enter(state: AppState, strokes: Record<string, number>): AppState {
  let s = state;
  for (const [id, v] of Object.entries(strokes)) s = setStroke(s, id, v);
  return toJudge(s);
}

function memoryStore() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe('スタンダードの進行', () => {
  it('画数がそろうまで判定に進めない', () => {
    let s = startGame(initialState(), standard());
    s = setStroke(s, 'B', 3);
    expect(toJudge(s).draft).toMatchObject({ phase: 'input' });
  });

  it('不正解→不正解→正解で、3枚目の人と回答者に得点が入る', () => {
    let s = enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 });
    s = judgeWrong(judgeWrong(s));
    expect(s.draft).toMatchObject({ wrongCount: 2 });
    s = judgeCorrect(s);
    expect(s.screen).toBe('score');
    expect(getTotals(s.game!)).toEqual({ A: 2, B: 0, C: 0, D: 2, E: 0 });
  });

  it('最後の人も不正解なら、全員0点で得点表へ進む', () => {
    let s = enter(startGame(initialState(), standard('ABC')), { B: 3, C: 9 });
    s = judgeWrong(judgeWrong(s));
    expect(s.screen).toBe('score');
    expect(s.game!.rounds[0]).toMatchObject({ correctDrawerId: null });
    // 1手戻すと、最後の絵の判定に戻る
    s = undoRound(s);
    expect(s.screen).toBe('play');
    expect(s.draft).toMatchObject({ phase: 'judge', wrongCount: 1 });
  });

  it('C4: 「正解」の直後に「1手戻す」→ 得点が消え、判定画面に戻る', () => {
    let s = enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 });
    s = judgeCorrect(judgeWrong(s));
    expect(getTotals(s.game!).C).toBe(2);
    s = undoRound(s);
    expect(s.screen).toBe('play');
    expect(s.game!.rounds).toHaveLength(0);
    expect(getTotals(s.game!)).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 0 });
    expect(s.draft).toMatchObject({ phase: 'judge', wrongCount: 1 });
  });

  it('判定の「1手戻す」は1枚ずつ戻り、最初は入力に戻る', () => {
    let s = enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 });
    s = undoStep(judgeWrong(s));
    expect(s.draft).toMatchObject({ phase: 'judge', wrongCount: 0 });
    expect(undoStep(s).draft).toMatchObject({ phase: 'input', strokes: { B: 3 } });
  });

  it('C1: 終了時に最高得点が2人なら、2人とも勝者', () => {
    let s = startGame(initialState(), standard('ABC'));
    // A が回答者、B の絵で3枚目…ではなく1枚目で正解 → A3, B2
    s = judgeCorrect(enter(s, { B: 1, C: 2 }));
    // B が回答者、C の絵が1枚目で正解 → B3, C2
    s = judgeCorrect(enter(nextRound(s), { C: 1, A: 2 }));
    // C が回答者、A の絵が1枚目で正解 → C3, A2
    s = judgeCorrect(enter(nextRound(s), { A: 1, B: 2 }));
    s = nextRound(s);
    expect(s.screen).toBe('result');
    expect(s.game!.status).toBe('finished');
    expect(getTotals(s.game!)).toEqual({ A: 5, B: 5, C: 5 });
    expect(getWinners(s.game!)).toEqual(['A', 'B', 'C']);
  });

  it('途中で終了すると、その時点の得点で結果を出す', () => {
    let s = judgeCorrect(enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 }));
    s = endEarly(s);
    expect(s.screen).toBe('result');
    expect(s.game).toMatchObject({ status: 'finished', endedEarly: true });
    expect(getWinners(s.game!)).toEqual(['A']);
  });
});

describe('過去の記録の修正', () => {
  it('C2: 1つ目の正誤を3つ目の途中で直す → 累計と順位が変わり、途中の入力は残る', () => {
    let s = startGame(initialState(), standard());
    s = judgeCorrect(enter(s, { B: 3, C: 9, D: 14, E: 20 })); // A3, B2
    s = judgeCorrect(enter(nextRound(s), { A: 5, C: 6, D: 7, E: 8 })); // B が回答者: B3, A2
    s = nextRound(s);
    s = setStroke(setStroke(s, 'A', 4), 'B', 6); // 3つ目の途中
    expect(getTotals(s.game!)).toMatchObject({ A: 5, B: 5 });

    const first = s.game!.rounds[0] as StandardRound;
    s = editRound(s, 0, { ...first, correctDrawerId: 'E' }); // 4枚目で正解に直す → A1, E2
    expect(getTotals(s.game!)).toEqual({ A: 3, B: 3, C: 0, D: 0, E: 2 });
    expect(getRanking(getTotals(s.game!)).map((e) => [e.key, e.rank])).toEqual([
      ['A', 1],
      ['B', 1],
      ['E', 3],
      ['C', 4],
      ['D', 4],
    ]);
    expect(s.draft).toMatchObject({ phase: 'input', strokes: { A: 4, B: 6 } });
  });

  it('チェックに通らない修正は受け付けない', () => {
    let s = judgeCorrect(enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 }));
    const first = s.game!.rounds[0] as StandardRound;
    const edited = editRound(s, 0, { ...first, strokes: { ...first.strokes, B: 0 } });
    expect(edited).toBe(s);
    s = editRound(s, 0, { ...first, strokes: { ...first.strokes, B: 99 } });
    expect((s.game!.rounds[0] as StandardRound).strokes.B).toBe(99);
  });

  it('画数を直して公開順が変わったら、正解の絵を選び直す', () => {
    const game = standard();
    const before: StandardRound = {
      mode: 'standard',
      answererId: 'A',
      strokes: { B: 3, C: 9, D: 14, E: 20 },
      correctDrawerId: 'C',
    };
    expect(isRevealOrderSame(game, before, { ...before, strokes: { B: 4, C: 9, D: 14, E: 20 } })).toBe(true);
    expect(isRevealOrderSame(game, before, { ...before, strokes: { B: 10, C: 9, D: 14, E: 20 } })).toBe(false);
  });

  it('終了済みのゲームを直すと、勝者も計算し直す', () => {
    let s = startGame(initialState(), standard('ABC'));
    s = judgeCorrect(enter(s, { B: 1, C: 2 }));
    s = judgeCorrect(enter(nextRound(s), { C: 1, A: 2 }));
    s = judgeCorrect(enter(nextRound(s), { A: 1, B: 2 }));
    s = nextRound(s);
    expect(getWinners(s.game!)).toHaveLength(3);
    const last = s.game!.rounds[2] as StandardRound;
    s = editRound(s, 2, { ...last, correctDrawerId: null });
    expect(s.game!.status).toBe('finished');
    expect(getWinners(s.game!)).toEqual(['B']);
  });
});

describe('紅白の進行', () => {
  const players = people('ABCDEF');
  const game = () =>
    createGame({
      id: 'g',
      mode: 'redwhite',
      players,
      teams: buildTeams(players, { A: 0, B: 0, C: 0, D: 1, E: 1, F: 1 }, ['あか', 'しろ']),
      firstAnswererId: null,
      totalRounds: 6,
      useFigureCards: true,
    });

  it('R1: まとまりの中がすべて不正解なら次へ進み、正解したチームに1点', () => {
    let s = enter(startGame(initialState(), game()), { B: 3, C: 4, E: 4, F: 5 });
    const groups = getRedWhiteGroups(s.game!, s.draft!);
    s = judgeWrong(s, 'B');
    expect(getCurrentGroupIndex(groups, (s.draft as { wrongIds: string[] }).wrongIds)).toBe(1);
    // まだ公開していない絵は判定できない
    expect(judgeCorrect(s, 'F')).toBe(s);
    s = judgeCorrect(judgeWrong(s, 'C'), 'E');
    expect(s.screen).toBe('score');
    expect(getTotals(s.game!)).toEqual({ t1: 0, t2: 1 });
  });

  it('全部の絵が不正解なら両チーム0点。1手戻すと最後の絵に戻る', () => {
    let s = enter(startGame(initialState(), game()), { B: 4, C: 4, E: 4, F: 4 });
    for (const id of ['B', 'E', 'C', 'F']) s = judgeWrong(s, id);
    expect(s.screen).toBe('score');
    expect(getTotals(s.game!)).toEqual({ t1: 0, t2: 0 });
    s = undoRound(s);
    expect(s.draft).toMatchObject({ phase: 'judge', wrongIds: ['B', 'E', 'C'] });
  });

  it('図形カードを使うチームだけ0画にでき、残り枚数が減る', () => {
    let s = startGame(initialState(), game());
    s = setStroke(setStroke(setStroke(setStroke(s, 'B', 0), 'C', 4), 'E', 4), 'F', 5);
    expect(toJudge(s).draft).toMatchObject({ phase: 'input' });
    s = toJudge(setFigureCard(s, 't1', true));
    expect(s.draft).toMatchObject({ phase: 'judge' });
    // 図形カードをやめると、0画は入力し直し
    const back = setFigureCard(undoStep(s), 't1', false);
    expect(back.draft!.strokes).not.toHaveProperty('B');
  });
});

describe('保存と再開', () => {
  it('C3: 判定の途中で閉じて開き直す → 同じ場面から再開できる', () => {
    const store = memoryStore();
    let s = enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 });
    s = judgeWrong(s);
    expect(saveState(store, s)).toBe(true);
    const loaded = loadState(store);
    expect(loaded.corrupted).toBe(false);
    expect(loaded.state).toEqual(s);
  });

  it('得点表・最終結果でも同じ場面に戻る', () => {
    const store = memoryStore();
    let s = judgeCorrect(enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 }));
    saveState(store, s);
    expect(loadState(store).state.screen).toBe('score');
    s = endEarly(s);
    saveState(store, s);
    expect(loadState(store).state.screen).toBe('result');
  });

  it('保存データが壊れていても止まらず、その旨を知らせる', () => {
    const store = memoryStore();
    store.map.set(KEY_GAME, '{こわれた');
    store.map.set(KEY_PROGRESS, '[]');
    const loaded = loadState(store);
    expect(loaded.corrupted).toBe(true);
    expect(loaded.state.screen).toBe('home');
    expect(loaded.state.game).toBeNull();
  });

  it('得点が合わない記録（形だけ正しい）も壊れたデータとして扱う', () => {
    const store = memoryStore();
    const s = judgeCorrect(enter(startGame(initialState(), standard()), { B: 3, C: 9, D: 14, E: 20 }));
    saveState(store, s);
    const game = JSON.parse(store.map.get(KEY_GAME)!);
    game.rounds[0].strokes.B = 'たくさん';
    store.map.set(KEY_GAME, JSON.stringify(game));
    expect(loadState(store)).toMatchObject({ corrupted: true, state: { game: null, screen: 'home' } });
  });

  it('保存できなくても false を返すだけで止まらない', () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(saveState(store, startGame(initialState(), standard()))).toBe(false);
  });
});
