// 타격 효과 붓(모드 17~): 베는 궤적·칼자국·집중선·충격 별·금·먼지·파편·일기토 들판. gpu.js의 두 번째 붓으로 쓰임
export const FX_FS = `#version 300 es
precision highp float;
in vec2 p; in vec2 sc; flat in vec4 vrect; flat in vec4 vuv; flat in vec4 vrad; flat in vec4 vprm; flat in vec4 vclip; flat in vec4 vcol; flat in vec4 vcol2; flat in vec4 vtrs;
uniform sampler2D sheet; uniform float dpr; uniform float time; uniform vec4 line; out vec4 o; // line: 화면을 가르는 선(방향 xy·거리·켬). 그 한쪽만 그림
float hash(vec2 v){ vec3 k=fract(vec3(v.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float nz(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
const float T=6.2831853;
void main(){
  float m=vprm.x,bw=vprm.y,tx=vprm.z,sf=vprm.w,al=vcol.a; vec2 h=vrect.zw*.5,q=p/h; float r=length(q),a=atan(q.y,q.x); vec2 fw=fwidth(p); float px=max(1e-4,(fw.x+fw.y)*.5); vec4 c=vec4(0.);
  float cv=line.w>.5?clamp(.5+(dot(sc,line.xy)-line.z)*dpr,0.,1.):1.; if(cv<=0.) discard; if(vclip.z<1e5){ cv*=step(vclip.x,sc.x)*step(sc.x,vclip.z)*step(vclip.y,sc.y)*step(sc.y,vclip.w); }
  if(m<17.5){ // 휘두른 궤적(초승달): uv 진행·벌어진 각·씨앗·두께, tex 밝은 바탕에서도 보이게 덮는 정도
    float sp=vuv.y,u=(a+sp)/(2.*sp),hd=vuv.x*1.35,tl=max(0.,vuv.x*2.1-1.05); if(u>0.&&u<1.&&r<1.){
      float w=max(.004,vuv.w*pow(sin(3.14159*pow(u,.8)),.8)),ed=1.-r,body=smoothstep(tl-.02,tl+.34,u)*smoothstep(hd+.01,hd-.05,u);
      float inb=smoothstep(w,w*.12,ed)*smoothstep(0.,.012,ed),str=.45+.75*nz(vec2(ed*52.,a*2.6+vuv.z)),co=smoothstep(w*.46,w*.04,ed)*smoothstep(0.,.008,ed);
      c=vec4(vcol.rgb*inb*str+vec3(1.,.985,.95)*co,(inb*mix(.30,1.,tx)*str+co*mix(.75,1.,tx))*vcol2.a)*body*al; }
  } else if(m<18.5){ // 곧은 칼자국: uv 머리·꼬리·씨앗·거칠기(px)
    float x=q.x*.5+.5,th=pow(max(0.,1.-abs(q.x)),.6),n=(nz(vec2(p.x*.045+vuv.z,1.))-.5)*vuv.w/h.y+(nz(vec2(p.x*.21+vuv.z,5.))-.5)*vuv.w*.5/h.y,d=abs(q.y+n)/max(th,.002);
    float vis=smoothstep(vuv.y-.02,vuv.y+.08,x)*smoothstep(vuv.x+.004,vuv.x-.03,x),co=smoothstep(sf+.10,sf-.03,d),g=pow(max(0.,1.-d),2.2); c=vec4(mix(vcol.rgb,vcol2.rgb,co)*(co+g*.55),co*vcol2.a)*vis*al;
  } else if(m<19.5){ // 집중선: uv 가운데 xy·안쪽 반지름·씨앗, tex 줄 수
    vec2 z=p-vuv.xy; float R=length(z),A=(atan(z.y,z.x)/T+.5)*tx,k=floor(A),f=abs(fract(A)-.5)*2.,h1=hash(vec2(k,vuv.w)),h2=hash(vec2(k,vuv.w+3.7)),R1=vuv.z*(.72+h1*1.2),w=(.10+.85*h2)*smoothstep(R1*.8,R1*3.2,R);
    float s=smoothstep(R1,R1*1.5,R)*smoothstep(w+.02,w*.55,f)*step(.30,h1*.6+h2*.5); c=vec4(vcol.rgb,vcol2.a)*s*al;
  } else if(m<20.5){ // 충격 별: uv 씨앗·가시 수·안쪽 크기
    float N=vuv.y,A=a/T*N,k=floor(A),f=1.-abs(fract(A)-.5)*2.,h1=hash(vec2(mod(k,N),vuv.x)),R=vuv.z+(1.-vuv.z)*(.22+.78*h1*h1)*pow(f,1.8),d=(R-r)*min(h.x,h.y),e=clamp(.5+d/px,0.,1.),co=smoothstep(.06,.46,(R-r)/R);
    c=vec4(mix(vcol.rgb,vec3(1.,1.,.96),co)*e,e*vcol2.a)*al; float g=pow(max(0.,1.-r),2.)*.55*(1.-e); c+=vec4(vcol.rgb*g,0.)*al;
  } else if(m<21.5){ // 땅·벽의 금: uv 씨앗·갈래 수·자람·굵기(px)
    float N=vuv.y,A=a/T*N+(nz(vec2(r*6.,vuv.x))-.5)*1.1,k=floor(A),f=fract(A)-.5,h1=hash(vec2(mod(k,N),vuv.x)),len=(.40+.60*h1)*vuv.z,j=(nz(vec2(r*13.,mod(k,N)*7.+vuv.x))-.5)*.75,d=abs(f+j)*r*T/N*min(h.x,h.y);
    float w=vuv.w*max(0.,1.-r/len),s=step(r,len)*clamp(.5+(w-d)/px,0.,1.),li=step(r,len)*clamp(.5+(w*1.9+.6-d)/px,0.,1.)*(1.-s); c=vec4(vcol.rgb*s,s)+vec4(vcol2.rgb,1.)*li*vcol2.a; c*=al;
  } else if(m<22.5){ // 흙먼지·연기 덩이: uv 씨앗·흩어짐(0~1). col 어두운 곳, col2 밝은 곳
    vec2 z=q*1.7+vuv.x*17.; float n=nz(z)*.55+nz(z*2.3)*.30+nz(z*5.3)*.15,s=smoothstep(.0,.42,(1.-r)*1.25-(1.-n)*.62-vuv.y*.55+.14); vec3 k=mix(vcol.rgb,vcol2.rgb,clamp(n*1.25-.28-q.y*.42-q.x*.16,0.,1.)); c=vec4(k*s,s)*al;
  } else if(m<23.5){ // 사람·무기: 따로 구운 그림. bw 물들임(색은 col), 1.5를 넘으면 그 색으로 채운 막대
    vec4 s=texture(sheet,mix(vuv.xy,vuv.zw,q*.5+.5))*step(max(abs(q.x),abs(q.y)),1.); if(bw>1.5) s=vec4(vcol.rgb,1.)*clamp(.5+(h.y-abs(p.y))/px,0.,1.); else s.rgb=mix(s.rgb,vcol.rgb*s.a,bw); if(vcol2.a>0.) s.rgb+=vcol2.rgb*vcol2.a*s.a; c=s*al;
  } else if(m<24.5){ // 퍼지는 먼지 고리: bw 두께, uv 씨앗
    float n=nz(vec2(a*5.+vuv.x,r*5.))*.6+nz(vec2(a*14.,r*11.+vuv.x))*.4,d=abs(r-(1.-bw))/bw,s=smoothstep(1.,.15,d+n*.75); s*=step(-3.0,a); c=vec4(mix(vcol.rgb,vcol2.rgb,n)*s,s)*al;
  } else if(m<25.5){ // 파편(깨진 돌·갑옷 조각): uv 모양 셋
    vec2 A=vec2(-.95,-.5+vuv.x*.8),B=vec2(.95,-.7+vuv.y*1.1),C=vec2(-.5+vuv.z*1.,.95); vec2 e0=B-A,e1=C-B,e2=A-C; float d0=(q.y-A.y)*e0.x-(q.x-A.x)*e0.y,d1=(q.y-B.y)*e1.x-(q.x-B.x)*e1.y,d2=(q.y-C.y)*e2.x-(q.x-C.x)*e2.y,d=min(d0/length(e0),min(d1/length(e1),d2/length(e2)))*min(h.x,h.y);
    float s=clamp(.5+d/px,0.,1.),lt=smoothstep(.0,.9,-q.y*.6-q.x*.4+.4); vec3 k=mix(vcol.rgb,vcol2.rgb,lt); k=mix(k*.35,k,smoothstep(.4,min(1.8,min(h.x,h.y)*.16),d)); c=vec4(k*s,s)*al;
  } else if(m<26.5){ // 날 끝 반짝임(네 갈래)
    float g=pow(max(0.,1.-abs(q.x)),2.6)*exp(-abs(q.y)*24.)+pow(max(0.,1.-abs(q.y)),2.6)*exp(-abs(q.x)*24.)+pow(max(0.,1.-r),5.)*.9; c=vec4(mix(vcol.rgb,vec3(1.),min(1.,g*.8))*g,0.)*al;
  } else if(m>30.5){ // 펄럭이는 천·꼬리·갈기: 구운 그림(+x로 흐름)을 물결치게. rad 물결 크기·물결 수·때·처짐, tex 네모를 키운 배율, sf 주름 그늘, bw 물들임
    float t=clamp(q.x*.5+.5,0.,1.),w=t*(.35+.65*t),th=vrad.y*t-vrad.z,y=q.y*tx-vrad.x*w*sin(th)-vrad.w*t*t; vec4 s=texture(sheet,mix(vuv.xy,vuv.zw,vec2(t,clamp(y*.5+.5,0.,1.))))*step(abs(y),1.)*step(abs(q.x),1.);
    s.rgb*=1.+sf*.34*w*cos(th+.5); s.rgb=min(mix(s.rgb,vcol.rgb*s.a,bw),vec3(s.a)); if(vcol2.a>0.) s.rgb+=vcol2.rgb*vcol2.a*s.a; c=s*al;
  } else if(m>29.5){ // 일기토 들판. uv 지평선(가운데서 px)·흐른 거리·하얗게(+)/검게(-)·빠르기, rad 지평선 빛 rgb·어둡게, col 하늘, col2 땅, bw 말이 달리는 줄까지(px), tex 산 높이(px), sf 씨앗+땅 종류(0 풀 .25 모래 .5 눈 .75 물가)
    float y=p.y-vuv.x,L=bw,sd=floor(sf),kd=fract(sf); vec3 b;
    if(y<0.){
      float u=min(-y/(L*3.6),1.); b=mix(vrad.rgb,vcol.rgb,pow(u,.62)); b=mix(b,vcol.rgb*.62,smoothstep(.55,1.6,-y/(L*3.6))); vec2 z=vec2((p.x+vuv.y*.03)*.0046+sd,y*.0165); float n=nz(z)*.55+nz(z*2.3)*.3+nz(z*5.1)*.15;
      { float cd=smoothstep(.50,.74,n),li=smoothstep(.02,-.10,nz(z+vec2(.05,.13))*.55+nz(z*2.3+vec2(.12,.3))*.3-n*.86); b=mix(b,mix(mix(vcol.rgb,vrad.rgb,.55)*.92,vrad.rgb*1.06+.06,clamp(li+.35,0.,1.)),cd*(.45+.4*u)); } b+=vec3(1.,.74,.40)*exp(-length(vec2((p.x-tx*.9)*.62,y+tx*.55))/(tx*1.05))*.52;
      float x1=(p.x+vuv.y*.07)*.0066+sd*3.,h1=tx*(.30+.75*nz(vec2(x1,2.))+.28*nz(vec2(x1*3.1,5.))+.09*nz(vec2(x1*9.,8.))),x2=(p.x+vuv.y*.13)*.010+sd*7.,h2=tx*(.10+.52*nz(vec2(x2,3.))+.16*nz(vec2(x2*3.7,6.))+.07*nz(vec2(x2*13.,9.)));
      vec3 M1=mix(vcol.rgb,vrad.rgb,.45)*.74,M2=mix(vcol2.rgb,vcol.rgb,.45)*.62; b=mix(b,mix(M1,vrad.rgb*.92,smoothstep(h1,0.,-y)*.55),clamp(.5+(h1+y)/px*.7,0.,1.)); b=mix(b,mix(M2,vrad.rgb*.80,smoothstep(h2,0.,-y)*.38),clamp(.5+(h2+y)/px*.7,0.,1.));
    } else {
      float s=.20+.80*y/L; vec2 g=vec2(p.x/s+vuv.y,34./s); float f=min(1.,s*1.6),n=nz(vec2(g.x*.016+sd,g.y*.9))*.5+nz(vec2(g.x*.05,g.y*2.6))*.3*f+nz(vec2(g.x*.20,g.y*7.))*.2*f;
      b=vcol2.rgb*(.58+.80*n); if(kd<.2) b=mix(b,b*vec3(1.22,1.08,.62),smoothstep(.45,.7,nz(vec2(g.x*.007,g.y*.5+3.)))*.7); { float w=nz(vec2(g.x*.013+5.,g.y*1.6))*.6+nz(vec2(g.x*.05,g.y*5.))*.4,pa=smoothstep(.62,.34,abs(y/L-1.06)*.9+(w-.5)*.75); vec3 di=mix(vcol2.rgb,vec3(.60,.46,.31),kd>.5&&kd<.7?.30:.66); b=mix(b,di*(.62+.74*n)*(.86+.3*w),pa*.86); } // 가운데는 말발굽에 다져진 흙길
      
      float st=smoothstep(.60,.90,nz(vec2(g.x*.0045+sd*2.,y*.42)))+.7*smoothstep(.66,.95,nz(vec2(g.x*.009,y*.95+7.))); b+=(b*.55+.07)*st*vuv.w*f; b-=b*.40*smoothstep(.62,.95,nz(vec2(g.x*.006+9.,y*.30)))*vuv.w*f;
      b=mix(b,vrad.rgb*.86,exp(-y/(L*.20))*.62); if(kd>.7) b=mix(b,mix(vec3(.20,.40,.52),vrad.rgb,.35)*(.85+.3*nz(vec2(g.x*.06,y*.9+time*2.))),smoothstep(L*.44,L*.38,y+3.*nz(vec2(p.x*.02,time)))); b*=1.-.42*smoothstep(L*1.2,h.y*1.5,y);
    }
    b*=1.-.34*smoothstep(.62,1.35,r); b*=1.-vrad.w; b=mix(b,vec3(vuv.z>0.?1.:0.),abs(vuv.z)); b+=(hash(gl_FragCoord.xy)-.5)/170.; c=vec4(b,1.)*al;
  } else if(m>28.5){ // 돌덩이: 모난 면마다 밝기가 다름. uv 씨앗·돌아간 각(빛은 늘 왼쪽 위에서)
    const float N=6.; float A=a/T*N,k=floor(A),k1=k+1.,h0=hash(vec2(mod(k,N),vuv.x)),h1=hash(vec2(mod(k1,N),vuv.x)); vec2 P0=(.60+.38*h0)*vec2(cos(k/N*T),sin(k/N*T)),P1=(.60+.38*h1)*vec2(cos(k1/N*T),sin(k1/N*T)),E=P1-P0,M=normalize(P0+P1);
    float d=((q.y-P0.y)*-E.x+(q.x-P0.x)*E.y)/length(E)*-min(h.x,h.y),s=clamp(.5+d/px,0.,1.),ca=cos(vuv.y),sa=sin(vuv.y); vec2 W=vec2(M.x*ca-M.y*sa,M.x*sa+M.y*ca); float lt=clamp(.52-.55*W.y-.26*W.x+(hash(vec2(mod(k,N),vuv.x+9.))-.5)*.34,0.,1.); lt=mix(lt,.86,smoothstep(.46,.30,r)*.8);
    vec3 b=mix(vcol.rgb,vcol2.rgb,lt); b*=.62+.38*smoothstep(0.,min(1.6,min(h.x,h.y)*.2),d); c=vec4(b*s,s)*al;
  } else if(m>27.5){ // 화살(+x로 날아감): uv 자국 길이·촉 굵기(px)·대 굵기(px). col 대, col2 촉과 깃
    float L=h.x*2.,x=p.x+h.x,y=abs(p.y),x0=L*vuv.x,hw=vuv.y,sw=vuv.z,hl=hw*3.1,al0=0.; vec3 b=vcol.rgb;
    float sh=clamp(.5+(sw-y)/px,0.,1.)*step(x0,x)*step(x,L-hl*.5),tp=(L-x)/hl,hd=clamp(.5+(hw*min(tp,1.)-y)/px,0.,1.)*step(0.,tp)*clamp(.5+(1.-tp+y/hw*.35)*hl/px,0.,1.);
    float fx=(x-x0-y*.9)/(hw*4.2),fl=clamp(.5+(hw*.95-y)/px,0.,1.)*step(0.,fx)*step(fx,1.); al0=max(sh,max(hd,fl)); b=mix(b,vcol2.rgb*.92,fl*step(sw*.6,y)); b=mix(b,vcol2.rgb,hd);
    float tr=x<x0?pow(x/max(x0,1.),1.6)*exp(-y*y/(sw*sw*2.2))*.55:0.; c=vec4(b*al0,al0)*al+vec4(vec3(1.,.97,.88)*tr,tr*.35)*al*vcol2.a;
  } else { // 붉은 도장: 네모 테와 긁힌 자국 (글자는 따로)
    vec2 k=abs(p)-h+7.; float d=min(max(k.x,k.y),0.)+length(max(k,0.))-7.+(nz(p*.35+vuv.x)-.5)*2.4,s=clamp(.5-d/px,0.,1.),li=clamp(1.8-abs(d+6.5)/max(px,1.1),0.,1.),w=smoothstep(.16,.42,nz(p*.13+vuv.x*3.)*.6+nz(p*.55+vuv.x)*.4); vec3 b=mix(vcol.rgb*(.86+.22*nz(p*.22)),vcol2.rgb,li*.92); s*=.80+.20*w; c=vec4(b*s,s)*al; }
  float gy=vtrs.z; if(gy>1.) c.rgb=min(c.rgb*gy,vec3(c.a)); else if(gy>0.) c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.59,.11))),gy);
  o=c*cv;
}`;
