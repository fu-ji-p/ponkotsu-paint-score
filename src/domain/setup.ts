import {
  DUET_SETS,
  FIGURE_CARDS_FORCED_WHEN_UNEVEN,
  LAPS_MAX,
  MODE_IDS,
  MODE_PLAYERS,
  NAME_MAX_LENGTH,
  ROUNDS_MAX,
  ROUNDS_MIN,
  ROUNDS_PER_MEMBER,
  STANDARD_DEFAULT_LAPS,
  TEAM_COUNT_MAX,
  TEAM_COUNT_MIN,
  TEAM_MAX_SIZE_GAP,
  TEAM_MIN_MEMBERS,
} from './rules';
import type { Game, ModeId, Player, PlayerId, Team } from './types';

/** その人数で遊べるモード */
export function getAvailableModes(playerCount: number): ModeId[] {
  return MODE_IDS.filter(
    (m) => playerCount >= MODE_PLAYERS[m].min && playerCount <= MODE_PLAYERS[m].max,
  );
}

/** 選べるチーム数。全チームが2人以上になる数だけ */
export function getTeamCountOptions(mode: ModeId, playerCount: number): number[] {
  if (mode === 'redwhite') return [2];
  if (mode !== 'team') return [];
  const options: number[] = [];
  for (let c = TEAM_COUNT_MIN; c <= TEAM_COUNT_MAX; c++) {
    if (Math.floor(playerCount / c) >= TEAM_MIN_MEMBERS) options.push(c);
  }
  return options;
}

/** 空欄を「プレイヤー1」のように補う */
export function fillNames(names: string[]): string[] {
  return names.map((n, i) => n.trim() || `プレイヤー${i + 1}`);
}

/** 名前のチェック。問題がなければ null */
export function validateNames(names: string[]): string | null {
  const filled = fillNames(names);
  if (filled.some((n) => [...n].length > NAME_MAX_LENGTH)) {
    return `名前は${NAME_MAX_LENGTH}文字までです`;
  }
  if (new Set(filled).size !== filled.length) return '同じ名前の人がいます';
  return null;
}

/** チーム分けのチェック。問題がなければ null */
export function validateTeams(players: Player[], assignment: Record<PlayerId, number>, teamCount: number): string | null {
  const sizes = Array.from({ length: teamCount }, () => 0);
  for (const p of players) {
    const t = assignment[p.id];
    if (typeof t !== 'number' || t < 0 || t >= teamCount) return 'チームが決まっていない人がいます';
    sizes[t] += 1;
  }
  if (Math.min(...sizes) < TEAM_MIN_MEMBERS) return `どのチームも${TEAM_MIN_MEMBERS}人以上にしてください`;
  if (Math.max(...sizes) - Math.min(...sizes) > TEAM_MAX_SIZE_GAP) {
    return `チームの人数の差は${TEAM_MAX_SIZE_GAP}人までです`;
  }
  return null;
}

/** 自動（ランダム）のチーム分け。人数差は1人まで */
export function autoAssignTeams(
  players: Player[],
  teamCount: number,
  random: () => number = Math.random,
): Record<PlayerId, number> {
  const ids = players.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const assignment: Record<PlayerId, number> = {};
  ids.forEach((id, i) => (assignment[id] = i % teamCount));
  return assignment;
}

/** 席順のまま順番に配るチーム分け（手動の出発点） */
export function seatOrderTeams(players: Player[], teamCount: number): Record<PlayerId, number> {
  const assignment: Record<PlayerId, number> = {};
  players.forEach((p, i) => (assignment[p.id] = i % teamCount));
  return assignment;
}

export function buildTeams(
  players: Player[],
  assignment: Record<PlayerId, number>,
  teamNames: string[],
): Team[] {
  return teamNames.map((name, i) => ({
    id: `t${i + 1}`,
    name,
    // チーム内の順番は席順
    memberIds: players.filter((p) => assignment[p.id] === i).map((p) => p.id),
  }));
}

/** 1周のお題数。全員に1回は回答者（チーム戦は描く人）が回る数。人数が違うときは多いほうを使う */
export function getLapSize(mode: ModeId, playerCount: number, teamSizes: number[]): number {
  if (mode === 'standard') return playerCount;
  if (mode === 'duet') return DUET_SETS;
  return teamSizes.length ? Math.max(...teamSizes) : 1;
}

/** 周数の初期値 */
export const getDefaultLaps = (mode: ModeId): number =>
  mode === 'team' || mode === 'redwhite' ? ROUNDS_PER_MEMBER : STANDARD_DEFAULT_LAPS;

/** 選べる周数。デュエットは7セットと決まっているので選べない */
export function getLapOptions(mode: ModeId, lapSize: number): number[] {
  if (mode === 'duet') return [];
  const max = Math.max(1, Math.min(LAPS_MAX, Math.floor(ROUNDS_MAX / lapSize)));
  return Array.from({ length: max }, (_, i) => i + 1);
}

/** お題数の初期値 */
export function getDefaultTotalRounds(mode: ModeId, playerCount: number, teamSizes: number[]): number {
  const lapSize = getLapSize(mode, playerCount, teamSizes);
  return mode === 'duet' ? lapSize : clampRounds(lapSize * getDefaultLaps(mode));
}

export const clampRounds = (n: number) => Math.min(ROUNDS_MAX, Math.max(ROUNDS_MIN, Math.round(n)));

/** 人数差のある紅白は、図形カードを必ず使う */
export function isFigureCardForced(mode: ModeId, teamSizes: number[]): boolean {
  return (
    FIGURE_CARDS_FORCED_WHEN_UNEVEN &&
    mode === 'redwhite' &&
    teamSizes.length === 2 &&
    teamSizes[0] !== teamSizes[1]
  );
}

export interface GameConfig {
  id: string;
  mode: ModeId;
  players: Player[];
  teams: Team[];
  firstAnswererId: PlayerId | null;
  /** チーム戦と紅白だけ使う */
  totalRounds: number;
  /** スタンダードだけ使う。省略すると1周 */
  laps?: number;
  useFigureCards: boolean;
}

/** 設定からゲームを作る。モードで決まる値はここでそろえる */
export function createGame(config: GameConfig): Game {
  const { mode, players } = config;
  const hasTeams = mode === 'team' || mode === 'redwhite';
  const teams = hasTeams ? config.teams : [];
  const sizes = teams.map((t) => t.memberIds.length);
  let totalRounds = getDefaultTotalRounds(mode, players.length, sizes);
  if (hasTeams) totalRounds = clampRounds(config.totalRounds);
  else if (mode === 'standard') {
    // 途中の人で終わらないよう、必ず人数の倍数にする
    const options = getLapOptions(mode, players.length);
    const laps = options.includes(config.laps ?? 0) ? config.laps! : getDefaultLaps(mode);
    totalRounds = players.length * laps;
  }
  return {
    schemaVersion: 1,
    id: config.id,
    mode,
    players,
    teams,
    firstAnswererId: mode === 'standard' ? (config.firstAnswererId ?? players[0].id) : null,
    totalRounds,
    useFigureCards:
      mode === 'duet' ? false : isFigureCardForced(mode, sizes) || config.useFigureCards,
    rounds: [],
    status: 'playing',
  };
}
