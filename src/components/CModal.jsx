import { document, window, createPortal } from '../gl/host.js';
import { useEffect } from 'react';

// 성 작업 창(출진·징병·병력 받기·내정·시설·야전 시설): 패널 밖(문서 맨 위)에 띄움 — 폰에선 아래에서 올라오는 창
export default function CModal({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="modal-bg cmodal-bg" onClick={onClose}>
      <div className="modal cmodal" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="cmodal-head"><b>{title}</b><button className="sm cmodal-x" aria-label="닫기" onClick={onClose}>✕</button></div>
        <div className="cmodal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
