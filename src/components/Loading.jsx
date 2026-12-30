// ── 불러오는 화면 ── 첫 화면과 같은 그림 위에 무엇을 준비하는지 · 진행 막대 · 귀띔 하나
import { useLoading } from '../loading.js';

export const Bar = ({ p, text }) => <div className="ld-bar"><span><b>{text}</b><small>{Math.round(p * 100)}%</small></span><i><em style={{ width: `${Math.round(p * 1000) / 10}%` }} /></i></div>;
export default function Loading() {
  const L = useLoading(); if (!L) return null;
  return (
    <div className="ld" role="status" aria-label="불러오는 중">
      <div className="home-art" />
      <div className="ld-gap" />
      <div className="ld-low"><h2>{L.title}</h2>{L.sub && <small className="ld-sub">{L.sub}</small>}<Bar p={L.p} text={L.text} /><p className="ld-tip"><b>TIP</b> {L.tip}</p></div>
    </div>);
}
