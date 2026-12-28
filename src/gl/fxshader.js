// 타격 효과 붓(모드 17~): 베는 궤적·칼자국·집중선·충격 별·금·먼지·파편·일기토 들판. gpu.js의 두 번째 붓으로 쓰임
export const FX_FS = `#version 300 es
precision highp float;
in vec2 p; in vec2 sc; flat in vec4 vrect; flat in vec4 vuv; flat in vec4 vrad; flat in vec4 vprm; flat in vec4 vclip; flat in vec4 vcol; flat in vec4 vcol2; flat in vec4 vtrs;
uniform sampler2D sheet,back; uniform float dpr; uniform float time; uniform vec4 line; out vec4 o; // line: 화면을 가르는 선(방향 xy·거리·켬). 그 한쪽만 그림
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
  } else if(m>30.5){ // 작은 판에 그려 둔 바탕을 화면 가득 늘려 깖
    c=texture(back,vec2(q.x*.5+.5,.5-q.y*.5))*al;
  } else if(m>29.5){ // 일기토 들판: 낮게 걸린 해를 등진 산 능선과 먼지 낀 땅. uv 지평선(가운데서 px)·흐른 거리·번쩍(+)/핏빛(-)·빠르기, rad 지평선 빛 rgb·어둡게, col 하늘 꼭대기, col2 땅·해 세기, bw 지평선에서 말이 달리는 줄까지(px), tex 산 높이(px), sf 씨앗+땅 종류(0 풀 .25 모래 .5 눈 .75 물가)
    float y=p.y-vuv.x,L=bw,sd=floor(sf),kd=fract(sf),su=vcol2.a; vec3 G=vrad.rgb,S=vcol.rgb,b; vec2 sv=vec2(p.x,y+L*.66); float sr=length(sv),R=L*.44,ds=smoothstep(R+1.5*px,R-1.5*px,sr);
    if(y<0.){
      float u=clamp(-y/(L*4.4),0.,1.); vec3 mi=mix(G,S,.5)*vec3(1.,.88,.84); b=mix(G,mi,smoothstep(0.,.32,u)); b=mix(b,S,smoothstep(.14,.80,u)); b*=1.-.30*smoothstep(.6,1.,u);
      b+=G*su*(.50*exp(-sr/(L*.95))+.26*exp(-sr/(L*2.8))); b=mix(b,mix(vec3(1.,.90,.70),vec3(1.,.97,.88),smoothstep(L*.25,-L*.4,sv.y)),ds*su*mix(.62,1.,smoothstep(0.,-L*.7,y)));
      vec2 z=vec2((p.x+vuv.y*.03)*.0026+sd,y*.019); float n=nz(z)*.5+nz(z*vec2(2.3,2.6)+3.)*.3+nz(z*vec2(5.1,5.8)+7.)*.2,cd=smoothstep(.47,.74,n)*smoothstep(.03,.16,u)*smoothstep(1.15,.55,u),li=exp(-sr/(L*2.4))*su;
      b=mix(b,mix(S*.74,G*1.08,clamp(li*1.25+.10,0.,1.)),cd*.58); b+=G*li*.30*smoothstep(.10,.0,abs(n-.50))*smoothstep(.05,.2,u);
      float x1=(p.x+vuv.y*.05)*.0042+sd*3.,x2=(p.x+vuv.y*.10)*.0068+sd*7.,x3=(p.x+vuv.y*.18)*.013+sd*11.;
      float h1=tx*(.26+.95*pow(1.-abs(nz(vec2(x1,2.))*2.-1.),1.5)*nz(vec2(x1*.6,9.))+.16*nz(vec2(x1*4.3,5.))+.06*nz(vec2(x1*13.,8.))),h2=tx*(.10+.56*pow(1.-abs(nz(vec2(x2,3.))*2.-1.),1.3)+.12*nz(vec2(x2*4.1,6.))+.05*nz(vec2(x2*15.,9.))),h3=tx*(.05+.17*nz(vec2(x3,4.))+.07*nz(vec2(x3*4.7,7.))+.035*nz(vec2(x3*17.,3.)));
      vec3 hz=G*(.86+.16*su); b=mix(b,mix(mix(S,G,.50)*.80,hz,smoothstep(h1,0.,-y)*.66),clamp(.5+(h1+y)/px*.6,0.,1.)*.92); b=mix(b,mix(mix(S,G,.24)*.62,hz*.90,smoothstep(h2,0.,-y)*.58),clamp(.5+(h2+y)/px*.6,0.,1.)); b=mix(b,mix(S*.40+vcol2.rgb*.10,hz*.72,smoothstep(h3*1.1,0.,-y)*.55),clamp(.5+(h3+y)/px*.6,0.,1.));
      b+=G*su*.34*exp(-sr/(L*1.15));
    } else {
      float s=.15+.85*y/L; vec2 g=vec2(p.x/s+vuv.y,34./s); float f=min(1.,s*1.5),n=nz(vec2(g.x*.013+sd,g.y*.8))*.46+nz(vec2(g.x*.047,g.y*2.5))*.32*f+nz(vec2(g.x*.19,g.y*6.6))*.22*f;
      float sn=step(.5,kd)*step(kd,.7),dr=0.; if(kd>.2&&kd<.7){ float d1=nz(vec2(g.x*.0052+sd,g.y*.24))*.72+nz(vec2(g.x*.019+4.,g.y*.80))*.28,e=d1-.5; dr=smoothstep(.0,.03,e)*exp(-max(e,0.)*20.)-smoothstep(.0,-.03,e)*exp(min(e,0.)*13.); n=mix(n,.5+(n-.5)*.34+dr*.20,mix(.6,1.,sn)); } // 눈밭·모래밭: 바람에 쌓인 두둑의 볕과 그늘
      b=vcol2.rgb*(.36+.24*sn+.86*n); if(sn>.5) b=mix(b,mix(S,vcol2.rgb,.6)*.92,max(-dr,0.)*.50);
      float w=nz(vec2(g.x*.012+5.,g.y*1.5))*.6+nz(vec2(g.x*.05,g.y*5.))*.4,pa=smoothstep(.66,.34,abs(y/L-1.05)*.9+(w-.5)*.8); if(sn>.5) b=mix(b,vec3(.40,.35,.31),pa*.62*smoothstep(.50,.74,nz(vec2(g.x*.034,g.y*1.0))*.62+nz(vec2(g.x*.11,g.y*3.6))*.38)); else b=mix(b,mix(vcol2.rgb,vec3(.46,.35,.25),.55)*(.46+.78*n),pa*.8); // 가운데는 말발굽에 다져진 흙길(눈밭이면 파헤쳐진 눈)
      if(kd<.2) b*=1.-.30*smoothstep(.40,.72,nz(vec2(g.x*.10,g.y*4.2))*nz(vec2(g.x*.022,g.y*1.1))*1.9)*f;
      float sh=exp(-abs(p.x)/(L*(.75+1.25*s)))*su; b+=G*sh*(.05+.40*smoothstep(.46,.80,n))*exp(-y/(L*1.9))*(kd>.5&&kd<.7?1.5:1.); // 해 아래로 번들거리는 땅
      float st=smoothstep(.60,.90,nz(vec2(g.x*.0045+sd*2.,y*.42)))+.7*smoothstep(.66,.95,nz(vec2(g.x*.009,y*.95+7.))); b+=(b*.40+G*.05)*st*vuv.w*f; b-=b*.34*smoothstep(.62,.95,nz(vec2(g.x*.006+9.,y*.30)))*vuv.w*f;
      b=mix(b,G*(.80+.14*su),exp(-y/(L*.24))*.80); if(kd>.7) b=mix(b,mix(S*.62,G,.30+.45*sh)*(.80+.42*nz(vec2(g.x*.06,y*.9+time*2.))),smoothstep(L*.46,L*.40,y+3.*nz(vec2(p.x*.02,time)))); b*=1.-mix(.66,.42,sn)*smoothstep(L*.9,L*3.6,y);
    }
    b*=1.-.42*smoothstep(.55,1.30,r); b*=1.-vrad.w; if(vuv.z>0.) b=mix(b,vec3(1.,.94,.82),vuv.z); else b=mix(b,mix(vec3(.40,.035,.02),vec3(.07,.0,.0),smoothstep(.1,1.2,r))*(y<0.?1.:.55)+vec3(.50,.11,.03)*ds*step(y,0.),-vuv.z); b+=(hash(gl_FragCoord.xy)-.5)/150.; c=vec4(b,1.)*al;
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
