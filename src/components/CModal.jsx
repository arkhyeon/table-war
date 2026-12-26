import { document, window, createPortal } from '../gl/host.js';
import { useEffect } from 'react';
import { uiSfx } from '../audio.js';

// 성 작업 창(출진·징병·병력 받기·내정·시설·야전 시설): 패널 밖(문서 맨 위)에 띄움 — 폰에선 아래에서 올라오는 창
// foot: 내용을 밀어도 늘 아래에 남는 줄 (출진 단추처럼 꼭 보여야 하는 것)
export default function CModal({ open, title, onClose, children, foot = null }) {
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [open, onClose]);
  useEffect(() => { if (!open) return undefined; uiSfx('open'); return () => uiSfx('close', 160); }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="modal-bg cmodal-bg" onClick={onClose}>
      <div className="modal cmodal" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="cmodal-head"><b>{title}</b><button className="sm cmodal-x" aria-label="닫기" onClick={onClose}>✕</button></div>
        <div className="cmodal-body">{children}</div>
        {foot && <div className="cmodal-foot">{foot}</div>}
      </div>
    </div>,
    document.body,
  );
}
