// 게임 저장: 폰 안의 큰 저장 공간(IndexedDB)에 둠 — 인터넷이 없어도 되고, localStorage(약 5MB)보다 훨씬 넉넉함
// 켤 때 한 번 모두 읽어 두고(initStorage) 그 뒤로는 읽어 둔 것을 바로 돌려줌
// localStorage는 옛 저장 옮기기, IndexedDB를 못 쓰는 곳, 앱이 꺼지는 순간의 예비 저장에만 씀 (켤 때 더 최근 것을 고름)
import { toast } from './toast.js';

const SAVE = 'tablewar-save';
const HIST = 'tablewar-history';
export const SLOT_COUNT = 3; // 수동 저장 슬롯 (자동 저장과 별개)
export const ROGUE = 'r', GLOBE = 'w'; // 난세 도전·세계 정복은 따로 자동 저장 (하던 긴 판을 덮지 않게)
export const autoKey = (st) => (st?.rogue ? (st.rogue.world ? GLOBE : ROGUE) : 0); // 이 판이 자동 저장되는 칸
const BAND = 'tablewar-band'; // 난세 도전의 내 장수단 (game/band.js) — 판과 따로 늘 남음
const PURSE = 'tablewar-purse'; // 옥 지갑 (purse.js) — 장수단을 새로 만들어도 남음
const keyOf = (k) => (k === 0 ? SAVE : `tablewar-slot-${k}`);
const KEYS = [...Array.from({ length: SLOT_COUNT + 1 }, (_, k) => keyOf(k)), keyOf(ROGUE), keyOf(GLOBE), BAND, PURSE];

const mem = new Map(); // key → { raw, savedAt }
const pending = new Map(); // 아직 다 못 쓴 저장: key → 그 저장
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};
const parse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

// ── IndexedDB ──
const limit = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };
let dbp = null;
function open() {
  if (!dbp) {
    const p = limit(new Promise((ok, no) => {
      const r = indexedDB.open('table-war', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('saves');
      r.onsuccess = () => { r.result.onclose = () => { if (dbp === p) dbp = null; }; ok(r.result); };
      r.onerror = () => no(r.error);
    }), 4000);
    dbp = p;
  }
  return dbp;
}
// 아이폰은 뒤에 있던 앱의 연결을 끊기도 하므로, 안 되면 새로 열어 한 번 더
async function tx(mode, fn) {
  for (let i = 0; ; i++) {
    try {
      const db = await open();
      return await limit(new Promise((ok, no) => {
        const t = db.transaction('saves', mode);
        const r = fn(t.objectStore('saves'));
        t.oncomplete = () => ok(r?.result);
        t.onabort = t.onerror = () => no(t.error || r?.error || new Error('abort'));
      }), 10000);
    } catch (e) {
      dbp = null;
      if (i || e?.name === 'QuotaExceededError') throw e;
    }
  }
}
let chain = Promise.resolve(); // 쓰기는 차례대로 (늦게 끝난 옛 저장이 새 저장을 덮지 않게)
const queue = (job) => { const p = chain.then(job); chain = p.catch(() => {}); return p; };

// 다른 탭에서 저장하거나 지우면 이 탭이 읽어 둔 것도 맞춤
let bc = null;
try { bc = new BroadcastChannel('table-war-saves'); } catch { /* 없으면 이 탭만 */ }
if (bc) bc.onmessage = async ({ data: key }) => {
  try {
    const v = await tx('readonly', (s) => s.get(key));
    if (pending.has(key)) return;
    if (v) mem.set(key, v); else mem.delete(key);
  } catch { /* 무시 */ }
};

async function put(key, v) {
  mem.set(key, v);
  pending.set(key, v);
  let ok = true;
  try {
    await queue(() => tx('readwrite', (s) => s.put(v, key)));
    if (mem.get(key) === v) ls.del(key); // 예비 저장은 이제 필요 없음
    bc?.postMessage(key);
  } catch {
    ok = mem.get(key) !== v || ls.set(key, v.raw); // 그사이 새 저장이 생겼으면 그쪽 결과를 따름
  }
  if (pending.get(key) === v) pending.delete(key);
  return ok;
}

// 게임을 그리기 전에 한 번 부름
export async function initStorage() {
  let failed = false;
  await Promise.all(KEYS.map(async (key) => {
    let v = null, bad = false;
    try { v = await tx('readonly', (s) => s.get(key)); } catch { failed = bad = true; }
    if (v) mem.set(key, v);
    const raw = ls.get(key), old = raw && parse(raw);
    if (!old) return;
    const savedAt = old.savedAt || 0;
    if (bad) mem.set(key, { raw, savedAt }); // 못 읽었을 뿐 더 최근 저장이 있을 수 있어 덮지 않음
    else if (!v || savedAt > v.savedAt) put(key, { raw, savedAt }); // 옛 저장·예비 저장 옮기기 (다 옮긴 뒤에만 지움)
    else ls.del(key);
  }));
  if (failed && typeof indexedDB !== 'undefined' && mem.size === 0) toast('⚠️ 저장 데이터를 읽지 못했습니다. 진행 중인 판이 보이지 않으면 앱을 완전히 종료한 뒤 다시 실행하세요', 9000);
}

const read = (key) => { const v = mem.get(key); return v ? parse(v.raw) : null; };
const write = (key, data) => {
  const savedAt = Date.now();
  return put(key, { raw: JSON.stringify({ ...data, savedAt }), savedAt });
};

export const loadSave = () => read(SAVE);
export const hasSave = () => [...mem.keys()].some((k) => k !== BAND && k !== PURSE);
export const loadBand = () => read(BAND);
export const saveBand = (b) => write(BAND, b);
export const loadPurse = () => read(PURSE);
export const savePurse = (p) => write(PURSE, p);
let warned = false;
export async function writeSave(data) {
  const ok = await write(keyOf(autoKey(data.state)), data);
  if (!ok && !warned) toast('⚠️ 저장 공간이 부족해 자동 저장에 실패했습니다. 기기의 저장 공간을 확인하세요', 9000);
  warned = !ok;
}
// 앱이 뒤로 가거나 닫힐 때: 아직 다 못 쓴 저장을 바로 써지는 localStorage에도 남김
export function backupPending() {
  for (const [key, v] of pending) ls.set(key, v.raw);
}

export const loadSlot = (k) => read(keyOf(k));
// 끝나지 않은 저장 가운데 가장 최근 것 (첫 화면의 「이어하기」): 최근 것부터 하나씩만 풀어 봄
export function lastSlot() {
  for (const k of [...Array.from({ length: SLOT_COUNT + 1 }, (_, i) => i), ROGUE, GLOBE].filter((k) => mem.has(keyOf(k))).sort((a, b) => (mem.get(keyOf(b)).savedAt || 0) - (mem.get(keyOf(a)).savedAt || 0))) {
    const d = read(keyOf(k)); if (d?.state?.mode === 'hex14' && !d.state.over) return { k, d };
  }
  return null;
}
export const writeSlot = (k, data) => write(keyOf(k), data); // 다 저장되면 true, 용량 부족 등은 false
export function deleteSlot(k) {
  const key = keyOf(k);
  mem.delete(key);
  pending.delete(key);
  ls.del(key);
  return queue(() => tx('readwrite', (s) => s.delete(key))).then(() => bc?.postMessage(key)).catch(() => {});
}

// 장수 출현 기록: 판을 넘어 누적되어 자주 나온 장수의 재출현 확률을 낮춤
export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HIST) || '{}');
  } catch {
    return {};
  }
}

export function writeHistory(h) {
  try {
    localStorage.setItem(HIST, JSON.stringify(h));
  } catch {
    /* 무시 */
  }
}
