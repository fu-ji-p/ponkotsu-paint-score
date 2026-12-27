import { DUET_KEY, type DuetRank, type Game, type ModeId } from '../domain';

/** よく使う言葉（ふりがな付き） */
export const W = {
  answerer: '{回答者|かいとうしゃ}',
  drawer: '{描|か}く{人|ひと}',
  strokes: '{画数|かくすう}',
  correct: '{正解|せいかい}',
  wrong: '{不正解|ふせいかい}',
  topic: 'お{題|だい}',
  score: '{得点|とくてん}',
  reveal: '{公開|こうかい}',
  figure: '{図形|ずけい}カード',
} as const;

export const MODE_LABEL: Record<ModeId, { title: string; people: string; note: string }> = {
  standard: { title: 'ぽんこつスタンダード', people: '3〜6{人|にん}', note: 'ひとりずつ {答|こた}える' },
  team: { title: 'みんなでチーム{戦|せん}', people: '6〜12{人|にん}', note: '2〜4チームで たたかう' },
  redwhite: { title: '{紅白|こうはく}チーム{戦|せん}', people: '4〜7{人|にん}', note: '2チームの {早|はや}い{者|もの}{勝|が}ち' },
  duet: { title: 'ぽんこつデュエット', people: '2{人|ふたり}', note: 'ふたりで {協力|きょうりょく}する' },
};

/** チームの名前・記号・色。色だけに頼らないよう、記号も必ず出す */
export interface TeamLook {
  name: string;
  ruby: string;
  symbol: string;
  cls: string;
}

const TEAM_LOOKS: TeamLook[] = [
  { name: 'あか', ruby: 'あか', symbol: '●', cls: 'team-red' },
  { name: 'あお', ruby: 'あお', symbol: '▲', cls: 'team-blue' },
  { name: 'きいろ', ruby: 'きいろ', symbol: '■', cls: 'team-yellow' },
  { name: 'みどり', ruby: 'みどり', symbol: '◆', cls: 'team-green' },
];
const REDWHITE_LOOKS: TeamLook[] = [
  { name: 'あか', ruby: 'あか', symbol: '●', cls: 'team-red' },
  { name: 'しろ', ruby: 'しろ', symbol: '○', cls: 'team-white' },
];

export function getTeamLooks(mode: ModeId, count: number): TeamLook[] {
  return (mode === 'redwhite' ? REDWHITE_LOOKS : TEAM_LOOKS).slice(0, count);
}

export function teamLook(game: Pick<Game, 'mode' | 'teams'>, teamId: string): TeamLook {
  const i = Math.max(0, game.teams.findIndex((t) => t.id === teamId));
  return getTeamLooks(game.mode, game.teams.length)[i] ?? TEAM_LOOKS[0];
}

export function playerName(game: Pick<Game, 'players'>, id: string): string {
  return game.players.find((p) => p.id === id)?.name ?? '？';
}

/** 得点を持つ単位（人・チーム・ペア）の表示名 */
export function scoreKeyName(game: Game, key: string): string {
  if (key === DUET_KEY) return 'ふたり';
  if (game.mode === 'standard') return playerName(game, key);
  const look = teamLook(game, key);
  return `${look.symbol} ${look.name}`;
}

export const DUET_RANK_TEXT: Record<DuetRank, string> = {
  best: '{最高|さいこう}のコンビ',
  great: '{一流|いちりゅう}',
  normal: 'ふつう',
  retry: 'もう{一度|いちど} {挑戦|ちょうせん}',
};
