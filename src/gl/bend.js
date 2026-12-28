// 휘는 그림: 구워 둔 그림판(말·사람·천)을 세모 그물에 붙여 뼈대 따라 구부림. 높낮이 그림(relief.js)으로 해·하늘·땅빛을 그 자리에서 매기고, 해 쪽 가장자리가 빛남
export const BEND_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 t; layout(location=3) in vec4 d;
uniform vec2 res; out vec2 sc; out vec2 uv; out vec4 k; out vec4 tn; out vec4 ad;
void main(){ sc=a.xy; uv=a.zw; k=b; tn=t; ad=d; gl_Position=vec4(a.x/res.x*2.-1.,1.-a.y/res.y*2.,0.,1.); }`;
// k: 밝기·테두리 빛·비침·기울기(천이 물결칠 때), tn 물들임(색·정도), ad 더하는 빛
// sun: 해 쪽 방향 xyz(z가 음수면 뒤에서 비침)·테두리 폭(px), flash: 불똥 자리 xy·반지름(px)·세기, fall: 땅에 누운 그림자 색·켬 (이때 flash는 발치의 화면 높이 y·그림자 길이 z. 발에서 멀수록 번지고 옅어짐)
export const BEND_FS = `#version 300 es
precision highp float;
in vec2 sc; in vec2 uv; in vec4 k; in vec4 tn; in vec4 ad;
uniform sampler2D sheet,bump; uniform float dpr; uniform vec4 line,sun,sunc,flash,fall; uniform vec3 skyc,gndc; out vec4 o;
void main(){
  float cv=line.w>.5?clamp(.5+(dot(sc,line.xy)-line.z)*dpr,0.,1.):1.; vec2 dx=dFdx(uv),dy=-dFdy(uv); if(cv<=0.) discard;
  if(fall.w>.5){ float h=clamp((sc.y-flash.y)/flash.z,0.,1.); o=vec4(fall.rgb*exp2(3.4*(1.-smoothstep(.04,.96,texture(sheet,uv,.8+h*2.8).a)*(1.-.62*h)*k.z*cv)),1.); return; }
  vec4 s=texture(sheet,uv),nt=texture(bump,uv); float a=s.a; if(a<.004) discard; // 빈 데는 여기서 그침
  vec2 sz=vec2(textureSize(sheet,0)),ex=dx*sz,ey=dy*sz,n=nt.xy*2.-1.,S2=normalize(sun.xy),L=(dx*S2.x+dy*S2.y)*sun.w*dpr; float lo=.5*log2(max(max(dot(ex,ex),dot(ey,ey)),1.)),e=a*(1.-textureLod(sheet,uv+L,lo).a),f=a*(1.-textureLod(sheet,uv+L*2.3,lo).a);
  ex/=max(length(ex),1e-6); ey/=max(length(ey),1e-6); n.x+=k.w; vec3 N=vec3(dot(n,ex),dot(n,ey),0.); float q=min(dot(N.xy,N.xy),.96); N.z=sqrt(1.-q); N=normalize(N);
  vec3 S=normalize(sun.xyz); float g=nt.z,dl=smoothstep(-.12,.95,dot(N,S)),sp=pow(max(dot(N,normalize(S+vec3(0.,0.,1.))),0.),mix(10.,46.,g))*g;
  vec3 li=mix(gndc,skyc,.5-.5*N.y)*(.72+.28*N.z)+sunc.rgb*dl*sunc.w,c=s.rgb*li*k.x+(sunc.rgb*sp*1.5+skyc*pow(max(dot(N,normalize(vec3(0.,-.8,.6))),0.),18.)*g*.45)*a*k.x;
  c=mix(c,tn.rgb*a,tn.a); c+=sunc.rgb*(e*.80+f*f*.35)*k.y*(1.-tn.a);
  if(flash.w>0.){ vec2 D=(flash.xy-sc)/flash.z; float r2=dot(D,D); vec3 F=normalize(vec3(D,.35)); c+=(s.rgb*1.6+a*(.05+g*.2))*vec3(1.,.70,.36)*max(dot(N,F),0.)*flash.w/(1.+5.*r2); }
  c+=ad.rgb*ad.a*a; o=vec4(min(c,vec3(a)),a)*k.z*cv;
}`;

// ── 그물 짜기 ── 꼭짓점 하나는 [x, y, u, v, 밝기, 테두리 빛, 비침, 기울기]
export const VS8 = 8;
const GR = new Map();
export const gridI = (nx, ny) => { const key = nx * 512 + ny; let I = GR.get(key); if (!I) { I = new Uint16Array(nx * ny * 6); let j = 0; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; I[j++] = a; I[j++] = a + 1; I[j++] = b; I[j++] = b; I[j++] = a + 1; I[j++] = b + 1; } GR.set(key, I); } return I; };
export const uvAt = (s, x, y) => [s.uv[0] + (x - s.b[0]) / (s.b[2] - s.b[0]) * (s.uv[2] - s.uv[0]), s.uv[1] + (y - s.b[1]) / (s.b[3] - s.b[1]) * (s.uv[3] - s.uv[1])];
// 그림 한 장을 그대로
const Q4 = new Float32Array(4 * VS8);
export function flat(g, M, s, al = 1, sh = 1, rim = 1, tint = null, add = null, box = s.b) { const [x0, y0, x1, y1] = box, u = s.uv, V = Q4; let j = 0; for (const [x, y, a, b] of [[x0, y0, u[0], u[1]], [x1, y0, u[2], u[1]], [x0, y1, u[0], u[3]], [x1, y1, u[2], u[3]]]) { V[j++] = x; V[j++] = y; V[j++] = a; V[j++] = b; V[j++] = sh; V[j++] = rim; V[j++] = 1; V[j++] = 0; } g.mesh(M, V, 4, gridI(1, 1), al, tint, add); }

// 관절 사이를 매끈하게 잇는 줄(자리·방향). J: 관절들, z: 관절마다 굽는 둘레. 쉰 자세와 지금 자세에서 같은 순서로 나오므로 그림과 1:1로 맞음
const K = 5, TAU = Math.PI * 2;
export function rows(J, z, out = []) {
  let j = 0; const n = J.length - 1, put = (x, y, a) => { const r = out[j] || (out[j] = [0, 0, 0]); r[0] = x; r[1] = y; r[2] = a; j++; }, A = []; for (let i = 0; i < n; i++) A.push(Math.atan2(J[i + 1][1] - J[i][1], J[i + 1][0] - J[i][0]));
  put(J[0][0], J[0][1], A[0]);
  for (let i = 0; i < n - 1; i++) { const p = J[i + 1], Z = z[i], a0 = A[i]; let d = (A[i + 1] - a0) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; const ax = p[0] - Math.cos(a0) * Z, ay = p[1] - Math.sin(a0) * Z, bx = p[0] + Math.cos(a0 + d) * Z, by = p[1] + Math.sin(a0 + d) * Z; for (let k = 0; k <= K; k++) { const u = k / K, v = 1 - u; put(v * v * ax + 2 * u * v * p[0] + u * u * bx, v * v * ay + 2 * u * v * p[1] + u * u * by, a0 + d * u * u * (3 - 2 * u)); } }
  put(J[n][0], J[n][1], A[n - 1]); out.length = j; return out;
}
// 팔다리 한 짝의 뼈대: s 그림, J 그림 속 관절, z 굽는 둘레, w 줄마다 반너비를 정하는 [자리(0~1), 앞쪽, 뒤쪽]…, rim 줄마다 테두리 빛
export function limb(s, J, z, w, o = {}) {
  const R = rows(J, z, []), n = R.length, nc = 4, V = new Float32Array(n * (nc + 1) * VS8); let len = 0; const D = R.map((r, i) => (len += i ? Math.hypot(r[0] - R[i - 1][0], r[1] - R[i - 1][1]) : 0)), wid = (t) => { let i = 0; while (i < w.length - 2 && t > w[i + 1][0]) i++; const a = w[i], b = w[Math.min(w.length - 1, i + 1)], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }, C = [];
  R.forEach((r, i) => { const t = D[i] / len, [f, b] = wid(t), nx = Math.sin(r[2]), ny = -Math.cos(r[2]); for (let c = 0; c <= nc; c++) { const q = c / nc, k = f + (-b - f) * q, j = (i * (nc + 1) + c) * VS8, [u, v] = uvAt(s, r[0] + nx * k, r[1] + ny * k); C.push(k); V[j + 2] = u; V[j + 3] = v; V[j + 4] = o.sh ? o.sh(t) : 1; V[j + 5] = o.rim ? o.rim(t) : 1; V[j + 6] = 1; V[j + 7] = 0; } });
  return { V, C, n, nc, z, tmp: [] };
}
// 지금 관절 자리 J로 구부려 그림
export function drawLimb(g, M, L, J, al, tint, add, sh = 1) {
  const { V, C, nc, z } = L, R = rows(J, z, L.tmp); if (L.sh0 !== sh) { const q = sh / (L.sh0 || 1); for (let i = 4; i < V.length; i += VS8) V[i] *= q; L.sh0 = sh; }
  for (let i = 0, c = 0; i < R.length; i++) { const r = R[i], nx = Math.sin(r[2]), ny = -Math.cos(r[2]); for (let q = 0; q <= nc; q++, c++) { const j = c * VS8, k = C[c]; V[j] = r[0] + nx * k; V[j + 1] = r[1] + ny * k; } }
  g.mesh(M, V, R.length * (nc + 1), gridI(nc, R.length - 1), al, tint, add);
}
// 천·꼬리·갈기: 줄기(점·방향·반너비)를 따라 그림을 폄. 그림은 +x로 흐르고, P: [x, y, 각, 위쪽 너비, 아래쪽 너비, 밝기, 기울기]…
export function drawCloth(g, M, s, P, n, nc, al, tint, add, rim = 1) {
  const V = s.cv && s.cv.length >= n * (nc + 1) * VS8 ? s.cv : (s.cv = new Float32Array(n * (nc + 1) * VS8)), u = s.uv; let j = 0;
  for (let i = 0; i < n; i++) { const p = P[i], t = i / (n - 1), nx = -Math.sin(p[2]), ny = Math.cos(p[2]); for (let c = 0; c <= nc; c++) { const q = c / nc, k = -p[3] + (p[3] + p[4]) * q, z = p[7] ? p[7][c] : 0; V[j++] = p[0] + nx * k + Math.cos(p[2]) * z; V[j++] = p[1] + ny * k + Math.sin(p[2]) * z; V[j++] = u[0] + (u[2] - u[0]) * t; V[j++] = u[1] + (u[3] - u[1]) * q; V[j++] = p[5]; V[j++] = rim; V[j++] = 1; V[j++] = p[6]; } }
  g.mesh(M, V, n * (nc + 1), gridI(nc, n - 1), al, tint, add);
}
