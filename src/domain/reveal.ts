import type { Player, PlayerId } from './types';

/** 時計回りの距離。左隣が 1 */
export const distance = (drawerIdx: number, answererIdx: number, n: number) =>
  (drawerIdx - answererIdx + n) % n;

/**
 * スタンダードの公開順。画数の昇順で、同数は回答者から時計回りに近い人が先。
 * players は時計回りの席順。strokes に画数のある人だけを並べる。
 */
export function getStandardRevealOrder(
  players: Player[],
  answererId: PlayerId,
  strokes: Record<PlayerId, number>,
): PlayerId[] {
  const n = players.length;
  const answererIdx = players.findIndex((p) => p.id === answererId);
  return players
    .map((p, i) => ({ id: p.id, d: distance(i, answererIdx, n) }))
    .filter((x) => x.id !== answererId && typeof strokes[x.id] === 'number')
    .sort((a, b) => strokes[a.id] - strokes[b.id] || a.d - b.d)
    .map((x) => x.id);
}

export interface RevealGroup {
  strokes: number;
  /** 同時に公開する絵を描いた人（席順） */
  drawerIds: PlayerId[];
}

/** 紅白の公開順。画数の昇順で、同じ画数を1グループにする */
export function getRedWhiteRevealGroups(
  players: Player[],
  strokes: Record<PlayerId, number>,
): RevealGroup[] {
  const groups = new Map<number, PlayerId[]>();
  for (const p of players) {
    const s = strokes[p.id];
    if (typeof s !== 'number') continue;
    const list = groups.get(s);
    if (list) list.push(p.id);
    else groups.set(s, [p.id]);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([s, drawerIds]) => ({ strokes: s, drawerIds }));
}
