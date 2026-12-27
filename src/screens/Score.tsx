// 得点表・過去の記録の修正・最終結果
import { useState } from 'react';
import {
  DUET_KEY,
  DUET_MAX_TOTAL_STROKES,
  STROKES_MAX,
  findTeamOf,
  getDuetRank,
  getFigureCardStock,
  getNextRoles,
  getRanking,
  getRedWhiteRevealGroups,
  getScoreKeys,
  getStandardRevealOrder,
  getTotals,
  getWinners,
  isGameComplete,
  minStrokes,
  scoreRound,
  validateRound,
  type Game,
  type PlayerId,
  type Round,
} from '../domain';
import { isRevealOrderSame } from '../app/flow';
import { Confirm } from '../ui/Confirm';
import { F } from '../ui/F';
import { Stepper } from '../ui/Stepper';
import { DUET_RANK_TEXT, MODE_LABEL, W, playerName, scoreKeyName, teamLook } from '../ui/labels';

// ---------- 得点表 ----------

function ScoreTable({ game, showLast }: { game: Game; showLast: boolean }) {
  const totals = getTotals(game);
  const last = game.rounds.length > 0 ? scoreRound(game, game.rounds[game.rounds.length - 1]) : null;
  const ranking = getRanking(totals);
  const winners = game.status === 'finished' ? getWinners(game) : [];

  if (game.mode === 'duet') {
    return (
      <section className="duet-score" data-testid="score-table">
        <small>
          <F t={`ふたりの ${W.score}`} />
        </small>
        <strong data-testid="total-pair">{totals[DUET_KEY]}</strong>
        <span>
          <F t={`{点|てん}`} />
          {showLast && last && <em> （{`+${last[DUET_KEY]}`}）</em>}
        </span>
      </section>
    );
  }

  return (
    <table className="score-table" data-testid="score-table">
      <thead>
        <tr>
          <th>
            <F t="{順位|じゅんい}" />
          </th>
          <th className="left">{game.mode === 'standard' ? <F t="{名前|なまえ}" /> : 'チーム'}</th>
          {showLast && (
            <th>
              <F t="{今回|こんかい}" />
            </th>
          )}
          <th>
            <F t="{合計|ごうけい}" />
          </th>
        </tr>
      </thead>
      <tbody>
        {ranking.map((e) => {
          const look = game.mode === 'standard' ? null : teamLook(game, e.key);
          return (
            <tr key={e.key} data-key={e.key} className={`${look?.cls ?? ''}${winners.includes(e.key) ? ' winner' : ''}`}>
              <td className="rank">
                {winners.includes(e.key) ? '👑' : ''}
                {e.rank}
              </td>
              <td className="left name">
                {scoreKeyName(game, e.key)}
                {look && (
                  <small>
                    {game.teams
                      .find((t) => t.id === e.key)
                      ?.memberIds.map((id) => playerName(game, id))
                      .join('・')}
                  </small>
                )}
              </td>
              {showLast && <td className="plus">{last && last[e.key] > 0 ? `+${last[e.key]}` : '—'}</td>}
              <td className="total" data-testid={`total-${e.key}`}>
                {e.total}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface ScoreProps {
  game: Game;
  /** お題の途中から開いたとき true（「つぎへ」の代わりに「もどる」を出す） */
  midRound: boolean;
  canUndo: boolean;
  onNext: () => void;
  onUndo: () => void;
  onClose: () => void;
  onHistory: () => void;
  onEndEarly: () => void;
}

export function Score({ game, midRound, canUndo, onNext, onUndo, onClose, onHistory, onEndEarly }: ScoreProps) {
  const [confirm, setConfirm] = useState(false);
  const done = isGameComplete(game);
  const unit = game.mode === 'duet' ? 'セット' : W.topic;
  return (
    <div className="screen">
      <header className="top">
        <h1 data-testid="score-title">
          <F t={`${W.score} （${unit} ${game.rounds.length} / ${game.totalRounds}）`} />
        </h1>
        {!midRound && canUndo && (
          <button type="button" className="btn small" onClick={onUndo}>
            <F t="↩ 1{手|て}もどす" />
          </button>
        )}
      </header>
      <main className="body">
        <ScoreTable game={game} showLast={!midRound} />
        <button type="button" className="btn" disabled={game.rounds.length === 0} onClick={onHistory}>
          <F t="📝 {前|まえ}の {記録|きろく}を なおす" />
        </button>
        <button type="button" className="btn text" onClick={() => setConfirm(true)}>
          <F t="とちゅうで おわる" />
        </button>
      </main>
      <footer className="actions">
        {midRound ? (
          <button type="button" className="btn primary big" onClick={onClose}>
            <F t={`← ${unit}に もどる`} />
          </button>
        ) : (
          <button type="button" className="btn primary big" onClick={onNext}>
            {done ? <F t="{結果|けっか}を {見|み}る" /> : <F t={`つぎの ${unit}へ`} />}
          </button>
        )}
      </footer>
      {confirm && (
        <Confirm
          message="ここで ゲームを おわりますか？ {今|いま}の {得点|とくてん}で {結果|けっか}を {出|だ}します。"
          okLabel="おわる"
          onCancel={() => setConfirm(false)}
          onOk={() => {
            setConfirm(false);
            onEndEarly();
          }}
        />
      )}
    </div>
  );
}

// ---------- 過去の記録 ----------

/** 1つのお題の内容を短い文にする */
function roundSummary(game: Game, round: Round): string {
  switch (round.mode) {
    case 'standard': {
      const answerer = playerName(game, round.answererId);
      if (round.correctDrawerId === null) return `${W.answerer} ${answerer} ／ さいごまで ${W.wrong}`;
      const order = getStandardRevealOrder(game.players, round.answererId, round.strokes);
      return `${W.answerer} ${answerer} ／ ${order.indexOf(round.correctDrawerId) + 1}まいめ ${playerName(game, round.correctDrawerId)}の {絵|え}で ${W.correct}`;
    }
    case 'team':
      return game.teams
        .map((t) => {
          const r = round.results[t.id];
          return `${teamLook(game, t.id).symbol}${r.strokes}{画|かく}${r.correct ? '○' : '✕'}`;
        })
        .join(' ／ ');
    case 'redwhite': {
      if (round.correctDrawerId === null) return `どちらも ${W.wrong}`;
      const team = findTeamOf(game.teams, round.correctDrawerId);
      const look = team ? teamLook(game, team.id) : null;
      return `${look ? `${look.symbol}${look.name}` : ''}が ${playerName(game, round.correctDrawerId)}の {絵|え}で ${W.correct}`;
    }
    case 'duet':
      return game.players
        .map((p) => `${p.name} ${round.strokes[p.id]}{画|かく}${round.guessedCorrectly[p.id] ? '○' : '✕'}`)
        .join(' ／ ');
  }
}

function roundPoints(game: Game, round: Round): string {
  const s = scoreRound(game, round);
  const parts = getScoreKeys(game)
    .filter((k) => s[k] > 0)
    .map((k) => `${scoreKeyName(game, k)} +${s[k]}`);
  return parts.length ? parts.join('　') : '0{点|てん}';
}

interface HistoryProps {
  game: Game;
  onEdit: (index: number) => void;
  onClose: () => void;
}

export function History({ game, onEdit, onClose }: HistoryProps) {
  const unit = game.mode === 'duet' ? 'セット' : W.topic;
  return (
    <div className="screen">
      <header className="top">
        <button type="button" className="btn small" onClick={onClose}>
          ← もどる
        </button>
        <h1>
          <F t="{前|まえ}の {記録|きろく}" />
        </h1>
      </header>
      <main className="body">
        <ol className="history">
          {game.rounds.map((round, i) => (
            <li key={i} className="card" data-round={i + 1}>
              <div>
                <h2>
                  <F t={`${unit} ${i + 1}`} />
                </h2>
                <p>
                  <F t={roundSummary(game, round)} />
                </p>
                <p className="points">
                  <F t={roundPoints(game, round)} />
                </p>
              </div>
              <button type="button" className="btn small" onClick={() => onEdit(i)}>
                なおす
              </button>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}

// ---------- 記録の修正 ----------

interface EditProps {
  game: Game;
  index: number;
  onSave: (round: Round) => void;
  onCancel: () => void;
}

export function EditRound({ game, index, onSave, onCancel }: EditProps) {
  const original = game.rounds[index];
  const [round, setRound] = useState<Round>(original);
  // 画数を直して公開順が変わったら、正解の絵を選び直してもらう
  const [needsPick, setNeedsPick] = useState(false);
  const roles = getNextRoles(game, index);
  const unit = game.mode === 'duet' ? 'セット' : W.topic;

  const candidate = { ...game, rounds: game.rounds.map((r, i) => (i === index ? round : r)) };
  const errors = validateRound(candidate, round, index);
  const canSave = errors.length === 0 && !needsPick;

  const setStrokes = (id: string, value: number | null) => {
    if (round.mode === 'team') {
      setRound({ ...round, results: { ...round.results, [id]: { ...round.results[id], strokes: value ?? NaN } } });
      return;
    }
    const strokes = { ...round.strokes };
    if (value === null) delete strokes[id];
    else strokes[id] = value;
    const next = { ...round, strokes } as Round;
    if ((next.mode === 'standard' || next.mode === 'redwhite') && !isRevealOrderSame(game, round, next)) {
      setNeedsPick(true);
      setRound({ ...next, correctDrawerId: null });
      return;
    }
    setRound(next);
  };

  const pickCorrect = (id: PlayerId | null) => {
    if (round.mode !== 'standard' && round.mode !== 'redwhite') return;
    setRound({ ...round, correctDrawerId: id });
    setNeedsPick(false);
  };

  const strokeRow = (id: string, name: string, figure: boolean, max = STROKES_MAX) => {
    const raw = round.mode === 'team' ? round.results[id]?.strokes : round.strokes[id];
    return (
      <li className="stroke-row" key={id}>
        <span className="stroke-name">{name}</span>
        <Stepper
          label={name}
          value={typeof raw === 'number' && !Number.isNaN(raw) ? raw : undefined}
          min={minStrokes(figure)}
          max={max}
          onChange={(v) => setStrokes(id, v)}
        />
      </li>
    );
  };

  const yesNo = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <div className="verdict" role="radiogroup" aria-label={label}>
      <button type="button" role="radio" aria-checked={!value} className={`btn wrong${!value ? ' selected' : ''}`} onClick={() => onChange(false)}>
        <F t={`✕ ${W.wrong}`} />
      </button>
      <button type="button" role="radio" aria-checked={value} className={`btn correct${value ? ' selected' : ''}`} onClick={() => onChange(true)}>
        <F t={`○ ${W.correct}`} />
      </button>
    </div>
  );

  /** 正解の絵を選ぶ一覧（スタンダードと紅白） */
  const correctPicker = (ids: PlayerId[], correctId: PlayerId | null) => (
    <section className="card">
      <h2>
        <F t={`${W.correct}に なった {絵|え}`} />
      </h2>
      {needsPick && (
        <p className="error" role="alert">
          <F t={`${W.reveal}の じゅんばんが {変|か}わりました。${W.correct}の {絵|え}を えらびなおしてください。`} />
        </p>
      )}
      <div className="pick-list" role="radiogroup" aria-label="正解になった絵">
        {ids.map((id, i) => {
          const selected = !needsPick && correctId === id;
          return (
            <button type="button" key={id} role="radio" aria-checked={selected} className={`pick${selected ? ' selected' : ''}`} onClick={() => pickCorrect(id)}>
              <span>{selected ? '◉' : '○'}</span>
              <span className="pick-text">
                <F t={`${i + 1}. ${playerName(game, id)}（${round.mode !== 'team' ? (round.strokes[id] ?? '？') : ''}{画|かく}）`} />
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={!needsPick && correctId === null}
          className={`pick${!needsPick && correctId === null ? ' selected' : ''}`}
          onClick={() => pickCorrect(null)}
        >
          <span>{!needsPick && correctId === null ? '◉' : '○'}</span>
          <span className="pick-text">
            <F t={`さいごまで ${W.wrong}`} />
          </span>
        </button>
      </div>
    </section>
  );

  let form = null;
  if (round.mode === 'standard' && roles.mode === 'standard') {
    const order = getStandardRevealOrder(game.players, round.answererId, round.strokes);
    const missing = roles.drawerIds.filter((id) => !order.includes(id));
    form = (
      <>
        <p className="sub-line">
          <F t={`${W.answerer}：`} />
          <strong>{playerName(game, round.answererId)}</strong>
        </p>
        <ul className="stroke-list">{roles.drawerIds.map((id) => strokeRow(id, playerName(game, id), game.useFigureCards))}</ul>
        {correctPicker([...order, ...missing], round.correctDrawerId)}
      </>
    );
  } else if (round.mode === 'team') {
    form = game.teams.map((t) => {
      const look = teamLook(game, t.id);
      return (
        <section key={t.id} className={`card team-card ${look.cls}`} data-team={t.id}>
          <h2>
            <span className={`badge ${look.cls}`}>
              {look.symbol} {look.name}
            </span>
            <span className="drawer">
              <F t={`${W.drawer}：`} />
              <strong>{playerName(game, round.drawerIds[t.id])}</strong>
            </span>
          </h2>
          <ul className="stroke-list">{strokeRow(t.id, `${look.name}チーム`, game.useFigureCards)}</ul>
          {yesNo(`${look.name}チームの こたえ`, round.results[t.id].correct, (v) =>
            setRound({ ...round, results: { ...round.results, [t.id]: { ...round.results[t.id], correct: v } } }),
          )}
        </section>
      );
    });
  } else if (round.mode === 'redwhite' && roles.mode === 'redwhite') {
    const stock = getFigureCardStock(game, index);
    const groups = getRedWhiteRevealGroups(game.players, round.strokes);
    const ordered = groups.flatMap((g) => g.drawerIds);
    const missing = roles.drawerIds.filter((id) => !ordered.includes(id));
    form = (
      <>
        {game.teams.map((t) => {
          const look = teamLook(game, t.id);
          const used = !!round.figureCardUsed[t.id];
          return (
            <section key={t.id} className={`card team-card ${look.cls}`} data-team={t.id}>
              <h2>
                <span className={`badge ${look.cls}`}>
                  {look.symbol} {look.name}
                </span>
                <span className="drawer">
                  <F t={`${W.answerer}：`} />
                  <strong>{playerName(game, round.answererIds[t.id])}</strong>
                </span>
              </h2>
              {game.useFigureCards && (
                <label className={`toggle${!used && stock[t.id] <= 0 ? ' locked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={used}
                    disabled={!used && stock[t.id] <= 0}
                    onChange={(e) => setRound({ ...round, figureCardUsed: { ...round.figureCardUsed, [t.id]: e.target.checked } })}
                  />
                  <span>
                    <F t={`${W.figure}を {使|つか}った`} />
                  </span>
                </label>
              )}
              <ul className="stroke-list">
                {t.memberIds.filter((id) => roles.drawerIds.includes(id)).map((id) => strokeRow(id, playerName(game, id), used))}
              </ul>
            </section>
          );
        })}
        {correctPicker([...ordered, ...missing], round.correctDrawerId)}
      </>
    );
  } else if (round.mode === 'duet') {
    const total = game.players.reduce((sum, p) => sum + (round.strokes[p.id] ?? 0), 0);
    form = (
      <>
        <ul className="stroke-list">{game.players.map((p) => strokeRow(p.id, p.name, false, DUET_MAX_TOTAL_STROKES - 1))}</ul>
        <section className={`total-card${total > DUET_MAX_TOTAL_STROKES ? ' bad' : ''}`}>
          <span>
            <F t={`{合計|ごうけい} `} />
            <strong>{total}</strong>
            <F t="{画|かく}" />
          </span>
        </section>
        {game.players.map((p) => (
          <section key={p.id} className="card" data-player={p.id}>
            <p className="sub-line">
              <strong>{p.name}</strong>
              <F t=" の {答|こた}え" />
            </p>
            {yesNo(`${p.name} の こたえ`, round.guessedCorrectly[p.id], (v) =>
              setRound({ ...round, guessedCorrectly: { ...round.guessedCorrectly, [p.id]: v } }),
            )}
          </section>
        ))}
      </>
    );
  }

  return (
    <div className="screen">
      <header className="top">
        <button type="button" className="btn small" onClick={onCancel}>
          ← やめる
        </button>
        <h1>
          <F t={`${unit} ${index + 1} を なおす`} />
        </h1>
      </header>
      <main className="body">
        {form}
        {errors.map((e) => (
          <p className="error" role="alert" key={e}>
            {e}
          </p>
        ))}
      </main>
      <footer className="actions">
        <button type="button" className="btn primary big" disabled={!canSave} onClick={() => onSave(round)}>
          <F t="これで なおす" />
        </button>
      </footer>
    </div>
  );
}

// ---------- 最終結果 ----------

interface ResultProps {
  game: Game;
  onRematch: () => void;
  onHome: () => void;
  onHistory: () => void;
}

export function Result({ game, onRematch, onHome, onHistory }: ResultProps) {
  const totals = getTotals(game);
  const winners = getWinners(game);
  const keys = getScoreKeys(game);
  const unit = game.mode === 'duet' ? 'セット' : W.topic;

  return (
    <div className="screen">
      <header className="top">
        <h1>
          <F t="{結果|けっか}" />
        </h1>
        <span className="count">
          <F t={MODE_LABEL[game.mode].title} />
        </span>
      </header>
      <main className="body">
        {game.endedEarly && (
          <p className="note" data-testid="ended-early">
            <F t={`{途中終了|とちゅうしゅうりょう}（${unit} ${game.rounds.length} / ${game.totalRounds} まで）`} />
          </p>
        )}
        {game.mode === 'duet' ? (
          <section className="winner-card" data-testid="winners">
            <small>
              <F t="ふたりの {評価|ひょうか}" />
            </small>
            <strong data-testid="duet-rank">
              <F t={DUET_RANK_TEXT[getDuetRank(totals[DUET_KEY])]} />
            </strong>
          </section>
        ) : (
          <section className="winner-card" data-testid="winners">
            <small>
              <F t={winners.length > 1 ? `👑 {同点|どうてん}で {優勝|ゆうしょう}` : `👑 {優勝|ゆうしょう}`} />
            </small>
            {winners.map((k) => (
              <strong key={k} data-winner={k}>
                {scoreKeyName(game, k)}
              </strong>
            ))}
            <span>
              <F t={`${totals[winners[0]] ?? 0}{点|てん}`} />
            </span>
          </section>
        )}
        <ScoreTable game={game} showLast={false} />

        <h2>
          <F t={`${unit}ごとの ${W.score}`} />
        </h2>
        <div className="breakdown-wrap">
          <table className="breakdown" data-testid="breakdown">
            <thead>
              <tr>
                <th />
                {keys.map((k) => (
                  <th key={k}>{scoreKeyName(game, k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {game.rounds.map((round, i) => {
                const s = scoreRound(game, round);
                return (
                  <tr key={i}>
                    <th>{i + 1}</th>
                    {keys.map((k) => (
                      <td key={k} className={s[k] > 0 ? 'got' : ''}>
                        {s[k]}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th>
                  <F t="{計|けい}" />
                </th>
                {keys.map((k) => (
                  <td key={k}>{totals[k]}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        <button type="button" className="btn" disabled={game.rounds.length === 0} onClick={onHistory}>
          <F t="📝 {記録|きろく}を なおす" />
        </button>
      </main>
      <footer className="actions">
        <button type="button" className="btn primary big" onClick={onRematch}>
          <F t="{同|おな}じ メンバーで もう{一度|いちど}" />
        </button>
        <button type="button" className="btn" onClick={onHome}>
          <F t="ホームへ" />
        </button>
      </footer>
    </div>
  );
}
