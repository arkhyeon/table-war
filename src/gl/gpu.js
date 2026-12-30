import { iconOf, drawIcon, hueOf, ICON_W } from './icons.js';
// WebGL2 붓: 네모·글자·그림·빛을 한 번에 모아 그림 (화면 전체가 보통 그리기 명령 한두 번)
import { fontStr } from './text.js';
import { FX_FS } from './fxshader.js';
import { BEND_VS, BEND_FS } from './bend.js';

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec4 mat; layout(location=2) in vec4 trs; layout(location=3) in vec4 rect; layout(location=4) in vec4 uv; layout(location=5) in vec4 rad; layout(location=6) in vec4 prm; layout(location=7) in vec4 clip; layout(location=8) in vec4 col; layout(location=9) in vec4 col2;
uniform vec2 res; uniform float dpr;
out vec2 p; out vec2 sc; flat out vec4 vrect; flat out vec4 vuv; flat out vec4 vrad; flat out vec4 vprm; flat out vec4 vclip; flat out vec4 vcol; flat out vec4 vcol2; flat out vec4 vtrs;
void main(){
  float m = prm.x, ex = m==1.||m==2. ? 0. : 1.;
  if(m==3.) ex = uv.x*1.2+uv.y+max(abs(uv.z),abs(uv.w))+2.;
  ex = min(ex, 6000.);
  p = q*(rect.zw*.5+ex); vec2 l = rect.xy+rect.zw*.5+p; vec2 s = vec2(mat.x*l.x+mat.z*l.y+trs.x, mat.y*l.x+mat.w*l.y+trs.y);
  sc = s; gl_Position = vec4(s.x/res.x*2.-1., 1.-s.y/res.y*2., 0., 1.);
  vrect=rect; vuv=uv; vrad=rad; vprm=prm; vclip=clip; vcol=col; vcol2=col2; vtrs=trs;
}`;
const FS = `#version 300 es
precision highp float;
in vec2 p; in vec2 sc; flat in vec4 vrect; flat in vec4 vuv; flat in vec4 vrad; flat in vec4 vprm; flat in vec4 vclip; flat in vec4 vcol; flat in vec4 vcol2; flat in vec4 vtrs;
uniform sampler2D g0,g1,g2,im,ramp; uniform float dpr; uniform float time; out vec4 o;
float rr(vec2 p, vec2 h, vec4 r){ float k = p.x<0. ? (p.y<0.?r.x:r.w) : (p.y<0.?r.y:r.z); k=min(k,min(h.x,h.y)); vec2 q=abs(p)-h+k; return min(max(q.x,q.y),0.)+length(max(q,0.))-k; }
float hash(vec2 v){ return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453); }
float nz(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec4 over(vec4 a, vec4 b){ return b+a*(1.-b.a); }
vec4 pm(vec4 c){ return vec4(c.rgb*c.a,c.a); }
void main(){
  float m=vprm.x, bw=vprm.y, tx=vprm.z, sf=vprm.w; vec2 h=vrect.zw*.5; float aa=.5/dpr/max(.2,length(vec2(dFdx(sc.x)==0.?1.:1.,0.)));
  float cv=1.;
  if(vclip.z<1e5){ vec2 ch=(vclip.zw-vclip.xy)*.5; float cr=vtrs.w; cv=clamp(.5-rr(sc-vclip.xy-ch,ch,vec4(cr))*dpr,0.,1.); if(cv<=0.) discard; }
  vec4 c;
  if(m==1.){ vec2 t=mix(vuv.xy,vuv.zw,p/vrect.zw+.5); vec4 s= tx<.5?texture(g0,t): tx<1.5?texture(g1,t):texture(g2,t); c = sf>.5 ? s*vcol.a : pm(vcol)*s.a; }
  else if(m==2.){ vec2 t=mix(vuv.xy,vuv.zw,p/vrect.zw+.5); c=texture(im,t)*vcol.a; float d=rr(p,h,vrad); c*=clamp(.5-d*dpr,0.,1.); if(bw>0.) c=over(c,pm(vcol2)*clamp(.5-d*dpr,0.,1.)*clamp(.5+(d+bw)*dpr,0.,1.)); }
  else if(m==3.){ float d=rr(p-vuv.zw,h+vuv.y,vrad+max(vuv.y,0.)*sign(vrad)); float b=max(vuv.x,.5/dpr); float a=1.-smoothstep(-b*.5,b*.5,d); a=a*a*(3.-2.*a)*.5+a*.5; c=pm(vcol)*a*clamp(.5+rr(p,h,vrad)*dpr,0.,1.); }
  else if(m==9.){ float d=length(p/h); float a=max(0.,1.-d); a= sf>.5 ? pow(a,sf) : a*a; c=vec4(vcol.rgb*vcol.a*a,vcol2.a*a*vcol.a); }
  else if(m==10.){ float d=abs(length(p/h)-(1.-bw)); float a=smoothstep(bw,0.,d); c=vec4(vcol.rgb,vcol2.a)*a*vcol.a; }
  else if(m==11.){ float r=length(p/h), t=atan(p.y,p.x); float a=pow(max(0.,cos(t*sf+vuv.x)),3.)*smoothstep(1.,.15,r)*smoothstep(0.,.12,r); c=vec4(vcol.rgb*vcol.a*a,0.); }
  else if(m==12.){ float t=p.x/h.x, v=p.y/h.y; float a=pow(1.-abs(v),sf)*smoothstep(1.,.4,abs(t)); c=vec4(vcol.rgb*vcol.a*a,vcol2.a*a*vcol.a); }
  else if(m==13.){ // 붓으로 그은 띠
    float t=p.x/h.x, v=p.y/h.y; float e=nz(vec2(p.x*.05+vuv.x,p.y*.35))*.35+nz(vec2(p.x*.3,p.y*1.3+vuv.x))*.18; float a=smoothstep(1.,.86,abs(v)+e*.6)*smoothstep(1.,.8,abs(t)+e*.35*step(.4,abs(t))); a*=.82+.18*nz(vec2(p.x*.02,p.y*2.)); c=pm(vcol)*a; }
  else {
    float d=rr(p,h,vrad); float in0=clamp(.5-d*dpr,0.,1.); vec4 f=pm(vcol);
    if(m==4.){ vec2 dir=vuv.xy; float L=abs(vrect.z*dir.x)+abs(vrect.w*dir.y); float t=dot(p,dir)/L+.5; vec4 g=texture(ramp,vec2(clamp(t,.002,.998),vuv.z)); g.a+=(hash(gl_FragCoord.xy)-.5)/255.; f=pm(g)*vcol.a; }
    else if(m==5.){ vec2 q=(p+h-vuv.xy*vrect.zw)/(max(vuv.xy,1.-vuv.xy)*vrect.zw*1.414); vec4 g=texture(ramp,vec2(clamp(length(q),.002,.998),vuv.z)); g.a+=(hash(gl_FragCoord.xy)-.5)/200.; g.rgb+=(hash(gl_FragCoord.xy+7.)-.5)/128.; f=pm(g)*vcol.a; }
    else if(m>=6.){
      float v=(p.y+h.y)/vrect.w, al=vcol.a; vec3 b=vcol.rgb; float gr=nz(p*.9)*.5+nz(p*3.1)*.5;
      vec3 G1=vec3(1.,.86,.52),G2=vec3(.55,.36,.14); float sh=.5+.5*sin((p.x+p.y)*.012+1.2); vec3 gold=mix(G2,G1,clamp(.75-v*.6+sh*.25,0.,1.));
      if(m==6.){ // 큰 판: 옻칠 바탕에 금테 두 줄과 모서리 장식
        b*=1.12-.3*v; b+=(gr-.5)*.022; float w=max(bw,1.); float vg=smoothstep(0.,-90.,d); b*=.82+.18*vg;
        float l1=clamp(.5+(d+w)*dpr,0.,1.); float l2=1.-clamp(abs(d+5.)*dpr-.1,0.,1.); vec2 q=h-abs(p); float cn=step(max(q.x,q.y),26.);
        float br=(1.-clamp(abs(min(q.x,q.y)-5.)*dpr-1.,0.,1.))*step(5.,max(q.x,q.y)+.5)*cn; vec2 k=abs(q-vec2(10.)); float di=1.-clamp((k.x+k.y-2.6)*dpr,0.,1.);
        b=mix(b,gold*.5,l2*.35); b=mix(b,gold,clamp(br+di,0.,1.)*sf); b=mix(b,gold,l1);
        f=vec4(b*al,al);
      } else if(m==7.){ // 금 단추
        vec3 t=mix(vec3(1.,.87,.5),vec3(.80,.47,.13),smoothstep(0.,1.,v)); t+=vec3(.16,.14,.08)*smoothstep(.5,.0,v)*.6; t*=.97+.06*gr; t=mix(t,vec3(1.,.96,.78),(1.-clamp(abs(d+1.6)*dpr,0.,1.))*(1.-v)*.8);
        t=mix(t,vec3(.33,.18,.05),clamp(.5+(d+1.)*dpr,0.,1.)); t*=1.-.26*smoothstep(-5.,0.,d)*smoothstep(.35,1.,v); float s=fract(time*.16+vuv.x)*3.-1.; t+=vec3(.35,.3,.18)*smoothstep(.12,0.,abs((p.x+p.y*.6)/vrect.z+.5-s))*sf;
        f=vec4(t*al,al);
      } else if(m==8.){ // 어두운 단추·칸
        b*=1.28-.5*v; b+=(gr-.5)*.02; b+=.07*(1.-clamp(abs(d+1.6)*dpr,0.,1.))*(1.-v); vec3 e=mix(vcol2.rgb*1.15,vcol2.rgb*.62,v); b=mix(b,e,clamp(.5+(d+max(bw,1.))*dpr,0.,1.)*vcol2.a);
        f=vec4(b*al,al);
      } else if(m==14.){ // 그림 자리(카드·사건 창의 문양 뒤): 가운데서 번지는 빛, 천천히 도는 빛살, 구름 결, 금테
        vec2 q=p/min(h.x,h.y); float r=length(q), a=atan(q.y,q.x); float ray=pow(.5+.5*cos(a*12.+time*.22*sf+vuv.x),3.)*smoothstep(.25,.7,r)*smoothstep(3.4,.4,r);
        vec3 k=b*(.26+.95*exp(-r*r*.75)); k+=(b*.55+vec3(.10,.07,.03))*ray*.55; k+=vec3(1.,.80,.46)*exp(-r*r*3.4)*.20;
        float cl=nz(vec2(p.x*.045+vuv.x,p.y*.13))*.65+nz(vec2(p.x*.11,p.y*.30+vuv.x))*.35; k*=.80+.42*smoothstep(.35,.75,cl); k+=(gr-.5)*.03;
        k*=1.-.50*smoothstep(-16.,0.,d); k=mix(k,gold,(1.-clamp(abs(d+3.5)*dpr-.1,0.,1.))*.5); k=mix(k,gold*.92,clamp(.5+(d+1.)*dpr,0.,1.)); f=vec4(k*al,al);
      } else if(m==15.){ // 등급 도장: 톱니 테를 두른 둥근 쇠붙이. 빛은 왼쪽 위에서, 이따금 반짝임이 지나감
        float R=min(h.x,h.y), r=length(p), a=atan(p.y,p.x), e=R*(.955+.04*cos(a*20.)), q=r/R; d=r-e; in0=clamp(.5-d*dpr,0.,1.);
        float fc=dot(p/max(r,1e-3),vec2(-.55,-.83)), s=smoothstep(.80,.90,q)-smoothstep(.70,.735,q)*(1.-smoothstep(.75,.785,q))*1.3+.28*q*(1.-step(.70,q));
        vec3 k=b*(.80+.50*fc*s-.12*smoothstep(0.,.7,q)*step(q,.7)); k+=vec3(1.,.95,.82)*pow(max(0.,fc*s),2.5)*.5; k*=.92+.16*gr;
        float w=fract(time*.12+vuv.x)*4.-1.5; k+=vec3(.55,.5,.4)*smoothstep(.2,0.,abs((p.x+p.y*.7)/vrect.z-w*.6))*sf; k=mix(k,k*.3,clamp(.5+(d+1.4)*dpr,0.,1.)); f=vec4(k*al,al);
      }
      c=f*in0; bw=0.;
    }
    if(m<6.){ c=f*in0; if(bw>0.){ float e=in0*clamp(.5+(d+bw)*dpr,0.,1.); if(sf>.5) e*=step(.45,fract((p.x+p.y)/7.)); c=over(c,pm(vcol2)*e); } }
  }
  float gy=vtrs.z; if(gy>1.) c.rgb=min(c.rgb*gy,vec3(c.a)); else if(gy>0.) c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.59,.11))),gy);
  o=c*cv;
}`;
const F = 36, CAP = 6000; // 하나에 숫자 36개
const MV = 9000, MI = 40000, MS = 10; // 휘는 그림: 꼭짓점·세모 번호 한도, 꼭짓점 하나에 숫자 10개(자리·그림 자리·밝기 …·색 둘)
const pack = (c) => (c ? ((Math.max(0, Math.min(1, c[3] ?? 1)) * 255) << 24 | Math.max(0, Math.min(255, c[2])) << 16 | Math.max(0, Math.min(255, c[1])) << 8 | Math.max(0, Math.min(255, c[0]))) >>> 0 : 0);
export class Gpu {
  constructor(cv) {
    this.cv = cv; this.buf = new Float32Array(F * CAP); this.n = 0; this.calls = 0;
    this.glyph = new Map(); this.imgs = new Map(); this.ramps = new Map(); this.big = 2048; this.init();
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.glyph.clear(); this.imgs.clear(); this.ramps.clear(); this.init(); this.onRestore?.(); });
  }
  init() {
    const gl = (this.gl = this.gl || this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('WebGL2를 쓸 수 없습니다');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = (this.pr = gl.createProgram()); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    this.u = {}; for (const k of ['res', 'dpr', 'time', 'g0', 'g1', 'g2', 'im', 'ramp']) this.u[k] = gl.getUniformLocation(pr, k);
    gl.bindVertexArray((this.vao = gl.createVertexArray())); this.boot = (this.boot || 0) + 1; // 다른 붓(첫 화면 그림)이 다시 켜졌는지 앎
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 9; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, F * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    ['g0', 'g1', 'g2', 'im', 'ramp'].forEach((k, i) => gl.uniform1i(this.u[k], i));
    this.tex = []; this.page = [this.mk(0, 1, 1), this.mk(1, 1, 1), this.mk(2, 1, 1)]; this.img = this.mk(3, 1, 1); this.rampT = this.mk(4, 256, 128); this.rampN = 0;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.gen = (this.gen || 0) + 1; /* 앞서 구운 글자 그림은 모두 버림 */ this.gpage = -1; this.full = false; this.resetImg();
    this.fx = null; this.bd = null; this.mv = this.mi = 0; this.alt = false; this.sheetKey = null; const b = this.boot; setTimeout(() => { if (b === this.boot && !gl.isContextLost()) { this.fxMake(); this.bendMake(); } }, 1200); // 타격 효과 붓은 조금 뒤에 미리 만들어 둠 (첫 싸움에서 멈칫하지 않게)
  }
  // 두 번째 붓(효과 모드 16~). 만들라고만 해 두고 결과는 처음 쓸 때 확인 (기다리느라 화면이 멈추지 않게)
  fxMake() {
    if (this.fx) return; const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FX_FS), p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); this.fx = { p, v, f, u: null, bad: false };
  }
  fxOn() { // 효과 붓으로 바꿈. 못 만들었으면 false
    this.fxMake(); const gl = this.gl, X = this.fx; if (X.bad) return false;
    if (!X.u) { if (!gl.getProgramParameter(X.p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error(gl.getShaderInfoLog(X.f) || gl.getProgramInfoLog(X.p)); X.bad = true; return false; } X.u = {}; for (const k of ['res', 'dpr', 'time', 'sheet', 'line', 'back']) X.u[k] = gl.getUniformLocation(X.p, k); }
    gl.useProgram(X.p); gl.uniform2f(X.u.res, this.vw, this.vh); gl.uniform1f(X.u.dpr, this.dpr); gl.uniform1f(X.u.time, this.now); gl.uniform1i(X.u.sheet, 6); gl.uniform1i(X.u.back, 8); const l = this.line; gl.uniform4f(X.u.line, l ? l[0] : 0, l ? l[1] : 0, l ? l[2] : 0, l ? 1 : 0); return true;
  }
  // 세 번째 붓: 휘는 그림(bend.js)
  bendMake() {
    if (this.bd) return; const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, v = sh(gl.VERTEX_SHADER, BEND_VS), f = sh(gl.FRAGMENT_SHADER, BEND_FS), p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    const X = (this.bd = { p, v, f, u: null, bad: false, vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }); if (!this.mf) { const b = new ArrayBuffer(MV * MS * 4); this.mf = new Float32Array(b); this.mu = new Uint32Array(b); this.mx = new Uint16Array(MI); }
    gl.bindVertexArray(X.vao); gl.bindBuffer(gl.ARRAY_BUFFER, X.vb); gl.bufferData(gl.ARRAY_BUFFER, MV * MS * 4, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, X.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, MI * 2, gl.DYNAMIC_DRAW);
    [[4, gl.FLOAT, 0], [4, gl.FLOAT, 16], [4, gl.UNSIGNED_BYTE, 32], [4, gl.UNSIGNED_BYTE, 36]].forEach(([n, t, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, t !== gl.FLOAT, MS * 4, o); });
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
  }
  lit(o) { this.flush(); this.li = o; } // 이제부터 휘는 그림이 받는 빛 {sun:[x,y,z,테두리 폭], sunc:[r,g,b,세기], sky:[r,g,b], gnd:[r,g,b], flash:[x,y,반지름,세기], cast:[r,g,b] 땅에 누운 그림자}
  mesh(M, V, n, I, al, tint, add) {
    if (this.n) this.flush(); this.bendMake(); if (this.mv + n > MV || this.mi + I.length > MI) this.flushM(); const f = this.mf, u = this.mu, t = pack(tint), d = pack(add), B = this.mv; let j = B * MS, k = 0;
    for (let i = 0; i < n; i++) { const x = V[k], y = V[k + 1]; f[j] = M[0] * x + M[2] * y + M[4]; f[j + 1] = M[1] * x + M[3] * y + M[5]; f[j + 2] = V[k + 2]; f[j + 3] = V[k + 3]; f[j + 4] = V[k + 4]; f[j + 5] = V[k + 5]; f[j + 6] = V[k + 6] * al; f[j + 7] = V[k + 7]; u[j + 8] = t; u[j + 9] = d; j += MS; k += 8; }
    const X = this.mx; let q = this.mi; for (let i = 0; i < I.length; i++) X[q++] = I[i] + B; this.mi = q; this.mv += n;
  }
  flushM() {
    const n = this.mi, v = this.mv; this.mi = this.mv = 0; if (!n) return; const gl = this.gl, X = this.bd, L = this.li; if (X.bad || !L) return;
    if (!X.u) { if (!gl.getProgramParameter(X.p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error(gl.getShaderInfoLog(X.f) || gl.getProgramInfoLog(X.p)); X.bad = true; return; } X.u = {}; for (const k of ['res', 'dpr', 'sheet', 'bump', 'line', 'sun', 'sunc', 'skyc', 'gndc', 'flash', 'fall']) X.u[k] = gl.getUniformLocation(X.p, k); }
    const U = X.u, c = (a, k = 1) => [a[0] / 255 * k, a[1] / 255 * k, a[2] / 255 * k], l = this.line, F = L.flash; gl.useProgram(X.p); gl.uniform2f(U.res, this.vw, this.vh); gl.uniform1f(U.dpr, this.dpr); gl.uniform1i(U.sheet, 6); gl.uniform1i(U.bump, 7); gl.uniform4f(U.line, l ? l[0] : 0, l ? l[1] : 0, l ? l[2] : 0, l ? 1 : 0);
    gl.uniform4f(U.sun, ...L.sun); gl.uniform4f(U.sunc, ...c(L.sunc), L.sunc[3] ?? 1); gl.uniform3f(U.skyc, ...c(L.sky)); gl.uniform3f(U.gndc, ...c(L.gnd)); gl.uniform4f(U.flash, ...(F || [0, 0, 1, 0])); gl.uniform4f(U.fall, ...(L.cast ? c(L.cast) : [0, 0, 0]), L.cast ? 1 : 0);
    gl.bindVertexArray(X.vao); gl.bindBuffer(gl.ARRAY_BUFFER, X.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.mf.subarray(0, v * MS)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.mx.subarray(0, n)); if (L.cast) gl.blendEquation(gl.MIN);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); if (L.cast) gl.blendEquation(gl.FUNC_ADD); this.calls++; this.total += v / 4; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.useProgram(this.pr);
  }
  lens(w, h, dpr) { this.flush(); const gl = this.gl; gl.useProgram(this.pr); gl.uniform2f(this.u.res, w, h); gl.uniform1f(this.u.dpr, dpr); this.vw = w; this.vh = h; this.dpr = dpr; } // 같은 화면을 더 큰 칸으로 (큰 화면에서 글씨까지 통째로 키울 때)
  // 넓고 먼 바탕(일기토 들판)은 작은 판에 먼저 그린 뒤 늘려 깖. 칠할 화소가 1/k²로 줆. 먼 데가 조금 흐릿해 앞사람이 돋보이기도 함
  back(k, al, fn) {
    if (k < 1.2) { fn(al); return; } this.flush(); const gl = this.gl, W = Math.max(2, Math.round(this.vw * this.dpr / k)), H = Math.max(2, Math.round(this.vh * this.dpr / k)), d = this.dpr; let B = this.bk;
    if (!B || B.boot !== this.boot) B = this.bk = { boot: this.boot, t: gl.createTexture(), f: gl.createFramebuffer(), W: 0, H: 0 }; const fit = B.W !== W || B.H !== H; gl.bindFramebuffer(gl.FRAMEBUFFER, B.f);
    if (fit) { this.slot(8, B.t, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, B.t, 0); B.W = W; B.H = H; } gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, null); // 그리는 동안에는 읽는 자리에서 떼어 둠
    gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); this.dpr = d / k; fn(1); this.half(null); this.dpr = d; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, B.t);
    this.add([1, 0, 0, 1, 0, 0], 0, 0, this.vw, this.vh, 31, [255, 255, 255, 1], al, {}, null, 0);
  }
  half(l) { this.flush(); this.line = l || null; } // 이제부터 효과 붓은 선 [방향 x, y, 거리]의 앞쪽만 그림 (null이면 다 그림)
  // 따로 구운 큰 그림판(일기토의 두 장수와 무기)과 그 높낮이 그림(면이 바라보는 쪽·윤)을 올림. key가 null이면 비움
  slot(unit, t, mip) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  sheet(key, cv) {
    if (this.sheetKey === key) return; const gl = this.gl; this.sheetKey = key; if (this.sheetB !== this.boot) { this.sheetT = gl.createTexture(); this.bumpT = gl.createTexture(); this.sheetB = this.boot; }
    if (!key) { for (const [u, t] of [[6, this.sheetT], [7, this.bumpT]]) { this.slot(u, t, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } if (this.bk) { gl.deleteFramebuffer(this.bk.f); gl.deleteTexture(this.bk.t); this.bk = null; } return; }
    this.slot(6, this.sheetT, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
  }
  bump(data, w, h) { const gl = this.gl; this.slot(7, this.bumpT, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); }
  mk(unit, w, h) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, unit, x: 0, y: 0, rh: 0, ok: w > 1 }; }
  grow(p) { if (!p.ok) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + p.unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.big, this.big, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); p.ok = true; } p.x = p.y = p.rh = 0; }
  spot(p, w, h) { if (p.x + w > this.big) { p.x = 0; p.y += p.rh; p.rh = 0; } if (p.y + h > this.big) return null; const r = [p.x, p.y]; p.x += w; p.rh = Math.max(p.rh, h); return r; }
  resetImg() { this.imgs.clear(); this.img.ok ? this.grow(this.img) : 0; }
  // 글자 하나 → 그림판 자리
  gl1(f, g, scale) {
    let m = f['g' + scale]; if (!m || m.gen !== this.gen) { m = f['g' + scale] = new Map(); m.gen = this.gen; }
    let e = m.get(g); if (e) return e;
    if (!this.sc) { this.sc = document.createElement('canvas'); this.sc.width = this.sc.height = 256; this.sx = this.sc.getContext('2d', { willReadFrequently: true }); }
    const fs = f.fs * scale, pad = 2, cx = this.sx; const W0 = Math.min(256, Math.ceil(fs * 2.2) + pad * 2), H = Math.min(256, Math.ceil((f.asc + f.desc) * scale * 1.05) + pad * 2 + 2); cx.font = fontStr(fs, f.fw, f.it, f.ff);
    const ic = iconOf(g), sz = Math.min(250, Math.round(fs * ICON_W * 0.94)); let mt = cx.measureText(g); if (ic) mt = { actualBoundingBoxLeft: 0, actualBoundingBoxRight: sz + 1 }; const left = Math.ceil(Math.max(0, mt.actualBoundingBoxLeft || 0)), w = Math.max(1, Math.min(W0, 256, left + Math.ceil(Math.max(mt.actualBoundingBoxRight || 0, 1)) + pad * 2)), asc = Math.ceil(f.asc * scale) + pad;
    cx.clearRect(0, 0, w + 2, H + 2); cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic'; if (ic) drawIcon(cx, ic, left + pad, Math.max(0, asc - fs * 0.36 - sz / 2), sz); else cx.fillText(g, left + pad, asc);
    const d = cx.getImageData(0, 0, w, H), a = d.data; let color = false; if (!ic) for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 60 && (Math.abs(a[i] - a[i + 1]) > 24 || Math.abs(a[i + 1] - a[i + 2]) > 24)) { color = true; break; }
    if (this.gpage < 0) { this.gpage = 0; this.grow(this.page[0]); }
    let r = this.spot(this.page[this.gpage], w + 1, H + 1);
    if (!r && this.gpage < 2) { this.gpage++; this.grow(this.page[this.gpage]); r = this.spot(this.page[this.gpage], w + 1, H + 1); }
    if (!r) { this.full = true; return null; }
    const gl = this.gl, B = this.big; gl.activeTexture(gl.TEXTURE0 + this.gpage); gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], w, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(a.buffer));
    e = { p: this.gpage, u0: r[0] / B, v0: r[1] / B, u1: (r[0] + w) / B, v1: (r[1] + H) / B, w, h: H, ox: -left - pad, oy: -asc, color, ic: !!ic, hue: ic && hueOf(g) }; m.set(g, e); return e;
  }
  // 번진 글자(빛·그림자) 하나 → 그림판 자리. 흐린 그림이라 작게 그려 담고, 네모 흐림을 세 번 겹쳐 고르게 번지게 함
  soft(f, g, blur) {
    let m = f['b' + blur]; if (!m || m.gen !== this.gen || m.dpr !== this.dpr) { m = f['b' + blur] = new Map(); m.gen = this.gen; m.dpr = this.dpr; }
    let e = m.get(g); if (e) return e;
    if (!this.sc) this.gl1(f, g, 1); const cx = this.sx, s = Math.min(this.dpr, 12 / blur, 250 / (f.fs * 1.5 + blur * 3.4)), fs = f.fs * s, pad = Math.ceil(blur * s * 1.5) + 1; cx.font = fontStr(fs, f.fw, f.it, f.ff);
    const ic = iconOf(g), sz = Math.round(fs * ICON_W * 0.94), mt = cx.measureText(g), left = ic ? 0 : Math.ceil(Math.max(0, mt.actualBoundingBoxLeft || 0)), w = Math.min(256, left + Math.ceil(ic ? sz : Math.max(mt.actualBoundingBoxRight || 0, 1)) + pad * 2), asc = Math.ceil(f.asc * s) + pad, h = Math.min(256, asc + Math.ceil(f.desc * s) + pad);
    cx.clearRect(0, 0, w + 2, h + 2); cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic'; if (ic) drawIcon(cx, ic, left + pad, asc - fs * 0.36 - sz / 2, sz); else cx.fillText(g, left + pad, asc);
    const d = cx.getImageData(0, 0, w, h).data, n = w * h, R = Math.max(1, Math.round((blur * s * 0.94 - 1) / 2)), K = 1 / (R * 2 + 1); let A = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) A[i] = d[i * 4 + 3] / 255;
    const run = (N, M, dn, dm) => { for (let j = 0; j < M; j++) { let sum = 0; const o = j * dm; for (let i = -R; i < N; i++) { if (i + R < N) sum += A[o + (i + R) * dn]; if (i > R) sum -= A[o + (i - R - 1) * dn]; if (i >= 0) B[o + i * dn] = sum * K; } } [A, B] = [B, A]; };
    for (let k = 0; k < 3; k++) { run(w, h, 1, w); run(h, w, w, 1); }
    for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = (1 - (1 - Math.min(1, A[i])) ** 2) * 255; }
    let r = this.spot(this.page[this.gpage], w + 1, h + 1); if (!r && this.gpage < 2) { this.gpage++; this.grow(this.page[this.gpage]); r = this.spot(this.page[this.gpage], w + 1, h + 1); }
    if (!r) { this.full = true; return null; }
    const gl = this.gl, Z = this.big; gl.activeTexture(gl.TEXTURE0 + this.gpage); gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer));
    e = { p: this.gpage, uv: [(r[0] + 0.5) / Z, (r[1] + 0.5) / Z, (r[0] + w - 0.5) / Z, (r[1] + h - 0.5) / Z], w: (w - 1) / s, h: (h - 1) / s, ox: (0.5 - left - pad) / s, oy: (0.5 - asc) / s }; m.set(g, e); return e;
  }
  clearGlyphs() { this.gen = (this.gen || 0) + 1; this.full = false; this.gpage = 0; this.grow(this.page[0]); }
  image(key, src, w, h, crop) { // 그림을 화면 크기로 줄여 담음
    let e = this.imgs.get(key); if (e && !e.stale) return e;
    w = Math.max(1, Math.min(1024, Math.round(w))); h = Math.max(1, Math.min(1024, Math.round(h)));
    if (!this.img.ok) this.grow(this.img);
    let r = e && e.w === w && e.h === h ? e.r : this.spot(this.img, w + 2, h + 2);
    if (!r) { this.resetImg(); r = this.spot(this.img, w + 2, h + 2); this.redo = true; if (!r) return null; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; if (typeof src === 'function') src(x, w, h); else if (crop) { const s = Math.max(w / src.width, h / src.height); x.drawImage(src, (w - src.width * s) / 2, (h - src.height * s) / 2, src.width * s, src.height * s); } else x.drawImage(src, 0, 0, w, h);
    const gl = this.gl, B = this.big; gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], gl.RGBA, gl.UNSIGNED_BYTE, c); c.width = 0;
    e = { r, w, h, u0: (r[0] + 0.5) / B, v0: (r[1] + 0.5) / B, u1: (r[0] + w - 0.5) / B, v1: (r[1] + h - 0.5) / B }; this.imgs.set(key, e); return e;
  }
  rampOf(g) {
    let v = this.ramps.get(g.key); if (v != null) return v;
    if (this.rampN >= 128) { this.rampN = 0; this.ramps.clear(); }
    const d = new Uint8Array(1024); let k = 0; // 색은 투명도를 곱한 뒤 섞음
    for (let i = 0; i < 256; i++) { const t = i / 255; while (k < g.stops.length - 2 && t > g.stops[k + 1][1]) k++; const [a, p] = g.stops[k], [b, q] = g.stops[Math.min(k + 1, g.stops.length - 1)], u = Math.max(0, Math.min(1, (t - p) / (q - p || 1e-6))), al = a[3] * (1 - u) + b[3] * u; for (let j = 0; j < 3; j++) d[i * 4 + j] = al ? (a[j] * a[3] * (1 - u) + b[j] * b[3] * u) / al : 0; d[i * 4 + 3] = al * 255; }
    const gl = this.gl; gl.activeTexture(gl.TEXTURE4); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.rampN, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); v = (this.rampN + 0.5) / 128; this.rampN++; this.ramps.set(g.key, v); return v;
  }
  begin(w, h, dpr, t) {
    const gl = this.gl, W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform2f(this.u.res, w, h); gl.uniform1f(this.u.dpr, dpr); gl.uniform1f(this.u.time, t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.n = 0; this.calls = 0; this.total = 0; this.redo = false; this.dpr = dpr; this.vw = w; this.vh = h; this.now = t; this.alt = false; this.line = null; this.mv = this.mi = 0;
  }
  // 하나 더하기. M: 행렬, C: 잘림 [x0,y0,x1,y1,둥글기] 또는 null
  add(M, x, y, w, h, mode, col, al, o, C, gray) {
    if (this.mi) this.flushM(); const X = mode > 15; if (X !== this.alt) { this.flush(); this.alt = X; } else if (this.n >= CAP) { this.flush(); this.alt = X; }
    const b = this.buf; let i = this.n++ * F; const c2 = o.col2;
    b[i++] = M[0]; b[i++] = M[1]; b[i++] = M[2]; b[i++] = M[3]; b[i++] = M[4]; b[i++] = M[5]; b[i++] = gray || 0; b[i++] = C ? C[4] : 0;
    b[i++] = x; b[i++] = y; b[i++] = w; b[i++] = h; const uv = o.uv; if (uv) { b[i++] = uv[0]; b[i++] = uv[1]; b[i++] = uv[2]; b[i++] = uv[3]; } else { b[i++] = 0; b[i++] = 0; b[i++] = 0; b[i++] = 0; }
    const r = o.r; if (r) { b[i++] = r[0]; b[i++] = r[1]; b[i++] = r[2]; b[i++] = r[3]; } else { b[i++] = 0; b[i++] = 0; b[i++] = 0; b[i++] = 0; }
    b[i++] = mode; b[i++] = o.bw || 0; b[i++] = o.tex || 0; b[i++] = o.sf || 0;
    if (C) { b[i++] = C[0]; b[i++] = C[1]; b[i++] = C[2]; b[i++] = C[3]; } else { b[i++] = -1e6; b[i++] = -1e6; b[i++] = 1e6; b[i++] = 1e6; }
    b[i++] = col[0] / 255; b[i++] = col[1] / 255; b[i++] = col[2] / 255; b[i++] = col[3] * al;
    if (c2) { b[i++] = c2[0] / 255; b[i++] = c2[1] / 255; b[i++] = c2[2] / 255; b[i] = c2[3] * (mode === 9 || mode === 10 || mode === 12 || X ? 1 : al); } else { b[i++] = 0; b[i++] = 0; b[i++] = 0; b[i] = 0; }
  }
  flush() {
    if (this.mi) this.flushM(); const X = this.alt; this.alt = false; if (!this.n) return; const gl = this.gl; if (X && !this.fxOn()) { this.n = 0; return; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.buf.subarray(0, this.n * F)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); this.total += this.n; this.n = 0; this.calls++; if (X) gl.useProgram(this.pr); // 끝나면 늘 원래 붓으로
  }
  hole(M, w, h, C) { this.flush(); const gl = this.gl; gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); this.add(M, 0, 0, w, h, 0, [0, 0, 0, 1], 1, {}, C, 0); this.flush(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
}
