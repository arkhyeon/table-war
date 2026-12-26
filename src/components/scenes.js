// 장면 연출: 게임에서 일어난 일 → WebGL 효과(gl/fx.js)
import { burst, ringFx, flash, beam, bolt, flag, title, edge, shakeScreen } from '../gl/fx.js';
import { color } from '../gl/css.js';
import { view } from '../gl/css.js';

const FIRE = { col: [255, 190, 90, 1], col2: [255, 84, 34, 1] }, GOLD = { col: [255, 226, 140, 1], col2: [240, 170, 60, 1] }, ASH = { col: [190, 170, 150, 1], col2: [120, 100, 90, 1] };
const WATER = { col: [150, 210, 240, 1], col2: [50, 120, 180, 1] }, SNOW = { col: [255, 255, 255, 1], col2: [190, 215, 240, 1] }, SPARK = { col: [215, 225, 255, 1], col2: [120, 150, 255, 1] };
const mid = (y = 0.45) => [view.w / 2, view.h * y];

// 하루 동안 주인이 바뀐 성들 (pos: 칸 → 화면 자리 함수, seen: 보이는 칸인가)
export function capturesFx(s, before, pid, pos, { big = true, seen = () => true, hadAlive } = {}) {
  const won = [], lost = []; let n = 0;
  s.castles.forEach((c, i) => {
    const was = before[i]; if (was === c.owner) return;
    const mine = c.owner === pid, gone = was === pid; if (mine) won.push([c, was]); else if (gone) lost.push(c); else if (!seen(c.tile)) return;
    if (n++ > 6) return; const p = pos(c.tile), col = c.owner == null ? [150, 140, 125, 1] : color(s.nations[c.owner]?.color || '#fff');
    burst(p, { ...FIRE, n: mine || gone ? 46 : 16, smoke: mine || gone ? 7 : 3, size: 8 }); ringFx(p, { col: mine ? [255, 220, 130, 1] : [255, 120, 70, 1], r: mine || gone ? 130 : 70 });
    if (c.owner != null) flag(p, col, { wait: 200, dur: mine ? 2400 : 1600 }); if (mine) beam(p, { wait: 180 });
  });
  if (lost.length) { edge(); shakeScreen(10, 520); } else if (won.length) shakeScreen(5, 300);
  if (!big) return;
  const own = s.castles.filter((c) => c.owner === pid).length;
  const fell = [...new Set(won.map((w) => w[1]))].filter((id) => id != null && s.nations[id] && hadAlive?.[id] && !s.nations[id].alive).map((id) => s.nations[id].name);
  if (lost.length) title(lost.length > 1 ? `성 ${lost.length}곳 함락` : `${lost[0].name} 함락`, `빼앗겼습니다 · 남은 성 ${own}곳`, { col: [44, 26, 40, 1], txt: [255, 176, 160, 1], glow: [200, 40, 30, 1], dur: 1700 });
  if (won.length) title(won.length > 1 ? `성 ${won.length}곳 점령` : `${won[0][0].name} 점령`, `${won.length > 1 ? won.map((w) => w[0].name).slice(0, 4).join('·') + ' · ' : ''}우리 성 ${own}곳`, { rays: won.some((w) => w[0].capital) || fell.length > 0, dur: 1700 });
  if (fell.length) title(`${fell[0]} 멸망`, `${fell.length > 1 ? fell.slice(1).join('·') + '도 ' : ''}역사 속으로 사라졌습니다`, { rays: true, col: [30, 24, 20, 1], glow: [255, 200, 110, 1], dur: 2100 });
}
// 부딪히는 부대의 불꽃·돌가루, 화계
export function battleFx(list, pos, seen) {
  let n = 0;
  for (const e of list || []) {
    if (n > 7) break;
    if (e.type === 'hit' && e.amt >= 300 && seen(e.tile)) { n++; burst(pos(e.tile), { ...(e.wall ? ASH : GOLD), n: e.wall ? 12 : 9, size: e.wall ? 6 : 4, speed: 85, dur: 620, smoke: e.wall ? 2 : 0, wait: Math.random() * 260 }); }
    else if (e.trap && seen(e.tile)) { n++; burst(pos(e.tile), { ...ASH, n: 26, size: 7, speed: 120, smoke: 6, dur: 1100 }); }
    else if (e.type === 'bolt' && seen(e.tile)) { n++; const p = pos(e.tile), w = n * 170; bolt(p, { wait: w }); flash([200, 215, 255, 1], 260, 0.22); burst(p, { ...SPARK, n: 30, size: 6, speed: 170, smoke: 4, wait: w + 60 }); ringFx(p, { col: [190, 210, 255, 1], r: 90, wait: w }); }
    else if (e.type === 'tactic' && seen(e.tile)) {
      const p = pos(e.to ?? e.tile), k = e.kind;
      if (k === 'fire' || (!k && /화계|화공|불|업화/.test(e.text))) { n++; burst(p, { ...FIRE, n: 34, smoke: 5, dur: 1400 }); }
      else if (k === 'water') { n++; burst(p, { ...WATER, n: 44, size: 8, speed: 190, dur: 1300, grav: 300 }); ringFx(p, { col: [120, 190, 235, 1], r: 120, dur: 1000 }); }
      else if (k === 'snow') { n++; burst(p, { ...SNOW, n: 40, size: 6, speed: 130, dur: 1500, grav: 60 }); ringFx(p, { col: [235, 245, 255, 1], r: 90 }); }
      else if (k === 'rock') { n++; burst(p, { ...ASH, n: 30, size: 11, speed: 150, dur: 1200, grav: 420, smoke: 6 }); }
      else if (k === 'guard') { n++; ringFx(pos(e.tile), { col: [150, 200, 255, 1], r: 70, dur: 1100, w: 0.3 }); }
      else if (k === 'cheer' || k === 'scare' || k === 'shout') { n++; ringFx(pos(e.tile), { col: k === 'cheer' ? [255, 220, 130, 1] : [225, 110, 90, 1], r: 150, dur: 1000 }); ringFx(pos(e.tile), { col: k === 'cheer' ? [255, 220, 130, 1] : [225, 110, 90, 1], r: 95, dur: 900, wait: 180 }); }
    }
  }
}
export const startFx = (name, sub) => { title(name, sub, { rays: true, dur: 2300, y: 0.4, col: [120, 24, 16, 1] }); };
export const crisisFx = (name, sub) => { flash([120, 10, 6, 1], 700, 0.7); shakeScreen(9, 600); title(name, sub, { col: [92, 10, 10, 1], txt: [255, 222, 190, 1], glow: [255, 60, 30, 1], rays: true, dur: 1900, y: 0.36 }); burst(mid(0.36), { ...FIRE, layer: 'over', n: 40, speed: 260, wait: 160 }); };
export const bossFx = (name, sub, p) => { flash([255, 214, 130, 1], 420, 0.4); shakeScreen(7, 420); title(name, sub, { rays: true, dur: 2000, y: 0.38 }); burst(mid(0.38), { ...GOLD, layer: 'over', n: 46, speed: 250, wait: 160 }); if (p) { burst(p, { ...FIRE, n: 50, smoke: 8, size: 8 }); ringFx(p, { col: [255, 220, 130, 1], r: 130 }); } }; // 고비의 두목을 쓰러뜨림
export const cardFx = (x, y) => { const p = [x || view.w / 2, y || view.h * 0.6]; burst(p, { ...GOLD, layer: 'over', n: 44, speed: 230, dur: 1000 }); ringFx(p, { layer: 'over', r: 170 }); flash([255, 220, 140, 1], 300, 0.28); };
export const hitFx = (crit) => { burst(mid(0.43), { ...(crit ? FIRE : GOLD), layer: 'over', n: crit ? 60 : 26, speed: crit ? 330 : 190, dur: 720 }); ringFx(mid(0.43), { layer: 'over', r: crit ? 200 : 110, dur: 420, col: crit ? [255, 130, 60, 1] : [255, 230, 170, 1] }); if (crit) { shakeScreen(13, 420); flash([255, 235, 210, 1], 260, 0.55); } };
export const endFx = (win, held) => { if (win) { title('승 리', '천명이 그대에게 있도다', { rays: true, dur: 2600, y: 0.4 }); for (let i = 0; i < 7; i++) burst([view.w * (0.12 + 0.76 * Math.random()), view.h * (0.2 + 0.45 * Math.random())], { ...(i % 2 ? GOLD : FIRE), layer: 'over', n: 36, speed: 220, dur: 1300, wait: 200 + i * 260 }); } else { edge([120, 30, 30, 1], 1600); title(held ? '끝까지 버텼다' : '나라가 무너졌다', held ? '성은 모자랐지만 이름은 남았다' : '패배도 다음 판의 밑거름', { col: [32, 28, 34, 1], txt: [220, 206, 190, 1], glow: [120, 90, 80, 1], dur: 2200, y: 0.4 }); } };
