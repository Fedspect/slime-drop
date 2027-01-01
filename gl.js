// Slime Drop: the 3D-looking picture. Slimes are soft 2D outlines, lit here as if they were domes of jelly.
(function () {
const { TYPES, CFG, RAINBOW, BOMB } = Slime;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const COL = ['#6fe01f', '#ffa60d', '#12b4ff', '#ff2f74', '#8d4dff', '#ffffff', '#2b2440'].map(hex);
const WORLDS = [
  { n: 'Coral Cove', ink: '#0a3f5e', c: ['#02263a', '#056a7c', '#19c9a4'], a: '#ffe04d', m: 0, root: 45, scale: [0, 3, 5, 7, 10] },
  { n: 'Magma Lounge', ink: '#43103a', c: ['#2c0610', '#a81c22', '#ff9238'], a: '#ffe28a', m: 1, root: 43, scale: [0, 3, 5, 6, 10] },
  { n: 'Snowy Pines', ink: '#173a78', c: ['#0a1f5c', '#2f7fd6', '#bff0ff'], a: '#ffe04d', m: 2, root: 48, scale: [0, 2, 4, 7, 9] },
  { n: 'Mushroom Meadow', ink: '#17492c', c: ['#0b2b24', '#2f7d2f', '#d9ee46'], a: '#fff04d', m: 3, root: 41, scale: [0, 2, 3, 7, 10] },
  { n: 'Midnight Candy', ink: '#321465', c: ['#1b0a45', '#8a2bb5', '#ff7cc0'], a: '#6ff3ff', m: 4, root: 46, scale: [0, 3, 5, 7, 10] },
].map(w => ({ ...w, c: w.c.map(hex), a: hex(w.a), css: w.a }));
const LOOKS = [['jelly', 'Jelly', 0], ['candy', 'Candy swirl', 120], ['pearl', 'Pearl', 260], ['chrome', 'Liquid metal', 450], ['galaxy', 'Galaxy', 700], ['lava', 'Molten', 1000], ['soda', 'Fizzy soda', 350], ['sprinkle', 'Sprinkles', 180], ['glitter', 'Glitter', 550]];

const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec2 u_res;uniform vec3 u_view;uniform float u_t,u_beat,u_fever;uniform vec3 u_a[4],u_b[4];uniform vec2 u_m;uniform float u_wipe;uniform vec4 u_shock;uniform vec4 u_cup;uniform float u_corner;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float box(vec2 p){vec2 c=vec2((u_cup.x+u_cup.y)*.5,(u_cup.z+u_cup.w)*.5),h=vec2((u_cup.y-u_cup.x)*.5,(u_cup.w-u_cup.z)*.5);vec2 q=abs(p-c)-h;float r=p.y>c.y?u_corner:0.;q+=r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
`;
const QUAD = HEAD + `out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0,1);p=vec2(q.x*u_res.x,(1.-q.y)*u_res.y);p=(p-u_view.xy)/u_view.z;}`;
const BG = HEAD + `in vec2 p;out vec4 o;uniform sampler2D u_ia,u_ib;uniform vec2 u_has;uniform float u_fit,u_par;
vec3 pic(sampler2D t,vec2 q){q=(q-vec2(200,560))/u_fit+vec2(200,560);vec2 k=vec2((q.x+400.)/1200.,(q.y+90.)/940.);return texture(t,clamp(k,.001,.999)).rgb;}
void main(){vec2 q=p;vec2 sd=q-u_shock.xy;float sl=length(sd);q-=sd/max(sl,1.)*u_shock.w*26.*exp(-pow((sl-u_shock.z)/34.,2.));
 float w=smoothstep(u_wipe-50.,u_wipe+50.,length(q-vec2(234,430)));vec3 c0=mix(u_b[0],u_a[0],w),c1=mix(u_b[1],u_a[1],w),c2=mix(u_b[2],u_a[2],w),ac=mix(u_b[3],u_a[3],w);float m=w>.5?u_m.x:u_m.y;
 float a=atan(q.y-430.,q.x-234.);vec3 c;bool painted=w>.5?u_has.x>.5:u_has.y>.5;
 if(painted){vec2 v=q+vec2(sin(u_t*.23)*3.+u_par*(1.-.55*smoothstep(480.,760.,q.y)),0.);c=u_has.x>.5&&w>.001?pic(u_ia,v):vec3(0);if(w<.999)c=mix(u_has.y>.5?pic(u_ib,v):c1,c,w);}
 else{float y=q.y/760.;c=mix(c0,c1,smoothstep(-.1,.75,y));c=mix(c,c2,smoothstep(.55,1.15,y)*.8);
 vec2 g=(q-vec2(234,400))/vec2(300,330);c+=c1*exp(-dot(g,g)*1.6)*(.36+.05*u_beat);
 float ray=pow(.5+.5*sin(a*9.+u_t*.25+ns(vec2(a*3.,u_t*.2))*3.),3.);c+=c2*ray*.10*(1.-smoothstep(200.,900.,length(q-vec2(234,430))));
 for(int i=0;i<3;i++){float f=float(i),z=1.-f*.27;vec3 k=mix(c0*.75,c1,.42-f*.17);
  float x=q.x*z/62.+f*7.3;float dr=ns(vec2(x,f*9.))*ns(vec2(x*2.3,f*3.))*(150.-f*22.)+sin(u_t*.5+x*2.)*4.;float top=dr*1.5-26.+f*-22.;c=mix(c,k,1.-smoothstep(top-3.,top+3.+f*2.,q.y));
  float bt=760.-ns(vec2(x*.8+31.,f*5.))*(190.-f*42.)+f*22.;vec3 kb=mix(c1*.7,c0,.2+f*.36);kb=mix(kb,c2,.22*exp(-(q.y-bt)/26.));c=mix(c,kb,smoothstep(bt-3.,bt+3.+f*2.,q.y));}}
 for(int L=0;L<2;L++){float s=L==0?86.:142.;vec2 d=m<.5?vec2(0,26):m<1.5?vec2(8,44):m<2.5?vec2(-12,-34):m<3.5?vec2(14,12):vec2(3,2);vec2 u=q+d*u_t*(L==0?1.:.55);u.x+=sin(u_t*.7+q.y*.012)*14.;vec2 id=floor(u/s),f=fract(u/s)-.5;float r=h1(id+float(L)*9.);vec2 off=(vec2(h1(id+3.1),h1(id+7.7))-.5)*.55;float R=(.03+.09*r*r)*(m>3.5?.55:1.);float dd=length(f-off);
  float ring=m<.5?smoothstep(R,R-.03,dd)*(.18+.8*smoothstep(R-.045,R,dd)):exp(-dd*dd/(R*R)*1.4);float tw=.5+.5*sin(u_t*(1.+r*3.)+r*40.);c+=mix(ac,vec3(1),.35)*ring*(m<.5?.12:m<2.5&&m>1.5?.55:.26)*(m<.5?1.:tw)*step(.35,r);}
 if(u_fever>0.){float r=length(q-vec2(234,430));vec3 hv=.55+.45*cos(vec3(0,2.1,4.2)+a*2.+u_t*4.-r*.01);float sp=smoothstep(-.35,.35,sin(a*10.-u_t*3.+r*.012));c=mix(c,hv*(.45+.55*sp)*(1.+.3*u_beat),u_fever*(painted?.38:.5));}
 c*=1.+.02*u_beat;c*=1.-(painted?.12:.42)*pow(length((p-vec2(200,380))/vec2(max(420.,u_res.x/u_view.z*.62),620)),2.2);o=vec4(c,1);}`;
const BLIT = HEAD + `in vec2 p;uniform sampler2D u_bg;out vec4 o;void main(){vec2 f=gl_FragCoord.xy/u_res;o=texture(u_bg,f);}`;
const CUP = HEAD + `in vec2 p;uniform sampler2D u_bg;uniform int u_mode;uniform float u_lv,u_surge;uniform float u_h[22];out vec4 o;
void main(){float d=box(p);float aa=.7;
 if(u_mode==0){float i=1.-smoothstep(-aa,aa,d);vec2 f=gl_FragCoord.xy/u_res;vec3 b=texture(u_bg,(f-.5)*.86+.5).rgb;vec3 deep=u_a[0]*.7+u_a[1]*.42;b=mix(b*.7,deep,mix(.82,.86,u_fever));b+=u_a[1]*.16*smoothstep(520.,180.,p.y);float e=exp(d/9.);b+=vec3(.6,.8,.95)*e*.22;float sh=smoothstep(26.,0.,abs(p.x-u_cup.x-62.-(p.y-176.)*.10))*.05;b+=sh;o=vec4(b,1)*i*.95;return;}
 // clear blue water: a deep body behind the slimes, a thin bright sheet in front
 float x=clamp((p.x-u_cup.x)/(u_cup.y-u_cup.x),0.,1.)*21.;int k=int(min(floor(x),20.));float wv=mix(u_h[k],u_h[k+1],smoothstep(0.,1.,x-float(k)));
 float fade=min(1.,u_lv/16.);wv+=1.7*sin(p.x*.034+u_t*1.1)+1.1*sin(p.x*.061-u_t*1.5+1.7);
 float wall=min(p.x-u_cup.x,u_cup.y-p.x),cling=5.*exp(-max(wall,0.)/5.);
 float top=u_cup.w-u_lv+(wv-cling)*fade,far=top-(9.+1.5*sin(u_t*1.2+p.x*.04+2.))*fade,dep=p.y-top,in0=1.-smoothstep(-aa,aa,d);
 float dn=clamp(dep/300.,0.,1.);
 // soft shafts of light from above, swaying
 float sx=p.x+dep*.42,ray=ns(vec2(sx*.021+u_t*.07,u_t*.10))*.65+ns(vec2(sx*.052-u_t*.09,4.+u_t*.13))*.35;ray=smoothstep(.46,.82,ray)*exp(-max(dep,0.)/150.);
 if(u_mode==1){
  float i=in0*smoothstep(-aa,aa,p.y-far);if(i<=0.){o=vec4(0);return;}
  vec3 c=mix(vec3(.20,.80,1.),vec3(.04,.50,.94),smoothstep(0.,.38,dn));c=mix(c,vec3(.03,.24,.70),smoothstep(.28,1.,dn));
  c+=vec3(.22,.32,.24)*ray;c+=vec3(.05,.10,.10)*(ns(p*.012+vec2(u_t*.05,-u_t*.04))-.5);
  c+=vec3(.10,.26,.30)*exp(d/10.)*.55;
  // dancing light on the floor of the glass
  float fl=exp(-(u_cup.w-p.y)/26.);vec2 cp=vec2(p.x*.05,p.y*.12);float ca=abs(ns(cp+vec2(u_t*.3,0.))+ns(cp*1.6-vec2(u_t*.24,u_t*.1))-1.);c+=vec3(.25,.45,.42)*pow(1.-min(ca*1.5,1.),4.)*fl*.7;
  for(int L=0;L<2;L++){float s=L==0?64.:38.;vec2 b=p+vec2(sin(p.y*.045+u_t*1.1+float(L))*3.,u_t*(L==0?24.:16.));vec2 id=floor(b/s);float r=h1(id+float(L)*7.),r2=h1(id+5.);if(r<.72)continue;vec2 f=fract(b/s)-.5-(vec2(r2,h1(id+9.))-.5)*.5;float R=.05+.09*r2,l=length(f),px=1.2/s,in1=smoothstep(R+px,R-px,l)*smoothstep(4.,16.,dep);
   c=mix(c,vec3(.75,.95,1.),in1*(.10+.60*smoothstep(R*.55,R,l)));c=mix(c,vec3(1),smoothstep(R*.34,R*.18,length(f-vec2(-R*.36,-R*.40)))*in1*.9);}
  float face=1.-smoothstep(-aa,aa,dep),v=clamp((p.y-far)/max(top-far,1.),0.,1.); // the top of the water, seen slightly from above
  vec3 fc=mix(vec3(.72,.96,1.),vec3(.34,.86,1.),v)+.16*smoothstep(.55,.8,ns(vec2(p.x*.05+u_t*.25,v*2.)));fc=mix(fc,vec3(1),smoothstep(1.8,.4,p.y-far)*.7);c=mix(c,fc,face);
  o=vec4(min(c,1.),1)*i*.96;return;}
 float i=in0*smoothstep(-aa,aa,dep);if(i<=0.){o=vec4(0);return;}
 vec3 c=mix(vec3(.25,.82,1.),vec3(.04,.36,.88),smoothstep(0.,.8,dn));float al=mix(.09,.23,dn);
 vec3 rgb=c*al+vec3(.5,.7,.7)*ray*.13+vec3(.45,.85,1.)*exp(-dep/9.)*.26;
 float line=smoothstep(2.6,1.2,dep);rgb=mix(rgb,vec3(.95,1.,1.),line*.93);al=max(al,line*.93);
 float gl=smoothstep(1.5,.6,abs(dep-6.5)+2.2*smoothstep(.60,.44,ns(vec2(p.x*.04+u_t*.18,3.1))))*.55;rgb=mix(rgb,vec3(1),gl);al=max(al,gl);
 o=vec4(min(rgb,1.),al)*i;}`;
const BV = HEAD + `layout(location=0)in vec2 a_p;layout(location=1)in vec4 a_n;layout(location=2)in vec2 a_u;layout(location=3)in vec3 a_c;layout(location=4)in vec4 a_f;layout(location=5)in vec2 a_g;
out vec2 p,u;out vec4 n,f;out vec2 g;out vec3 col;void main(){vec2 q=a_p;vec2 d=q-u_shock.xy;float l=length(d);q+=d/max(l,1.)*u_shock.w*9.*exp(-pow((l-u_shock.z)/40.,2.));p=a_p;u=a_u;n=a_n;f=a_f;g=a_g;col=a_c;vec2 s=(q*u_view.z+u_view.xy)/u_res*2.-1.;gl_Position=vec4(s.x,-s.y,0,1);}`;
const BF = HEAD + `in vec2 p,u;in vec4 n,f;in vec2 g;in vec3 col;uniform sampler2D u_bg,u_fa,u_fb;uniform int u_mat,u_under;out vec4 o;
// n = outward direction, height 0 rim to 1 middle, how joined it is. f = glow, flash, own goo, special. g = seed, type
// Matching slimes share a soft mask of their colour. Each joined blob is drawn once as a single sheet of jelly (u_under), then every slime's own shading is laid on top and fades out towards the join.
vec3 hue(float a){return .55+.45*cos(vec3(0,2.1,4.2)+a*6.283);}
void main(){if(u_corner>0.&&p.x>u_cup.x-8.&&p.y>u_cup.z&&box(p)>.5)discard;
 float own=f.z,F=own,soft=0.,fade=0.;if(u_under==1&&n.w<.01)discard;
 if(n.w>.001){vec2 fc=gl_FragCoord.xy/u_res;vec4 A=texture(u_fa,fc);float B=texture(u_fb,fc).r;int ty=int(g.y+.5);if(ty<4){F=A[ty];A[ty]=0.;}else{F=B;B=0.;}float rival=max(max(max(A.x,A.y),max(A.z,A.w)),B);fade=smoothstep(.05,.26,F-own*own*(3.-2.*own))*n.w;
  if(u_under==1?(own>.64&&fade<=0.):fade>=1.)discard; // never shade what the other layer hides
  if(u_under==1){if(F<.45||(own<.499&&F<rival+.03))discard;soft=1.;}}
 if(u_under==0&&own<.499)discard;
 float e=mix(n.z,.45,soft),s=pow(1.-clamp(n.z,0.,1.),1.35)*(1.-soft);vec2 dir=n.xy;float dl=length(dir);if(dl>.001)dir/=max(dl,1.);
 vec2 q=u*vec2(1.);float bump=(ns(u*5.+g.x*7.)-.5)*.10;vec3 N=normalize(vec3(dir*s*1.25+bump*.35,sqrt(max(.06,1.-s*s))));
 vec3 b=col;vec3 L=normalize(vec3(-.45,-.75,.62));float sp=f.w;
 if(sp>.5&&sp<1.5)b=hue(atan(u.y,u.x)/6.283+u_t*.25+length(u)*.35);
 if(u_mat==1&&sp<.5){float sw=smoothstep(-.12,.12,sin(atan(u.y,u.x)*5.+length(u)*7.));b=mix(b,vec3(1.,.97,.94),mix(sw,.5,soft)*.62);}
 if(u_mat==2&&sp<.5)b=mix(mix(b,vec3(1),.42),hue(dot(N.xy,vec2(.8,.6))*.9+g.x),.26);
 float df=clamp(dot(N,L)*.5+.5,0.,1.);vec3 dark=b*b*.62+b*.12;vec3 c=mix(dark,b*1.02,smoothstep(.10,.66,df));
 float ss=clamp(dot(N.xy,vec2(.42,.72))*1.1+.15,0.,1.);c+=(b*.8+.16)*ss*ss*.62;c+=(b*.24+.03)*smoothstep(.15,1.,e);
 if(u_mat==0){vec2 k=u*4.2+g.x*13.;vec2 id=floor(k);float r=h1(id);float d=length(fract(k)-.5-(vec2(r,h1(id+4.))-.5)*.5);float R=.05+.13*r;c+=(1.-soft)*step(.62,r)*(smoothstep(R,R-.05,d)*.16+smoothstep(.05,.0,abs(d-R+.02))*.16);}
 if(u_mat==3&&sp<2.5){vec3 R=reflect(vec3(0,0,-1),N);float hz=R.y*.9+.1*sin(R.x*6.);vec3 en=mix(vec3(.08,.09,.16),vec3(1.),smoothstep(-.05,-.35,hz));en=mix(en,vec3(.95),smoothstep(.35,.9,hz)*.6);en+=texture(u_bg,clamp(gl_FragCoord.xy/u_res+R.xy*.25,0.,1.)).rgb*.4;c=mix(b*1.15,vec3(1),.12)*en+pow(max(0.,1.-abs(hz+.02)*7.),2.)*b*.5+b*.18;}
 if(u_mat==4&&sp<2.5){vec2 k=u*2.+g.x*9.;float nb=ns(k*1.4+u_t*.08)*ns(k*3.-u_t*.05);vec3 sk=b*.20+b*nb*1.5+vec3(.9,.7,1.)*nb*nb*.8;vec2 sg=k*5.;float r=h1(floor(sg));float d=length(fract(sg)-.5);sk+=step(.72,r)*exp(-d*d*50.)*(.5+.5*sin(u_t*3.+r*50.))*1.6;c=sk+b*pow(1.-e,2.)*.9;}
 if(u_mat==5&&sp<2.5){float cr=abs(ns(u*3.4+g.x*9.+u_t*.06)-.5)*2.;float hot=smoothstep(.22,.0,cr);c=mix(b*.30+.03,mix(b*1.5,vec3(1.,.95,.6),.35),hot*(.8+.3*u_beat))+b*pow(1.-e,2.5)*.5;}
 if(u_mat==6&&sp<2.5){c=mix(c,b*1.15+.16,.45);for(int L=0;L<2;L++){float z=L==0?4.:7.;vec2 k=u*z+g.x*17.;k.y+=u_t*(L==0?.55:.8);k.x+=sin(k.y*1.7+u_t)*.12;vec2 id=floor(k);float r=h1(id+float(L)*5.);float d=length(fract(k)-.5-(vec2(r,h1(id+2.7))-.5)*.4),R=.10+.14*r;c+=step(.42,r)*(smoothstep(R,R-.06,d)*.10+smoothstep(.07,.0,abs(d-R+.03))*.42)*smoothstep(.02,.35,e);}}
 if(u_mat==7&&sp<2.5){c=mix(c,mix(b,vec3(1),.18),.35);vec2 k=u*3.9+g.x*11.;vec2 id=floor(k);float r=h1(id),r2=h1(id+6.3);vec2 f=fract(k)-.5-(vec2(r2,r)-.5)*.28;float an=r*6.283;f=mat2(cos(an),-sin(an),sin(an),cos(an))*f;float d=length(vec2(max(abs(f.x)-.17,0.),f.y))-.085;vec3 sc=r2<.34?vec3(1.):r2<.67?vec3(1.,.93,.45):vec3(.62,.95,1.);c=mix(c,c*.55,smoothstep(.06,-.02,d-.02)*.5*step(.2,r));c=mix(c,sc,smoothstep(.02,-.02,d)*step(.2,r)*smoothstep(.02,.2,e));}
 if(u_mat==8&&sp<2.5){c=c*.86+b*.08;for(int L=0;L<2;L++){vec2 k=u*(L==0?13.:21.)+g.x*19.;vec2 id=floor(k);float r=h1(id+float(L)*3.);float d=length(fract(k)-.5);float tw=pow(.5+.5*sin(u_t*1.6+r*50.+dot(N.xy,vec2(5.,7.))),5.);c+=step(.38,r)*smoothstep(.42,.12,d)*(tw*1.1+.10)*mix(vec3(1.),b+.25,r);}}
 vec2 rf=gl_FragCoord.xy/u_res+vec2(N.x,-N.y)*.07;c=mix(c,texture(u_bg,rf).rgb*b*1.5+b*.35,(u_mat==0?.20:.10)*(1.-step(2.5,float(u_mat))));
 float fr=pow(1.-N.z,2.4);c+=mix(b,vec3(1),.4)*fr*.2*(1.-soft);
 vec3 H=normalize(L+vec3(0,0,1));float spc=pow(max(dot(N,H),0.),70.);vec2 wq=N.xy-vec2(-.42,-.60);vec2 wr=mat2(.86,-.5,.5,.86)*wq;float win=smoothstep(.05,-.02,length(max(abs(wr)-vec2(.17,.045),0.))-.055)*(.8+.2*smoothstep(-.12,.12,wr.x));float win2=smoothstep(.055,.03,length(N.xy-vec2(-.76,-.20)));c+=vec3(.9,.97,1.)*smoothstep(.72,.86,dot(N.xy,vec2(.55,.83)))*smoothstep(.02,.16,e)*.28*(1.-soft);float thin=smoothstep(.11,.055,fwidth(n.z)*u_view.z);c=mix(c,vec3(1),thin*min(1.,win*.86+win2*.7+spc*.3)*(1.-soft*.8)*(u_mat==5?.35:1.));
 float edge=u_under==1?smoothstep(.49,.62,F):smoothstep(.0,.09,n.z);c=mix(mix(b*b*.55+b*.05,c,soft),c,.35+.65*edge);
 float pu=.5+.5*sin(u_t*(5.+f.x*5.));c=mix(c,vec3(1),f.x*(.10+.32*pu)*pow(1.-e,4.)*(1.-soft));c=mix(c,vec3(1),f.y);
 float aa=max(fwidth(n.z),.002),al=u_under==1?smoothstep(.46,.54,F)*min(1.,n.w*3.):smoothstep(0.,aa*1.6,n.z)*(1.-fade);o=vec4(c,1)*al;}`;
const FF = HEAD + `in vec2 p,u;in vec4 n,f;in vec2 g;in vec3 col;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){int t=int(g.y+.5);if(f.z<.499)discard;float v=1.;a=vec4(t==0?v:0.,t==1?v:0.,t==2?v:0.,t==3?v:0.);b=vec4(t==4?v:0.,0,0,0);}`;
const BLUR = HEAD + `in vec2 p;uniform sampler2D u_fa,u_fb;uniform vec2 u_dir;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){vec2 f=gl_FragCoord.xy/u_res;a=vec4(0);b=vec4(0);float w=0.;for(int i=-3;i<=3;i++){float x=float(i)/3.,k=exp(-x*x*2.2);vec2 q=f+u_dir*x;a+=texture(u_fa,q)*k;b+=texture(u_fb,q)*k;w+=k;}a/=w;b/=w;}`;
const DV = HEAD + `layout(location=0)in vec2 a_p;layout(location=1)in vec2 a_q;layout(location=2)in vec4 a_c;layout(location=3)in float a_k;out vec2 q,p;out vec4 c;flat out float k;void main(){q=a_q;c=a_c;k=a_k;p=a_p;vec2 s=(a_p*u_view.z+u_view.xy)/u_res*2.-1.;gl_Position=vec4(s.x,-s.y,0,1);}`;
const DF = HEAD + `in vec2 q,p;in vec4 c;flat in float k;out vec4 o;void main(){float r=length(q);if(r>1.)discard;
 if(k<.5){float z=sqrt(1.-r*r);vec3 N=vec3(q,z);float d=clamp(dot(N,normalize(vec3(-.45,-.75,.6)))*.5+.5,0.,1.);vec3 b=mix(c.rgb*c.rgb*.5,c.rgb,smoothstep(.15,.75,d));b+=c.rgb*.6*pow(max(0.,dot(q,vec2(.4,.75))),2.);b=mix(b,vec3(1),smoothstep(.3,.2,length(q-vec2(-.35,-.42))));o=vec4(b,1)*c.a*smoothstep(1.,.86,r);}
 else if(k<1.5){float g=pow(1.-r,2.);o=vec4(c.rgb*g*c.a,0);}
 else if(k<2.5){float g=exp(-pow((r-.86)/.07,2.));o=vec4(c.rgb*g*c.a,0);}
 else if(k>3.5){if(k<4.5){float g=c.a*pow(1.-r,1.3);o=vec4(c.rgb*g,g);}else{float in1=1.-smoothstep(.95,1.,r),rim=smoothstep(.72,.98,r);float g=(.26+.5*rim*rim)*in1;vec2 w=q-vec2(-.5,-.62);g+=.55*smoothstep(.16,.08,length(w*vec2(.9,1.2)))*in1;o=vec4(vec3(1),1)*min(g,1.)*c.a;}}
 else{vec2 a=abs(q);float g=max(0.,1.-a.x*a.y*60.)*pow(1.-r,2.);o=vec4(c.rgb*g*c.a,0);}}`;

class GL {
  constructor(cv) {
    const g = this.g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!g) throw Error('no webgl2'); this.cv = cv;
    const mk = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = g.getUniformLocation(p, a); } return { p, u }; };
    this.pBg = mk(QUAD, BG); this.pBlit = mk(QUAD, BLIT); this.pCup = mk(QUAD, CUP); this.pBody = mk(BV, BF); this.pDisc = mk(DV, DF); this.pField = mk(BV, FF); this.pBlur = mk(QUAD, BLUR); this.fl = [3, 6, 6].map(z => ({ z, f: g.createFramebuffer(), t: [g.createTexture(), g.createTexture()] }));
    this.vq = g.createVertexArray(); this.vb = this.vao([[2], [4], [2], [3], [4], [2]]); this.vd = this.vao([[2], [2], [4], [1]]);
    this.ib = g.createBuffer(); this.fb = g.createFramebuffer(); this.tx = g.createTexture(); this.v = new Float32Array(17 * 30000); this.i = new Uint16Array(150000); this.j = new Uint16Array(150000); this.d = new Float32Array(9 * 6 * 1400); this.clear(); this.pics = []; GL.list.push(this); if (GL.art) this.paint(GL.art);
  }
  paint(imgs) { const g = this.g; g.activeTexture(g.TEXTURE1); this.pics = imgs.map(im => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }); g.activeTexture(g.TEXTURE0); }
  world(s) { // hands the painted worlds to the background, stretched only if the screen is wider or taller than the picture
    const g = this.g, u = this.pBg.u, A = this.pics[s.wa], B = this.pics[s.wb], x0 = -s.ox / s.k, x1 = (s.w - s.ox) / s.k, y0 = -s.oy / s.k, y1 = (s.h - s.oy) / s.k; g.uniform1i(u.u_ia, 1); g.uniform1i(u.u_ib, 2); g.uniform2f(u.u_has, A ? 1 : 0, B ? 1 : 0);
    g.uniform1f(u.u_par, s.par || 0); g.uniform1f(u.u_fit, Math.max(1, (200 - x0) / 578, (x1 - 200) / 578, (560 - y0) / 646, (y1 - 560) / 286)); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, A || this.tx0 || (this.tx0 = g.createTexture())); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, B || this.tx0 || (this.tx0 = g.createTexture())); g.activeTexture(g.TEXTURE0);
  }
  vao(parts) { const g = this.g, a = g.createVertexArray(), b = g.createBuffer(), n = parts.reduce((x, p) => x + p[0], 0); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); let o = 0; parts.forEach(([s], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, s, g.FLOAT, false, n * 4, o * 4); o += s; }); return { a, b }; }
  clear() { this.nv = 0; this.ni = 0; this.nj = 0; this.nd = 0; }
  // one slime: a smoothed outline, an inner ring and a middle point
  body(b, o = {}) {
    const n = b.n, X = b.dx || b.x, Y = b.dy || b.y, S = n > 15 ? 3 : 4, m = n * S, v = this.v, base = this.nv; if (base + m * 3 + 2 > 29900) return; const T = TYPES[b.type], c = COL[b.type];
    const px = GL.px, py = GL.py, us = GL.us, vs = GL.vs; let k = 0, R = 34 * b.s;
    for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, d = (i + 1) % n, e = (i + 2) % n; for (let j = 0; j < S; j++, k++) { const t = j / S, t2 = t * t, t3 = t2 * t, w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2; px[k] = X[a] * w0 + X[i] * w1 + X[d] * w2 + X[e] * w3; py[k] = Y[a] * w0 + Y[i] * w1 + Y[d] * w2 + Y[e] * w3; us[k] = (b.ox[a] * w0 + b.ox[i] * w1 + b.ox[d] * w2 + b.ox[e] * w3) / R; vs[k] = (b.oy[a] * w0 + b.oy[i] * w1 + b.oy[d] * w2 + b.oy[e] * w3) / R; } }
    const glow = b.size >= 4 ? 1 : b.size >= 3 ? .45 : 0, flash = Math.min(.42, (b.pop || 0) * 1.4) + (o.flash || 0), sp = b.type === RAINBOW ? 1 : b.type === BOMB ? 3 : 0, join = o.join && b.type < 5 ? b.join || 0 : 0, seed = (b.id * .37) % 1, cx = b.dx ? b.ux : b.cx, cy = b.dy ? b.uy : b.cy;
    let q = base * 17; const put = (x, y, nx, ny, e, goo, u, w) => { v[q++] = x; v[q++] = y; v[q++] = nx; v[q++] = ny; v[q++] = e; v[q++] = join; v[q++] = u; v[q++] = w; v[q++] = c[0]; v[q++] = c[1]; v[q++] = c[2]; v[q++] = glow; v[q++] = flash; v[q++] = goo; v[q++] = sp; v[q++] = seed; v[q++] = b.type; };
    // rings: a skirt of goo 8 outside the slime, its rim, and where it is fully thick
    for (const [e, z, goo, out] of [[0, 1.025, 0, 8], [0, 1.025, .5, 0], [.42, .74, 1, 0]]) for (let i = 0; i < m; i++) { const a = (i + m - 1) % m, d = (i + 1) % m, tx = px[d] - px[a], ty = py[d] - py[a], l = Math.hypot(tx, ty) || 1; put(cx + (px[i] - cx) * z + ty / l * out, cy + (py[i] - cy) * z - tx / l * out, ty / l, -tx / l, e, goo, us[i] * z, vs[i] * z); }
    put(cx, cy, 0, 0, 1, 1, 0, 0);
    const I = this.i, U = this.j, quad = (A, o, h) => { for (let i = 0; i < m; i++) { const d = (i + 1) % m, a = base + h * m + i, b2 = base + h * m + d; A[o++] = a; A[o++] = b2; A[o++] = a + m; A[o++] = b2; A[o++] = b2 + m; A[o++] = a + m; } return o; };
    let ni = quad(I, this.ni, 1); for (let i = 0; i < m; i++) { I[ni++] = base + 2 * m + i; I[ni++] = base + 2 * m + (i + 1) % m; I[ni++] = base + 3 * m; }
    if (join > 0) this.nj = quad(U, quad(U, this.nj, 0), 1); // the shared sheet only ever shows near the edges
    this.ni = ni; this.nv = base + 3 * m + 1;
  }
  // a soft mask of every joined slime, one channel per colour: drawn at half size, then blurred smooth
  field(s) {
    if (!this.ni) return; const g = this.g, bind = t => { t.forEach((x, i) => { g.activeTexture(g.TEXTURE3 + i); g.bindTexture(g.TEXTURE_2D, x); }); g.activeTexture(g.TEXTURE0); }, none = [null, null];
    if (this.fw !== s.w || this.fh !== s.h) { this.fw = s.w; this.fh = s.h; for (const L of this.fl) { L.w = Math.max(2, Math.round(s.w / L.z)); L.h = Math.max(2, Math.round(s.h / L.z)); g.bindFramebuffer(g.FRAMEBUFFER, L.f); L.t.forEach((t, i) => { g.activeTexture(g.TEXTURE3 + i); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, L.w, L.h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0); }); g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); } }
    const [M, A, B] = this.fl, to = L => { g.bindFramebuffer(g.FRAMEBUFFER, L.f); g.viewport(0, 0, L.w, L.h); }, R = 8.5 * s.k; bind(none); to(M); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.blendFunc(g.ONE, g.ONE); g.blendEquation(g.MAX); this.flushBodies(s, this.pField); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND); g.bindVertexArray(this.vq);
    for (const [from, L, x, y] of [[M, A, R / s.w, 0], [A, B, 0, R / s.h]]) { bind(none); to(L); g.enable(g.SCISSOR_TEST); { const q = L.w / s.w, x0 = Math.max(0, Math.floor((s.ox + (s.cup[0] - 20) * s.k) * q)), y0 = Math.max(0, Math.floor((s.h - s.oy - (s.cup[3] + 20) * s.k) * q)); g.scissor(x0, y0, Math.ceil((s.cup[1] - s.cup[0] + 40) * s.k * q), L.h); } bind(from.t); this.use(this.pBlur, { ...s, w: L.w, h: L.h }); g.uniform2f(this.pBlur.u.u_dir, x, y); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.SCISSOR_TEST); }
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, s.w, s.h); bind(B.t); this.joined = true;
  }
  disc(x, y, r, c, a, k = 0, ry = r) { if (this.nd > 1390) return; const d = this.d; let q = this.nd++ * 54; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) { d[q++] = x + i * r; d[q++] = y + j * ry; d[q++] = i; d[q++] = j; d[q++] = c[0]; d[q++] = c[1]; d[q++] = c[2]; d[q++] = a; d[q++] = k; } }
  use(P, s) { const g = this.g, u = P.u, r = (n, f, ...a) => u[n] !== undefined && g[f](u[n], ...a); g.useProgram(P.p); r('u_res', 'uniform2f', s.w, s.h); r('u_view', 'uniform3f', s.ox, s.oy, s.k); r('u_t', 'uniform1f', s.t % 900); r('u_beat', 'uniform1f', s.beat || 0); r('u_fever', 'uniform1f', s.fever || 0); const A = WORLDS[s.wa], B = WORLDS[s.wb]; r('u_a', 'uniform3fv', [...A.c.flat(), ...A.a]); r('u_b', 'uniform3fv', [...B.c.flat(), ...B.a]); r('u_m', 'uniform2f', A.m, B.m); r('u_wipe', 'uniform1f', s.wipe); r('u_shock', 'uniform4f', ...(s.shock || [0, 0, 0, 0])); const c = s.cup; r('u_cup', 'uniform4f', c[0], c[1], c[2], c[3]); r('u_corner', 'uniform1f', c[4]); r('u_bg', 'uniform1i', 0); r('u_fa', 'uniform1i', 3); r('u_fb', 'uniform1i', 4); r('u_mat', 'uniform1i', s.mat || 0); }
  flushBodies(s, P = this.pBody) { if (!this.ni) return; const g = this.g; this.use(P, s); g.bindVertexArray(this.vb.a); g.bindBuffer(g.ARRAY_BUFFER, this.vb.b); g.bufferData(g.ARRAY_BUFFER, this.v.subarray(0, this.nv * 17), g.STREAM_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, this.i.subarray(0, this.ni), g.STREAM_DRAW); if (P === this.pBody) { if (this.joined) { this.joined = false; g.uniform1i(P.u.u_under, 1); g.bufferData(g.ELEMENT_ARRAY_BUFFER, this.j.subarray(0, this.nj), g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, this.nj, g.UNSIGNED_SHORT, 0); g.bufferData(g.ELEMENT_ARRAY_BUFFER, this.i.subarray(0, this.ni), g.DYNAMIC_DRAW); } g.uniform1i(P.u.u_under, 0); } g.drawElements(g.TRIANGLES, this.ni, g.UNSIGNED_SHORT, 0); this.nv = this.ni = this.nj = 0; }
  flushDiscs(s) { if (!this.nd) return; const g = this.g; this.use(this.pDisc, s); g.bindVertexArray(this.vd.a); g.bindBuffer(g.ARRAY_BUFFER, this.vd.b); g.bufferData(g.ARRAY_BUFFER, this.d.subarray(0, this.nd * 54), g.STREAM_DRAW); g.drawArrays(g.TRIANGLES, 0, this.nd * 6); this.nd = 0; }
  begin(s) { // background is drawn small, then stretched: soft, cheap, and slimes can refract it
    const g = this.g, z = this.pics.length ? 1.6 : 3, w = Math.max(2, Math.round(s.w / z)), h = Math.max(2, Math.round(s.h / z)); if (this.tw !== w || this.th !== h) { this.tw = w; this.th = h; g.bindTexture(g.TEXTURE_2D, this.tx); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tx, 0); }
    g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, w, h); this.use(this.pBg, { ...s, w, h, ox: s.ox * w / s.w, oy: s.oy * h / s.h, k: s.k * w / s.w }); this.world(s); g.bindVertexArray(this.vq); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, s.w, s.h); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tx); this.use(this.pBlit, s); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  cup(s, mode, lv = 0, waves) { const g = this.g, u = this.pCup.u; this.use(this.pCup, s); g.uniform1i(u.u_mode, mode); if (mode) { g.uniform1f(u.u_lv, lv); g.uniform1fv(u.u_h, waves); } g.bindVertexArray(this.vq); g.drawArrays(g.TRIANGLES, 0, 3); }
}
GL.px = new Float32Array(120); GL.py = new Float32Array(120); GL.us = new Float32Array(120); GL.vs = new Float32Array(120);
GL.list = []; GL.art = null;
const loadWorlds = async list => { try { const im = await Promise.all(list.map(async s => { const i = new Image(); i.src = s; await i.decode(); return i; })); GL.art = Pic.art = im; for (const g of GL.list) if (!g.g.isContextLost()) g.paint(im); } catch (e) { console.warn('Plain worlds:', e.message); } };
window.Pic = { GL, WORLDS, LOOKS, COL, hex, loadWorlds };
})();
