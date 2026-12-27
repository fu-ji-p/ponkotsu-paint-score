import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  editRound,
  endEarly,
  initialState,
  nextRound,
  resumeScreen,
  startGame,
  undoRound,
  type AppState,
} from './app/flow';
import { getStore, loadLastPlayers, loadState, saveLastPlayers, saveState } from './app/storage';
import { Play } from './screens/Play';
import { EditRound, History, Result, Score } from './screens/Score';
import { Home, Players, Setup } from './screens/Start';
import { F } from './ui/F';

/** お題の途中でも開ける画面（保存はしない） */
type Overlay = null | 'scores' | 'history' | { edit: number };

const NOTICE_CORRUPT = '{保存|ほぞん}データが こわれていたので、{読|よ}めた ところから はじめます。';
const NOTICE_SAVE_FAILED = '{保存|ほぞん}できませんでした。このまま あそべますが、{閉|と}じると {消|き}えます。';

export function App() {
  const store = useMemo(getStore, []);
  const [loaded] = useState(() => loadState(store));
  const [state, setState] = useState<AppState>(loaded.state);
  const [notice, setNotice] = useState<string | null>(loaded.corrupted ? NOTICE_CORRUPT : null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [lastPlayers, setLastPlayers] = useState(() => loadLastPlayers(store));

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), []);

  // 状態が変わるたびに端末へ保存する。失敗しても止めずに知らせる
  useEffect(() => {
    if (!saveState(store, state)) setNotice(NOTICE_SAVE_FAILED);
  }, [store, state]);

  const overlayKey = overlay === null ? '' : typeof overlay === 'string' ? overlay : `edit${overlay.edit}`;
  const phase = state.draft && 'phase' in state.draft ? state.draft.phase : '';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state.screen, overlayKey, phase]);

  const { game, draft } = state;
  let view;

  if (game && overlay !== null && typeof overlay === 'object' && overlay.edit < game.rounds.length) {
    view = (
      <EditRound
        key={overlay.edit}
        game={game}
        index={overlay.edit}
        onCancel={() => setOverlay('history')}
        onSave={(round) => {
          update((s) => editRound(s, overlay.edit, round));
          setOverlay('history');
        }}
      />
    );
  } else if (game && overlay === 'history') {
    view = (
      <History
        game={game}
        onEdit={(i) => setOverlay({ edit: i })}
        onClose={() => setOverlay(state.screen === 'play' ? 'scores' : null)}
      />
    );
  } else if (game && overlay === 'scores') {
    view = (
      <Score
        game={game}
        midRound
        canUndo={false}
        onNext={() => setOverlay(null)}
        onUndo={() => setOverlay(null)}
        onClose={() => setOverlay(null)}
        onHistory={() => setOverlay('history')}
        onEndEarly={() => {
          setOverlay(null);
          update(endEarly);
        }}
      />
    );
  } else if (state.screen === 'players') {
    view = (
      <Players
        names={state.names}
        lastPlayers={lastPlayers}
        onChange={(names) => update((s) => ({ ...s, names }))}
        onBack={() => update((s) => ({ ...s, screen: 'home' }))}
        onNext={() => update((s) => ({ ...s, screen: 'setup' }))}
      />
    );
  } else if (state.screen === 'setup') {
    view = (
      <Setup
        names={state.names}
        lastMode={state.lastMode}
        onBack={() => update((s) => ({ ...s, screen: 'players' }))}
        onStart={(g) => {
          const names = g.players.map((p) => p.name);
          saveLastPlayers(store, names);
          setLastPlayers(names);
          update((s) => startGame(s, g));
        }}
      />
    );
  } else if (game && draft && state.screen === 'play') {
    view = <Play game={game} draft={draft} update={update} onShowScores={() => setOverlay('scores')} />;
  } else if (game && state.screen === 'score') {
    view = (
      <Score
        game={game}
        midRound={false}
        canUndo={!!state.undoDraft}
        onNext={() => update(nextRound)}
        onUndo={() => update(undoRound)}
        onClose={() => {}}
        onHistory={() => setOverlay('history')}
        onEndEarly={() => update(endEarly)}
      />
    );
  } else if (game && state.screen === 'result') {
    view = (
      <Result
        game={game}
        onHistory={() => setOverlay('history')}
        onHome={() => update((s) => ({ ...s, screen: 'home' }))}
        onRematch={() =>
          update((s) => ({
            ...s,
            names: game.players.map((p) => p.name),
            lastMode: game.mode,
            screen: 'setup',
          }))
        }
      />
    );
  } else {
    view = (
      <Home
        state={state}
        onResume={() => update((s) => ({ ...s, screen: resumeScreen(s) }))}
        onNew={() => update((s) => ({ ...s, screen: 'players' }))}
        onDelete={() =>
          update((s) => ({ ...initialState(), names: s.names, lastMode: s.lastMode }))
        }
      />
    );
  }

  return (
    <div className="app">
      {notice && (
        <div className="toast" role="status">
          <p>
            <F t={notice} />
          </p>
          <button type="button" className="btn small" onClick={() => setNotice(null)}>
            OK
          </button>
        </div>
      )}
      {view}
    </div>
  );
}
