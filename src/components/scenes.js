// 장면 연출: 게임에서 일어난 일 → WebGL 효과(gl/fx.js)
import { burst, ringFx, flash, beam, flag, title, edge, shakeScreen, shakeMap, slam, popText } from '../gl/fx.js';
import { color } from '../gl/css.js';
import { view } from '../gl/css.js';

const FIRE = { col: [255, 190, 90, 1], col2: [255, 84, 34, 1] }, GOLD = { col: [255, 226, 140, 1], col2: [240, 170, 60, 1] };
const mid = (y = 0.45) => [view.w / 2, view.h * y];

// 하루 동안 주인이 바뀐 성들 (pos: 칸 → 화면 자리 함수, seen: 보이는 칸인가, when: 그 성을 들이받는 때까지 ms)
export function capturesFx(s, before, pid, pos, { big = true, seen = () => true, hadAlive, when = () => 0 } = {}) {
  const won = [], lost = []; let n = 0, w0 = 0;
  s.castles.forEach((c, i) => {
    const was = before[i]; if (was === c.owner) return; const w = when(c.tile), mine = c.owner === pid, gone = was === pid;
    if (mine || gone) w0 = Math.max(w0, w); if (mine) won.push([c, was]); else if (gone) lost.push(c); else if (!seen(c.tile)) return;
    if (n++ > 6) return; const p = pos(c.tile), hot = mine || gone, col = c.owner == null ? [150, 140, 125, 1] : color(s.nations[c.owner]?.color || '#fff');
    slam(p, { wait: w, col: mine ? [255, 220, 130, 1] : gone ? [255, 96, 60, 1] : [255, 190, 130, 1], r: hot ? 128 : 62, smoke: hot ? 7 : 2, rocks: hot ? 18 : 5 }); burst(p, { ...FIRE, n: hot ? 40 : 10, size: 8, speed: hot ? 170 : 110, wait: w + 70 });
    if (c.owner != null) flag(p, col, { wait: w + 330, dur: mine ? 2400 : 1600 }); if (mine) beam(p, { wait: w + 420 });
    if (!hot || !big) popText(() => { const q = pos(c.tile)(); return q && [q[0], q[1] - 44 * q[2], q[2]]; }, `${c.name} 함락!`, { fs: hot ? 24 : 16, ff: true, wait: w + 60, life: 1700, rise: 14 });
  });
  if (lost.length) { edge(undefined, 900, w0); flash([255, 70, 40, 1], 300, 0.4, 'under', w0); shakeMap(10, 640, { wait: w0, zoom: 0.05 }); } else if (won.length) { flash([255, 240, 206, 1], 260, 0.5, 'under', w0); shakeMap(8.5, 520, { wait: w0, zoom: 0.05 }); }
  if (!big) return;
  const own = s.castles.filter((c) => c.owner === pid).length, wait = w0 + 170;
  const fell = [...new Set(won.map((w) => w[1]))].filter((id) => id != null && s.nations[id] && hadAlive?.[id] && !s.nations[id].alive).map((id) => s.nations[id].name);
  if (lost.length) title(lost.length > 1 ? `성 ${lost.length}곳 함락` : `${lost[0].name} 함락`, `빼앗겼습니다 · 남은 성 ${own}곳`, { col: [44, 26, 40, 1], txt: [255, 176, 160, 1], glow: [200, 40, 30, 1], dur: 1700, wait, dodge: true });
  if (won.length) title(won.length > 1 ? `성 ${won.length}곳 점령` : `${won[0][0].name} 점령`, `${won.length > 1 ? won.map((w) => w[0].name).slice(0, 4).join('·') + ' · ' : ''}우리 성 ${own}곳`, { rays: won.some((w) => w[0].capital) || fell.length > 0, dur: 1700, wait, dodge: true });
  if (fell.length) title(`${fell[0]} 멸망`, `${fell.length > 1 ? fell.slice(1).join('·') + '도 ' : ''}역사 속으로 사라졌습니다`, { rays: true, col: [30, 24, 20, 1], glow: [255, 200, 110, 1], dur: 2100, wait, dodge: true });
}
export const startFx = (name, sub) => { title(name, sub, { rays: true, dur: 2300, y: 0.4, col: [120, 24, 16, 1] }); };
export const crisisFx = (name, sub) => { flash([120, 10, 6, 1], 700, 0.7); shakeScreen(9, 600); title(name, sub, { col: [92, 10, 10, 1], txt: [255, 222, 190, 1], glow: [255, 60, 30, 1], rays: true, dur: 1900, y: 0.36 }); burst(mid(0.36), { ...FIRE, layer: 'over', n: 40, speed: 260, wait: 160 }); };
export const bossFx = (name, sub, p) => { flash([255, 214, 130, 1], 420, 0.4); shakeScreen(7, 420); title(name, sub, { rays: true, dur: 2000, y: 0.38 }); burst(mid(0.38), { ...GOLD, layer: 'over', n: 46, speed: 250, wait: 160 }); if (p) { burst(p, { ...FIRE, n: 50, smoke: 8, size: 8 }); ringFx(p, { col: [255, 220, 130, 1], r: 130 }); } }; // 고비의 두목을 쓰러뜨림
// 기연: 처음 눈에 띄면 작은 금빛, 닿으면 크게
export const siteFx = (p, got) => { if (got) flash([255, 220, 130, 1], 360, 0.3); if (p) burst(p, { ...GOLD, layer: 'over', n: got ? 60 : 26, speed: got ? 230 : 120, wait: 60 }); };
export const itemFx = (name, sub, wait = 0) => { title(name, sub, { rays: true, col: [74, 48, 16, 1], txt: [255, 232, 178, 1], glow: [255, 208, 110, 1], dur: 1900, y: 0.36, wait: wait + 120 }); burst(mid(0.36), { ...GOLD, layer: 'over', n: 30, speed: 200, wait: wait + 260 }); }; // 보물을 얻음
export const cardFx = (x, y) => { const p = [x || view.w / 2, y || view.h * 0.6]; burst(p, { ...GOLD, layer: 'over', n: 44, speed: 230, dur: 1000 }); ringFx(p, { layer: 'over', r: 170 }); flash([255, 220, 140, 1], 300, 0.28); };
// 갈래 덤이 붙는 순간: 그 갈래 빛깔의 띠에 이름이 뜸 (여섯 장은 온 화면이 울림)
export const setFx = (name, sub, hex, big, wait = 480) => { const c = color(hex); title(name, sub, { rays: true, col: [c[0] * 0.62, c[1] * 0.62, c[2] * 0.62, 1], dur: big ? 2400 : 1700, y: 0.42, wait }); burst(mid(0.42), { ...GOLD, layer: 'over', n: big ? 70 : 32, speed: big ? 290 : 200, wait: wait + 140 }); if (big) { flash([255, 226, 150, 1], 460, 0.45, 'over', wait); setTimeout(() => shakeScreen(6, 480), wait); } };
export const endFx = (win, held) => { if (win) { title('승 리', '천명이 그대에게 있도다', { rays: true, dur: 2600, y: 0.4 }); for (let i = 0; i < 7; i++) burst([view.w * (0.12 + 0.76 * Math.random()), view.h * (0.2 + 0.45 * Math.random())], { ...(i % 2 ? GOLD : FIRE), layer: 'over', n: 36, speed: 220, dur: 1300, wait: 200 + i * 260 }); } else { edge([120, 30, 30, 1], 1600); title(held ? '끝까지 버텼다' : '세력이 무너졌다', held ? '성은 모자랐지만 이름은 남았다' : '패배도 다음 판의 밑거름', { col: [32, 28, 34, 1], txt: [220, 206, 190, 1], glow: [120, 90, 80, 1], dur: 2200, y: 0.4 }); } };
