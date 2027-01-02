// The GLSL of the pictures in the middle, see Visual.js. Every picture gets the same voices: ph is the place on
// the orbit (0 to 1, 0 is the goal at the top), hit the time since the last note, hp the place where that was.
export const MAX = 12;
export const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; in vec2 uv; out vec4 o;
#define TAU 6.2831853
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`;
const VOICES = `uniform int n; uniform float ph[${MAX}]; uniform float hit[${MAX}]; uniform float hp[${MAX}]; uniform vec3 col[${MAX}]; uniform float DR;\n`;

/* ------------------------------------------------ 1. Rings: circles in a real surface, dots that light up */
export const RINGS = HEAD + VOICES + `
uniform int mode, form; uniform float glass; uniform float px; uniform vec3 ink;
const float R0=.20;
vec3 put(vec3 c,vec3 k,float a){ return mode==0?mix(c,k,clamp(a,0.,1.)):c*(1.-clamp(a,0.,1.)*.6)+k*a; }   // ink on white, light on dark
// a thick slab of glass over the rings: polished bevel, a curved window reflection, light gathered at the far edge
vec3 slab(vec3 c,vec2 q){ float r=length(q); vec2 n=q/max(r,.001); float lt=dot(n,normalize(vec2(-.42,.91))); bool w=mode==0;
  float w1=length(q-vec2(.50,-1.06)); float win=smoothstep(1.525,1.535,w1)*smoothstep(.915,.905,r); float fall=smoothstep(-.35,.95,dot(q,vec2(-.42,.91))); if(w) c=mix(c,vec3(1.),win*(.16+.40*fall)); else c+=vec3(.15,.18,.25)*win*(.10+.90*fall);
  float w2=smoothstep(.885,.893,r)*smoothstep(.915,.908,r); c+=(w?vec3(.14):vec3(.28,.36,.52))*w2*pow(max(-lt,0.),2.5);   // thin second reflection low on the far side
  c+=(w?vec3(-.16,-.05,.03):vec3(.05,.13,.34))*exp(-pow((r-.86)/.10,2.))*pow(max(-lt,0.),2.)*step(r,.915);
  if(r>.912){ float b=(r-.912)/.088; float s=sin(b*3.14159); vec3 lo=w?vec3(.60,.71,.86):vec3(.030,.050,.115), hi=w?vec3(.985,.995,1.):vec3(.22,.32,.55); float k=.5+.5*lt*mix(-1.,1.,smoothstep(.25,.75,b)); k=smoothstep(.05,.95,k); vec3 e=mix(lo,hi,k);
    e+=(w?vec3(.35):vec3(.55,.66,.9))*pow(max(lt,0.),7.)*exp(-pow((b-.60)/.13,2.)); e+=(w?vec3(.25,.35,.4):vec3(.18,.42,1.))*pow(max(-lt,0.),4.)*exp(-pow((b-.34)/.15,2.));
    e+=(w?.22:.35)*exp(-pow((b-.97)/.035,2.)); e*=1.-(w?.16:.45)*exp(-pow((b-.03)/.06,2.)); float lat=pow(abs(dot(n,normalize(vec2(.91,.42)))),14.); e*=1.-.16*lat*s; c=mix(c,e,smoothstep(.912-px,.912+px,r)); }
  return c; }
void grooves(){   // mode 2: the plate shows through, only the milled channels and their light are drawn
  vec2 p=uv*2.-1.; float r=length(p), t=mod(atan(p.x,p.y),TAU); float w=form==1?.0155:.0092; vec3 c=vec3(0); float A=0.; float up=p.y/max(r,.001); vec3 glow=vec3(0);
  for(int i=0;i<n;i++){ float ri=R0+float(i)*DR, a=ph[i]*TAU, lit=exp(-hit[i]*2.2), sd=r-ri, d=abs(sd); vec3 k=col[i]; vec2 q=p-vec2(sin(a),cos(a))*ri; float l=length(q), beh=mod(a-t,TAU), side=sign(sd)*up;
    float in_=smoothstep(px,-px,d-w); // edges: the side away from the light catches it, the other falls off into shade
    float lip=exp(-pow((d-w-.0032)/.0026,2.))*(1.-in_); float hl=lip*max(-side,0.)*.80, sh=lip*max(side,0.)*.42+exp(-max(d-w,0.)/.006)*(1.-in_)*.16; c=c*(1.-sh)+vec3(1.,.93,.72)*hl; A=A+(1.-A)*max(hl,sh);
    float y=clamp(.5+.5*sd*up/w,0.,1.); vec3 ch=mix(vec3(.105,.070,.022),vec3(.016,.011,.007),smoothstep(.1,.85,y)); // floor lit below, upper wall in shadow
    float on=form==1?step(t,a):0.; float e=min(l,length(p-vec2(0.,ri))); float bar=form==1?smoothstep(px,-px,(on>.5?d:e)-w*.62):exp(-beh*1.7)*smoothstep(w,w*.15,d)*.85+lit*.35*smoothstep(w,w*.1,d);
    vec3 lc=k*(.80+.45*lit); ch=mix(ch,lc,clamp(bar,0.,1.)); ch+=k*(form==1?on*.10:exp(-beh*1.7)*.30)*smoothstep(w*1.1,0.,d);
    float rd=form==1?w*.55:w*.92+.006*lit; float bd=smoothstep(px,-px,l-rd); ch=mix(ch,mix(k,vec3(1.,.97,.9),.45+.5*lit),max(bd,0.)); float m=max(in_,bd); c=mix(c,ch,m); A=mix(A,1.,m);
    glow+=k*(exp(-l*l*(1100.-850.*lit))*(.20+.8*lit)+(form==1?on*exp(-d*55.)*.05:0.))*(1.-m*.5); }
  float g=max(abs(p.x)-.0045,abs(p.y-(R0+float(max(n-1,0))*DR+.056))-.017); float gm=smoothstep(px,-px,g); c=mix(c,vec3(.03,.02,.01),gm); A=mix(A,1.,gm);
  o=vec4(min(c+glow*.75,vec3(1.)),clamp(A+dot(glow,vec3(.2)),0.,1.)); }
void main(){ if(mode==2){ grooves(); return; }
  vec2 p0=uv*2.-1.; float r0=length(p0); vec2 p=glass>.5?p0*(1.105+.06*pow(r0,6.)):p0; float r=length(p), an=atan(p.x,p.y), t=mod(an,TAU);
  vec3 c; float up=clamp(.5+p.y*.5,0.,1.);
  if(mode==0) c=mix(vec3(.995,.997,1.),vec3(.915,.932,.962),up*up);
  if(mode==0&&glass>.5) c=mix(vec3(.90,.94,.99),vec3(.72,.815,.945),smoothstep(-.9,.9,p0.y*.85-p0.x*.35));
  if(mode==1) c=mix(vec3(.060,.080,.145),vec3(.022,.030,.060),up);
  if(mode==2) c=mix(vec3(.066,.061,.057),vec3(.026,.024,.023),up);
  if(mode==3) c=mix(vec3(.038,.050,.026),vec3(.014,.019,.010),up);
  vec3 faint=mode==0?(glass>.5?vec3(.46,.56,.76):vec3(.70,.755,.86)):mix(ink,vec3(.6),.35)*(mode==3?.24:.20);
  for(int i=0;i<n;i++){
    float ri=R0+float(i)*DR, a=ph[i]*TAU, lit=exp(-hit[i]*2.2), d=abs(r-ri); vec3 k=col[i]; vec2 q=p-vec2(sin(a),cos(a))*ri; float l=length(q), beh=mod(a-an,TAU);
    if(form==1){   // a light bar grows from the goal to the dot, the same way the knobs show a value
      float w=.0125; float end=min(l,length(p-vec2(0.,ri))); float in_=step(t,a); float e=mix(end,d,in_); e=min(e,end);
      c=put(c,faint,smoothstep(px,-px,d-w)*(mode==0?.34:.5)); c=put(c,k,exp(-e*e*(1600.-1100.*lit))*(.16+.5*lit)*(mode==0?.8:1.)); c=put(c,k*(mode==0?1.:mix(.72,1.15,lit)),smoothstep(px,-px,e-w)*.96);
      c=mix(c,mode==0?vec3(1.):mix(k,vec3(1.),.8),smoothstep(px,-px,l-w*.62)*.95); continue; }
    // form 0: a hairline and one dot
    c=put(c,faint,smoothstep(px*1.5,px*.3,d)*(mode==0?.75:1.));
    c=put(c,k,smoothstep(px*2.,px*.4,d-.0012)*(exp(-beh*1.9)*.85+lit*.55)*(mode==0?1.:.9));
    c=put(c,k,exp(-l*l*(900.-720.*lit))*(.20+.55*lit));
    float rd=.0165+.007*lit; c=mix(c,mode==0?mix(k,k*1.15+.12,lit):mix(k,vec3(1.),.25+.65*lit),smoothstep(px,-px,l-rd));
  }
  // the goal: one small tick above the outer orbit
  float g=max(abs(p.x)-.0035,abs(p.y-(R0+float(max(n-1,0))*DR+.052))-.016); c=mix(c,mode==0?vec3(.12,.18,.34):ink*.9+.1,smoothstep(px,-px,g));
  if(glass>.5) c=slab(c,p0);
  c+=(hash(gl_FragCoord.xy)-.5)*.010; o=vec4(c,1.);
}`;

/* ------------------------------------------------ 2. Well: sparks circling down into a glowing core (points, HDR, bloom, lens) */
const WELL_COMMON = `
uniform mat4 vp; uniform float t, scale; ${VOICES}
#define TAU 6.2831853
float h1(float n){ uint x=floatBitsToUint(n+1.37)*747796405u+2891336453u; x=((x>>((x>>28u)+4u))^x)*277803737u; x=(x>>22u)^x; return float(x>>8u)/16777216.; }
float well(float r){ return .38-1.25/(r*1.5+.38); }
float ring(int i){ return .8+float(i)*2.3/float(max(n-1,1)); }
float heat(int i){ float a=hit[i]; return clamp(exp(-a*1.25)+.55*pow(ph[i],14.),0.,1.); }   // hot when it hits, cools off, warms up again just before the goal
vec3 at(float r,float a){ return vec3(sin(a)*r,well(r),-cos(a)*r); }
`;
export const POINTS = `#version 300 es
precision highp float; precision highp int; uniform int kind, per; uniform vec3 hot,cold; out vec4 c; out float soft;
${WELL_COMMON}
void main(){
  float id=float(gl_VertexID), A=h1(id),B=h1(id+.31),C=h1(id+.57),D=h1(id+.83); vec3 p=vec3(0); float s=1.; c=vec4(0); soft=1.;
  if(kind==0){ // dust falling inwards along spiral arms
    float u=fract(A+t*(.018+.022*B)); float r=mix(3.9,.10,pow(u,.72)); float arm=floor(C*2.)/2.*TAU+(D>.5?1.:-1.)*pow(abs(D-.5)*2.,2.6)*1.5;
    float a=arm-2.5*log(r+.12)+t*.16; p=at(r,a); float th=(h1(id+.11)-.5); p.y+=th*th*th*2.6*(.3+r*.5); p.xz*=1.+.10*(h1(id+.19)-.5);
    float heat=exp(-r*1.25); c.rgb=mix(cold*.8,hot*1.9,smoothstep(.05,.75,heat))+heat*heat*heat*1.5; c.rgb*=(.30+2.2*pow(B,24.))*smoothstep(0.,.08,u)*(.5+heat*1.1); s=.42+.9*pow(B,30.); }
  if(kind==1){ // comets, shedding embers that start to fall
    int v=gl_VertexID/per; if(v>=n){ gl_Position=vec4(9); return; } float a=pow(A,1.7), lit=exp(-hit[v]*1.5); float th=ph[v]*TAU-a*(1.15+.5*lit); float R=ring(v);
    float j=a*a; float r=R+(B-.5)*(.012+.34*j)-j*.20*C; p=at(r,th); p.y+=(D-.5)*(.01+.30*j)+.05*j; float fl=.55+.45*sin(t*(9.+20.*C)+id);
    vec3 k=col[v]; float ht=heat(v); vec3 em=mix(k*k*.55+cold*.10,k,ht); c.rgb=mix(mix(em,mix(vec3(1.),k,.35)*3.6,ht),em,smoothstep(0.,.16,a))*pow(1.-a,2.2)*(.16+1.15*ht)*(D>.93?3.2:.8)*mix(1.,fl,a); s=mix(1.5,.6,a)+(D>.965?1.1:0.); }
  if(kind==2){ // the head of each comet
    int v=gl_VertexID; if(v>=n){ gl_Position=vec4(9); return; } p=at(ring(v),ph[v]*TAU); float lit=exp(-hit[v]*2.4); float ht=heat(v); c.rgb=mix(col[v]*col[v]*.7+col[v]*.25,mix(col[v],vec3(1.),.6),ht)*(.55+6.5*ht*ht); s=2.3+5.*ht; soft=0.; }
  if(kind==3){ // a note plays: sparks burst off the goal and are dragged into the well
    int v=gl_VertexID/per; if(v>=n||hit[v]>2.6){ gl_Position=vec4(9); return; } float a=hit[v]; float y=B*2.-1., q=sqrt(1.-y*y); vec3 d=vec3(cos(A*TAU)*q,abs(y)*.9+.1,sin(A*TAU)*q); float sp=(.18+1.15*pow(C,3.));
    p=at(ring(v),hp[v]*TAU)+d*sp*(1.-exp(-a*3.2))*.62+vec3(cos(hp[v]*TAU),0.,sin(hp[v]*TAU))*.55*(1.-exp(-a*1.5))*(.25+C*.7); float pull=a*a*.13*(1.+D); p.xz*=max(1.-pull,.12); p.y-=a*a*.28;
    float life=exp(-a*(1.3+2.*D)); c.rgb=mix(vec3(1.),col[v],clamp(a*2.5+.25,0.,1.))*life*3.6; s=.65+1.5*pow(D,5.); }
  if(kind==4){ // and sends a ring of light down to the core
    int v=gl_VertexID/per; if(v>=n||hit[v]>2.4){ gl_Position=vec4(9); return; } float a=hit[v]/2.4; float r=ring(v)*pow(1.-a,1.6)+.06; float th=A*TAU; p=at(r+(B-.5)*.05*(1.+a*2.),th); p.y+=(C-.5)*.05; c.rgb=mix(col[v],hot,a)*(.15+.9*pow(D,4.))*(1.-a*.4)*1.25*smoothstep(0.,.05,a); s=.7; }
  if(kind==5){ float y=B*2.-1.,q=sqrt(1.-y*y); float u=fract(D+t*.035); p=vec3(0); float dep=mix(26.,.6,u); vec2 w=(vec2(A,B)*2.-1.)*15.; vec4 cp=vec4(w*.9,0.,dep); gl_Position=cp; float fl=smoothstep(0.,.25,u)*smoothstep(1.,.93,u); c=vec4(mix(cold+.35,vec3(1.,.95,.9),h1(id+.7))*(.10+2.2*pow(C,12.))*fl*(1.+2.*u*u),1.); gl_PointSize=clamp((.6+pow(C,18.)*1.6)*scale*.011*(1.+1.6*u*u),1.2,9.); return; }
  gl_Position=vp*vec4(p,1.); float w=gl_Position.w; float ps=s*scale*(kind==5?.011:.030/w*3.2); float m=max(ps,1.15); c.rgb*=(ps/m)*(ps/m); gl_PointSize=min(m,90.); c.a=1.;
}`;
export const POINTF = `#version 300 es
precision highp float; in vec4 c; in float soft; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float f=soft>.5?(1.-d)*(1.-d):exp(-d*9.)+.10*exp(-d*2.)*(1.-d); o=vec4(c.rgb*f,1.); }`;
export const LINES = `#version 300 es
precision highp float; precision highp int; out vec4 c; ${WELL_COMMON} uniform vec3 cold;
void main(){ int v=gl_InstanceID; float a=float(gl_VertexID)/256.*TAU; gl_Position=vp*vec4(at(ring(v),a),1.); float beh=mod(ph[v]*TAU-a,TAU); float lit=exp(-hit[v]*1.8); c=vec4(mix(cold,col[v],.7)*(.055+.5*exp(-beh*1.1)+.35*lit),1.); }`;
export const LINEF = `#version 300 es
precision highp float; in vec4 c; out vec4 o; void main(){ o=c; }`;
export const DOWN = HEAD + `uniform sampler2D s; uniform vec2 d; uniform float first; void main(){ vec3 c=texture(s,uv).rgb*4.; c+=texture(s,uv+d).rgb+texture(s,uv-d).rgb+texture(s,uv+vec2(d.x,-d.y)).rgb+texture(s,uv+vec2(-d.x,d.y)).rgb; c/=8.; if(first>.5) c=min(c,vec3(14.)); o=vec4(c,1.); }`;
export const UP = HEAD + `uniform sampler2D s; uniform vec2 d; void main(){ vec3 c=vec3(0); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=w*texture(s,uv+vec2(x,y)*d).rgb; } o=vec4(c/16.,1.); }`;
export const WELLPOST = HEAD + `uniform sampler2D s,b; uniform vec2 core; uniform float t,cr; uniform vec3 hot,cold,bg;
void main(){ vec2 q=(uv-core)*vec2(1.,1.28); float d=length(q); // light bends around the core
  float bend=cr*cr*1.25/(d*d+cr*.12)*smoothstep(.55,.0,d); vec2 dm=uv-.5; float dr=length(dm)*2.; vec2 w=uv-(uv-core)*bend; w-=dm*.16*dr*dr*dr*dr; /* the dome bends the view at its rim */
  vec3 c=texture(s,w).rgb+texture(b,mix(uv,w,.5)).rgb*.55; float n1=noise(uv*3.+t*.02)*noise(uv*7.-t*.015+3.);
  c+=bg*(.35+2.4*n1)*smoothstep(1.,.1,length(uv-.5)*1.25);
  float hole=smoothstep(cr*.72,cr*1.02,d); c*=hole; float ringd=(d-cr*1.08)/(cr*.12); float an=atan(q.y,q.x); float flick=.75+.35*noise(vec2(an*2.5+t*1.4,t*.7)); 
  c+=(hot*2.6+1.4)*exp(-ringd*ringd)*flick; c+=hot*.9*exp(-max(d-cr,0.)*16.)*hole;
  c=c*1.05; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(c,vec3(.92)); c+=(hash(gl_FragCoord.xy+fract(t)*91.)-.5)*.045*(1.-c*.5); c*=1.-.55*smoothstep(.36,.52,length(uv-.5)); o=vec4(c,1.); }`;

/* clear water in a deep glass vessel: the dye hangs in it as translucent ink, seen through several layers of depth */
export const WAVE = HEAD + `uniform sampler2D s,v; uniform float h; uniform int k; uniform vec4 f[16]; // height and speed of the surface: it swings, drifts with the current, and bounces off the wall
vec2 inb(vec2 u){ vec2 p=u*2.-1.; float r=length(p); return r>.975?(p/r*(1.95-r))*.5+.5:u; }
void main(){ vec2 u=uv-texture(v,uv).xy*.0060; vec2 c=texture(s,inb(u)).xy; float l=(texture(s,inb(u+vec2(h,0))).x+texture(s,inb(u-vec2(h,0))).x+texture(s,inb(u+vec2(0,h))).x+texture(s,inb(u-vec2(0,h))).x)*.25-c.x;
  c.y=(c.y+l*.55)*.9925; c.x=(c.x+c.y)*.9985; vec2 p=uv*2.-1.; for(int i=0;i<k;i++){ vec2 q=p-f[i].xy; c.y+=f[i].w*exp(-dot(q,q)/f[i].z); } o=vec4(c,0,1); }`;
const SURF = `
float amb(vec2 p,float t){ vec2 q=p+.20*vec2(sin(p.y*3.1+t*.37),sin(p.x*2.7-t*.31)); float a=sin(dot(q,vec2(5.1,2.3))+t*.9)+sin(dot(q,vec2(-3.7,5.6))-t*.8)+.75*sin(dot(q,vec2(7.9,-4.4))+t*1.15)+.7*sin(dot(q,vec2(2.2,8.8))+t*1.05)+.5*sin(dot(q,vec2(-9.6,-6.1))-t*1.3)+.42*sin(dot(q,vec2(11.8,3.2))-t*1.5); return a*.0022; }
float H(vec2 p,sampler2D wv,sampler2D vl,float t){ vec2 u=p*.5+.5; return amb(p-texture(vl,u).xy*.22,t*.55)+texture(wv,u).x; }
vec2 G(vec2 p,sampler2D wv,sampler2D vl,float t){ float e=.011; return vec2(H(p+vec2(e,0),wv,vl,t)-H(p-vec2(e,0),wv,vl,t),H(p+vec2(0,e),wv,vl,t)-H(p-vec2(0,e),wv,vl,t))/(2.*e); }`;
// a net of light rays: each goes through the moving surface, bends, and lands on the bottom; where the net bunches up it is bright. Red, green and blue bend differently.
export const CAUV = `#version 300 es
precision highp float; precision highp int; uniform sampler2D wv,vl; uniform float t; out vec2 old; flat out int ch; ${SURF}
void main(){ const int N=170; int q=gl_VertexID/6, k=gl_VertexID%6; ivec2 c=ivec2(q%N,q/N)+ivec2(k==1||k==2||k==4?1:0,k==2||k==4||k==5?1:0); vec2 p=(vec2(c)/float(N)*2.-1.)*1.08; ch=gl_InstanceID; old=p; float bend=.40+(float(ch)-1.)*.028; gl_Position=vec4(p-G(p,wv,vl,t)*bend,0.,1.); }`;
export const CAUF = `#version 300 es
precision highp float; in vec2 old; flat in int ch; uniform float pix; out vec4 o; void main(){ vec2 a=dFdx(old),b=dFdy(old); float I=min(abs(a.x*b.y-a.y*b.x)/(pix*pix),9.); o=vec4(ch==0?I:0.,ch==1?I:0.,ch==2?I:0.,1.); }`;
export const WATER = HEAD + VOICES + SURF + `uniform sampler2D s,wv,vl,ca; uniform float h,t;
const float R0=.19;
void main(){ vec2 p=uv*2.-1.; float r=length(p); float z=sqrt(max(0.,1.-r*r));
  vec2 sl=clamp(G(p,wv,vl,t)*1.15,-.6,.6);
  // the far wall of the vessel, lit from above, and the light the surface focuses on it
  float deep=z; vec2 b=p*(1.-.34*z)-sl*.22; vec3 c=mix(vec3(.50,.76,.97),vec3(.90,.97,1.),smoothstep(-.9,.95,b.y+.15*b.x)); vec2 cu=clamp(b,-1.,1.)*.5+.5; vec3 L3=vec3(0); for(int i=0;i<8;i++){ float aa=float(i)*.785; L3+=texture(ca,cu+vec2(cos(aa),sin(aa))*(i%2==0?.0045:.0105)).rgb; } L3*=.125; float mean=dot(L3,vec3(.333)); vec3 hue=L3-mean; vec3 lit3=(1.-exp(-max(mean-.85,0.)*.75))*vec3(.075,.08,.085)+hue*.008*exp(-mean*.10); c*=mix(.975,1.,smoothstep(.3,1.1,mean)); c+=lit3*(.55+.45*deep);
  float pit=exp(-dot(p-vec2(.04,-.10),p-vec2(.04,-.10))*3.6); c*=exp(-vec3(1.25,.50,.13)*(.05+.22*deep+.95*pit));
  // ink, layer by layer from the bottom up: lower layers are smaller, softer, bluer and shifted
  float jit=hash(gl_FragCoord.xy+.5)-.5; for(int k=11;k>=0;k--){ float d=clamp((float(k)+(k==0?0.:jit))/11.,0.,1.); vec2 u=p*(1.+.30*d)+vec2(.035,.10)*d-sl*(.05+.20*d); if(dot(u,u)>.97) continue; u=u*.5+.5; float bl=h*(1.+9.*d); vec4 D=(texture(s,u+vec2(bl,0))+texture(s,u-vec2(bl,0))+texture(s,u+vec2(0,bl))+texture(s,u-vec2(0,bl)))*.25;
    float a=D.a*smoothstep(.985,.80,length(u*2.-1.)); vec3 pig=clamp(D.rgb,0.,1.); vec3 ab=(1.-pig)*1.5+.05; c*=exp(-ab*a*(k==0?.34:.15)*(1.-.35*d)); c+=pig*a*.026*(1.-d*.6); c=mix(c,vec3(.62,.85,1.),.010); }
  c+=max(lit3,vec3(-.02))*.30;
  // the surface: soft window light, glints on ripples
  vec3 N=normalize(vec3(-sl*1.5,1.)); vec3 L=normalize(vec3(-.42,.72,.62)); float sp=pow(max(dot(normalize(L+vec3(0,0,1)),N),0.),240.); c+=sp*.8; c+=max(dot(sl,vec2(-.5,.85)),0.)*.55*vec3(.85,.95,1.); c-=max(dot(sl,vec2(.5,-.85)),0.)*.30*vec3(.7,.4,.15);
  for(int i=0;i<n;i++){ float th=ph[i]*TAU+float(i)*2.4; vec2 q=vec2(sin(th),cos(th))*(R0+float(i)*DR); float lit=exp(-hit[i]*2.), rd=.019+.007*lit, d=length(p-q)/rd; vec2 bb=(p-q)/rd; c+=mix(col[i],vec3(1.),.5)*lit*exp(-d*d*.10)*.45;
    if(d<1.05){ float m=smoothstep(1.05,.93,d); vec3 x=mix(c*1.12,vec3(1.),.10+.75*lit); x+=smoothstep(.55,1.,d)*.34*(.5+.5*bb.y)+smoothstep(.34,.0,length(bb-vec2(-.35,.42)))*.9; x*=1.-.18*smoothstep(.6,1.,d)*(.5-.5*bb.y); c=mix(c,x,m); } }
  // round glass wall: it darkens and bends at the edge, and light gathers low on the far side
  float rim=smoothstep(.80,1.,r); c=mix(c,c*vec3(.52,.76,.97),rim*.75); float an=dot(p/max(r,.01),normalize(vec2(.35,-.94))); vec3 rr=(vec3(r)-vec3(.921,.925,.929))/.022; c+=vec3(1.,.95,1.)*pow(max(an,0.),3.)*exp(-rr*rr)*.62; c+=pow(max(-an,0.),4.)*exp(-pow((r-.955)/.014,2.))*.6;
  c=clamp(c,0.,1.); c+=(hash(gl_FragCoord.xy)-.5)*.010; o=vec4(c,1.); }`;

/* ------------------------------------------------ 3. Liquid: a real 2D fluid solver, lit like wet paint */
export const ADV = HEAD + `uniform sampler2D v,s; uniform float dt,keep; void main(){ vec2 p=uv-dt*texture(v,uv).xy*.5; o=texture(s,p)*keep; }`;
// dye is carried with a sharp bicubic filter, or the fine threads would blur away
export const ADVD = HEAD + `uniform sampler2D v,s; uniform float dt,res,fade; uniform vec3 base;
vec4 cub(vec2 p){ vec2 q=p*res-.5,i=floor(q),f=q-i; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2; vec2 a=(i-.5)/res,b=(i+.5+w2/w12)/res,c=(i+2.5)/res;
  vec4 r=texture(s,vec2(b.x,a.y))*w12.x*w0.y+texture(s,vec2(a.x,b.y))*w0.x*w12.y+texture(s,b)*w12.x*w12.y+texture(s,vec2(c.x,b.y))*w3.x*w12.y+texture(s,vec2(b.x,c.y))*w12.x*w3.y; r/=(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y); vec2 k=(i+.5)/res; float z=1./res; vec4 A=texture(s,k),B=texture(s,k+vec2(z,0)),C=texture(s,k+vec2(0,z)),D=texture(s,k+z); vec4 m=.25*(texture(s,p+vec2(1.6*z,0))+texture(s,p-vec2(1.6*z,0))+texture(s,p+vec2(0,1.6*z))+texture(s,p-vec2(0,1.6*z))); r+=(r-m)*.0; // sharpen a little, real paints do not blend to grey
  return clamp(r,min(min(A,B),min(C,D)),max(max(A,B),max(C,D))); }
void main(){ vec2 p=uv-dt*texture(v,uv).xy*.5; vec4 c=max(cub(p),0.); o=vec4(mix(c.rgb,base,fade),c.a*(1.-fade*22.)); }`;
export const FORCE = HEAD + `uniform sampler2D v; uniform int k; uniform vec4 f[16]; uniform float rad; void main(){ vec2 p=uv*2.-1.; vec2 c=texture(v,uv).xy; for(int i=0;i<k;i++){ vec2 d=p-f[i].xy; float g=exp(-dot(d,d)/rad); c=mix(c,f[i].zw,g*.55); } float r=length(p); c*=smoothstep(1.0,.93,r); o=vec4(c,0,1); }`;
export const CURL = HEAD + `uniform sampler2D v; uniform float h; void main(){ o=vec4(texture(v,uv+vec2(h,0)).y-texture(v,uv-vec2(h,0)).y-texture(v,uv+vec2(0,h)).x+texture(v,uv-vec2(0,h)).x,0,0,1); }`;
export const VORT = HEAD + `uniform sampler2D v,c; uniform float h,dt,e; void main(){ float L=abs(texture(c,uv-vec2(h,0)).x),R=abs(texture(c,uv+vec2(h,0)).x),B=abs(texture(c,uv-vec2(0,h)).x),T=abs(texture(c,uv+vec2(0,h)).x),C=texture(c,uv).x; vec2 g=vec2(T-B,L-R); g/=length(g)+1e-4; o=vec4(texture(v,uv).xy+g*C*e*dt,0,1); }`;
export const DIV = HEAD + `uniform sampler2D v; uniform float h; uniform int k; uniform vec4 f[16]; void main(){ float d=.5*(texture(v,uv+vec2(h,0)).x-texture(v,uv-vec2(h,0)).x+texture(v,uv+vec2(0,h)).y-texture(v,uv-vec2(0,h)).y); vec2 p=uv*2.-1.; for(int i=0;i<k;i++){ vec2 q=p-f[i].xy; d-=f[i].w*exp(-dot(q,q)/f[i].z); } o=vec4(d,0,0,1); }`;
export const JAC = HEAD + `uniform sampler2D p,d; uniform float h; void main(){ o=vec4((texture(p,uv+vec2(h,0)).x+texture(p,uv-vec2(h,0)).x+texture(p,uv+vec2(0,h)).x+texture(p,uv-vec2(0,h)).x-texture(d,uv).x)*.25,0,0,1); }`;
export const GRAD = HEAD + `uniform sampler2D p,v; uniform float h; void main(){ vec2 g=.5*vec2(texture(p,uv+vec2(h,0)).x-texture(p,uv-vec2(h,0)).x,texture(p,uv+vec2(0,h)).x-texture(p,uv-vec2(0,h)).x); vec2 c=texture(v,uv).xy-g*1.; o=vec4(c,0,1); }`;
export const DROP = HEAD + `uniform sampler2D s; uniform int k; uniform vec4 f[16]; uniform vec3 fc[16]; uniform float soft; void main(){ vec2 p=uv*2.-1.; vec4 c=texture(s,uv); for(int i=0;i<k;i++){ vec2 q=p-f[i].xy; float a=atan(q.y,q.x); float d=length(q)*(1.+.05*(1.-soft)*sin(a*5.+f[i].x*40.)); float m=smoothstep(f[i].z*(1.+.15*soft),f[i].z*mix(.86,.15,soft),d); c.rgb=mix(c.rgb,fc[i],m*f[i].w); c.a=mix(c.a,1.,m*f[i].w); } o=c; }`;
export const WET = HEAD + VOICES + `uniform sampler2D s,v,pr; uniform float h,px,metal,t; uniform vec3 base,env; uniform int mode;
const float R0=.19;
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
float hgt(vec2 u){ vec4 c=texture(s,u); return c.a*.60+lum(c.rgb)*.32; }
float hb(vec2 u,float r){ return .30*hgt(u)+.175*(hgt(u+vec2(r,0))+hgt(u-vec2(r,0))+hgt(u+vec2(0,r))+hgt(u-vec2(0,r))); }
float box(vec2 p,vec2 c,vec2 b,float s){ vec2 d=abs(p-c)-b; return smoothstep(s,-s,max(d.x,d.y)); }
vec3 sky(vec3 r){ vec2 q=r.xy/(.35+r.z); float w=box(q,vec2(-.20,.34),vec2(.26,.13),.05)*1.7; w+=box(q,vec2(.42,.0),vec2(.03,.40),.03)*.9; w+=box(q,vec2(-.95,-.3),vec2(.06,.5),.07)*.4; float up=smoothstep(-.9,1.1,q.y); return env*(.12+.5*up)+w; }
float fullness=1.;
vec3 shade(vec3 pig,vec3 N,vec2 p){ vec3 V=vec3(0,0,1); vec3 R=reflect(-V,N); float fr=pow(1.-max(N.z,0.),5.); vec3 L=normalize(vec3(-.4,.7,.6)); float df=.5+.5*dot(N,L)/1.; 
  vec3 di=pig*mix(.42,1.04,df); float sp=pow(max(dot(normalize(L+V),N),0.),170.); vec3 e=sky(R)*fullness; vec3 wet=di+e*(.24+.9*fr)+sp*.85; vec3 mt=pig*(e*2.5+.16)+e*fr+sp*pig*2.; return mix(wet,mt,metal); }
void main(){ vec2 p=uv*2.-1.; float r=length(p); float e=h*1.1; 
  vec2 g=vec2(hb(uv+vec2(e,0),e)-hb(uv-vec2(e,0),e),hb(uv+vec2(0,e),e)-hb(uv-vec2(0,e),e)); float e2=h*5.; vec2 g2=vec2(hb(uv+vec2(e2,0),e2)-hb(uv-vec2(e2,0),e2),hb(uv+vec2(0,e2),e2)-hb(uv-vec2(0,e2),e2));
  vec2 vel=texture(v,uv).xy; vec2 pg=vec2(texture(pr,uv+vec2(.012,0)).x-texture(pr,uv-vec2(.012,0)).x,texture(pr,uv+vec2(0,.012)).x-texture(pr,uv-vec2(0,.012)).x);
  vec2 sl=g*1.15+g2*.85+clamp(pg*2.,-.12,.12); // ripples of fresh drops
  for(int i=0;i<n;i++){ float a=hit[i]; if(a>1.8) continue; float th=hp[i]*TAU+float(i)*2.4; vec2 c=vec2(sin(th),cos(th))*(R0+float(i)*DR); vec2 q=p-c; float d=length(q)+1e-4,f=d-a*.5; sl+=q/d*.30*exp(-a*2.6)*cos(f*60.)*exp(-f*f*190.); }
  vec2 wp=p*2.3+vec2(t*.05,-t*.04); sl+=.30*vec2(noise(wp+vec2(.15,0))-noise(wp-vec2(.15,0)),noise(wp+vec2(0,.15))-noise(wp-vec2(0,.15)))*2.; sl-=p/max(r,.01)*smoothstep(.90,1.,r)*1.1; // the liquid climbs the wall of the bowl
  vec3 N=normalize(vec3(-sl,1.)); vec4 D=texture(s,uv); vec3 pig=D.rgb; float ao=clamp(1.-(hb(uv,e2*1.6)-hgt(uv))*.55,.55,1.15);
  fullness=mix(.16,1.,smoothstep(.0,.35,D.a)); vec3 c=shade(pig*ao,N,p); fullness=1.;
  for(int i=0;i<n;i++){ float th=ph[i]*TAU+float(i)*2.4; vec2 q=vec2(sin(th),cos(th))*(R0+float(i)*DR); float lit=exp(-hit[i]*2.); float rd=.023+.006*lit; vec2 b=(p-q)/rd; float d=length(b);
    c*=1.-.42*smoothstep(2.1,.5,length(p-q-vec2(.012,-.026))/rd); c+=col[i]*lit*exp(-d*d*.16)*(mode==0?.25:.6);
    if(d<1.06){ float z=sqrt(max(0.,1.-d*d)); vec3 M=vec3(b,z); vec3 bk=texture(s,uv-b*rd*.5*(.55+.4*(1.-z))).rgb; vec3 m=mix(bk*1.05,mix(col[i],vec3(1.),.25),.30+.6*lit); vec3 x=shade(m,M,p); x+=pow(1.-z,2.)*.28+smoothstep(.55,.0,length(b-vec2(.3,-.42)))*.22; x+=lit*.5*exp(-d*d*2.); c=mix(c,x,smoothstep(1.03,.95,d)); } }
  c*=1.-.45*smoothstep(.93,1.,r); c=c/(1.+max(c-.75,0.)*.62); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.25); c+=(hash(gl_FragCoord.xy)-.5)*.014; o=vec4(c,1.); }`;
