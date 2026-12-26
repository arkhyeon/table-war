// 재료 창고: 필요한 소리만 그때그때 일꾼에게 시켜 만들어 둠 (소리 파일은 하나도 없음)
import { bake, ZONES } from './bank.js';
import Baker from './worker.js?worker&inline';

const have = new Map(), pend = new Map(), queue = []; // 다 된 것 · 만드는 중 · 차례 기다리는 것 [{ job, pri }]
let crew = [], idle = 0, broken = false, onDone = null;
export const ready = (job) => have.has(job);
export const got = (job) => have.get(job);
export const whenBaked = (f) => { onDone = f; };
export const stats = () => { let b = 0; for (const r of have.values()) for (const q of r.list) b += q.buf.length * q.buf.numberOfChannels * 4; return { have: have.size, wait: queue.length + pend.size, mb: +(b / 1e6).toFixed(1), crew: crew.length, broken }; };

function box(chs, sr) { // 소리 그릇: 소리 장치가 켜지기 전에도 담아 둘 수 있음
  const n = chs[0].length, b = typeof AudioBuffer === 'function' ? new AudioBuffer({ length: n, numberOfChannels: chs.length, sampleRate: sr }) : null;
  if (b) chs.forEach((x, c) => (b.copyToChannel ? b.copyToChannel(x, c) : b.getChannelData(c).set(x)));
  return b;
}
export function put(job, r) {
  if (r.err) { console.warn('소리 재료를 못 만듦', job, r.err); have.set(job, { list: [] }); return; }
  const [t, k, i] = job.split(':'), m = t === 'i' ? ZONES[k][+i] : 60;
  have.set(job, { list: r.stereo ? [{ buf: box(r.stereo, r.sr) }] : r.list.map((q) => ({ buf: box([q.x], r.sr), loop: q.loop, m })) });
}
const done = (job, r) => { pend.delete(job); put(job, r); onDone?.(job); pump(); };
function hire() {
  try {
    const w = new Baker(); w.job = null;
    w.onmessage = (e) => { w.job = null; done(e.data.job, e.data.r); };
    w.onerror = () => { crew = crew.filter((x) => x !== w); broken = true; if (w.job) { pend.delete(w.job); queue.unshift({ job: w.job, pri: 0 }); } pump(); }; // 일꾼을 못 쓰는 곳이면 여기서 조금씩 직접 만듦
    return w;
  } catch { broken = true; return null; }
}
let slow = 0;
function pump() {
  if (!queue.length) { if (!pend.size && crew.length && !idle) idle = setTimeout(() => { idle = 0; if (!pend.size && !queue.length) { crew.forEach((w) => w.terminate()); crew = []; } }, 15000); return; } // 할 일이 없으면 일꾼을 돌려보내 메모리를 비움
  if (idle) { clearTimeout(idle); idle = 0; }
  if (broken && !crew.length) { if (!slow) slow = setTimeout(() => { slow = 0; const q = queue.shift(); if (!q) return; let r; try { r = bake(q.job); } catch (e) { r = { err: String(e) }; } done(q.job, r); }, 90); return; }
  const max = (navigator.hardwareConcurrency || 4) >= 6 ? 2 : 1;
  while (queue.length) { let w = crew.find((x) => !x.job); if (!w) { if (crew.length >= max) return; w = hire(); if (!w) return pump(); crew.push(w); } const { job } = queue.shift(); w.job = job; pend.set(job, 1); w.postMessage({ job }); }
}
// 만들어 달라고 부탁: pri가 작을수록 먼저
export function ask(jobs, pri = 5) {
  let ch = false;
  for (const job of jobs) { if (have.has(job) || pend.has(job)) continue; const q = queue.find((x) => x.job === job); if (q) { if (pri < q.pri) { q.pri = pri; ch = true; } } else { queue.push({ job, pri }); ch = true; } }
  if (ch) { queue.sort((a, b) => a.pri - b.pri); pump(); }
}
// 안 쓰는 악기 버리기 (다른 나라로 새 판을 시작했을 때)
export function keep(set) { for (const k of [...have.keys()]) if (k[0] === 'i' && !set.has(k)) have.delete(k); for (let i = queue.length - 1; i >= 0; i--) if (queue[i].job[0] === 'i' && !set.has(queue[i].job)) queue.splice(i, 1); }

// 음 번호에 가장 가까운 음 자리
export function zoneOf(k, m) { const z = ZONES[k]; let b = 0; for (let i = 1; i < z.length; i++) if (Math.abs(z[i] - m) < Math.abs(z[b] - m)) b = i; return b; }
export const jobOf = (k, m) => `i:${k}:${zoneOf(k, m)}`;
