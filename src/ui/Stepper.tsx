import { useState } from 'react';
import { F } from './F';
import { W } from './labels';

interface Props {
  /** 読み上げ用の名前（だれの画数か） */
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  onChange: (value: number | null) => void;
}

/** 大きいボタンで一度に動かす数 */
const BIG_STEP = 5;

/** 画数の入力。＋／−（1ずつと5ずつ）と、キーボードを開かない数字パッド */
export function Stepper({ label, value, min, max, onChange }: Props) {
  const [padOpen, setPadOpen] = useState(false);
  const has = typeof value === 'number';
  // 範囲をはみ出すときは、下限か上限で止める
  const add = (d: number) => onChange(Math.min(max, Math.max(min, (value ?? 0) + d)));
  return (
    <div className="stepper">
      <button
        type="button"
        className="step-btn big-step"
        aria-label={`${label} ${BIG_STEP}へらす`}
        disabled={!has || value <= min}
        onClick={() => add(-BIG_STEP)}
      >
        −{BIG_STEP}
      </button>
      <button
        type="button"
        className="step-btn"
        aria-label={`${label} へらす`}
        disabled={!has || value <= min}
        onClick={() => add(-1)}
      >
        −
      </button>
      <button
        type="button"
        className={`step-value${has ? '' : ' empty'}`}
        aria-label={`${label} の画数 ${has ? value : 'まだ'}`}
        onClick={() => setPadOpen(true)}
      >
        {has ? value : '？'}
        <small>
          <F t="{画|かく}" />
        </small>
      </button>
      <button
        type="button"
        className="step-btn"
        aria-label={`${label} ふやす`}
        disabled={has && value >= max}
        onClick={() => add(1)}
      >
        ＋
      </button>
      <button
        type="button"
        className="step-btn big-step"
        aria-label={`${label} ${BIG_STEP}ふやす`}
        disabled={has && value >= max}
        onClick={() => add(BIG_STEP)}
      >
        +{BIG_STEP}
      </button>
      {padOpen && (
        <NumPad
          label={label}
          initial={value}
          min={min}
          max={max}
          onClose={() => setPadOpen(false)}
          onSubmit={(v) => {
            onChange(v);
            setPadOpen(false);
          }}
        />
      )}
    </div>
  );
}

interface PadProps {
  label: string;
  initial: number | undefined;
  min: number;
  max: number;
  onClose: () => void;
  onSubmit: (value: number | null) => void;
}

function NumPad({ label, initial, min, max, onClose, onSubmit }: PadProps) {
  // 開いた直後は今の値を見せ、最初の数字で置き換える
  const [text, setText] = useState(initial === undefined ? '' : String(initial));
  const [fresh, setFresh] = useState(true);
  const value = text === '' ? null : Number(text);
  const ok = value === null || (value >= min && value <= max);

  const press = (d: string) => {
    const next = fresh ? d : (text + d).replace(/^0+(?=\d)/, '');
    setFresh(false);
    if (next.length <= String(max).length) setText(next);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={`${label} の画数`} onClick={onClose}>
      <div className="sheet numpad" onClick={(e) => e.stopPropagation()}>
        <p className="numpad-title">
          {label}
          <F t={` の ${W.strokes}`} />
        </p>
        <p className={`numpad-value${ok ? '' : ' bad'}`} data-testid="numpad-value">
          {text === '' ? '？' : text}
        </p>
        <p className="hint">
          <F t={`${min}〜${max} の {数|かず}`} />
        </p>
        <div className="numpad-keys">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button type="button" key={d} onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <button
            type="button"
            className="sub"
            onClick={() => {
              setText('');
              setFresh(false);
            }}
          >
            けす
          </button>
          <button type="button" onClick={() => press('0')}>
            0
          </button>
          <button type="button" className="primary" disabled={!ok} onClick={() => onSubmit(value)}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
