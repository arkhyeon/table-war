// 첫 화면의 그림: 달밤의 겹산 · 불 켜진 성 · 군막 앞의 깃발. 그림 파일 없이 셰이더로 그림
// 산·성·하늘은 크기가 바뀔 때 한 번만 텍스처에 굽고(BAKE), 화면마다는 깃발·안개·불빛만 새로 얹음(LIVE)
const VS = `#version 300 es
layout(location=0) in vec2 q; uniform vec4 R; uniform vec2 res; out vec2 uv;
void main(){ uv=q*.5+.5; vec2 s=R.xy+vec2(uv.x,1.-uv.y)*R.zw; gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,0.,1.); }`;
const LIB = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 S; uniform float px;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 v){ return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 v){ float a=.5,r=0.; for(int i=0;i<4;i++){ r+=a*n2(v); v=v*2.03+vec2(7.1,3.7); a*=.5; } return r; }
float cov(float d){ return clamp(.5-d/px,0.,1.); } // 거리 → 덮임 (가장자리 부드럽게)
float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return min(max(d.x,d.y),0.)+length(max(d,0.)); }`;
const BAKE = `${LIB}
float ridge(float x, float s){ float a=.52,f=1.,r=0.; for(int i=0;i<6;i++){ float n=n1(x*f+s*17.31); n=1.-abs(n*2.-1.); r+=a*n*mix(1.,n,.6); f*=2.07; a*=.47; } return r; }
// 처마가 들린 기와지붕: 가로 반폭 w, 높이 H, 용마루 반폭 r
float roof(vec2 p, float w, float H, float r, out float t){ float x=abs(p.x)/w; float lo=.30*H*pow(x,3.2), u=clamp((abs(p.x)-r)/(w-r),0.,1.); float hi=lo+H*pow(1.-u,1.55)+.10*H; t=(p.y-lo)/max(hi-lo,1e-4); return max(max(lo-p.y,p.y-hi)*.8,abs(p.x)-w); }
void main(){
  float A=S.x/S.y*.5; vec2 q=vec2((uv.x-.5)*A*2.,uv.y); float y=q.y; float glow=0.;
  // 하늘
  vec3 top=vec3(.030,.040,.080), mid=vec3(.135,.105,.150), low=vec3(.60,.335,.150);
  vec3 c=mix(low,mid,smoothstep(.34,.62,y)); c=mix(c,top,smoothstep(.52,1.,y));
  vec2 mc=vec2(min(A*.50,.34),.600); float md=length(q-mc); float hal=exp(-md*5.5);
  c+=vec3(.42,.27,.13)*hal*.75;
  vec2 sg=q*S.y/4.; float st=h2(floor(sg)); vec2 sf=fract(sg)-.5; float sb=h1(st*91.); c+=vec3(.92,.88,.80)*step(.986,st)*smoothstep(.16+.22*sb*sb,.0,length(sf))*smoothstep(.50,.80,y)*(.20+.75*sb*sb)*(1.-hal);
  float disc=cov(md-.112); float tex=fbm(q*22.)*.5+fbm(q*9.+4.)*.5; c=mix(c,vec3(1.,.885,.655)*(.80+.30*tex)*(1.-.18*smoothstep(.05,.112,md)),disc);
  float cl=fbm(vec2(q.x*1.7+3.,y*9.)); cl=smoothstep(.47,.78,cl+.10*fbm(q*vec2(9.,30.)))*smoothstep(.42,.60,y)*smoothstep(1.02,.72,y);
  c=mix(c,mix(vec3(.10,.085,.115),vec3(.72,.47,.26),clamp(hal*1.25,0.,1.)),cl*.62);
  // 겹산: 뒤로 갈수록 옅음 (먹의 농담)
  for(int i=0;i<4;i++){ float k=float(i), s=k*3.7+1.3, f=1.25+k*.80, am=.40-.075*k, b=.470-.068*k;
    float hh=b+am*(ridge(q.x*f+s,s)-.42); float d=y-hh; float e=.004; float sl=(ridge((q.x+e)*f+s,s)-ridge((q.x-e)*f+s,s))*am/(2.*e);
    vec3 far=mix(vec3(.40,.260,.185),vec3(.150,.125,.140),k/3.), ink=mix(vec3(.225,.165,.175),vec3(.060,.054,.066),k/3.);
    float dep=hh-y; vec3 m=mix(ink,far,smoothstep(.0,.20,dep)*(.95-.10*k));
    float str=fbm(vec2((q.x+dep*clamp(sl*.8,-1.1,1.1)*.8)*(30.+9.*k),y*15.+q.x*5.)); m*=.76+.50*str; m+=vec3(.42,.27,.14)*(.55-.11*k)*smoothstep(.030,.0,dep)*clamp(.45-sl*.55,0.,1.);
    m+=vec3(.30,.19,.10)*hal*.55*(1.-k*.2)*smoothstep(.12,.0,dep);
    c=mix(c,m,cov(d)); }
  // 성이 앉은 언덕
  float g=.232+.018*sin(q.x*3.1+.6)-.10*smoothstep(.30,.75,abs(q.x))+.010*n1(q.x*26.); c=mix(c,vec3(.050,.045,.048)*(.8+.5*fbm(q*vec2(30.,60.))),cov(y-g));
  // 성벽
  vec2 p=q-vec2(-.015,0.); float wall=max(abs(p.x)-(.292+(.335-y)*.16),max(.17-y,y-(.330+.0125*step(.42,fract(p.x*30.+.29)))));
  if(wall<px*2.){ float row=floor((y-.17)/.0135); vec2 br=vec2(fract(p.x/.034+.5*mod(row,2.)),fract((y-.17)/.0135)); float mor=smoothstep(.0,.07,br.x)*smoothstep(.0,.12,br.y); vec3 w=vec3(.165,.140,.135)*(.72+.40*h2(vec2(floor(p.x/.034+.5*mod(row,2.)),row)))*(.62+.38*mor);
    w*=.55+.75*smoothstep(.17,.335,y); w+=vec3(.30,.19,.10)*smoothstep(-.30,.42,p.x)*.24; w+=vec3(.55,.36,.18)*smoothstep(.006,.0,.343-y)*.35; w*=1.-.5*smoothstep(.010,.0,abs(y-.318));
    c=mix(c,w,cov(wall)); }
  float ga=min(box(p-vec2(0.,.215),vec2(.034,.045)),length(p-vec2(0.,.260))-.034), fr=ga-.011; c=mix(c,vec3(.085,.070,.066),cov(fr)); { float L=cov(ga); vec3 lit=mix(vec3(1.,.62,.22),vec3(.42,.17,.05),smoothstep(.17,.30,y)); float bar=smoothstep(.0,.0016,abs(fract(p.x*118.+.5)-.5)/118.-.0008); c=mix(c,lit*(.55+.45*bar),L); glow=max(glow,L*.9); }
  // 누각: 몸채·지붕을 아래부터
  float t; vec3 RF=vec3(.070,.078,.092);
  #define BODY(P,W,Y0,Y1,N) { float b=max(abs(P.x)-W,max(Y0-y,y-(Y1))); if(b<px*2.){ float u=(P.x/W*.5+.5)*N, f=fract(u), v=(y-(Y0))/((Y1)-(Y0)); float colm=smoothstep(.13,.15,f)*smoothstep(.87,.85,f); float win=colm*smoothstep(.22,.25,v)*smoothstep(.86,.83,v); float lat=smoothstep(.0,.10,abs(fract(f*4.)-.5)*2.)*smoothstep(.0,.16,abs(fract(v*3.)-.5)*2.); vec3 b0=mix(vec3(.20,.060,.040),vec3(.090,.045,.036),1.-colm)*(.7+.5*v); vec3 lt=mix(vec3(1.,.70,.30),vec3(.92,.42,.13),v)*(.45+.55*lat)*(.78+.30*h1(floor(u)+W*40.)); b0=mix(b0,lt,win*.94); b0*=mix(1.,.38,smoothstep(.84,1.,v)); c=mix(c,b0,cov(b)); glow=max(glow,win*lat*cov(b)); } }
  #define ROOF(P,Y,W,H,RR) { float d=roof(P-vec2(0.,Y),W,H,RR,t); if(d<px*2.){ float til=.5+.5*cos(P.x*6.2832*96.); vec3 r=RF*(.72+.55*til)*(.65+.75*t); r+=vec3(.62,.42,.22)*(.20+.55*smoothstep(-.2,1.,P.x/W))*smoothstep(.80,1.,t)*.75; r+=vec3(1.,.50,.18)*smoothstep(.16,.0,t)*.34; c=mix(c,r,cov(d)); glow*=1.-cov(d); } }
  for(int i=0;i<2;i++){ vec2 z=p-vec2(i==0?-.262:.262,0.); BODY(z,.040,.330,.372,3.) ROOF(z,.368,.064,.034,.022) }
  BODY(p,.150,.330,.392,9.) ROOF(p,.386,.198,.044,.118)
  BODY(p,.104,.424,.474,7.) ROOF(p,.468,.158,.070,.062)
  { vec2 z=vec2(abs(p.x)-.064,y-.547); float d=min(box(z,vec2(.0045,.0100)),length(z-vec2(.003,.010))-.0065); c=mix(c,vec3(.20,.16,.13),cov(d)); }
  // 성 앞의 어둑한 언덕과 늘어선 창
  float f1=.150+.020*sin(q.x*5.+2.)+.012*n1(q.x*19.); float sp=1.; { for(int j=0;j<2;j++){ float Z=j==0?52.:41., cx=q.x*Z+float(j)*.37, id=floor(cx)+float(j)*77., u=fract(cx)-.5; float H=h1(id*3.1); float x0=(H-.5)*.5, len=.036+.034*h1(id+9.), up=y-f1+.006*float(j); if(H>.16){ sp=min(sp,max(abs(u-x0-up*(H-.5)*1.4)/Z-.0010,max(-up,up-len))); vec2 tp=vec2((u-x0-len*(H-.5)*1.4)/Z,up-len); sp=min(sp,max(abs(tp.x)+tp.y*.32-.0030,-tp.y-.001)); vec2 hd=vec2((u-x0-.15)/Z,up-.0105); sp=min(sp,length(hd)-.0050); sp=min(sp,length(vec2(hd.x*.72,hd.y+.0125))-.0078); } } }
  float fd=min(y-f1,sp); c=mix(c,vec3(.030,.026,.026)+vec3(.12,.07,.035)*smoothstep(.012,.0,f1-y)*step(y,f1)*.8,cov(fd)); glow*=1.-cov(fd);
  c+=(h2(gl_FragCoord.xy)-.5)/160.; o=vec4(max(c,0.),glow);
}`;
const LIVE = `${LIB}
uniform sampler2D B; uniform vec3 bg; uniform float T, al, fade, sway;
// 세로 군기: 장대 + 물결치는 천. (x 장대 자리, 바닥 y, 천 폭, 천 길이, 방향)
vec4 flag(vec2 q, vec2 at, float W, float H, float top, float sg, float ph, vec3 dye){
  vec2 p=q-at; p.x*=sg; vec4 r=vec4(0.); float pole=max(abs(p.x)-W*.030,max(-p.y,p.y-top)); r=vec4(vec3(.16,.11,.07),1.)*cov(pole);
  vec2 k=vec2(p.x,p.y-top+H*.045); float yard=max(abs(k.y)-W*.028,max(-k.x-W*.05,k.x-W*1.08)); r=mix(r,vec4(.20,.135,.08,1.),cov(yard));
  float v=(top-H*.045-p.y)/H; float wv=sin(v*5.2-T*1.9*sway+ph)*.5+sin(v*9.1-T*2.7*sway+ph*2.)*.25; float am=W*.16*v*(sway*.8+.2); float x=(p.x-W*.03+wv*am)/W; float sw=cos(v*5.2-T*1.9*sway+ph);
  float d=max(max(-x,x-1.)*W,max(-v,v-(1.-.10*(1.-abs(x*2.-1.))))*H); 
  if(d<px*2.&&v>-.02){ float ed=min(min(x,1.-x)*W,min(v,1.-v)*H); vec3 c=dye*(.72+.42*(sw*.5+.5)+.10*n2(vec2(x*60.,v*160.))); c=mix(c,vec3(.80,.56,.24)*(.7+.4*(sw*.5+.5)),smoothstep(W*.085,W*.075,ed)*smoothstep(W*.035,W*.045,ed));
    vec2 e=vec2((x-.5)*W,(v-.36)*H); float R=W*.27, l=length(e); float em=min(abs(l-R)-W*.022,abs(abs(e.x)+abs(e.y)-R*.62)-W*.020); c=mix(c,vec3(.93,.70,.34)*(.75+.35*(sw*.5+.5)),cov(em)); r=mix(r,vec4(c,1.),cov(d)); }
  return r;
}
void main(){
  float A=S.x/S.y*.5; vec2 q=vec2((uv.x-.5)*A*2.,uv.y); vec4 b=texture(B,uv); vec3 c=b.rgb;
  float fl=.86+.14*sin(T*7.3+q.x*31.)*sin(T*3.1+q.x*17.); c+=vec3(.42,.20,.06)*b.a*(fl-.86)*2.2*sway;
  // 성문·누각 불빛이 번짐
  vec2 z=q-vec2(-.015,.40); c+=vec3(.55,.26,.08)*exp(-dot(z*vec2(3.6,7.5),z*vec2(3.6,7.5)))*.20*fl; z=q-vec2(-.015,.24); c+=vec3(.62,.28,.08)*exp(-dot(z*vec2(9.,13.),z*vec2(9.,13.)))*.34*fl;
  // 골짜기 안개
  float m=fbm(vec2(q.x*2.1-T*.018*sway,q.y*9.+T*.006*sway)), band=exp(-pow((q.y-.268)*17.,2.))*.62+exp(-pow((q.y-.400)*9.,2.))*.55*smoothstep(.17,.40,abs(q.x+.015)); c=mix(c,vec3(.36,.235,.16),clamp((m-.24)*1.9,0.,1.)*band*.62);
  // 앞의 군기
  vec3 red=vec3(.40,.050,.035), ind=vec3(.085,.110,.200); vec4 F;
  F=flag(q,vec2(-.200,.336),.030,.066,.092,-1.,1.3,red); c=mix(c,F.rgb,F.a); F=flag(q,vec2(.170,.336),.030,.066,.092,1.,2.6,red); c=mix(c,F.rgb,F.a);
  float E=min(A,.72); F=flag(q,vec2(-E+.020,.02),.112,.300,.430,1.,.4,red); c=mix(c,F.rgb,F.a); F=flag(q,vec2(E-.020,-.04),.100,.260,.400,-1.,3.1,ind); c=mix(c,F.rgb,F.a);
  // 아래쪽은 화면 바탕으로 녹아듦, 위쪽은 살짝 어둡게
  c*=1.-.30*smoothstep(.86,1.,q.y); float k=smoothstep(0.,fade,q.y); c=mix(bg,c,k); c+=(h2(gl_FragCoord.xy+T)-.5)/200.;
  o=vec4(c*al,al);
}`;
let P = null; // {gen, bake, live, vao, tex, fbo, key}
const UN = ['R', 'res', 'S', 'px', 'B', 'bg', 'T', 'al', 'fade', 'sway'];
function init(g) {
  const gl = g.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const mk = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); const u = {}; for (const k of UN) u[k] = gl.getUniformLocation(p, k); return { p, u }; };
  const vao = gl.createVertexArray(), q = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { gen: g.boot, bake: mk(BAKE), live: mk(LIVE), vao, tex: gl.createTexture(), fbo: gl.createFramebuffer(), key: '' };
}
const EMB = Array.from({ length: 22 }, (_, i) => { const h = (n) => { const s = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: h(1), s: 0.035 + h(2) * 0.05, p: h(3), w: 0.012 + h(4) * 0.03, r: 1.1 + h(5) * 2.2, f: 0.5 + h(6) * 1.4 }; });
// 네모 (x,y,w,h)에 그림. bg: 아래쪽이 녹아들 바탕색, live: 움직임을 그릴지
export function drawHero(g, x, y, w, h, bg, al, C, t, live) {
  g.flush(); const gl = g.gl; if (!P || P.gen !== g.boot) { try { P = init(g); } catch (e) { console.error(e); P = { gen: g.boot, bad: true }; } }
  if (!P.bad) {
    const D = g.dpr, W = Math.max(1, Math.round(w * D)), H = Math.max(1, Math.round(h * D)), key = `${W}x${H}`, px = 1 / H;
    gl.bindVertexArray(P.vao); gl.activeTexture(gl.TEXTURE5);
    if (P.key !== key) { // 한 번 굽기
      P.key = key; gl.bindTexture(gl.TEXTURE_2D, P.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, P.tex, 0); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      const { p, u } = P.bake; gl.useProgram(p); gl.uniform4f(u.R, 0, 0, 1, 1); gl.uniform2f(u.res, 1, 1); gl.uniform2f(u.S, w, h); gl.uniform1f(u.px, px); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, g.cv.width, g.cv.height);
    }
    gl.bindTexture(gl.TEXTURE_2D, P.tex); const { p, u } = P.live, V = [g.cv.width / D, g.cv.height / D]; gl.useProgram(p); gl.uniform4f(u.R, x, y, w, h); gl.uniform2f(u.res, V[0], V[1]); gl.uniform2f(u.S, w, h); gl.uniform1f(u.px, px); gl.uniform1i(u.B, 5);
    gl.uniform3f(u.bg, bg[0] / 255, bg[1] / 255, bg[2] / 255); gl.uniform1f(u.T, live ? t % 1000 : 3); gl.uniform1f(u.al, al); gl.uniform1f(u.fade, 0.16); gl.uniform1f(u.sway, live ? 1 : 0.35);
    if (C) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(C[0] * D), g.cv.height - Math.round(C[3] * D), Math.max(0, Math.round((C[2] - C[0]) * D)), Math.max(0, Math.round((C[3] - C[1]) * D))); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (C) gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(g.pr); gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb);
  }
  if (live) for (const e of EMB) { // 불티
    const k = (e.p + t * e.s) % 1, X = x + w * (e.x + Math.sin(t * e.f + e.p * 9) * e.w), Y = y + h * (0.93 - k * 0.8), a = al * Math.min(1, k * 6) * Math.pow(1 - k, 1.4) * (0.65 + 0.35 * Math.sin(t * 5 * e.f + e.p * 40)), r = e.r * 3.2; g.add([1, 0, 0, 1, 0, 0], X - r, Y - r, r * 2, r * 2, 9, [255, 150, 60, 1], a, { sf: 3 }, C, 0); g.add([1, 0, 0, 1, 0, 0], X - e.r * 0.8, Y - e.r * 0.8, e.r * 1.6, e.r * 1.6, 9, [255, 226, 160, 1], a, { sf: 1.2 }, C, 0);
  }
}
