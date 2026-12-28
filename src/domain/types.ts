// 仕様書 4.1 の型定義

export type ModeId = 'standard' | 'team' | 'redwhite' | 'duet';
export type PlayerId = string;
export type TeamId = string;

export interface Player {
  id: PlayerId;
  name: string;
}

export interface Team {
  id: TeamId;
  name: string;
  memberIds: PlayerId[];
}

export interface StandardRound {
  mode: 'standard';
  answererId: PlayerId;
  /** 描く人だけ */
  strokes: Record<PlayerId, number>;
  /** null = 最後まで不正解 */
  correctDrawerId: PlayerId | null;
}

export interface TeamRound {
  mode: 'team';
  drawerIds: Record<TeamId, PlayerId>;
  results: Record<TeamId, { strokes: number; correct: boolean }>;
}

export interface RedWhiteRound {
  mode: 'redwhite';
  answererIds: Record<TeamId, PlayerId>;
  strokes: Record<PlayerId, number>;
  /** 得点チームはこの人の所属から求める */
  correctDrawerId: PlayerId | null;
  figureCardUsed: Record<TeamId, boolean>;
}

export interface DuetRound {
  mode: 'duet';
  strokes: Record<PlayerId, number>;
  /** その人が相手のお題を当てたか */
  guessedCorrectly: Record<PlayerId, boolean>;
}

export type Round = StandardRound | TeamRound | RedWhiteRound | DuetRound;

export interface Game {
  schemaVersion: 1;
  id: string;
  mode: ModeId;
  /** 時計回りの席順 */
  players: Player[];
  /** standard と duet は空配列 */
  teams: Team[];
  /** standard だけ */
  firstAnswererId: PlayerId | null;
  /** standard = 人数×周数、duet = 7 */
  totalRounds: number;
  /** duet は常に false */
  useFigureCards: boolean;
  /** 確定したお題だけ */
  rounds: Round[];
  status: 'playing' | 'finished';
  /** 途中で終了したとき true（仕様書 8章の仮決め） */
  endedEarly?: boolean;
}

/** 得点表。キーはスタンダードなら人、チーム戦と紅白ならチーム、デュエットは DUET_KEY */
export type Scores = Record<string, number>;
