// 섞는 통로와 소리 내기: 배경음악 · 효과음 · 자연 소리 → 방 울림 → 마지막에 넘치지 않게 누름
// 실제 소리 장치와 시험용(파일로 뽑기) 장치 어느 쪽에서도 똑같이 돌아감
import { got, zoneOf } from './store.js';
import { LONG } from './bank.js';

// 악기마다 자리(p: 왼쪽 -1 ~ 오른쪽 1) · 울림(w) · 크기(g)
const MIX = {
  zheng: { p: -0.28, w: 0.26, g: 1.35 }, gaya: { p: -0.2, w: 0.24 }, pipa: { p: 0.34, w: 0.2, g: 1.2 }, oud: { p: -0.16, w: 0.22 }, lute: { p: -0.24, w: 0.26 }, sitar: { p: -0.2, w: 0.26 }, kora: { p: -0.3, w: 0.26 }, bala: { p: 0.24, w: 0.22 }, bell: { p: 0.38, w: 0.5 },
  dizi: { p: 0.18, w: 0.36 }, dae: { p: 0.14, w: 0.42 }, rec: { p: 0.16, w: 0.34 }, erhu: { p: 0.08, w: 0.34 }, viol: { p: 0.22, w: 0.32 }, morin: { p: -0.04, w: 0.32 }, horn: { p: -0.18, w: 0.4 },
  str: { p: 0, w: 0.34 }, choir: { p: 0, w: 0.5 }, spic: { p: 0, w: 0.2 }, timp: { p: 0.1, w: 0.3 },
  buk: { p: 0, w: 0.22 }, bukS: { p: 0, w: 0.3 }, tom: { p: 0.26, w: 0.2 }, kung: { p: -0.12, w: 0.18 }, deok: { p: 0.16, w: 0.16 }, dum: { p: -0.1, w: 0.18 }, tek: { p: 0.22, w: 0.16 }, ge: { p: -0.14, w: 0.16 }, na: { p: 0.16, w: 0.16 }, dj: { p: 0.14, w: 0.16 },
  rim: { p: 0.34, w: 0.2 }, wood: { p: 0.4, w: 0.26 }, shk: { p: -0.42, w: 0.1 }, jgl: { p: 0.44, w: 0.14 }, jing: { p: -0.2, w: 0.3 }, tam: { p: 0, w: 0.34 }, ggw: { p: 0.36, w: 0.2 }, bara: { p: 0.24, w: 0.26 }, swell: { p: -0.2, w: 0.3 }, conch: { p: -0.3, w: 0.5 },
};
const REL = { dizi: 0.09, dae: 0.12, rec: 0.08, erhu: 0.12, viol: 0.14, morin: 0.16, horn: 0.14, str: 0.3, choir: 0.4 }; // 떼고 나서 사라지는 시간
const RING = { zheng: 1.1, gaya: 0.5, pipa: 0.3, oud: 0.5, lute: 0.7, sitar: 0.9, kora: 0.7, bala: 0.6, bell: 9, spic: 0.3, timp: 1 };
const rnd = (a) => (Math.random() * 2 - 1) * a;

export function makeRig(ctx, vol = { bgm: 1, sfx: 1, amb: 1 }) {
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // 마지막: 폰이 못 내는 아주 낮은 소리를 덜고, 겹쳐도 찢어지지 않게 누름
  const out = G(0.8, ctx.destination), lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 5; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(out);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 48; hp.Q.value = 0.6; hp.connect(lim);
  const master = G(1, hp), room = ctx.createConvolver(); room.normalize = false; const roomOut = G(1, master); room.connect(roomOut);
  // 통로마다 마른 소리·울림을 함께 줄이고 키움
  const bus = (v) => { const duck = G(1), dry = G(v), wet = G(v), dw = G(1); duck.connect(dry); dry.connect(master); dw.connect(wet); wet.connect(room); return { dry: duck, wet: dw, set: (x, t = 0.08) => { for (const g of [dry, wet]) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(x, ctx.currentTime, t); } }, duck: (x, at, back) => { for (const g of [duck, dw]) { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(x, at, 0.05); g.gain.setTargetAtTime(1, at + back, 0.45); } } }; };
  const rig = { ctx, master, out, music: bus(vol.bgm), sfx: bus(vol.sfx), amb: bus(vol.amb), setRoom() { const r = got(`r:${ctx.sampleRate}`); if (r && r.list[0]?.buf && !room.buffer) room.buffer = r.list[0].buf; } };
  const pan = (p, to) => { if (ctx.createStereoPanner) { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; } const n = ctx.createPanner(); n.panningModel = 'equalpower'; n.setPosition(p, 0, 1 - Math.abs(p)); n.connect(to); return n; };
  rig.pan = pan;

  // 곡 하나가 쓰는 판: 곡이 바뀌면 판째로 서서히 사라짐
  rig.deck = () => {
    const dry = G(1, rig.music.dry), wet = G(1, rig.music.wet), strips = new Map(), last = {}, live = new Set(); let lfo = null;
    // 떨며 긋기(긴장한 현): 크기를 빠르게 흔듦
    const shiver = () => { if (!lfo) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 12.4; o.start(); lfo = o; } return lfo; };
    const strip = (k, side = 0, trem = false, soft = false) => { // soft: 뒤에 깔리는 현은 어둡고 둥글게
      const id = `${k}${side}${trem ? '~' : ''}${soft ? '_' : ''}`; let s = strips.get(id); if (s) return s;
      const c = MIX[k] || { p: 0, w: 0.25 }, g = G(c.g ?? 1); let end = g; if (trem) { const v = G(0.62); const d = G(0.38); shiver().connect(d); d.connect(v.gain); g.connect(v); end = v; }
      if (soft) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = 0.5; end.connect(f); end = f; }
      end.connect(pan(Math.max(-1, Math.min(1, c.p + side * 0.55)), dry)); end.connect(G(c.w, wet)); strips.set(id, g); return g;
    };
    const run = (src, g, t, end) => { live.add(src); src.onended = () => { live.delete(src); src.disconnect(); g.disconnect(); }; if (end != null) src.stop(end); return src; };
    const pick = (job) => { const r = got(job); if (!r || !r.list.length) return null; const n = r.list.length; let i = Math.floor(Math.random() * n); if (n > 1 && i === last[job]) i = (i + 1) % n; last[job] = i; return r.list[i]; };
    return {
      // 악보의 소리 하나 내기. t 시각 · step 한 칸 길이
      play(e, t, step) {
        const z = pick(e.job); if (!z || !z.buf) return false;
        const src = ctx.createBufferSource(), g = ctx.createGain(), k = e.i; src.buffer = z.buf; src.connect(g); g.connect(strip(k, e.side || 0, e.trem, k === 'str' && e.t === 'p' && !e.trem));
        const A = g.gain, vel = e.v * (1 + rnd(0.06));
        if (e.t === 'd') { t = Math.max(ctx.currentTime, t + rnd(0.004)); src.playbackRate.value = 1 + rnd(0.012); A.value = vel; src.start(t); run(src, g, t); return true; }
        const rate = 2 ** ((e.m - z.m) / 12) || 1, P = src.playbackRate, len = e.d * step;
        if (!LONG.has(k)) { // 뜯는·치는 악기: 다음 화음 앞에서 살짝 눌러 끔
          t = Math.max(ctx.currentTime, t + rnd(e.lead ? 0.005 : 0.007)); P.setValueAtTime(rate, t); A.setValueAtTime(vel, t);
          if (e.gr) { P.setValueAtTime(rate * 2 ** (2 / 12), t); P.setValueAtTime(rate * 2 ** (2 / 12), t + 0.06); P.exponentialRampToValueAtTime(rate, t + 0.085); }
          else if (e.sl != null) { P.setValueAtTime(rate * 2 ** ((e.sl - e.m) / 12 * 0.5), t); P.exponentialRampToValueAtTime(rate, t + 0.1); }
          const off = t + len + (e.lead ? 0.5 : 0) * (RING[k] || 0.4), rel = (RING[k] || 0.4) * 0.3; A.setTargetAtTime(0, off, rel); src.start(t); run(src, g, t, off + rel * 5); return true;
        }
        const rel = REL[k] || 0.15; src.loop = !!z.loop; if (z.loop) { src.loopStart = z.loop[0]; src.loopEnd = z.loop[1]; }
        P.setValueAtTime(rate, Math.max(0, t));
        if (e.t === 'p') { // 길게 깔리는 화음: 아무 데서나 시작해 부드럽게 들어왔다 나감
          const up = e.fade ? 1.4 : e.trem ? 0.12 : 0.22, off = t + len; A.setValueAtTime(0, t); A.linearRampToValueAtTime(vel, t + Math.min(up, len * 0.6)); A.setValueAtTime(vel, Math.max(t + Math.min(up, len * 0.6), off - 0.06)); A.setTargetAtTime(0, off - 0.06, rel * 0.6);
          src.start(t, z.loop ? z.loop[0] + Math.random() * (z.loop[1] - z.loop[0]) * 0.9 : 0); run(src, g, t, off + rel * 4); return true;
        }
        // 가락: 사람이 불고 켜듯 길면 부풀었다 잦아들고, 미끄러지고, 꾸밈음을 붙임
        t = Math.max(ctx.currentTime, t + Math.random() * 0.008); const slide = e.sl != null, atk = e.atk || (slide ? 0.05 : 0.006), off = t + Math.max(0.06, len - (slide ? 0 : 0.015));
        A.setValueAtTime(0, t);
        if (len > 0.9) { A.linearRampToValueAtTime(vel * 0.88, t + atk); A.linearRampToValueAtTime(vel * 1.06, t + len * 0.45); A.linearRampToValueAtTime(vel * 0.74, off); } else { A.linearRampToValueAtTime(vel, t + atk); A.setValueAtTime(vel, Math.max(t + atk, off - 0.02)); A.linearRampToValueAtTime(vel * 0.9, off); }
        A.setTargetAtTime(0, off, rel * 0.42);
        if (slide) { P.setValueAtTime(rate * 2 ** (Math.max(-7, Math.min(7, e.sl - e.m)) / 12), t); P.exponentialRampToValueAtTime(rate, t + Math.min(0.13, len * 0.4)); }
        else if (e.gr) { const q = rate * 2 ** (2 / 12); P.setValueAtTime(q, t); P.setValueAtTime(q, t + 0.055); P.exponentialRampToValueAtTime(rate, t + 0.085); }
        src.start(t, slide && z.loop ? Math.min(z.loop[0], 0.14) : 0); run(src, g, t, off + rel * 4); return true;
      },
      fade(at, dur) { for (const g of [dry, wet]) { g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(g.gain.value, at); g.gain.linearRampToValueAtTime(0, at + dur); } },
      // 아직 시작하지 않은 것까지 모두 멈추고 치움
      kill() { for (const s of live) { try { s.stop(); } catch { /* 이미 끝남 */ } } live.clear(); lfo?.stop(); dry.disconnect(); wet.disconnect(); },
      get voices() { return live.size; },
    };
  };
  return rig;
}
