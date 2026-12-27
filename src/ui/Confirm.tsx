import { F } from './F';

interface Props {
  message: string;
  okLabel: string;
  onOk: () => void;
  onCancel: () => void;
}

/** 確認。途中終了と記録の削除だけに使う */
export function Confirm({ message, okLabel, onOk, onCancel }: Props) {
  return (
    <div className="overlay" role="alertdialog" aria-modal="true" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <p className="confirm-message">
          <F t={message} />
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={onCancel}>
            やめる
          </button>
          <button type="button" className="btn danger" onClick={onOk}>
            <F t={okLabel} />
          </button>
        </div>
      </div>
    </div>
  );
}
