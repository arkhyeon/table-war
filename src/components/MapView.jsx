import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TERRAIN } from '../game/rules.js';
import { color as rgb } from '../gl/css.js';

// 시작 화면의 나라 고르기 지도 (미리보기 전용) — 예전 「지역 모드」 게임 화면의 부대·화살표·안개·이름표는 뺌
const NEUTRAL = '#6f6752', LAND = '#5d5540';
// 나라 색을 땅빛과 섞어 게임 안 지도처럼 차분하게
const tone = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${[0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * k)).join(',')})`; };

// 강 다듬기: 구간을 잘게 나누고 옆으로 살짝 굽이치게 한 뒤 차이킨 곡선화 → 직선 느낌 제거
function riverCurve(pts, amp, seed) {
  if (pts.length < 2) return pts;
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      const w = i === 0 && k === 0 ? 0 : Math.sin((i * 3 + k) * 1.3 + seed) * amp * (0.6 + 0.4 * Math.sin((i + k) * 0.7 + seed * 2));
      dense.push([ax + dx * t + nx * w, ay + dy * t + ny * w]);
    }
  }
  dense.push(pts[pts.length - 1]);
  let cur = dense;
  for (let it = 0; it < 2; it++) {
    const nxt = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const [ax, ay] = cur[i], [bx, by] = cur[i + 1];
      nxt.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    nxt.push(cur[cur.length - 1]);
    cur = nxt;
  }
  return cur;
}

export default function MapView({ world, regions, nations, selected, me, onClick, wide }) { // wide: 온 세계 지도 (폰에서는 한 지역만 크게 보여 줌)
  const clipId = 'land' + useId().replace(/:/g, '');
  const svgRef = useRef(null);
  const [vb, setVb] = useState([0, 0, world.W, world.H]);
  const drag = useRef(null);

  const cap = me != null && nations[me]?.capital != null ? world.regions[nations[me].capital] : null; // 고른 나라의 도읍
  const keep = ([x, y, w, h]) => [w >= world.W ? (world.W - w) / 2 : Math.max(0, Math.min(world.W - w, x)), h >= world.H ? (world.H - h) / 2 : Math.max(0, Math.min(world.H - h, y)), w, h];
  // 처음 화면: 가로로 긴 화면(PC)은 폭에 맞춰 꽉 채우고, 세로로 긴 화면(폰)은 높이에 맞추고 고른 나라를 가운데에 (온 세계 지도면 둘레만 크게)
  const fitView = () => {
    const el = svgRef.current;
    const rect = el?.getBoundingClientRect();
    if (world.focusBox && rect?.width) {
      const [fx, fy, fw, fh] = world.focusBox;
      const ar = rect.height / rect.width;
      const w = Math.min(world.W, Math.max(fw * 1.4, (fh * 1.4) / ar)), h = w * ar;
      return [Math.max(0, Math.min(world.W - w, fx + fw / 2 - w / 2)), Math.max(0, Math.min(Math.max(0, world.H - h), fy + fh / 2 - h / 2)), w, h];
    }
    if (!rect || !rect.width) return [0, 0, world.W, world.H];
    const ar0 = rect.height / rect.width;
    const cx = cap?.cx ?? world.W / 2, cy = cap?.cy ?? world.H / 2;
    if (ar0 <= world.H / world.W) return keep([0, cy - (world.W * ar0) / 2, world.W, world.W * ar0]);
    const w = Math.min(world.H / ar0, wide ? world.W * 0.34 : world.W), h = w * ar0; return keep([cx - w / 2, cy - h / 2, w, h]);
  };
  // 지도가 바뀌면 처음 화면으로. 다른 나라를 골랐는데 화면 밖(또는 끝)이면 그 나라로 미끄러짐
  const shown = useRef(null), fly = useRef(0);
  const glide = (to) => { cancelAnimationFrame(fly.current); const from = vb, t0 = performance.now(), step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 320)), e = 1 - (1 - k) ** 3; setVb(to.map((v, i) => from[i] + (v - from[i]) * e)); if (k < 1) fly.current = requestAnimationFrame(step); }; fly.current = requestAnimationFrame(step); };
  useEffect(() => {
    if (shown.current !== world) { shown.current = world; cancelAnimationFrame(fly.current); setVb(fitView()); return; }
    if (!cap) return; const [x, y, w, h] = vb, fx = (cap.cx - x) / w, fy = (cap.cy - y) / h;
    if (fx < 0.14 || fx > 0.86 || fy < 0.14 || fy > 0.86) glide(keep([cap.cx - w / 2, cap.cy - h / 2, w, h]));
  }, [world, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(fly.current), []);
  // ⤢: 온 지도 ↔ 고른 나라 둘레
  const whole = () => { const r = svgRef.current?.getBoundingClientRect(), a = fitView(), h = world.W * (r?.width ? r.height / r.width : world.H / world.W), all = keep([0, (world.H - h) / 2, world.W, h]); glide(Math.abs(vb[2] - a[2]) < 1 && a[2] < world.W - 1 ? all : a); };

  // 정적 레이어
  const statics = useMemo(() => {
    const { paths, rivers } = world;
    const riverD = rivers.map((r, k) => 'M' + riverCurve(r.pts, world.unit * 0.22, k * 2.17).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')).join('');
    return { ...paths, riverD };
  }, [world]);

  const ownerKey = regions.map((r) => r.owner ?? '-').join(',');
  const nationBorder = useMemo(() => {
    let d = '';
    for (const [key, seg] of world.paths.pairSegs) {
      const a = Math.floor(key / 100000), b = key % 100000;
      if (regions[a].owner !== regions[b].owner) d += seg;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, ownerKey]);

  // 고른 나라의 바깥 테두리 (금빛)
  const myBorder = useMemo(() => {
    let d = '';
    if (me != null) for (const [key, seg] of world.paths.pairSegs) if ((regions[Math.floor(key / 100000)].owner === me) !== (regions[key % 100000].owner === me)) d += seg;
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, ownerKey, me]);

  // 최대 확대
  const minW = world.W / (world.focusBox ? 64 : world.cols > 100 ? 24 : 12);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      setVb(([x, y, w, h]) => {
        const scale = Math.min(rect.width / w, rect.height / h);
        const ox = x - (rect.width / scale - w) / 2, oy = y - (rect.height / scale - h) / 2;
        const mx = ox + (e.clientX - rect.left) / scale, my = oy + (e.clientY - rect.top) / scale;
        const k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
        const nw = Math.max(minW, Math.min(world.W * 1.2, w * k));
        const nh = nw * (h / w);
        return [mx - (mx - x) * (nw / w), my - (my - y) * (nh / h), nw, nh];
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [world, minW]);

  const zoom = (k) =>
    setVb(([x, y, w, h]) => {
      const nw = Math.max(minW, Math.min(world.W * 1.2, w * k)), nh = nw * (h / w);
      return [x + (w - nw) / 2, y + (h - nh) / 2, nw, nh];
    });

  // 화면 좌표 → 지도 좌표 (meet 배치 여백 고려)
  const toWorld = (cx, cy, [x, y, w, h]) => {
    const rect = svgRef.current.getBoundingClientRect();
    const scale = Math.min(rect.width / w, rect.height / h);
    const ox = x - (rect.width / scale - w) / 2, oy = y - (rect.height / scale - h) / 2;
    return [ox + (cx - rect.left) / scale, oy + (cy - rect.top) / scale];
  };
  // 끌어서 이동·두 손가락 확대
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const onPointerDown = (e) => {
    cancelAnimationFrame(fly.current);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.current.size === 2) {
      const [[ax, ay], [bx, by]] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(ax - bx, ay - by), vb, mid: toWorld((ax + bx) / 2, (ay + by) / 2, vb) };
      if (drag.current) drag.current.moved = true;
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, vb, moved: false };
  };
  const onPointerMove = (e) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.current && pointers.current.size >= 2) {
      const [[ax, ay], [bx, by]] = [...pointers.current.values()];
      const pc = pinch.current;
      const [x, y, w, h] = pc.vb;
      const nw = Math.max(minW, Math.min(world.W * 1.2, (w * pc.dist) / Math.max(10, Math.hypot(ax - bx, ay - by))));
      const nh = nw * (h / w);
      const [mx, my] = pc.mid;
      setVb([mx - (mx - x) * (nw / w), my - (my - y) * (nh / h), nw, nh]);
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    const rect = svgRef.current.getBoundingClientRect();
    const [x, y, w, h] = d.vb;
    const scale = Math.min(rect.width / w, rect.height / h);
    setVb([x - dx / scale, y - dy / scale, w, h]);
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e?.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    setTimeout(() => (drag.current = null), 0);
  };
  const click = (rid, e) => {
    if (drag.current?.moved) return;
    onClick?.(rid, e);
  };

  const s = world.unit;
  const color = (rid) => {
    const o = regions[rid].owner;
    return o === null ? NEUTRAL : tone(nations[o].color, LAND, o === me ? 0.15 : 0.5);
  };
  const sel = selected !== null && selected !== undefined ? selected : null;
  // 이름은 화면에서 늘 같은 크기로, 큰 나라부터 놓고 겹치면 뺌 (고른 나라는 꼭 보임)
  const box = svgRef.current?.getBoundingClientRect(), px = box?.width ? Math.max(vb[2] / box.width, vb[3] / box.height) : vb[2] / 340, size = useMemo(() => { const m = {}; for (const r of regions) if (r.owner !== null && !world.regions[r.id]?.sea) m[r.owner] = (m[r.owner] || 0) + 1; return m; }, [ownerKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = [];
  for (const n of nations.filter((n) => n.alive && n.capital !== null).sort((a, b) => (b.id === me) - (a.id === me) || (size[b.id] || 0) - (size[a.id] || 0))) {
    const r = world.regions[n.capital], fs = (n.id === me ? 15 : 12.5) * px, w = n.name.length * fs * 0.52, q = [r.cx - w, r.cy - fs * 1.75, r.cx + w, r.cy + fs * 0.35];
    marks.push({ n, r, fs, q, name: !marks.some((m) => m.name && m.q[0] < q[2] && m.q[2] > q[0] && m.q[1] < q[3] && m.q[3] > q[1]) });
  }

  return (
    <div className="mapwrap" style={{ height: '100%' }}>
      <svg
        ref={svgRef}
        viewBox={vb.join(' ')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onPointerCancel={onPointerUp}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={statics.land} />
          </clipPath>
        </defs>
        <rect x={-world.W} y={-world.H} width={world.W * 3} height={world.H * 3} fill="#1d4257" />
        <path d={statics.seaBorders} fill="none" stroke="#a9cbd8" opacity={0.16} strokeWidth={0.8} strokeDasharray="3 3" pointerEvents="none" />
        <path d={statics.land} fill="none" stroke="#4d8398" strokeWidth={s * 0.55} strokeLinejoin="round" opacity={0.5} />
        <path d={statics.land} fill={NEUTRAL} />
        <g clipPath={`url(#${clipId})`}>
          {world.regions.map((r) => r.sea ? null : (
            <path key={r.id} data-rid={r.id} d={statics.regionPath[r.id]} fill={color(r.id)} fillRule="evenodd" onClick={(e) => click(r.id, e)} style={{ cursor: 'pointer' }} />
          ))}
        </g>
        <g pointerEvents="none">
          <g clipPath={`url(#${clipId})`}>
            <path d={statics.glyph.tundra} fill="none" stroke="#dfe6e6" strokeWidth={s * 0.13} opacity={0.3} />
            <path d={statics.glyph.forest} fill="#143d1f" opacity={0.42} />
            <path d={statics.glyph.hills} fill="none" stroke="#2b1f10" strokeWidth={s * 0.14} strokeLinecap="round" opacity={0.5} />
            <path d={statics.glyph.desert} fill="none" stroke="#e0b765" strokeWidth={s * 0.14} strokeLinecap="round" opacity={0.3} />
            <path d={statics.glyph.mountain} fill="#5b4c3b" stroke="#1d150d" strokeWidth={s * 0.08} strokeLinejoin="round" opacity={0.85} />
            {statics.glyph.mountainShade && <path d={statics.glyph.mountainShade} fill="#2b1f14" opacity={0.45} />}
            <path d={statics.peaks} fill={TERRAIN[7].color} fillRule="evenodd" opacity={0.55} />
            <path d={statics.glyph.peakCap} fill="#d9d4c8" stroke="#2a2723" strokeWidth={s * 0.08} strokeLinejoin="round" />
            <path d={statics.borders} fill="none" stroke="#000000" opacity={0.2} strokeWidth={0.7} />
            <path d={nationBorder} fill="none" stroke="#120d08" strokeWidth={2 * Math.max(px, 0.35)} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
            {myBorder && <path d={myBorder} fill="none" stroke="#ffd97a" strokeWidth={2.8 * px} strokeLinecap="round" strokeLinejoin="round" />}
            {me == null && sel !== null && !world.regions[sel].sea && <path d={statics.outline[sel]} fill="#ffffff22" fillRule="evenodd" stroke="#fff" strokeWidth={3} />}
          </g>
          <path d={statics.riverD} fill="none" stroke="#3a7393" strokeWidth={s * 0.24} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
          <path d={statics.land} fill="none" stroke="#0e2430" strokeWidth={1.1 * Math.max(px, 0.4)} />
          {statics.glyph.cliff && (
            <>
              <path d={statics.glyph.cliff} fill="none" stroke="#fffdf6" strokeWidth={s * 0.3} strokeLinejoin="round" opacity={0.8} />
              <path d={statics.glyph.cliff} fill="none" stroke="#5a2d14" strokeWidth={s * 0.14} strokeLinejoin="round" />
            </>
          )}
          {(world.straitLines || []).map(([ax, ay, bx, by], k) => (
            <g key={'st' + k}>
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#15171b" strokeWidth={s * 0.42} strokeLinecap="round" opacity={0.6} />
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#fffdf6" strokeWidth={s * 0.2} strokeDasharray={`${s * 0.35} ${s * 0.25}`} strokeLinecap="round" />
            </g>
          ))}
          {/* 나라마다 도읍 점과 이름 */}
          {marks.slice().reverse().map(({ n, r, fs, name }) => (
            <g key={n.id} transform={`translate(${r.cx},${r.cy})`}>
              <circle r={(n.id === me ? 4.6 : 3.4) * px} fill={n.id === me ? '#ffd34d' : '#f3e6c6'} stroke="#1a120a" strokeWidth={1.3 * px} />
              {name && <text dy={-fs * 0.62} fontSize={fs} textAnchor="middle" fontWeight="800" fill={n.id === me ? '#ffe39a' : '#fff6e2'} stroke="#17100a" strokeWidth={3.2 * px}>{n.name}</text>}
            </g>
          ))}
        </g>
      </svg>
      <div className="map-ctrl">
        <span className="zoom-lv" title="전체 지도 대비 확대 배율">×{(world.W / vb[2]).toFixed(1)}</span>
        <button className="zoom-btn" onClick={() => zoom(1 / 1.5)}>＋</button>
        <button className="zoom-btn" onClick={() => zoom(1.5)}>－</button>
        <button aria-label="온 지도 보기 / 고른 나라 보기" onClick={whole}>⤢</button>
      </div>
    </div>
  );
}
