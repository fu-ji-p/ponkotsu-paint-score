// ルールの数値をここに集める。仕様書 8章の仮決めを変えるときは、このファイルを直す。
import type { ModeId } from './types';

export const MODE_IDS: ModeId[] = ['standard', 'team', 'redwhite', 'duet'];

/** モードごとの人数の範囲 */
export const MODE_PLAYERS: Record<ModeId, { min: number; max: number }> = {
  standard: { min: 3, max: 6 },
  team: { min: 6, max: 12 },
  redwhite: { min: 4, max: 7 },
  duet: { min: 2, max: 2 },
};

export const PLAYERS_MIN = 2;
export const PLAYERS_MAX = 12;
export const NAME_MAX_LENGTH = 10;

/** 画数の範囲。図形カードを使ったお題は 0 も許可する */
export const STROKES_MIN = 1;
export const STROKES_MAX = 99;

/** お題数の範囲（チーム戦・紅白） */
export const ROUNDS_MIN = 1;
export const ROUNDS_MAX = 30;

/** 仮決め：1チームの最少人数（描く人1人と回答者1人が必要） */
export const TEAM_MIN_MEMBERS = 2;
/** チーム間の人数差の上限 */
export const TEAM_MAX_SIZE_GAP = 1;
/** みんなでチーム戦のチーム数 */
export const TEAM_COUNT_MIN = 2;
export const TEAM_COUNT_MAX = 4;
/** 仮決め：チーム戦・紅白の周数の初期値。お題数の初期値 = 人数の多いチームの人数 × この値 */
export const ROUNDS_PER_MEMBER = 2;
/** スタンダードの周数の初期値。1周 = 全員が1回ずつ回答者になる */
export const STANDARD_DEFAULT_LAPS = 1;
/** 選べる周数の上限（お題数が ROUNDS_MAX を超える周数は選べない） */
export const LAPS_MAX = 5;

/** スタンダードの得点 */
export const STANDARD_DRAWER_POINTS = 2;
/** チーム戦の得点 */
export const TEAM_BEST_POINTS = 2;
export const TEAM_CORRECT_POINTS = 1;
/** 紅白の得点 */
export const REDWHITE_POINTS = 1;

/** デュエット */
export const DUET_SETS = 7;
export const DUET_MAX_TOTAL_STROKES = 15;
export const DUET_BOTH_POINTS = 3;
export const DUET_ONE_POINTS = 1;
/** デュエットの得点を入れるキー（2人で1つの得点） */
export const DUET_KEY = 'pair';

/** 紅白の図形カードの配り方（全8枚） */
export const FIGURE_CARDS_EVEN = 4;
export const FIGURE_CARDS_LARGER_TEAM = 2;
export const FIGURE_CARDS_SMALLER_TEAM = 6;
/** 仮決め：人数差のある紅白では図形カードを省略できない */
export const FIGURE_CARDS_FORCED_WHEN_UNEVEN = true;
