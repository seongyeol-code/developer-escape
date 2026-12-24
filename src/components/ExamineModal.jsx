import { useEffect } from 'react';
import { X, Search } from 'lucide-react';

export default function ExamineModal({ object, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className="de-modal"
        style={{ maxWidth: 480 }}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label={object.label}
      >
        <div className="de-mhead">
          <div className="mt">
            <span className="typ"><Search size={11} style={{ display: 'inline', verticalAlign: 'middle' }} /> 조사</span>
            {object.label}
          </div>
          <button className="de-x" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        </div>
        <div className="de-mbody">
          <p className="de-prompt" style={{ whiteSpace: 'pre-wrap' }}>{object.examine}</p>
        </div>
        <div className="de-actions">
          <span className="grow" />
          <button className="de-btn de-btn-ghost" onClick={onClose} autoFocus>확인</button>
        </div>
      </div>
    </div>
  );
}
