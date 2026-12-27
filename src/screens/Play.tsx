// お題ごとの入力と判定（4モード）
import type { ReactNode } from 'react';
import {
  DUET_MAX_TOTAL_STROKES,
  STROKES_MAX,
  answererPoints,
  findTeamOf,
  getFigureCardStock,
  getNextRoles,
  minStrokes,
  type Game,
} from '../domain';
import {
  allowsZero,
  areStrokesReady,
  canConfirm,
  confirmRound,
  getCurrentGroupIndex,
  getRedWhiteGroups,
  getStandardOrder,
  judgeCorrect,
  judgeWrong,
  setFigureCard,
  setGuess,
  setStroke,
  setTeamCorrect,
  toJudge,
  undoStep,
  type AppState,
  type Draft,
} from '../app/flow';
import { F } from '../ui/F';
import { Stepper } from '../ui/Stepper';
import { W, playerName, teamLook } from '../ui/labels';

export type Update = (fn: (s: AppState) => AppState) => void;

interface Props {
  game: Game;
  draft: Draft;
  update: Update;
  onShowScores: () => void;
}

export function Play(props: Props) {
  const { draft } = props;
  switch (draft.mode) {
    case 'standard':
      return draft.phase === 'input' ? <StandardInput {...props} /> : <StandardJudge {...props} />;
    case 'team':
      return <TeamPlay {...props} />;
    case 'redwhite':
      return draft.phase === 'input' ? <RedWhiteInput {...props} /> : <RedWhiteJudge {...props} />;
    case 'duet':
      return <DuetPlay {...props} />;
  }
}

function Frame({
  game,
  onShowScores,
  onUndo,
  children,
  footer,
}: {
  game: Game;
  onShowScores: () => void;
  onUndo?: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="screen">
      <header className="top">
        <h1 data-testid="round-title">
          <F t={`${game.mode === 'duet' ? 'セット' : W.topic} ${game.rounds.length + 1} / ${game.totalRounds}`} />
        </h1>
        {onUndo && (
          <button type="button" className="btn small" onClick={onUndo}>
            <F t="↩ 1{手|て}もどす" />
          </button>
        )}
        <button type="button" className="btn small" onClick={onShowScores}>
          <F t={W.score} />
        </button>
      </header>
      <main className="body">{children}</main>
      <footer className="actions">{footer}</footer>
    </div>
  );
}

function FigureNote() {
  return (
    <p className="note">
      <F t={`🔷 ${W.figure}を 1まい ひこう。{図形|ずけい}は ${W.strokes}に {入|い}れないよ。`} />
    </p>
  );
}

function StrokeRow({
  game,
  draft,
  update,
  id,
  name,
  sub,
  max = STROKES_MAX,
}: {
  game: Game;
  draft: Draft;
  update: Update;
  id: string;
  name: string;
  sub?: ReactNode;
  max?: number;
}) {
  return (
    <li className="stroke-row">
      <span className="stroke-name">
        {name}
        {sub && <small>{sub}</small>}
      </span>
      <Stepper
        label={name}
        value={draft.strokes[id]}
        min={minStrokes(allowsZero(game, draft, id))}
        max={max}
        onChange={(v) => update((s) => setStroke(s, id, v))}
      />
    </li>
  );
}

function TeamBadge({ game, teamId }: { game: Game; teamId: string }) {
  const look = teamLook(game, teamId);
  return (
    <span className={`badge ${look.cls}`}>
      {look.symbol} {look.name}
    </span>
  );
}

// ---------- スタンダード ----------

function StandardInput({ game, draft, update, onShowScores }: Props) {
  const roles = getNextRoles(game);
  if (roles.mode !== 'standard') return null;
  return (
    <Frame
      game={game}
      onShowScores={onShowScores}
      footer={
        <button type="button" className="btn primary big" disabled={!areStrokesReady(game, draft)} onClick={() => update(toJudge)}>
          <F t={`{絵|え}を ${W.reveal}する`} />
        </button>
      }
    >
      <section className="role-card">
        <small>
          <F t={W.answerer} />
        </small>
        <strong data-testid="answerer">{playerName(game, roles.answererId)}</strong>
      </section>
      {game.useFigureCards && <FigureNote />}
      <h2>
        <F t={`${W.drawer}の ${W.strokes}`} />
      </h2>
      <ul className="stroke-list">
        {roles.drawerIds.map((id) => (
          <StrokeRow key={id} game={game} draft={draft} update={update} id={id} name={playerName(game, id)} />
        ))}
      </ul>
    </Frame>
  );
}

function StandardJudge({ game, draft, update, onShowScores }: Props) {
  const roles = getNextRoles(game);
  if (roles.mode !== 'standard' || draft.mode !== 'standard') return null;
  const order = getStandardOrder(game, draft);
  const position = draft.wrongCount + 1;
  const currentId = order[draft.wrongCount];
  const answerer = playerName(game, roles.answererId);
  const current = playerName(game, currentId);

  return (
    <Frame
      game={game}
      onShowScores={onShowScores}
      onUndo={() => update(undoStep)}
      footer={
        <div className="row">
          <button type="button" className="btn wrong big" onClick={() => update((s) => judgeWrong(s))}>
            <F t={`✕ ${W.wrong}`} />
          </button>
          <button type="button" className="btn correct big" onClick={() => update((s) => judgeCorrect(s))}>
            <F t={`○ ${W.correct}`} />
          </button>
        </div>
      }
    >
      <p className="sub-line">
        <F t={`${W.answerer}：`} />
        <strong>{answerer}</strong>
      </p>
      <section className="now-card" data-testid="now-card">
        <small>
          <F t={`${position}まいめを ${W.reveal}`} />
        </small>
        <strong>{current}</strong>
        <span>
          <F t={`${draft.strokes[currentId]}{画|かく}`} />
        </span>
        <p>
          <F t={`${W.correct}なら ${current} +2 ／ ${answerer} +${answererPoints(position)}`} />
        </p>
      </section>
      <ol className="reveal-list">
        {order.map((id, i) => {
          const status = i < draft.wrongCount ? 'done' : i === draft.wrongCount ? 'now' : 'wait';
          return (
            <li key={id} className={status}>
              <span className="mark">{status === 'done' ? '✕' : status === 'now' ? '▶' : '・'}</span>
              <span className="who">{playerName(game, id)}</span>
              <span className="num">
                <F t={`${draft.strokes[id]}{画|かく}`} />
              </span>
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

// ---------- みんなでチーム戦 ----------

function Verdict({
  label,
  value,
  onChange,
  yes,
  no,
}: {
  label: string;
  value: boolean | undefined;
  onChange: (v: boolean) => void;
  yes: string;
  no: string;
}) {
  return (
    <div className="verdict" role="radiogroup" aria-label={label}>
      <button type="button" role="radio" aria-checked={value === false} className={`btn wrong${value === false ? ' selected' : ''}`} onClick={() => onChange(false)}>
        <F t={`✕ ${no}`} />
      </button>
      <button type="button" role="radio" aria-checked={value === true} className={`btn correct${value === true ? ' selected' : ''}`} onClick={() => onChange(true)}>
        <F t={`○ ${yes}`} />
      </button>
    </div>
  );
}

function TeamPlay({ game, draft, update, onShowScores }: Props) {
  const roles = getNextRoles(game);
  if (roles.mode !== 'team' || draft.mode !== 'team') return null;
  return (
    <Frame
      game={game}
      onShowScores={onShowScores}
      footer={
        <button type="button" className="btn primary big" disabled={!canConfirm(game, draft)} onClick={() => update(confirmRound)}>
          <F t="{確定|かくてい}" />
        </button>
      }
    >
      {game.useFigureCards && <FigureNote />}
      <p className="hint">
        <F t={`ぜんぶの チームが {答|こた}えたら、${W.strokes}と ${W.correct}・${W.wrong}を {入|い}れます。`} />
      </p>
      {game.teams.map((t) => {
        const look = teamLook(game, t.id);
        return (
          <section key={t.id} className={`card team-card ${look.cls}`} data-team={t.id}>
            <h2>
              <TeamBadge game={game} teamId={t.id} />
              <span className="drawer">
                <F t={`${W.drawer}：`} />
                <strong>{playerName(game, roles.drawerIds[t.id])}</strong>
              </span>
            </h2>
            <ul className="stroke-list">
              <StrokeRow game={game} draft={draft} update={update} id={t.id} name={`${look.name}チーム`} />
            </ul>
            <Verdict
              label={`${look.name}チームの こたえ`}
              value={draft.correct[t.id]}
              onChange={(v) => update((s) => setTeamCorrect(s, t.id, v))}
              yes={W.correct}
              no={W.wrong}
            />
          </section>
        );
      })}
    </Frame>
  );
}

// ---------- 紅白チーム戦 ----------

function RedWhiteInput({ game, draft, update, onShowScores }: Props) {
  const roles = getNextRoles(game);
  if (roles.mode !== 'redwhite' || draft.mode !== 'redwhite') return null;
  const stock = getFigureCardStock(game);
  return (
    <Frame
      game={game}
      onShowScores={onShowScores}
      footer={
        <button type="button" className="btn primary big" disabled={!areStrokesReady(game, draft)} onClick={() => update(toJudge)}>
          <F t={`{絵|え}を ${W.reveal}する`} />
        </button>
      }
    >
      {game.teams.map((t) => {
        const look = teamLook(game, t.id);
        const used = !!draft.figureCardUsed[t.id];
        return (
          <section key={t.id} className={`card team-card ${look.cls}`} data-team={t.id}>
            <h2>
              <TeamBadge game={game} teamId={t.id} />
              <span className="drawer">
                <F t={`${W.answerer}：`} />
                <strong>{playerName(game, roles.answererIds[t.id])}</strong>
              </span>
            </h2>
            {game.useFigureCards && (
              <label className={`toggle${stock[t.id] <= 0 ? ' locked' : ''}`}>
                <input
                  type="checkbox"
                  checked={used}
                  disabled={stock[t.id] <= 0}
                  onChange={(e) => update((s) => setFigureCard(s, t.id, e.target.checked))}
                />
                <span>
                  <F t={`${W.figure}を {今回|こんかい} {使|つか}う（のこり ${stock[t.id]}まい）`} />
                </span>
              </label>
            )}
            <ul className="stroke-list">
              {t.memberIds
                .filter((id) => roles.drawerIds.includes(id))
                .map((id) => (
                  <StrokeRow key={id} game={game} draft={draft} update={update} id={id} name={playerName(game, id)} />
                ))}
            </ul>
          </section>
        );
      })}
    </Frame>
  );
}

function RedWhiteJudge({ game, draft, update, onShowScores }: Props) {
  const roles = getNextRoles(game);
  if (roles.mode !== 'redwhite' || draft.mode !== 'redwhite') return null;
  const groups = getRedWhiteGroups(game, draft);
  const index = getCurrentGroupIndex(groups, draft.wrongIds);
  const current = groups[index];
  if (!current) return null;

  return (
    <Frame game={game} onShowScores={onShowScores} onUndo={() => update(undoStep)} footer={null}>
      <section className="now-card slim">
        <small>
          <F t={`${index + 1}ばんめの ${W.reveal}`} />
        </small>
        <strong>
          <F t={`${current.strokes}{画|かく}の {絵|え}`} />
        </strong>
        {current.drawerIds.length > 1 && (
          <p>
            <F t={`${current.drawerIds.length}まい {同時|どうじ}に {見|み}せます。{答|こた}えるのは {早|はや}い{者|もの}{勝|が}ち。`} />
          </p>
        )}
      </section>
      {current.drawerIds.map((id) => {
        const team = findTeamOf(game.teams, id);
        if (!team) return null;
        const look = teamLook(game, team.id);
        const wrong = draft.wrongIds.includes(id);
        return (
          <section key={id} className={`card team-card picture ${look.cls}${wrong ? ' is-wrong' : ''}`} data-drawer={id}>
            <h2>
              <TeamBadge game={game} teamId={team.id} />
              <strong>{playerName(game, id)}</strong>
              <F t=" の {絵|え}" />
            </h2>
            <p className="sub-line">
              <F t={`{答|こた}えるのは `} />
              <strong>{playerName(game, roles.answererIds[team.id])}</strong>
            </p>
            {wrong ? (
              <p className="wrong-mark">
                <F t={`✕ ${W.wrong}`} />
              </p>
            ) : (
              <div className="row">
                <button type="button" className="btn wrong" onClick={() => update((s) => judgeWrong(s, id))}>
                  <F t={`✕ ${W.wrong}`} />
                </button>
                <button type="button" className="btn correct" onClick={() => update((s) => judgeCorrect(s, id))}>
                  <F t={`○ ${W.correct}`} />
                </button>
              </div>
            )}
          </section>
        );
      })}
      <ol className="reveal-list">
        {groups.map((g, i) => {
          const status = i < index ? 'done' : i === index ? 'now' : 'wait';
          return (
            <li key={g.strokes} className={status}>
              <span className="mark">{status === 'done' ? '✕' : status === 'now' ? '▶' : '・'}</span>
              <span className="who">
                {g.drawerIds
                  .map((id) => {
                    const team = findTeamOf(game.teams, id);
                    return `${team ? teamLook(game, team.id).symbol : ''}${playerName(game, id)}`;
                  })
                  .join('・')}
              </span>
              <span className="num">
                <F t={`${g.strokes}{画|かく}`} />
              </span>
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

// ---------- デュエット ----------

function DuetPlay({ game, draft, update, onShowScores }: Props) {
  if (draft.mode !== 'duet') return null;
  const [a, b] = game.players;
  const total = (draft.strokes[a.id] ?? 0) + (draft.strokes[b.id] ?? 0);
  const over = total > DUET_MAX_TOTAL_STROKES;
  return (
    <Frame
      game={game}
      onShowScores={onShowScores}
      footer={
        <button type="button" className="btn primary big" disabled={!canConfirm(game, draft)} onClick={() => update(confirmRound)}>
          <F t="{確定|かくてい}" />
        </button>
      }
    >
      <h2>
        <F t={`ふたりの ${W.strokes}`} />
      </h2>
      <ul className="stroke-list">
        {game.players.map((p) => (
          <StrokeRow key={p.id} game={game} draft={draft} update={update} id={p.id} name={p.name} max={DUET_MAX_TOTAL_STROKES - 1} />
        ))}
      </ul>
      <section className={`total-card${over ? ' bad' : ''}`} data-testid="duet-total">
        <span>
          <F t={`{合計|ごうけい} `} />
          <strong>{total}</strong>
          <F t="{画|かく}" />
        </span>
        <span>
          {over ? (
            <F t={`${total - DUET_MAX_TOTAL_STROKES}{画|かく} オーバー`} />
          ) : (
            <F t={`のこり ${DUET_MAX_TOTAL_STROKES - total}{画|かく}`} />
          )}
        </span>
      </section>
      {over && (
        <p className="error" role="alert">
          <F t={`ふたりの ${W.strokes}は {合|あ}わせて ${DUET_MAX_TOTAL_STROKES}までです。{描|か}きなおして {減|へ}らしてください。`} />
        </p>
      )}
      <h2>
        <F t={`あいての ${W.topic}を あてた？`} />
      </h2>
      {game.players.map((p) => (
        <section key={p.id} className="card" data-player={p.id}>
          <p className="sub-line">
            <strong>{p.name}</strong>
            <F t=" の {答|こた}え" />
          </p>
          <Verdict
            label={`${p.name} の こたえ`}
            value={draft.guessed[p.id]}
            onChange={(v) => update((s) => setGuess(s, p.id, v))}
            yes={W.correct}
            no={W.wrong}
          />
        </section>
      ))}
    </Frame>
  );
}
