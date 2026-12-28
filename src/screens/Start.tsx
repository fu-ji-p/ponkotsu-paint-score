// ホーム・参加者・設定の3画面
import { useMemo, useState } from 'react';
import {
  MODE_IDS,
  NAME_MAX_LENGTH,
  PLAYERS_MAX,
  PLAYERS_MIN,
  ROUNDS_MAX,
  ROUNDS_MIN,
  autoAssignTeams,
  buildTeams,
  createGame,
  fillNames,
  getAvailableModes,
  getDefaultLaps,
  getFigureCardInitial,
  getLapOptions,
  getLapSize,
  getTeamCountOptions,
  isFigureCardForced,
  seatOrderTeams,
  validateNames,
  validateTeams,
  type Game,
  type ModeId,
  type Player,
  type PlayerId,
} from '../domain';
import type { AppState } from '../app/flow';
import { Confirm } from '../ui/Confirm';
import { F } from '../ui/F';
import { MODE_LABEL, W, getTeamLooks } from '../ui/labels';

// ---------- ホーム ----------

interface HomeProps {
  state: AppState;
  onResume: () => void;
  onNew: () => void;
  onDelete: () => void;
}

export function Home({ state, onResume, onNew, onDelete }: HomeProps) {
  const [confirm, setConfirm] = useState<'delete' | 'new' | null>(null);
  const { game } = state;
  const suspended = game?.status === 'playing' ? game : null;

  return (
    <div className="screen">
      <main className="body home">
        <div className="logo" aria-hidden="true">
          <span className="logo-line" />
          <span className="logo-circle" />
          <span className="logo-line tilt" />
        </div>
        <h1>
          ぽんこつペイント
          <br />
          <F t={`${W.score}ボード`} />
        </h1>
        <p className="hint center">
          <F t="{画数|かくすう}と {正解|せいかい}・{不正解|ふせいかい}を {入|い}れるだけ" />
        </p>

        {suspended && (
          <section className="card" data-testid="suspended">
            <h2>
              <F t="とちゅうの ゲーム" />
            </h2>
            <p>
              <F t={MODE_LABEL[suspended.mode].title} />
              <br />
              <F t={`${W.topic} ${Math.min(suspended.rounds.length + 1, suspended.totalRounds)} / ${suspended.totalRounds}`} />
              ・{suspended.players.map((p) => p.name).join('、')}
            </p>
            <button type="button" className="btn primary big" onClick={onResume}>
              <F t="つづきから" />
            </button>
            <button type="button" className="btn text" onClick={() => setConfirm('delete')}>
              <F t="この ゲームを {消|け}す" />
            </button>
          </section>
        )}
        {game?.status === 'finished' && (
          <button type="button" className="btn" onClick={onResume}>
            <F t="{前|まえ}の {結果|けっか}を {見|み}る" />
          </button>
        )}
      </main>
      <footer className="actions">
        <button
          type="button"
          className={`btn big ${suspended ? '' : 'primary'}`}
          onClick={() => (suspended ? setConfirm('new') : onNew())}
        >
          <F t="{新|あたら}しい ゲーム" />
        </button>
        <p className="fineprint">
          <F t="{個人|こじん}が {作|つく}った {非公式|ひこうしき}の アプリです" />
        </p>
      </footer>

      {confirm === 'delete' && (
        <Confirm
          message="とちゅうの ゲームを {消|け}しますか？ もとには もどせません。"
          okLabel="{消|け}す"
          onCancel={() => setConfirm(null)}
          onOk={() => {
            setConfirm(null);
            onDelete();
          }}
        />
      )}
      {confirm === 'new' && (
        <Confirm
          message="{新|あたら}しく はじめると、とちゅうの ゲームは {消|き}えます。"
          okLabel="{新|あたら}しく はじめる"
          onCancel={() => setConfirm(null)}
          onOk={() => {
            setConfirm(null);
            onDelete();
            onNew();
          }}
        />
      )}
    </div>
  );
}

// ---------- 参加者 ----------

interface PlayersProps {
  names: string[];
  lastPlayers: string[] | null;
  onChange: (names: string[]) => void;
  onBack: () => void;
  onNext: () => void;
}

export function Players({ names, lastPlayers, onChange, onBack, onNext }: PlayersProps) {
  const error = validateNames(names);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= names.length) return;
    const next = [...names];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="screen">
      <header className="top">
        <button type="button" className="btn small" onClick={onBack}>
          ← もどる
        </button>
        <h1>
          <F t="あそぶ {人|ひと}" />
        </h1>
        <span className="count">
          <F t={`${names.length}{人|にん}`} />
        </span>
      </header>
      <main className="body">
        <p className="hint">
          <F t="{時計|とけい}まわりに {座|すわ}っている じゅんばんで {入|い}れます。{名前|なまえ}は {空|から}でも OK。" />
        </p>
        {lastPlayers && (
          <button type="button" className="btn" onClick={() => onChange(lastPlayers)}>
            <F t="{前回|ぜんかい}の メンバーを よぶ" />
          </button>
        )}
        <ol className="name-list">
          {names.map((name, i) => (
            <li key={i}>
              <span className="seat">{i + 1}</span>
              <input
                type="text"
                value={name}
                maxLength={NAME_MAX_LENGTH}
                placeholder={`プレイヤー${i + 1}`}
                aria-label={`${i + 1}ばんめの なまえ`}
                autoComplete="off"
                enterKeyHint="done"
                onChange={(e) => onChange(names.map((n, k) => (k === i ? e.target.value : n)))}
              />
              <button type="button" className="icon-btn" aria-label={`${i + 1}ばんめを まえへ`} disabled={i === 0} onClick={() => move(i, -1)}>
                ↑
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`${i + 1}ばんめを うしろへ`}
                disabled={i === names.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`${i + 1}ばんめを けす`}
                disabled={names.length <= PLAYERS_MIN}
                onClick={() => onChange(names.filter((_, k) => k !== i))}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn"
          disabled={names.length >= PLAYERS_MAX}
          onClick={() => onChange([...names, ''])}
        >
          <F t="＋ {人|ひと}を ふやす" />
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </main>
      <footer className="actions">
        <button type="button" className="btn primary big" disabled={!!error} onClick={onNext}>
          <F t="つぎへ" />
        </button>
      </footer>
    </div>
  );
}

// ---------- 設定 ----------

interface SetupProps {
  names: string[];
  lastMode: ModeId | null;
  onBack: () => void;
  onStart: (game: Game) => void;
}

export function Setup({ names, lastMode, onBack, onStart }: SetupProps) {
  const players: Player[] = useMemo(
    () => fillNames(names).map((name, i) => ({ id: `p${i + 1}`, name })),
    [names],
  );
  const n = players.length;
  const available = getAvailableModes(n);

  const [mode, setMode] = useState<ModeId | null>(
    lastMode && available.includes(lastMode) ? lastMode : (available[0] ?? null),
  );
  const [first, setFirst] = useState<PlayerId | 'random'>('random');
  const countOptions = mode ? getTeamCountOptions(mode, n) : [];
  const [teamCount, setTeamCount] = useState(2);
  const count = countOptions.includes(teamCount) ? teamCount : (countOptions[0] ?? 2);
  const [assignment, setAssignment] = useState<Record<PlayerId, number>>({});
  const [laps, setLaps] = useState<number | null>(null);
  /** お題数を＋／−で直したときだけ入る（チーム戦・紅白） */
  const [rounds, setRounds] = useState<number | null>(null);
  const [figure, setFigure] = useState(false);

  const hasTeams = mode === 'team' || mode === 'redwhite';
  // チーム数が変わったら、席順で配り直す
  const assign = useMemo(() => {
    const valid = players.every((p) => typeof assignment[p.id] === 'number' && assignment[p.id] < count);
    return valid ? assignment : seatOrderTeams(players, count);
  }, [assignment, players, count]);

  const looks = mode ? getTeamLooks(mode, count) : [];
  const teams = hasTeams ? buildTeams(players, assign, looks.map((l) => l.name)) : [];
  const sizes = teams.map((t) => t.memberIds.length);
  const teamError = hasTeams ? validateTeams(players, assign, count) : null;
  const lapSize = mode ? getLapSize(mode, n, sizes) : 1;
  const lapOptions = mode ? getLapOptions(mode, lapSize) : [];
  // チームの人数が変わって選べなくなった周数は、選べる最大にそろえる
  const lapCount = mode ? Math.min(laps ?? getDefaultLaps(mode), lapOptions.at(-1) ?? 1) : 1;
  const totalRounds = rounds ?? lapSize * lapCount;
  const forced = mode ? isFigureCardForced(mode, sizes) : false;
  const useFigure = mode !== 'duet' && (forced || figure);
  const cards = mode === 'redwhite' && useFigure && !teamError ? getFigureCardInitial(teams) : null;

  const start = () => {
    if (!mode || teamError) return;
    const firstAnswererId =
      mode !== 'standard'
        ? null
        : first === 'random'
          ? players[Math.floor(Math.random() * n)].id
          : first;
    onStart(
      createGame({
        id: `g${Date.now()}`,
        mode,
        players,
        teams,
        firstAnswererId,
        totalRounds,
        laps: lapCount,
        useFigureCards: useFigure,
      }),
    );
  };

  return (
    <div className="screen">
      <header className="top">
        <button type="button" className="btn small" onClick={onBack}>
          ← もどる
        </button>
        <h1>
          <F t="あそびかた" />
        </h1>
        <span className="count">
          <F t={`${n}{人|にん}`} />
        </span>
      </header>
      <main className="body">
        <div className="mode-list" role="radiogroup" aria-label="モード">
          {MODE_IDS.map((m) => {
            const ok = available.includes(m);
            return (
              <button
                type="button"
                key={m}
                role="radio"
                aria-checked={mode === m}
                data-mode={m}
                className={`mode-card${mode === m ? ' selected' : ''}`}
                disabled={!ok}
                onClick={() => {
                  setMode(m);
                  setLaps(null);
                  setRounds(null);
                }}
              >
                <strong>
                  {mode === m ? '✓ ' : ''}
                  <F t={MODE_LABEL[m].title} />
                </strong>
                <span>
                  <F t={`${MODE_LABEL[m].people}・${ok ? MODE_LABEL[m].note : `${n}{人|にん}では あそべません`}`} />
                </span>
              </button>
            );
          })}
        </div>
        {available.length === 0 && (
          <p className="error" role="alert">
            <F t="この {人数|にんずう}で あそべる モードが ありません" />
          </p>
        )}

        {mode === 'standard' && (
          <section className="card">
            <h2>
              <F t={`さいしょの ${W.answerer}`} />
            </h2>
            <div className="chips" role="radiogroup" aria-label="さいしょの回答者">
              <button type="button" role="radio" aria-checked={first === 'random'} className={`chip${first === 'random' ? ' selected' : ''}`} onClick={() => setFirst('random')}>
                おまかせ
              </button>
              {players.map((p) => (
                <button type="button" key={p.id} role="radio" aria-checked={first === p.id} className={`chip${first === p.id ? ' selected' : ''}`} onClick={() => setFirst(p.id)}>
                  {p.name}
                </button>
              ))}
            </div>
          </section>
        )}
        {mode === 'standard' && (
          <section className="card">
            <h2>
              <F t="{何周|なんしゅう} する？" />
            </h2>
            <div className="chips" role="radiogroup" aria-label="何周するか">
              {lapOptions.map((l) => {
                const selected = totalRounds === l * lapSize;
                return (
                  <button
                    type="button"
                    key={l}
                    role="radio"
                    aria-checked={selected}
                    aria-label={`${l}周`}
                    className={`chip${selected ? ' selected' : ''}`}
                    onClick={() => {
                      setLaps(l);
                      setRounds(null);
                    }}
                  >
                    <F t={`${l}{周|しゅう}`} />
                  </button>
                );
              })}
            </div>
            <p className="hint" data-testid="lap-note">
              <F t={`${W.topic}は ${totalRounds}{回|かい}。みんなが ${lapCount}{回|かい}ずつ ${W.answerer}に なります。`} />
            </p>
          </section>
        )}

        {mode === 'duet' && (
          <section className="card">
            <p>
              <F t={`7セット あそんで、{合計|ごうけい}の ${W.score}で {評価|ひょうか}します。ふたりの ${W.strokes}は {合|あ}わせて 15まで。`} />
            </p>
          </section>
        )}

        {hasTeams && mode && (
          <>
            <section className="card">
              <h2>
                <F t="チーム{分|わ}け" />
              </h2>
              {countOptions.length > 1 && (
                <div className="chips" role="radiogroup" aria-label="チームの数">
                  {countOptions.map((c) => (
                    <button
                      type="button"
                      key={c}
                      role="radio"
                      aria-checked={count === c}
                      className={`chip${count === c ? ' selected' : ''}`}
                      onClick={() => {
                        setTeamCount(c);
                        setAssignment(seatOrderTeams(players, c));
                        setRounds(null);
                      }}
                    >
                      {c}チーム
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="btn" onClick={() => setAssignment(autoAssignTeams(players, count))}>
                <F t="🎲 じどうで {分|わ}ける" />
              </button>
              <ul className="assign-list">
                {players.map((p) => (
                  <li key={p.id}>
                    <span className="assign-name">{p.name}</span>
                    <span className="assign-teams" role="radiogroup" aria-label={`${p.name} の チーム`}>
                      {looks.map((look, t) => (
                        <button
                          type="button"
                          key={t}
                          role="radio"
                          aria-checked={assign[p.id] === t}
                          aria-label={look.name}
                          className={`team-pick ${look.cls}${assign[p.id] === t ? ' selected' : ''}`}
                          onClick={() => setAssignment({ ...assign, [p.id]: t })}
                        >
                          {look.symbol}
                          <small>{look.name}</small>
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="hint">
                {looks.map((l, i) => `${l.symbol}${l.name} ${sizes[i]}`).join(' ／ ')}
                <F t=" {人|にん}" />
              </p>
              {teamError && (
                <p className="error" role="alert">
                  {teamError}
                </p>
              )}
            </section>

            <section className="card">
              <h2>
                <F t="{何周|なんしゅう} する？" />
              </h2>
              <div className="chips" role="radiogroup" aria-label="何周するか">
                {lapOptions.map((l) => {
                  const selected = totalRounds === l * lapSize;
                  return (
                    <button
                      type="button"
                      key={l}
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${l}周`}
                      className={`chip${selected ? ' selected' : ''}`}
                      onClick={() => {
                        setLaps(l);
                        setRounds(null);
                      }}
                    >
                      <F t={`${l}{周|しゅう}`} />
                    </button>
                  );
                })}
              </div>
              <h3>
                <F t={`${W.topic}の {数|かず}`} />
              </h3>
              <div className="stepper">
                <button type="button" className="step-btn" aria-label="お題を へらす" disabled={totalRounds <= ROUNDS_MIN} onClick={() => setRounds(totalRounds - 1)}>
                  −
                </button>
                <span className="step-value plain" data-testid="total-rounds">
                  {totalRounds}
                </span>
                <button type="button" className="step-btn" aria-label="お題を ふやす" disabled={totalRounds >= ROUNDS_MAX} onClick={() => setRounds(totalRounds + 1)}>
                  ＋
                </button>
              </div>
              <p className="hint">
                <F t={`1{周|しゅう}は ${lapSize}{回|かい}。＋と − で こまかく かえられます。`} />
              </p>
            </section>
          </>
        )}

        {mode && mode !== 'duet' && (
          <section className="card">
            <h2>
              <F t={W.figure} />
            </h2>
            <label className={`toggle${forced ? ' locked' : ''}`}>
              <input type="checkbox" checked={useFigure} disabled={forced} onChange={(e) => setFigure(e.target.checked)} />
              <span>
                <F t={`${W.figure}を {使|つか}う`} />
              </span>
            </label>
            {forced && (
              <p className="hint">
                <F t="チームの {人数|にんずう}が ちがうので、かならず {使|つか}います。" />
              </p>
            )}
            {cards && (
              <p className="hint" data-testid="figure-cards">
                {teams.map((t, i) => `${looks[i].symbol}${looks[i].name} ${cards[t.id]}まい`).join(' ／ ')}
              </p>
            )}
            {useFigure && mode !== 'redwhite' && (
              <p className="hint">
                <F t={`${W.topic}ごとに 1まい ひきます。{図形|ずけい}は ${W.strokes}に {入|い}れません。`} />
              </p>
            )}
          </section>
        )}
      </main>
      <footer className="actions">
        <button type="button" className="btn primary big" disabled={!mode || !!teamError} onClick={start}>
          <F t="ゲームを はじめる" />
        </button>
      </footer>
    </div>
  );
}
