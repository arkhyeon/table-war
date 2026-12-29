// 지도 그리기 (WebGL2): 2D 캔버스와 같은 이름의 명령을 받아 삼각형으로 바꿔 한꺼번에 그림 + 물결·구름·안개·불길·비·눈 셰이더
import { color } from './css.js';
import { graphemes } from './text.js';
import { iconOf, drawIcon, iconTint, ICON_W } from './icons.js';
import { gfx } from '../gfx.js';

const VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; layout(location=2) in vec3 m; uniform vec2 res; out vec2 uv; out vec4 col; flat out float md; out vec2 q;
void main(){ gl_Position=vec4(a.x/res.x*2.-1.,1.-a.y/res.y*2.,0.,1.); uv=a.zw; col=c; md=m.x; q=m.yz; }`;
// 셰이더를 둘로 나눔: 늘 쓰는 가벼운 것(칠·글자·그림)과 효과용 — 움직임을 끄면 효과용은 아예 돌지 않음
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec4 col; flat in float md; in vec2 q; uniform sampler2D atlas, img, nz; uniform float t, live; uniform vec2 res; out vec4 o;
void main(){
  if(md<.5){ o=vec4(col.rgb*col.a,col.a); return; }
  if(md<1.5){ vec4 s=texture(atlas,uv); o=s*vec4(col.rgb,1.)*col.a; return; }
  o=texture(img,uv)*col.a;
}`;
const FX = `#version 300 es
precision highp float; in vec2 uv; in vec4 col; flat in float md; in vec2 q; uniform sampler2D atlas, img, nz; uniform float t, live; uniform vec2 res; out vec4 o;
// 잡음은 미리 만든 그림에서 한 번만 읽음 (옛날 폰 그래픽 칩에서 셈을 크게 줄임)
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(nz,(i+f+.5)/128.,0.).r; }
float ne(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); ivec2 c=ivec2(i); return mix(mix(texelFetch(nz,c&127,0).r,texelFetch(nz,(c+ivec2(1,0))&127,0).r,f.x),mix(texelFetch(nz,(c+ivec2(0,1))&127,0).r,texelFetch(nz,(c+1)&127,0).r,f.x),f.y); }
// 기울기 잡음 (-1~1)
vec2 gd(ivec2 c){ float a=texelFetch(nz,c&127,0).r*40.; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); ivec2 c=ivec2(i); return 1.4*mix(mix(dot(gd(c),f),dot(gd(c+ivec2(1,0)),f-vec2(1.,0.)),u.x),mix(dot(gd(c+ivec2(0,1)),f-vec2(0.,1.)),dot(gd(c+1),f-1.),u.x),u.y); }
// 산 높이: 여기저기 솟은 봉우리(가장 가까운 봉우리까지의 거리) + 갈라져 내려오는 잔능선. w = 점 하나의 크기 (점보다 잔 굴곡은 뺌)
float ridge(vec2 p, float w, float soft){
  p+=vec2(gn(p*.55),gn(p*.55+31.7))*.7+vec2(gn(p*1.7+9.),gn(p*1.7+53.))*.16; vec2 q=p*.5, i=floor(q); float h=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 c=ivec2(i)+ivec2(x,y); vec2 r=vec2(texelFetch(nz,c&127,0).r,texelFetch(nz,(c+ivec2(37,71))&127,0).r); float t=.72+.28*texelFetch(nz,(c+ivec2(11,5))&127,0).r; vec2 d=q-vec2(c)-.15-.7*r; h=max(h,t-length(d)*mix(.95,.6,soft)); }
  h=max(h,0.); h=mix(h,h*h*1.15,soft*.6); float s=0.,a=.105,f=1.3; for(int k=0;k<4;k++){ float v=gn(p*f+float(k)*19.); v=mix(1.-2.*abs(v),v,soft); s+=v*a*smoothstep(1.2,3.5,1./(w*f)); a*=.5; f*=2.1; }
  return h+s*(.35+h)*mix(1.,.5,soft); }
float shoreN(vec2 q, float w){ return ((ne(q*1.1)-.5)*.30+(ne(q*2.7+5.)-.5)*.16)*smoothstep(.9,.25,w); }
float fb(vec2 p){ return n(p)*.6+n(p*2.3+7.)*.4; }
// 들판: 칸과 상관없이 이어지는 얼룩(마른 풀·짙은 풀)과 얕은 기복. 산·구릉과 같은 쪽에서 빛을 받음
vec3 ground(vec3 c, vec2 p, float w){ float a=ne(p*.21)-.5, b=ne(p*.53+13.)-.5, d=(ne(p*1.9+5.)-.5)*smoothstep(.5,.12,w), e=(ne(p*6.3)-.5)*smoothstep(.16,.03,w);
  float k=a*.6+b*.4; c=mix(c,c*vec3(1.09,1.02,.84),clamp(k*1.5,0.,.6)); c=mix(c,c*vec3(.87,.95,.86),clamp(-k*1.5,0.,.6));
  vec2 g=vec2(gn(p*.62+vec2(.12,0.))-gn(p*.62-vec2(.12,0.)),gn(p*.62+vec2(0.,.12))-gn(p*.62-vec2(0.,.12))); return c*(1.+clamp((g.x+g.y)*.26,-.09,.09)*(1.-smoothstep(.05,.13,w))+d*.07+e*.07); }
void main(){
  if(md>19.5){ float w=max(fwidth(q.x),1e-4); o=vec4(ground(col.rgb,q,w),1.)*col.a; return; }
  if(md>14.5){ // 성·나무 (그림판에 한 번 그릴 때만): 결을 입힘
    vec2 w=fwidth(uv); float fine=smoothstep(.55,.2,max(w.x,w.y)); vec3 c=col.rgb; float a=col.a;
    if(md<15.5){ vec2 b=uv; float r=floor(b.y); b.x+=.5*mod(r,2.); vec2 f=min(fract(b),1.-fract(b)); float j=1.-min(smoothstep(.03,.05+w.x,f.x),smoothstep(.05,.08+w.y,f.y)); c*=1.+((ne(vec2(floor(b.x),r)*3.7)-.5)*.24-j*.3)*fine+(ne(uv*.4)-.5)*.2; } // 돌·흙
    else if(md<16.5){ float s=fract(uv.x); c*=1.+((sin(s*6.283)*.2)+smoothstep(.75,1.,fract(uv.y*1.5))*-.16)*fine+(ne(uv*.7)-.5)*.14; } // 기왓골
    else if(md<17.5){ // 넓은잎나무: 동그란 잎 뭉치 (uv -1~1, q 씨앗)
      float k=ne(uv*2.6+q)-.5, k2=ne(uv*6.+q*1.7)-.5, r=length(uv)*(1.+k*.34+k2*.16), e=fwidth(r)*1.2; a*=1.-smoothstep(.86-e,.86+e,r); vec2 g=uv+vec2(k,k2)*.75; float l=dot(vec3(g,sqrt(max(.06,1.-dot(g,g)))),vec3(-.62,-.62,.48)); c=l>.2?mix(c,vec3(.86,.9,.5),min((l-.2)*.62,.5)):mix(c,vec3(.06,.13,.16),min((.2-l)*.8,.68)); c*=1.+k2*.3; }
    else if(md<18.5){ // 바늘잎나무: 층층이 처진 가지 (uv.x -1~1, uv.y 꼭대기 0 → 밑 1)
      float k=ne(uv*vec2(3.,7.)+q)-.5, y=uv.y, s=fract(y*3.6+.15), wd=y*(.5+.42*s)+k*.16, e=fwidth(uv.x)*1.2; a*=(1.-smoothstep(wd-e,wd+e,abs(uv.x)))*step(.01,y); float l=-uv.x/max(wd,.05)*.55+.12-s*.0+(1.-s)*-.22+k*.5; c=l>0.?mix(c,vec3(.74,.84,.52),min(l*.62,.5)):mix(c,vec3(.04,.10,.15),min(-l*.95,.7)); }
    o=vec4(c*a,a); return; }
  if(md<4.5){ // 안개: 가장자리가 흐르듯 일렁임
    vec2 p=q*.045, ts=1./vec2(textureSize(img,0)); vec2 tc=uv/ts, u=uv+vec2(gn(tc*vec2(.21,.36)+t*.02)*3.6,gn(tc*vec2(.21,.36)+40.)*2.4)*ts; float a=texture(img,u).a; if(a<.004){ o=vec4(0.); return; } vec2 p2=p+vec2(t*.03,t*.012); float f=clamp(.5+gn(p2*.8)*.42+gn(p2*1.9+7.)*.26,0.,1.); // 둘레 섞기는 그림을 만들 때 해 둠 (Hex14 fogBlur)
    a=clamp(a+(f-.5)*.9*a*(1.-a),0.,.99); vec3 k=mix(vec3(.035,.045,.07),vec3(.16,.18,.23),f*f*1.2); o=vec4(k*a,a)*col.a; return; }
  if(md<5.5){ // 불길 (uv 0~1, q.x 씨앗)
    vec2 p=vec2(uv.x-.5,1.-uv.y); float s=q.x; float nn=fb(vec2(p.x*5.+s,p.y*4.-t*2.6)); float wd=.42*(1.-p.y*.8); float f=1.-abs(p.x+(nn-.5)*.35*p.y)/max(wd,.02); f=f*1.15-p.y*.95+(nn-.5)*1.1; f*=smoothstep(0.,.08,p.y+.04);
    float a=smoothstep(.05,.35,f); vec3 k=mix(vec3(.75,.1,.02),vec3(1.,.5,.08),smoothstep(.15,.5,f)); k=mix(k,vec3(1.,.92,.55),smoothstep(.5,.95,f)); o=vec4(k*a,a*.75)*col.a; return; }
  if(md<6.5){ // 연기
    vec2 p=vec2(uv.x-.5,1.-uv.y); float s=q.x; float f=fb(vec2(p.x*3.5+s-p.y*.6,p.y*3.-t*.55)); float wd=.12+p.y*.34; float a=smoothstep(1.,.1,abs(p.x-p.y*.16)/wd)*smoothstep(.22,.55,f+.12)*smoothstep(0.,.16,p.y)*smoothstep(1.,.45,p.y)*col.a; o=vec4(col.rgb*a,a); return; }
  if(md<7.5){ float d=length(uv-.5)*2.; float a=pow(max(0.,1.-d),2.)*col.a; o=vec4(col.rgb*a,a*q.x); return; } // 빛 (q.x 0 = 더하기)
  if(md<8.5){ // 눈: 세 겹 (img.g = 이 자리에 눈이 얼마나 오는지)
    float k=smoothstep(.04,.6,texture(img,uv).g); if(k<.01){ o=vec4(0.); return; } float a=0.; for(int i=0;i<3;i++){ float z=1.+float(i)*.7; vec2 p=q*z/62.+vec2(sin(t*.5+float(i)*2.)*.3+t*.12,-t*(.95-.16*float(i))); p.x+=float(i)*3.7; vec2 c=floor(p); vec2 r=vec2(h(c+.5),h(c+7.3)); vec2 d=fract(p)-.2-.6*r-vec2(sin(t*1.3+r.x*20.)*.08,0.); float e=length(d); a+=smoothstep(.085+.05*r.y,.01,e)*(1.1-.2*float(i))*step(1.-.65*k,r.x); }
    a=min(a,1.)*col.a*min(1.,k*1.6); o=vec4(a); return; }
  if(md<9.5){ // 비: 빗줄기 두 겹 (img.r 만큼 — 구역 가장자리로 갈수록 성기게)
    float k=smoothstep(.04,.6,texture(img,uv).r); if(k<.01){ o=vec4(0.); return; } float a=0.; for(int i=0;i<2;i++){ float z=1.+float(i)*.6; vec2 p=q*z; p.x+=p.y*.22; vec2 g=vec2(p.x/9.,p.y/130.-t*(4.2+float(i))); g.y+=h(vec2(floor(g.x),float(i)))*9.; vec2 c=floor(g); vec2 f=fract(g); float r=h(c+float(i)*5.); a+=step(1.-.5*k,r)*smoothstep(.13,.02,abs(f.x-.5))*smoothstep(0.,.25,f.y)*smoothstep(.38,.28,f.y)*(1.-.3*float(i)); }
    float a2=min(a,1.)*col.a*min(1.,k*2.); o=vec4(vec3(.75,.84,1.)*a2,a2); return; }
  if(md<10.5){ // 바람결
    float k=smoothstep(.04,.6,texture(img,uv).b); if(k<.01){ o=vec4(0.); return; }
    vec2 p=vec2(q.x/340.-t*.9,q.y/34.); float r=floor(p.y); p.x+=h(vec2(r,3.))*7.+sin(q.x/90.+r)*.02; float c=floor(p.x); float f=fract(p.x), y=fract(p.y)-.5+sin(f*6.+r)*.12; float a=step(.72,h(vec2(c,r)))*smoothstep(.05,.0,abs(y))*smoothstep(0.,.3,f)*smoothstep(.8,.4,f)*.34*k*col.a; o=vec4(a); return; }
  if(md>11.5&&md<12.5){ // 산·구릉 (텍스처에 구울 때만): uv.x 높이 0~1
    float w=max(fwidth(q.x),1e-4), m=uv.x, soft=smoothstep(.62,.38,m), e=max(w,.05); float h0=ridge(q,w,soft), hx=ridge(q+vec2(e,0.),w,soft), hy=ridge(q+vec2(0.,e),w,soft);
    vec2 g=vec2(hx-h0,hy-h0)/e*mix(1.5,2.3,smoothstep(.4,.8,m))*smoothstep(.0,.5,m); float l=dot(normalize(vec3(-g,1.)),normalize(vec3(-.62,-.62,.62)))/.55; float h=h0*m;
    vec3 low=mix(col.rgb,vec3(.66,.66,.44),.55), rock=mix(vec3(.62,.53,.40),vec3(.56,.54,.53),smoothstep(.7,.95,m)); vec3 c=mix(low,rock,smoothstep(.36,.7,m+(h0-.45)*.35));
    c=mix(c,vec3(.95,.97,1.),smoothstep(.60,.70,h+(m-.8)*1.1)*smoothstep(.6,.8,m)*.92); float d=l-1.; c=d>0.?mix(c,vec3(1.,.96,.84),min(d*.8,.5)):mix(c,vec3(.13,.14,.24),min(-d*.72,.72));
    float a=smoothstep(.02,.34,m); o=vec4(c*a,a); return; }
  if(md>12.5&&md<13.5){ // 해안: uv.x 뭍 1 · 바다 0 — 가운데 값 자리가 물가, 잔물결 → 모래 → 땅
    float w=fwidth(uv.x)+1e-4, v=uv.x+shoreN(q,fwidth(q.x)); float a=smoothstep(.5-w,.5+w,v), foam=smoothstep(.34,.5,v)*.6; vec3 c=mix(vec3(.93,.87,.68),ground(col.rgb,q,max(fwidth(q.x),1e-4)),smoothstep(.53,.64,v)); c=mix(vec3(.80,.92,.94),c,a); a=max(a,foam); o=vec4(c*a,a); return; }
  if(md>13.5){ float w=fwidth(uv.x)+1e-4, v=uv.x+shoreN(q,fwidth(q.x)); float a=1.-smoothstep(.5-w,.5+w,v); o=vec4(col.rgb*a,a); return; } // 물 자리만 (나라 색 지우기, 강어귀 덮기)
  { // 구름 그림자
    vec2 p=q*.0065; float f=n(p+vec2(t*.02,t*.008))*.68+n(p*2.3+vec2(t*.03,4.))*.22+n(p*4.9+vec2(t*.05,1.))*.1; float a=smoothstep(.5,.72,f)*.17*col.a; float l=smoothstep(.46,.2,f)*.08*col.a; o=vec4(vec3(1.,.96,.82)*l,a); }
}`;
// 땅 전용 셰이더: 지형 그림 위에 물결·계절 색·쌓인 눈·젖은 땅을 한 번에. 지형 그림의 투명도(a) = 강 자리 표시 (1 땅 · 0 강 가운데)
// gm: 땅 상태 그림 (r 쌓인 눈 · g 젖음 · b 계절이 뚜렷한 정도 · a 남반구)
const GS = `#version 300 es
precision highp float; in vec2 uv; in vec4 col; flat in float md; in vec2 q; uniform sampler2D img, nz, gm; uniform float t, live, gon; uniform vec4 gk, sn, ss; out vec4 o;
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(nz,(i+f+.5)/128.,0.).r; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
void main(){
  vec4 s=texture(img,uv); vec3 c=s.rgb; float px=max(fwidth(q.x),1e-4), riv=1.-s.a;
  float sea=smoothstep(.1,.2,c.b-c.r)*smoothstep(-.02,.05,c.b-c.g), w=max(sea,smoothstep(.55,.85,riv));
  vec4 m=gon>.5?texture(gm,q*gk.xy+gk.zw):vec4(0.);
  float ice=0.;
  if(m.r>.3&&w>.01) ice=smoothstep(.42,.72,m.r)*max(smoothstep(.55,.85,riv),smoothstep(.46,.62,lum(c))*.72)*w;
  if(w>.01&&live>.5&&ice<.95){ // 물결 (멀리서 볼수록 큼직하게)
    vec2 p=q*min(1.,.22/px); float a1=n(p*.5+vec2(t*.4,t*.17)), a2=n(p*.5-vec2(t*.27,-t*.33)+9.); vec3 s2=texture(img,uv+vec2(a1-.5,a2-.5)*w*.0012).rgb; vec3 k=mix(c,s2,w*step(.1,s2.b-s2.r));
    float ca=pow(max(1.-abs(a1-a2)*2.2,0.),7.), sw=n(p*.11+vec2(t*.07,t*.02));
    k*=mix(1.,.84+.3*sw,w); k+=w*ca*vec3(.05,.075,.085)*smoothstep(.3,.7,sw); k+=w*pow(ca,3.)*smoothstep(.55,.8,sw)*.1; c=mix(k,c,ice);
  }
  float land=1.-w;
  // ── 계절: 풀과 넓은잎나무만 물듦 (모래·바위·바늘잎나무는 그대로) ──
  if(m.b>.02&&land>.02){
    vec4 k=m.a>.5?ss:sn; float mx=max(c.r,max(c.g,c.b)), sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.01), L=lum(c), g=c.g-c.r;
    float veg=smoothstep(-.075,.03,g)*smoothstep(.05,.2,sat)*land*m.b, leaf=smoothstep(.045,.115,g+max(0.,.5-L)*.12), broad=smoothstep(.02,-.07,c.b-c.r);
    if(veg>.01){
      float r=n(q*1.15+3.), r2=n(q*.31+17.);
      vec3 sp=mix(c*vec3(.92,1.04,.8),L*vec3(1.72,1.22,1.36),leaf*broad*smoothstep(.70,.80,r)*.85);
      vec3 au=mix(c*vec3(1.05,.955,.79),L*mix(mix(vec3(1.92,.74,.40),vec3(1.86,1.08,.36),smoothstep(.34,.48,r)),vec3(1.70,1.38,.46),smoothstep(.54,.68,r)),leaf*mix(.12,.88,broad)*(.72+.5*(r2-.5)));
      vec3 wi=mix(L*vec3(1.12,1.0,.79),L*vec3(1.10,.98,.84)*.96,leaf*broad); wi=mix(c*vec3(.98,.97,1.02),wi,mix(.8,.62+.2*broad,leaf));
      c=mix(c,sp*k.x+c*k.y+au*k.z+wi*k.w,veg);
    }
  }
  // ── 비: 젖은 땅은 짙고 차가운 색, 우묵한 곳엔 물웅덩이. 강은 둑까지 불어나고 흙탕이 섞임 ──
  if(m.g>.02){
    float wt=m.g, L=lum(c); c*=mix(vec3(1.),vec3(.70,.755,.80),wt*land);
    float pu=smoothstep(.60,.70,n(q*.62+41.)*.72+n(q*1.9+7.)*.28)*smoothstep(.45,.9,wt)*smoothstep(.52,.72,L)*land*smoothstep(1.4,.5,px*4.);
    if(pu>.01){ float gl=live>.5?n(q*2.2+vec2(t*.9,t*.5)):.5; c=mix(c,vec3(.50,.58,.66)+pow(gl,4.)*.34,pu*.72); }
    float sw=smoothstep(.2,.42,riv)*wt, ed=smoothstep(.03,.2,riv)*(1.-smoothstep(.24,.44,riv))*wt; c*=1.-ed*.42; c=mix(c,mix(vec3(.36,.60,.74),vec3(.56,.56,.42),smoothstep(.85,.35,riv)*.5+.12)*(.88+.3*(live>.5?n(q*1.6+vec2(t*.7,t*.35)):.5)),sw*.88);
  }
  // ── 눈: 볕 받는 쪽부터 덮이고(산마루·나무 꼭대기), 깊어질수록 그늘까지. 강과 얕은 물은 얼음 ──
  if(m.r>.01){
    float d=m.r, L=lum(c), a=n(q*.55+23.)*.5+n(q*1.7+5.)*.32+n(q*5.1)*.18*smoothstep(.5,.1,px);
    float th=mix(1.02,.12,pow(d,.75)), cv=smoothstep(th-.13,th+.13,L+(a-.5)*.62)*land;
    vec3 wh=mix(vec3(.66,.73,.85),vec3(.965,.98,1.),smoothstep(.18,.86,L+(a-.5)*.12)); c=mix(mix(c,c*vec3(.86,.93,1.08)+.03,d*.6*land),wh,cv*mix(.86,.96,d));
    if(ice>.01){ float cr=1.-smoothstep(.0,.045,abs(n(q*.9+61.)-.5))*1.; vec3 ic=mix(vec3(.70,.82,.90),vec3(.90,.95,.98),smoothstep(.35,.7,a)); c=mix(c,ic-cr*.09*smoothstep(.6,.2,px),ice*.93); }
  }
  o=vec4(c,1.)*col.a;
}`;
const F = 11, CAP = 72000, B = 2048;
const COL = new Map(), col = (s) => { let c = COL.get(s); if (!c) { c = color(s) || [0, 0, 0, 1]; if (COL.size > 900) COL.clear(); COL.set(s, c); } return c; };
const FONTS = new Map(), fontOf = (s) => { let f = FONTS.get(s); if (!f) { const m = s.match(/^(?:(bold|\d+)\s+)?([\d.]+)px\s+(.+)$/) || [0, '', '12', 'sans-serif']; f = { w: m[1] || '400', px: +m[2], fam: m[3] }; f.k = f.w + f.fam; if (FONTS.size > 600) FONTS.clear(); FONTS.set(s, f); } return f; };
const scr = document.createElement('canvas'); scr.width = scr.height = 512; const sx = scr.getContext('2d', { willReadFrequently: true });
const ADV = new Map(), adv = (f, g) => { let m = ADV.get(f.k); if (!m) ADV.set(f.k, (m = new Map())); let w = m.get(g); if (w === undefined) { if (iconOf(g)) w = ICON_W; else { sx.font = `${f.w} 100px ${f.fam}`; w = sx.measureText(g).width / 100; } m.set(g, w); } return w; };
export const textWidth = (font, t) => { const f = fontOf(font); let w = 0; for (const g of graphemes(t)) w += adv(f, g); return w * f.px; };

export class MapGL {
  constructor(cv) {
    this.cv = cv; this.buf = new Float32Array(F * CAP); this.n = 0; this.m = [1, 0, 0, 1, 0, 0]; this.st = []; this.layers = new Map(); this.atl = new Map(); this.srcId = new WeakMap(); this.ids = 0; this.gen = 0;
    this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.globalAlpha = 1; this.font = '12px sans-serif'; this.textAlign = 'left'; this.textBaseline = 'alphabetic'; this.lineCap = 'butt'; this.dash = []; this.path = []; this.ws = 1; this.init();
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.layers.clear(); this.init(); this.onRestore?.(); });
  }
  init() {
    const gl = (this.gl = this.gl || this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: gfx().q < 2, powerPreference: gfx().q ? 'default' : 'high-performance' })); if (!gl) throw new Error('WebGL2를 쓸 수 없습니다');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const vs = sh(gl.VERTEX_SHADER, VS), mk = (f) => { const p = gl.createProgram(), u = {}; gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); gl.useProgram(p); for (const k of ['res', 't', 'live', 'atlas', 'img', 'nz', 'gm', 'gon', 'gk', 'sn', 'ss']) u[k] = gl.getUniformLocation(p, k); gl.uniform1i(u.atlas, 0); gl.uniform1i(u.img, 1); gl.uniform1i(u.nz, 2); gl.uniform1i(u.gm, 3); return { p, u }; };
    this.prog = [mk(FS), null, null]; this.mk = (i) => mk(i === 2 ? GS : FX); this.gt = null; this.pi = 0; gl.useProgram(this.prog[0].p); this.base = 0; this.fb = null; this.held = null; this.W = this.cv.width; this.H = this.cv.height;
    { this.tex(2); const a = new Uint8Array(128 * 128); let r = 7; for (let i = 0; i < a.length; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; a[i] = (r >> 12) & 255; } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); }
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    [[4, 0], [4, 16], [3, 32]].forEach(([k, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, F * 4, o); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.max = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    this.at = this.tex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, B, B, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.clearAtlas(); this.cur = null;
  }
  tex(unit, mip) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  clearAtlas() { this.atl.clear(); this.ax = this.ay = this.ah = 0; this.gen++; }
  begin(t) { const gl = this.gl; this.W = this.cv.width; this.H = this.cv.height; gl.viewport(0, 0, this.cv.width, this.cv.height); this.t = t; this.fr = (this.fr || 0) + 1; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.n = 0; this.calls = 0; this.verts = 0; this.pi = -1; this.pick(0); }
  pick(i) { if (this.pi === i) return; this.flush(); const gl = this.gl, P = (this.prog[i] = this.prog[i] || this.mk(i)); gl.useProgram(P.p); this.pi = i; if (P.fr !== this.fr) { P.fr = this.fr; gl.uniform2f(P.u.res, this.W, this.H); gl.uniform1f(P.u.t, this.t); if (i === 2) this.landU(P.u); } }
  flush() { // 버퍼를 이어 쓰고 다 차면 새로 받음 (그래픽 칩이 앞 그림을 다 쓸 때까지 기다리지 않게)
    if (!this.n) return; const gl = this.gl; if (this.base + this.n > CAP) { gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW); this.base = 0; }
    gl.bufferSubData(gl.ARRAY_BUFFER, this.base * F * 4, this.buf.subarray(0, this.n * F)); gl.drawArrays(gl.TRIANGLES, this.base, this.n); this.base += this.n; this.verts += this.n; this.calls++; this.n = 0; this.broke = true;
  }
  // 땅 상태(쌓인 눈·젖음·계절)와 물결. m = { d 점 넷씩(RGBA), w, h, ver, k: [지도 좌표 → 그림 자리 곱·더하기], sn·ss 계절 비중(봄·여름·가을·겨울) }
  land(m, waves) { this.gmap = m; this.waves = waves; if (!m) return; const gl = this.gl; if (this.gt && this.gtv === m.ver) return; gl.activeTexture(gl.TEXTURE3); if (!this.gt) { this.gt = this.tex(3); this.gtw = 0; if (m.wrap) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); } else gl.bindTexture(gl.TEXTURE_2D, this.gt);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (this.gtw === m.w) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.w, m.h, gl.RGBA, gl.UNSIGNED_BYTE, m.d); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.d); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.gtw = m.w; this.gtv = m.ver; }
  landU(u) { const gl = this.gl, m = this.gmap, s = this.ws; gl.uniform1f(u.live, this.waves ? 1 : 0); gl.uniform1f(u.gon, m ? 1 : 0); if (m) { gl.uniform4f(u.gk, m.k[0] / s, m.k[1] / s, m.k[2], m.k[3]); gl.uniform4f(u.sn, ...m.sn); gl.uniform4f(u.ss, ...m.ss); } }
  room(k, fx = 0) { this.pick(fx); if (this.n + k > CAP) this.flush(); }
  // ── 큰 그림(지형·영토·안개): 그림 하나 = 텍스처 하나 ──
  layer(img, X, Y, W, H, mode = 2, al = 1, sx0 = 0, sy0 = 0, sw = 0, sh = 0) {
    const L = this.up(img); if (!L) return; this.flush(); const gl = this.gl; gl.activeTexture(gl.TEXTURE1); if (this.cur !== L) { gl.bindTexture(gl.TEXTURE_2D, L.t); this.cur = L; }
    sw = sw || L.w; sh = sh || L.h; this.quad(X, Y, W, H, sx0 / L.w, sy0 / L.h, (sx0 + sw) / L.w, (sy0 + sh) / L.h, [255, 255, 255, 1], al, mode, X * this.ws, Y * this.ws, (X + W) * this.ws, (Y + H) * this.ws); this.flush();
  }
  // 같은 그림의 여러 조각을 한꺼번에 (날씨: 비가 오는 띠만). 조각 = [화면 x, y, 폭, 높이, 그림 x, y, 폭, 높이]
  strips(img, rs, mode, al) {
    const L = rs.length && this.up(img); if (!L) return; this.flush(); const gl = this.gl, s = this.ws; gl.activeTexture(gl.TEXTURE1); if (this.cur !== L) { gl.bindTexture(gl.TEXTURE_2D, L.t); this.cur = L; }
    for (const [X, Y, W, H, u, v, w, h] of rs) this.quad(X, Y, W, H, u / L.w, v / L.h, (u + w) / L.w, (v + h) / L.h, [255, 255, 255, 1], al, mode, X * s, Y * s, (X + W) * s, (Y + H) * s); this.flush();
  }
  up(img) {
    let L = this.layers.get(img); const v = img._ver || 0; if (L && L.v === v) return L; if (img._gl) return null; if (!img.width) return L || null;
    const gl = this.gl; if (!L) { L = { t: this.tex(1, true), w: img.width, h: img.height }; this.layers.set(img, L); } else { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.t); }
    this.cur = L; L.v = v; const R = img._rects; img._rects = null;
    if (R && L.up && L.w === img.width) { const x = img.getContext('2d'); for (const [a, b, w, h] of R) { const X = Math.max(0, Math.floor(a)), Y = Math.max(0, Math.floor(b)), W = Math.min(img.width - X, Math.ceil(w) + 1), H = Math.min(img.height - Y, Math.ceil(h) + 1); if (W > 0 && H > 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, X, Y, gl.RGBA, gl.UNSIGNED_BYTE, x.getImageData(X, Y, W, H)); } }
    else { let s = img; if (Math.max(img.width, img.height) > this.max) { const k = this.max / Math.max(img.width, img.height); s = document.createElement('canvas'); s.width = Math.floor(img.width * k); s.height = Math.floor(img.height * k); s.getContext('2d').drawImage(img, 0, 0, s.width, s.height); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); L.w = img.width; L.h = img.height; L.px = s.width * s.height; }
    gl.generateMipmap(gl.TEXTURE_2D); L.up = true; if (img._once) { img.width = 0; img.height = 0; } return L;
  }
  // ── 텍스처에 직접 그리기 ──
  sheet(w, h) { const gl = this.gl, k = { width: w, height: h, _gl: true }, L = { t: this.tex(1, true), w, h, v: 0, up: true, px: w * h }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.cur = L; this.layers.set(k, L); return k; }
  forget(img) { const L = this.layers.get(img); if (L) { this.gl.deleteTexture(L.t); this.layers.delete(img); if (this.cur === L) this.cur = null; } }
  // S×S짜리 도화지(점마다 네 번 재어 가장자리를 매끈하게)에 나눠 그려 텍스처로 옮김. X, Y는 텍스처 왼쪽 위의 지도 좌표
  bake(key, k, X, Y, fn, rects) {
    const L = this.layers.get(key); if (!L || this.lost) return; const all = rects ? rects.map((r) => { const x = Math.max(0, Math.floor((r.x0 - X) * k)), y = Math.max(0, Math.floor((r.y0 - Y) * k)); return [x, y, Math.min(L.w, Math.ceil((r.x1 - X) * k)) - x, Math.min(L.h, Math.ceil((r.y1 - Y) * k)) - y]; }) : [[0, 0, L.w, L.h]];
    this.into(L, all, (px, py, w, h, S) => { this.m = [k, 0, 0, -k, -X * k - px, S + Y * k + py]; fn({ x: X + px / k, y: Y + py / k, w: w / k, h: h / k }); });
    this.gl.generateMipmap(this.gl.TEXTURE_2D);
  }
  into(L, rects, fn) {
    this.flush(); const gl = this.gl, S = 640, F = (this.fb = this.fb || this.canvasFb(S)), back = [this.W, this.H]; this.save(); this.fr++; this.pi = -1; this.W = this.H = S; this.bk = true; gl.viewport(0, 0, S, S); gl.enable(gl.SCISSOR_TEST);
    for (const [x0, y0, W, H] of rects) for (let py = y0; py < y0 + H; py += S) for (let px = x0; px < x0 + W; px += S) {
      const w = Math.min(S, x0 + W - px), h = Math.min(S, y0 + H - py); gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); fn(px, py, w, h, S); this.flush();
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.one); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.one);
      gl.activeTexture(L.t === this.at ? gl.TEXTURE0 : gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.t); if (L.t !== this.at) this.cur = L; gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, px, py, 0, 0, w, h);
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.bk = false; [this.W, this.H] = back; gl.viewport(0, 0, this.W, this.H); this.fr++; this.pi = -1; this.restore();
  }
  canvasFb(S) { const gl = this.gl, mk = (n) => { const f = gl.createFramebuffer(), r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, S, S); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, S, S); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); return f; }; return { ms: mk(Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0)), one: mk(0) }; }
  // 여러 번 겹쳐 그려도 더 짙어지지 않게 (그림자)
  union(fn) { this.flush(); const gl = this.gl; gl.blendEquation(gl.MAX); fn(); this.flush(); gl.blendEquation(gl.FUNC_ADD); }
  // 이미 그린 것 밑으로 (그림자를 먼저 그리고 그 아래에 땅을 깔 때)
  below(fn) { this.flush(); const gl = this.gl; gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); fn(); this.flush(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  erase(fn) { this.flush(); const gl = this.gl; gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); fn(); this.flush(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  // 투명도 칸만 바꿔 칠함 (색은 그대로): 지형 그림에 강 자리를 표시
  mark(fn) { this.flush(); const gl = this.gl, bk = this.bk; this.bk = false; gl.colorMask(false, false, false, true); gl.blendFunc(gl.ONE, gl.ZERO); fn(); this.flush(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, true); this.bk = bk; }
  // ── 다 그린 장면을 잡아 두기: 비·눈은 그 위에 날씨만 새로 얹어 매끄럽게 움직임 ──
  hold() { this.flush(); const gl = this.gl, w = this.cv.width, h = this.cv.height; let H = this.held; if (!H || H.w !== w || H.h !== h) { if (H) gl.deleteTexture(H.t); H = this.held = { t: this.tex(1), w, h }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } else { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, H.t); } this.cur = H; gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h); }
  show(t) { const H = this.held, gl = this.gl; if (!H || H.w !== this.cv.width || H.h !== this.cv.height) return false; this.begin(t); this.m = [1, 0, 0, 1, 0, 0]; gl.activeTexture(gl.TEXTURE1); if (this.cur !== H) { gl.bindTexture(gl.TEXTURE_2D, H.t); this.cur = H; } this.quad(0, 0, H.w, H.h, 0, 1, 1, 0, [255, 255, 255, 1], 1, 2); this.flush(); return true; }
  drop(img) { const L = img && this.layers.get(img); if (L) { this.gl.deleteTexture(L.t); this.layers.delete(img); if (this.cur === L) this.cur = null; } if (img) { img.width = 0; img.height = 0; } }
  end() { for (const k of [...this.layers.keys()]) this.drop(k); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  texMB() { let t = B * B; for (const L of this.layers.values()) t += (L.px || 0) * 1.33; return Math.round((t * 4) / 1e6); }
  // ── 꼭짓점 ──
  v(x, y, u, w, c, al, mode, a, b) { const f = this.buf, m = this.m; let i = this.n++ * F; f[i++] = m[0] * x + m[4]; f[i++] = m[3] * y + m[5]; f[i++] = u; f[i++] = w; f[i++] = c[0] / 255; f[i++] = c[1] / 255; f[i++] = c[2] / 255; f[i++] = c[3] * al; f[i++] = mode; f[i++] = a; f[i] = b; }
  quad(x, y, w, h, u0, v0, u1, v1, c, al, mode, a0 = 0, b0 = 0, a1 = a0, b1 = b0) { this.room(6, mode === 3 ? 2 : mode > 2 ? 1 : 0); const X = x + w, Y = y + h; this.v(x, y, u0, v0, c, al, mode, a0, b0); this.v(X, y, u1, v0, c, al, mode, a1, b0); this.v(x, Y, u0, v1, c, al, mode, a0, b1); this.v(X, y, u1, v0, c, al, mode, a1, b0); this.v(X, Y, u1, v1, c, al, mode, a1, b1); this.v(x, Y, u0, v1, c, al, mode, a0, b1); }
  // 셰이더 효과 네모 (mode 5 불 · 6 연기 · 7 빛 · 8 눈 · 9 비 · 10 바람 · 11 구름)
  fxq(mode, x, y, w, h, c = '#fff', al = 1, seed = 0) { const s = mode >= 8, z = mode === 11 ? this.ws : 1; this.quad(x, y, w, h, 0, 0, 1, 1, col(c), al, mode, s ? x * z : seed, s ? y * z : 0, s ? (x + w) * z : seed, s ? (y + h) * z : 0); }
  gradRect(x, y, w, h, c, a0, a1, hor) { const k = col(c), A = [k[0], k[1], k[2], a0], Z = [k[0], k[1], k[2], a1], X = x + w, Y = y + h, tr = hor ? Z : A, bl = hor ? A : Z; this.room(6); this.v(x, y, 0, 0, A, 1, 0, 0, 0); this.v(X, y, 0, 0, tr, 1, 0, 0, 0); this.v(x, Y, 0, 0, bl, 1, 0, 0, 0); this.v(X, y, 0, 0, tr, 1, 0, 0, 0); this.v(X, Y, 0, 0, Z, 1, 0, 0, 0); this.v(x, Y, 0, 0, bl, 1, 0, 0, 0); }
  // ── 2D 캔버스와 같은 명령 ──
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
  save() { this.st.push([this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.font, this.textAlign, this.lineCap, this.dash]); }
  restore() { const s = this.st.pop(); if (s) [this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.font, this.textAlign, this.lineCap, this.dash] = s; }
  setLineDash(d) { this.dash = d; }
  beginPath() { this.path = []; }
  moveTo(x, y) { this.path.push({ p: [x, y], z: false }); }
  lineTo(x, y) { const s = this.path.at(-1); if (s) s.p.push(x, y); else this.moveTo(x, y); }
  closePath() { const s = this.path.at(-1); if (s) s.z = true; }
  quadraticCurveTo(cx, cy, x, y) { const p = this.path.at(-1).p, x0 = p.at(-2), y0 = p.at(-1); for (let i = 1; i <= 12; i++) { const t = i / 12, k = 1 - t; p.push(k * k * x0 + 2 * k * t * cx + t * t * x, k * k * y0 + 2 * k * t * cy + t * t * y); } }
  ellipse(cx, cy, rx, ry, rot, a, b) { if (b < a) b += Math.PI * 2; const full = b - a >= Math.PI * 2 - 1e-3, e = full ? a + Math.PI * 2 : b, n = Math.max(this.bk ? 6 : 10, Math.min(56, Math.ceil(Math.sqrt(Math.max(rx, ry) * this.m[0]) * 4 * ((e - a) / (Math.PI * 2))))), p = []; for (let i = 0; i < n + (full ? 0 : 1); i++) { const t = a + ((e - a) * i) / n; p.push(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry); } const s = this.path.at(-1); if (s && !full && s.p.length && !s.z) s.p.push(...p); else this.path.push({ p, z: full }); }
  arc(x, y, r, a, b) { this.ellipse(x, y, r, r, 0, a, b); }
  bezierCurveTo(ax, ay, bx, by, x, y) { const p = this.path.at(-1).p, x0 = p.at(-2), y0 = p.at(-1); for (let i = 1; i <= 10; i++) { const t = i / 10, k = 1 - t, a = k * k * k, b = 3 * k * k * t, c = 3 * k * t * t, d = t * t * t; p.push(a * x0 + b * ax + c * bx + d * x, a * y0 + b * ay + c * by + d * y); } }
  createLinearGradient(x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, st = []; return { addColorStop: (o, c) => st.push([o, col(c)]), grad: (x, y) => { const t = ((x - x0) * dx + (y - y0) * dy) / L; if (t <= st[0][0]) return st[0][1]; for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const [a, A] = st[i - 1], [b, B] = st[i], f = (t - a) / (b - a || 1); return A.map((v, k) => v + (B[k] - v) * f); } return st.at(-1)[1]; } }; }
  rgba(c) { return col(c); }
  glow(x, y, r, c) { const n = Math.max(8, Math.min(20, Math.ceil(r * this.m[0]))), z = [c[0], c[1], c[2], 0]; this.room(n * 3); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; this.v(x, y, 0, 0, c, 1, 0, 0, 0); this.v(x + Math.cos(a) * r, y + Math.sin(a) * r, 0, 0, z, 1, 0, 0, 0); this.v(x + Math.cos(b) * r, y + Math.sin(b) * r, 0, 0, z, 1, 0, 0, 0); } }
  // 오목하거나 스스로 엇갈린 도형 (기와지붕·깃발): 반 점 높이로 썰어 칠함
  scan(p, at, al) { const s = this.m[0], st = 0.5 / s, k = p.length / 2; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); } for (let y = y0; y < y1; y += st) { const b = Math.min(y1, y + st), my = (y + b) / 2, X = []; for (let i = 0; i < k; i++) { const j = (i + 1) % k, ay = p[i * 2 + 1], by = p[j * 2 + 1]; if (ay > my === by > my) continue; const e = (v) => p[i * 2] + ((p[j * 2] - p[i * 2]) * (v - ay)) / (by - ay); X.push([e(my), ay < by ? 1 : -1]); } X.sort((a, c) => a[0] - c[0]); let w = 0; for (let i = 0; i < X.length - 1; i++) { w += X[i][1]; if (!w) continue; const c = at(X[i][0], my), d = at(X[i + 1][0], my); this.room(6); this.v(X[i][0], y, 0, 0, c, al, 0, 0, 0); this.v(X[i + 1][0], y, 0, 0, d, al, 0, 0, 0); this.v(X[i][0], b, 0, 0, c, al, 0, 0, 0); this.v(X[i + 1][0], y, 0, 0, d, al, 0, 0, 0); this.v(X[i + 1][0], b, 0, 0, d, al, 0, 0, 0); this.v(X[i][0], b, 0, 0, c, al, 0, 0, 0); } } }
  roundRect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); const p = []; for (const [cx, cy, a] of [[x + w - r, y + r, -1], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2]]) for (let i = 0; i < 5; i++) { const t = ((a + i / 4) * Math.PI) / 2; p.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r); } this.path.push({ p, z: true }); }
  fill() { const al = this.globalAlpha, fs = this.fillStyle; if (this.exact) { const c = fs.grad ? null : col(fs); for (const { p } of this.path) this.scan(p, fs.grad || (() => c), al); return; } if (fs.grad) { for (const { p } of this.path) { const k = p.length / 2, cs = []; for (let i = 0; i < k; i++) cs.push(fs.grad(p[i * 2], p[i * 2 + 1])); this.room(k * 3); for (let i = 1; i < k - 1; i++) for (const j of [0, i, i + 1]) this.v(p[j * 2], p[j * 2 + 1], 0, 0, cs[j], al, 0, 0, 0); } return; } const c = col(fs); for (const { p } of this.path) { const k = p.length / 2; this.room(k * 3); for (let i = 1; i < k - 1; i++) { this.v(p[0], p[1], 0, 0, c, al, 0, 0, 0); this.v(p[i * 2], p[i * 2 + 1], 0, 0, c, al, 0, 0, 0); this.v(p[i * 2 + 2], p[i * 2 + 3], 0, 0, c, al, 0, 0, 0); } } }
  fillRect(x, y, w, h) { if (this.fillStyle.grad) { const s = this.path; this.path = [{ p: [x, y, x + w, y, x + w, y + h, x, y + h], z: true }]; this.fill(); this.path = s; return; } this.quad(x, y, w, h, 0, 0, 0, 0, col(this.fillStyle), this.globalAlpha, 0); }
  strokeRect(x, y, w, h) { const s = this.path; this.path = [{ p: [x, y, x + w, y, x + w, y + h, x, y + h], z: true }]; this.stroke(); this.path = s; }
  stroke() {
    const D = this.dash; for (const { p, z, w } of this.path) {
      if (p.length < 4) continue; if (!D.length) { this.line(p, z, w); continue; }
      const q = z ? [...p, p[0], p[1]] : p; let on = true, k = 0, left = D[0], cur = [q[0], q[1]], guard = 0;
      for (let i = 2; i < q.length; i += 2) { let x = q[i - 2], y = q[i - 1]; const X = q[i], Y = q[i + 1]; let len = Math.hypot(X - x, Y - y); const ux = (X - x) / (len || 1), uy = (Y - y) / (len || 1); while (len > left && guard++ < 1500) { x += ux * left; y += uy * left; len -= left; if (on) { cur.push(x, y); this.line(cur, false); } on = !on; cur = [x, y]; k = (k + 1) % D.length; left = D[k]; } left -= len; if (on) cur.push(X, Y); }
      if (on && cur.length > 2) this.line(cur, false);
    }
  }
  line(p, z, W) { // 이어진 선 → 띠 (꺾이는 곳은 뾰족하게, 너무 날카로우면 자름. 텍스처에 그릴 땐 한 점보다 가는 선을 한 점 굵기로 옅게)
    const k = p.length / 2, c = col(this.strokeStyle), L = []; let h = this.lineWidth / 2, al = this.globalAlpha; if (this.bk) { const w = h * 2 * this.m[0]; if (w < 1) { h /= w; al *= w; } }
    const N = (i, j) => { const x = p[j * 2] - p[i * 2], y = p[j * 2 + 1] - p[i * 2 + 1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };
    const h0 = h; for (let i = 0; i < k; i++) { if (W) h = h0 * W[i]; const a = i > 0 || z ? N((i - 1 + k) % k, i) : null, b = i < k - 1 || z ? N(i, (i + 1) % k) : null; let nx, ny; if (a && b) { nx = a[0] + b[0]; ny = a[1] + b[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const s = Math.min(2, 1 / Math.max(0.3, nx * a[0] + ny * a[1])); nx *= s; ny *= s; } else [nx, ny] = a || b; let ex = 0, ey = 0; if (this.lineCap === 'round' && !(a && b)) { const d = a || b, s = a ? 0.8 : -0.8; ex = d[1] * h * s; ey = -d[0] * h * s; } L.push(p[i * 2] + nx * h + ex, p[i * 2 + 1] + ny * h + ey, p[i * 2] - nx * h + ex, p[i * 2 + 1] - ny * h + ey); }
    const e = z ? k : k - 1; this.room(e * 6); for (let i = 0; i < e; i++) { const a = i * 4, b = ((i + 1) % k) * 4; this.v(L[a], L[a + 1], 0, 0, c, al, 0, 0, 0); this.v(L[a + 2], L[a + 3], 0, 0, c, al, 0, 0, 0); this.v(L[b], L[b + 1], 0, 0, c, al, 0, 0, 0); this.v(L[a + 2], L[a + 3], 0, 0, c, al, 0, 0, 0); this.v(L[b + 2], L[b + 3], 0, 0, c, al, 0, 0, 0); this.v(L[b], L[b + 1], 0, 0, c, al, 0, 0, 0); }
  }
  // ── 작은 그림·글자: 한 그림판에 모아 담음 ──
  spot(key, w, h, paint) {
    let e = this.atl.get(key); if (e) return e; w = Math.min(500, Math.ceil(w)); h = Math.min(500, Math.ceil(h));
    if (this.ax + w + 2 > B) { this.ax = 0; this.ay += this.ah + 2; this.ah = 0; } if (this.ay + h + 2 > B) { this.flush(); this.clearAtlas(); }
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, w + 1, h + 1); paint(sx, w, h); const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, this.ax, this.ay, gl.RGBA, gl.UNSIGNED_BYTE, sx.getImageData(0, 0, w + 1, h + 1));
    e = { u0: this.ax / B, v0: this.ay / B, u1: (this.ax + w) / B, v1: (this.ay + h) / B, w, h }; this.ax += w + 2; this.ah = Math.max(this.ah, h); this.atl.set(key, e); return e;
  }
  // 붓질 함수를 그림판에 바로 그림 (성·관문): 화면에 나올 크기 그대로라 확대해도 또렷함. paint는 0~U 자리에 그림
  drawSprite(key, U, paint, x, y, w) {
    const q = Math.max(8, Math.min(480, Math.ceil(2 ** (Math.ceil(Math.log2(w * this.m[0]) * 4) / 4)))), id = `g${key}|${q}`; let e = this.atl.get(id);
    if (!e) { if (this.ax + q + 2 > B) { this.ax = 0; this.ay += this.ah + 2; this.ah = 0; } if (this.ay + q + 2 > B) { this.flush(); this.clearAtlas(); } const X = this.ax, Y = this.ay, k = q / U; this.into({ t: this.at }, [[X, Y, q, q]], (px, py, a, b, S) => { this.m = [k, 0, 0, -k, X - px, S - Y + py]; this.exact = true; this.globalAlpha = 1; this.dash = []; this.lineCap = 'butt'; paint(this, U); this.exact = false; }); e = { u0: X / B, v0: Y / B, u1: (X + q) / B, v1: (Y + q) / B }; this.ax += q + 2; this.ah = Math.max(this.ah, q); this.atl.set(id, e); }
    { const i = 0.75 / B, d = (0.75 / q) * w; this.quad(x + d, y + d, w - d * 2, w - d * 2, e.u0 + i, e.v0 + i, e.u1 - i, e.v1 - i, [255, 255, 255, 1], this.globalAlpha, 1); } // 가장자리 한 점은 빼고: 판에서 옆 그림이 새어 나와 실선이 보였음
  }
  // 붓질 함수를 q×q(640까지) 그림 한 장으로 꺼냄: 창 안에 놓을 그림용. 지도 화면은 건드리지 않음
  shot(U, paint, q) {
    const gl = this.gl, T = { t: this.tex(1), w: q, h: q }, k = q / U; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, q, q, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.into(T, [[0, 0, q, q]], (px, py, a, b, S) => { this.m = [k, 0, 0, -k, -px, S + py]; this.exact = true; this.globalAlpha = 1; this.dash = []; this.lineCap = 'butt'; paint(this, U); this.exact = false; });
    const d = new Uint8Array(q * q * 4); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb.one); gl.readPixels(0, 0, q, q, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(T.t); if (this.cur === T) this.cur = null;
    const cv = document.createElement('canvas'); cv.width = cv.height = q; const c = cv.getContext('2d'), im = c.createImageData(q, q), o = im.data;
    for (let i = 0; i < d.length; i += 4) { const A = d[i + 3]; if (!A) continue; const f = 255 / A; o[i] = d[i] * f; o[i + 1] = d[i + 1] * f; o[i + 2] = d[i + 2] * f; o[i + 3] = A; } c.putImageData(im, 0, 0); return cv;
  }
  drawImage(img, x, y, w, h) { // 성·얼굴: 화면에 나올 크기로 줄여 담아 또렷하게
    const px = w * this.m[0], q = Math.max(8, Math.min(img.width * 1.5, 480, Math.ceil(2 ** (Math.ceil(Math.log2(px) * 4) / 4)))); let id = this.srcId.get(img); if (!id) this.srcId.set(img, (id = ++this.ids));
    const e = this.spot(`i${id}|${Math.round(q)}`, q, (q * h) / w, (c, W, H) => { c.imageSmoothingQuality = 'high'; let s = img, sw = img.width, sh = img.height; if (sw > W * 2.2) { const t = document.createElement('canvas'); t.width = W * 2; t.height = H * 2; const tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high'; tc.drawImage(img, 0, 0, W * 2, H * 2); s = t; sw = W * 2; sh = H * 2; } c.drawImage(s, 0, 0, sw, sh, 0, 0, W, H); });
    { const i = 0.5 / B; this.quad(x, y, w, h, e.u0 + i, e.v0 + i, e.u1 - i, e.v1 - i, [255, 255, 255, 1], this.globalAlpha, 1); }
  }
  measureText(t) { return { width: textWidth(this.font, t) }; }
  fillText(t, x, y) { this.text(t, x, y, 0); }
  strokeText(t, x, y) { this.text(t, x, y, this.lineWidth); }
  text(t, x, y, lw) {
    const f = fontOf(this.font), G = graphemes(String(t)), k = this.m[0], dp = f.px * k; if (dp < 3) return; const S = dp < 40 ? Math.round(dp) : Math.min(150, Math.round(2 ** (Math.round(Math.log2(dp) * 6) / 6))), r = dp / S / k, c = col(lw ? this.strokeStyle : this.fillStyle);
    let w = 0; for (const g of G) w += adv(f, g) * f.px; if (this.textAlign === 'center') x -= w / 2; else if (this.textAlign === 'right') x -= w; if (this.textBaseline === 'middle') y += f.px * 0.35;
    if (this.snap) { x = (Math.round(x * k + this.m[4]) - this.m[4]) / k; y = (Math.round(y * k + this.m[5]) - this.m[5]) / k; }
    const LW = lw ? Math.max(1, Math.round((lw / f.px) * S)) : 0, pad = 2 + Math.ceil(LW / 2), up = Math.ceil(S * 1.02) + pad, H = Math.ceil(S * 1.34) + pad * 2;
    for (const g of G) {
      const a = adv(f, g), ic = iconOf(g), lit = ic && Math.max(c[0], c[1], c[2]) > 95; if (g !== ' ' && !(ic && lw)) {
        const put = (LW, cc) => { const e = this.spot(`${f.k}|${S}|${LW}|${g}`, Math.ceil(a * S) + pad * 2 + 2, H, (cx) => { if (ic) { const z = Math.round(S * ICON_W * 0.94); drawIcon(cx, ic, pad, Math.max(0, up - S * 0.36 - z / 2), z, LW); return; } cx.font = `${f.w} ${S}px ${f.fam}`; cx.textBaseline = 'alphabetic'; cx.textAlign = 'left'; if (LW) { cx.lineJoin = 'round'; cx.lineWidth = LW; cx.strokeStyle = '#fff'; cx.strokeText(g, pad, up); } else { cx.fillStyle = '#fff'; cx.fillText(g, pad, up); } });
          const i = 1 / B; this.quad(x - (pad - 1) * r, y - (up - 1) * r, (e.w - 2) * r, (e.h - 2) * r, e.u0 + i, e.v0 + i, e.u1 - i, e.v1 - i, cc, this.globalAlpha, 1); }; // 둘레 한 점(빈칸)은 빼고: 옆 그림이 새어 이름표 위에 가는 선이 보였음
        if (lit) put(3.5, [26, 17, 9, c[3] * 0.9]); // 땅 위에서도 또렷하게 어두운 테두리
        put(ic ? 0 : LW, ic ? iconTint(c) : c);
      }
      x += a * f.px;
    }
  }
  // ── 겹 다시 쓰기: 화면이 그대로면 앞서 만든 꼭짓점을 그대로 붙여 넣음 ──
  rec(fn) { this.pick(0); if (this.n > CAP * 0.4) this.flush(); const s = this.n, g = this.gen; this.broke = false; const out = fn(); return { out, gen: g, ok: !this.broke && g === this.gen, d: this.broke ? null : this.buf.slice(s * F, this.n * F) }; }
  play(r) { const k = r.d.length / F; this.room(k); this.buf.set(r.d, this.n * F); this.n += k; }
}
