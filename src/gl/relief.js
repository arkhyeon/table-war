// 높낮이 그림: 구운 그림판의 조각마다 모양을 도톰하게 부풀리고 근육·주름·갑옷 비늘의 높낮이를 더해, 면이 바라보는 쪽(빨강·초록)과 윤(파랑)을 셈함
// 조각 p: {x,y,w,h 그림판 속 자리(px), s 한 단위 px, box, puff 부풀리는 정도(단위), bumps [[x,y,rx,ry,각,높이]…], gloss 윤, soft 높낮이 세기}
const boxH = (A, B, w, h, r) => { const k = 1 / (2 * r + 1); for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = 0; x <= r && x < w; x++) s += A[o + x]; for (let x = 0; x < w; x++) { B[o + x] = s * k; if (x + r + 1 < w) s += A[o + x + r + 1]; if (x - r >= 0) s -= A[o + x - r]; } } };
const boxV = (A, B, w, h, r) => { const k = 1 / (2 * r + 1), S = new Float32Array(w); for (let y = 0; y <= r && y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) S[x] += A[o + x]; } for (let y = 0; y < h; y++) { const o = y * w, a = (y + r + 1) * w, b = (y - r) * w, ia = y + r + 1 < h, ib = y - r >= 0; for (let x = 0; x < w; x++) { B[o + x] = S[x] * k; if (ia) S[x] += A[a + x]; if (ib) S[x] -= A[b + x]; } } };
const blur = (A, T, w, h, r) => { r = Math.max(1, Math.round(r)); boxH(A, T, w, h, r); boxV(T, A, w, h, r); boxH(A, T, w, h, r); boxV(T, A, w, h, r); };

// 조각 하나의 높낮이 그림을 셈하는 일들(차례로 부르면 됨. 한꺼번에 하면 화면이 멈칫하므로 셋으로 나눔). sheet(): 바탕이 그려진 2D 캔버스, p: 조각, k: 그림판에 견준 크기, out(): 결과를 적을 곳(너비 w0, 높이 h0, 네 바이트씩)
let TA = null, TB = null; const tmp = (c, w, h) => { if (!c) { c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); } c.canvas.width = w; c.canvas.height = h; return c; };
export function reliefJobs(sheet, p, k, out, w0, h0) {
  const x0 = Math.floor(p.x * k), y0 = Math.floor(p.y * k), w = Math.min(w0 - x0, Math.ceil(p.w * k)), h = Math.min(h0 - y0, Math.ceil(p.h * k)), n = w * h, s = p.s * k; if (w < 3 || h < 3) return []; let Z, T, X, G, A;
  return [() => { // 부풀리기
    TA = tmp(TA, w, h); TA.imageSmoothingQuality = 'medium'; TA.drawImage(sheet(), x0 / k, y0 / k, w / k, h / k, 0, 0, w, h); A = TA.getImageData(0, 0, w, h).data; Z = new Float32Array(n); T = new Float32Array(n); X = new Float32Array(n);
    if (p.puff) for (const [f, q] of [[1, 1], [0.42, 0.8], [0.16, 0.5]]) { for (let i = 0, j = 3; i < n; i++, j += 4) X[i] = A[j] / 255; blur(X, T, w, h, p.puff * f * s * 0.5); const g = p.puff * f * q; for (let i = 0; i < n; i++) Z[i] += X[i] * g; }
  }, () => { // 근육과 붓질
    for (const [bx, by, rx, ry, ro, am] of p.bumps || []) { const cx = p.pad * k + (bx - p.box[0]) * s, cy = p.pad * k + (by - p.box[1]) * s, c = Math.cos(ro || 0), z = Math.sin(ro || 0), e = Math.max(rx, ry) * s * 2.2, ix = 1 / (rx * s), iy = 1 / (ry * s), xa = Math.max(0, Math.floor(cx - e)), xb = Math.min(w, cx + e); for (let y = Math.max(0, Math.floor(cy - e)); y < Math.min(h, cy + e); y++) { const Y1 = y - cy, o = y * w; for (let x = xa; x < xb; x++) { const X1 = x - cx, u = (X1 * c + Y1 * z) * ix, v = (Y1 * c - X1 * z) * iy, q = 1 - (u * u + v * v) * 0.2; if (q > 0) { const q2 = q * q; Z[o + x] += am * q2 * q2 * q; } } } } // (1-r²/5)^5 ≒ e^(-r²)
    const gl = p.gloss ?? 0.15; G = new Float32Array(n).fill(gl); if (!p.relief) return; TB = tmp(TB, w, h); const b = TB; b.save(); b.translate(p.x * k - x0 + p.pad * k - p.box[0] * s, p.y * k - y0 + p.pad * k - p.box[1] * s); b.scale(s, s); b.lineJoin = b.lineCap = 'round'; p.relief(b, s); b.restore();
    const R = b.getImageData(0, 0, w, h).data, am = p.deep ?? 1; for (let i = 0, j = 0; i < n; i++, j += 4) { const q = R[j + 3] / 255; if (q) { X[i] = (R[j] / 127.5 - 1) * q; G[i] = gl * (1 - q) + R[j + 1] / 255 * q; } else X[i] = 0; } blur(X, T, w, h, Math.max(1, s * 0.16)); for (let i = 0; i < n; i++) Z[i] += X[i] * am;
  }, () => { // 면이 바라보는 쪽
    const o = out(), d = 0.5 * s * (p.soft ?? 1); for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1, j = ((y + y0) * w0 + 1 + x0) * 4; x < w - 1; x++, i++, j += 4) { if (!A[i * 4 + 3]) continue; const gx = (Z[i + 1] - Z[i - 1]) * d, gy = (Z[i + w] - Z[i - w]) * d, l = 127 / Math.sqrt(1 + gx * gx + gy * gy); o[j] = 127.5 - gx * l; o[j + 1] = 127.5 - gy * l; o[j + 2] = Math.min(255, G[i] * 255); } Z = T = X = G = A = null;
  }];
}
export const flatRelief = (w, h) => { const o = new Uint8Array(w * h * 4), q = new Uint32Array(o.buffer); q.fill(0xff008080); return o; };
