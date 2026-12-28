// Slime Drop: the 3D-looking picture. Slimes are soft 2D outlines, lit here as if they were domes of jelly.
(function () {
const { TYPES, CFG, RAINBOW, BOMB } = Slime;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const COL = ['#6fe01f', '#ffa60d', '#12b4ff', '#ff2f74', '#8d4dff', '#ffffff', '#2b2440'].map(hex);
const WORLDS = [
  { n: 'Tide Pool', c: ['#02263a', '#056a7c', '#19c9a4'], a: '#ffe04d', m: 0, root: 45, scale: [0, 3, 5, 7, 10] },
  { n: 'Magma Lounge', c: ['#2c0610', '#a81c22', '#ff9238'], a: '#ffe28a', m: 1, root: 43, scale: [0, 3, 5, 6, 10] },
  { n: 'Frost Crypt', c: ['#0a1f5c', '#2f7fd6', '#bff0ff'], a: '#ff8fd0', m: 2, root: 48, scale: [0, 2, 4, 7, 9] },
  { n: 'Spore Garden', c: ['#0b2b24', '#2f7d2f', '#d9ee46'], a: '#ff5fa2', m: 3, root: 41, scale: [0, 2, 3, 7, 10] },
  { n: 'Midnight Candy', c: ['#1b0a45', '#8a2bb5', '#ff7cc0'], a: '#6ff3ff', m: 4, root: 46, scale: [0, 3, 5, 7, 10] },
].map(w => ({ ...w, c: w.c.map(hex), a: hex(w.a), css: w.a }));
const LOOKS = [['jelly', 'Jelly', 0], ['candy', 'Candy swirl', 120], ['pearl', 'Pearl', 260], ['chrome', 'Liquid metal', 450], ['galaxy', 'Galaxy', 700], ['lava', 'Molten', 1000]];

const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec2 u_res;uniform vec3 u_view;uniform float u_t,u_beat,u_fever;uniform vec3 u_a[4],u_b[4];uniform vec2 u_m;uniform float u_wipe;uniform vec4 u_shock;uniform vec4 u_cup;uniform float u_corner;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float box(vec2 p){vec2 c=vec2((u_cup.x+u_cup.y)*.5,(u_cup.z+u_cup.w)*.5),h=vec2((u_cup.y-u_cup.x)*.5,(u_cup.w-u_cup.z)*.5);vec2 q=abs(p-c)-h;float r=p.y>c.y?u_corner:0.;q+=r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
`;
const QUAD = HEAD + `out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0,1);p=vec2(q.x*u_res.x,(1.-q.y)*u_res.y);p=(p-u_view.xy)/u_view.z;}`;
const BG = HEAD + `in vec2 p;out vec4 o;
void main(){vec2 q=p;vec2 sd=q-u_shock.xy;float sl=length(sd);q-=sd/max(sl,1.)*u_shock.w*26.*exp(-pow((sl-u_shock.z)/34.,2.));
 float w=smoothstep(u_wipe-50.,u_wipe+50.,length(q-vec2(234,430)));vec3 c0=mix(u_b[0],u_a[0],w),c1=mix(u_b[1],u_a[1],w),c2=mix(u_b[2],u_a[2],w),ac=mix(u_b[3],u_a[3],w);float m=w>.5?u_m.x:u_m.y;
 float y=q.y/760.;vec3 c=mix(c0,c1,smoothstep(-.1,.75,y));c=mix(c,c2,smoothstep(.55,1.15,y)*.8);
 vec2 g=(q-vec2(234,400))/vec2(300,330);c+=c1*exp(-dot(g,g)*1.6)*(.36+.05*u_beat);
 float a=atan(q.y-430.,q.x-234.);float ray=pow(.5+.5*sin(a*9.+u_t*.25+ns(vec2(a*3.,u_t*.2))*3.),3.);c+=c2*ray*.10*(1.-smoothstep(200.,900.,length(q-vec2(234,430))));
 for(int i=0;i<3;i++){float f=float(i),z=1.-f*.27;vec3 k=mix(c0*.75,c1,.42-f*.17);
  float x=q.x*z/62.+f*7.3;float dr=ns(vec2(x,f*9.))*ns(vec2(x*2.3,f*3.))*(150.-f*22.)+sin(u_t*.5+x*2.)*4.;float top=dr*1.5-26.+f*-22.;c=mix(c,k,1.-smoothstep(top-3.,top+3.+f*2.,q.y));
  float bt=760.-ns(vec2(x*.8+31.,f*5.))*(190.-f*42.)+f*22.;vec3 kb=mix(c1*.7,c0,.2+f*.36);kb=mix(kb,c2,.22*exp(-(q.y-bt)/26.));c=mix(c,kb,smoothstep(bt-3.,bt+3.+f*2.,q.y));}
 for(int L=0;L<2;L++){float s=L==0?86.:142.;vec2 d=m<.5?vec2(0,26):m<1.5?vec2(8,44):m<2.5?vec2(-12,-34):m<3.5?vec2(14,12):vec2(3,2);vec2 u=q+d*u_t*(L==0?1.:.55);u.x+=sin(u_t*.7+q.y*.012)*14.;vec2 id=floor(u/s),f=fract(u/s)-.5;float r=h1(id+float(L)*9.);vec2 off=(vec2(h1(id+3.1),h1(id+7.7))-.5)*.55;float R=(.03+.09*r*r)*(m>3.5?.55:1.);float dd=length(f-off);
  float ring=m<.5?smoothstep(R,R-.03,dd)*(.18+.8*smoothstep(R-.045,R,dd)):exp(-dd*dd/(R*R)*1.4);float tw=.5+.5*sin(u_t*(1.+r*3.)+r*40.);c+=mix(ac,vec3(1),.35)*ring*(m<.5?.18:.26)*(m<.5?1.:tw)*step(.35,r);}
 if(u_fever>0.){float r=length(q-vec2(234,430));vec3 hv=.55+.45*cos(vec3(0,2.1,4.2)+a*2.+u_t*4.-r*.01);float sp=smoothstep(-.35,.35,sin(a*10.-u_t*3.+r*.012));c=mix(c,hv*(.45+.55*sp)*(1.+.3*u_beat),u_fever*.5);}
 c*=1.+.02*u_beat;c*=1.-.42*pow(length((p-vec2(200,380))/vec2(max(420.,u_res.x/u_view.z*.62),620)),2.2);o=vec4(c,1);}`;
const BLIT = HEAD + `in vec2 p;uniform sampler2D u_bg;out vec4 o;void main(){vec2 f=gl_FragCoord.xy/u_res;o=texture(u_bg,f);}`;
const CUP = HEAD + `in vec2 p;uniform sampler2D u_bg;uniform int u_mode;uniform float u_lv,u_surge;uniform float u_h[22];uniform vec3 u_j;out vec4 o;
void main(){float d=box(p);float aa=.7;
 if(u_mode==0){float i=1.-smoothstep(-aa,aa,d);vec2 f=gl_FragCoord.xy/u_res;vec3 b=texture(u_bg,(f-.5)*.86+.5).rgb;b*=mix(.34,.17,u_fever);b+=vec3(.02,.03,.06);float e=exp(d/16.);b+=vec3(.5,.75,.9)*e*.16;b*=1.-.35*smoothstep(500.,176.,p.y)*.5;o=vec4(b,1)*i*.93;return;}
 // slime juice: one thick, glossy goo in the colour of the last burst (u_j)
 float x=clamp((p.x-u_cup.x)/(u_cup.y-u_cup.x),0.,1.)*21.;int k=int(min(floor(x),20.));float wv=mix(u_h[k],u_h[k+1],smoothstep(0.,1.,x-float(k)));
 float fade=min(1.,u_lv/16.);wv+=3.2*sin(p.x*.038+u_t*.55)+2.4*sin(p.x*.071-u_t*.4+1.7)+1.2*sin(p.x*.13+u_t*.7);
 float wall=min(p.x-u_cup.x,u_cup.y-p.x);float cling=(13.+4.*sin(u_t*.5+p.x*.3))*exp(-max(wall,0.)/7.); // creeps up the glass
 float top=u_cup.w-u_lv+(wv-cling)*fade,far=top-(8.+2.*sin(u_t*.6+p.x*.05+2.))*fade,dep=p.y-top,in0=1.-smoothstep(-aa,aa,d);
 vec2 q=p*.017+vec2(0.,-u_t*.035);vec2 wp=vec2(ns(q*1.6+u_t*.05),ns(q*1.6+7.3-u_t*.04));float sw=ns(q*vec2(1.3,2.1)+wp*2.2);float dn=clamp(dep/240.,0.,1.);
 vec3 lit=mix(u_j,vec3(1),.34),dark=u_j*u_j*.42+u_j*.20;
 if(u_mode==1){
  float i=in0*smoothstep(-aa,aa,p.y-far);if(i<=0.){o=vec4(0);return;}
  vec3 c=mix(u_j*.92,dark,smoothstep(0.,1.05,dn));c=mix(c,lit*.86,smoothstep(.50,.72,sw)*(.52-.22*dn));c=mix(c,dark,smoothstep(.46,.2,sw)*.45); // lazy marbled swirls
  c+=u_j*exp(-dep/26.)*.30;c+=lit*exp(d/7.)*.22;
  for(int L=0;L<2;L++){float s=L==0?74.:43.;vec2 b=p+vec2(sin(p.y*.03+u_t*.6+float(L))*2.5,u_t*(L==0?6.:4.));vec2 id=floor(b/s);float r=h1(id+float(L)*7.),r2=h1(id+5.);if(r<.70)continue;vec2 f=fract(b/s)-.5-(vec2(r2,h1(id+9.))-.5)*.4;float R=.10+.16*r2,l=length(f),px=1.2/s,in1=smoothstep(R+px,R-px,l)*smoothstep(6.,20.,dep);
   vec3 bc=mix(u_j*.9,lit,.35+.65*smoothstep(R*.45,R,l));c=mix(c,bc,in1*.62);c=mix(c,vec3(1),smoothstep(R*.30,R*.16,length(f-vec2(-R*.36,-R*.40)))*in1*.85);}
  float face=1.-smoothstep(-aa,aa,dep);c=mix(c,mix(lit,u_j,smoothstep(-8.,1.,dep)*.55),face);
  o=vec4(min(c,1.),1)*i*.97;return;}
 float i=in0*smoothstep(-aa,aa,dep);if(i<=0.){o=vec4(0);return;}
 // in front: a light tint so slimes stay readable, then a fat shiny lip along the top
 float dr=pow(ns(vec2(p.x*.055+u_t*.03,1.7)),2.)*30.+pow(ns(vec2(p.x*.11,u_t*.12+4.)),3.)*12.,edge=7.+dr*min(1.,u_lv/50.); // the lip hangs down in slow drips
 float lip=1.-smoothstep(edge-1.6,edge+.6,dep);float al=mix(.10,.26,dn);vec3 c=mix(u_j,dark,dn*.7);
 c=mix(c,mix(mix(lit,u_j,smoothstep(0.,9.,dep)),u_j*.78,smoothstep(edge-6.,edge,dep)*.7),lip);al=max(al,lip*.80);
 float gl=smoothstep(2.5,1.3,abs(dep-4.8)+3.*smoothstep(.62,.44,ns(vec2(p.x*.045+u_t*.10,3.1))));float under=smoothstep(2.6,0.,abs(dep-edge-2.))*.26;
 c=mix(c,dark,under*(1.-gl));al=max(al,under);c=mix(c,vec3(1),gl*.92);al=max(al,gl*.92);
 float side=smoothstep(3.2,1.6,abs(wall-11.))*smoothstep(16.,34.,dep)*smoothstep(0.,30.,u_lv-dep-26.)*.34;c=mix(c,vec3(1),side);al=max(al,side);
 o=vec4(min(c,1.),1)*al*i;}`;
const BV = HEAD + `layout(location=0)in vec2 a_p;layout(location=1)in vec4 a_n;layout(location=2)in vec2 a_u;layout(location=3)in vec3 a_c;layout(location=4)in vec4 a_f;layout(location=5)in vec2 a_g;
out vec2 p,u;out vec4 n,f;out vec2 g;out vec3 col;void main(){vec2 q=a_p;vec2 d=q-u_shock.xy;float l=length(d);q+=d/max(l,1.)*u_shock.w*9.*exp(-pow((l-u_shock.z)/40.,2.));p=a_p;u=a_u;n=a_n;f=a_f;g=a_g;col=a_c;vec2 s=(q*u_view.z+u_view.xy)/u_res*2.-1.;gl_Position=vec4(s.x,-s.y,0,1);}`;
const BF = HEAD + `in vec2 p,u;in vec4 n,f;in vec2 g;in vec3 col;uniform sampler2D u_bg;uniform int u_mat;out vec4 o;
// n = outward direction, height 0 rim to 1 middle, seam softness. f = glow, flash, unused, special. g = seed, grey
vec3 hue(float a){return .55+.45*cos(vec3(0,2.1,4.2)+a*6.283);}
void main(){if(u_corner>0.&&p.x>u_cup.x-8.&&p.y>u_cup.z&&box(p)>.5)discard;
 float e=n.z,soft=n.w,s=pow(1.-clamp(e,0.,1.),1.35)*(1.-soft*.9);vec2 dir=n.xy;float dl=length(dir);if(dl>.001)dir/=max(dl,1.);
 vec2 q=u*vec2(1.);float bump=(ns(u*5.+g.x*7.)-.5)*.10;vec3 N=normalize(vec3(dir*s*1.25+bump*.35,sqrt(max(.06,1.-s*s))));
 vec3 b=col;vec3 L=normalize(vec3(-.45,-.75,.62));float sp=f.w;
 if(sp>.5&&sp<1.5)b=hue(atan(u.y,u.x)/6.283+u_t*.25+length(u)*.35);
 if(u_mat==1&&sp<.5){float sw=smoothstep(-.12,.12,sin(atan(u.y,u.x)*5.+length(u)*7.));b=mix(b,vec3(1.,.97,.94),sw*.62);}
 if(u_mat==2&&sp<.5)b=mix(mix(b,vec3(1),.42),hue(dot(N.xy,vec2(.8,.6))*.9+g.x),.26);
 b=mix(b,vec3(.60,.58,.66),g.y);
 float df=clamp(dot(N,L)*.5+.5,0.,1.);vec3 dark=b*b*.55+b*.08;vec3 c=mix(dark,b,smoothstep(.12,.72,df));
 float ss=clamp(dot(N.xy,vec2(.42,.72))*1.1+.15,0.,1.);c+=(b*.75+.10)*ss*ss*(.44+.06*u_beat);c+=b*.22*smoothstep(.2,1.,e);if(u.x>5.)c+=b*.16+.03;
 if(u_mat==0){vec2 k=u*4.2+g.x*13.;vec2 id=floor(k);float r=h1(id);float d=length(fract(k)-.5-(vec2(r,h1(id+4.))-.5)*.5);float R=.05+.13*r;c+=step(.62,r)*(smoothstep(R,R-.05,d)*.16+smoothstep(.05,.0,abs(d-R+.02))*.16);}
 if(u_mat==3&&sp<2.5){vec3 R=reflect(vec3(0,0,-1),N);float hz=R.y*.9+.1*sin(R.x*6.);vec3 en=mix(vec3(.08,.09,.16),vec3(1.),smoothstep(-.05,-.35,hz));en=mix(en,vec3(.95),smoothstep(.35,.9,hz)*.6);en+=texture(u_bg,clamp(gl_FragCoord.xy/u_res+R.xy*.25,0.,1.)).rgb*.4;c=mix(b*1.15,vec3(1),.12)*en+pow(max(0.,1.-abs(hz+.02)*7.),2.)*b*.5+b*.18;}
 if(u_mat==4&&sp<2.5){vec2 k=u*2.+g.x*9.;float nb=ns(k*1.4+u_t*.08)*ns(k*3.-u_t*.05);vec3 sk=b*.20+b*nb*1.5+vec3(.9,.7,1.)*nb*nb*.8;vec2 sg=k*5.;float r=h1(floor(sg));float d=length(fract(sg)-.5);sk+=step(.72,r)*exp(-d*d*50.)*(.5+.5*sin(u_t*3.+r*50.))*1.6;c=sk+b*pow(1.-e,2.)*.9;}
 if(u_mat==5&&sp<2.5){float cr=abs(ns(u*3.4+g.x*9.+u_t*.06)-.5)*2.;float hot=smoothstep(.22,.0,cr);c=mix(b*.30+.03,mix(b*1.5,vec3(1.,.95,.6),.35),hot*(.8+.3*u_beat))+b*pow(1.-e,2.5)*.5;}
 vec2 rf=gl_FragCoord.xy/u_res+vec2(N.x,-N.y)*.07;c=mix(c,texture(u_bg,rf).rgb*1.3+b*.25,.10*(1.-step(2.5,float(u_mat))));
 float fr=pow(1.-N.z,2.4);c+=mix(b,vec3(1),.4)*fr*.2*(1.-soft);
 vec3 H=normalize(L+vec3(0,0,1));float spc=pow(max(dot(N,H),0.),70.);vec2 wq=N.xy-vec2(-.42,-.60);float win=smoothstep(.17,.13,length(wq*vec2(.75,1.25)));float win2=smoothstep(.06,.035,length(N.xy-vec2(-.68,-.32)));c=mix(c,vec3(1),min(1.,win*.86+win2*.7+spc*.3)*(1.-soft*.8)*(u_mat==5?.35:1.));
 float edge=smoothstep(.0,.09,e);c*=mix(mix(.52,1.,soft),1.,edge);
 float pu=.5+.5*sin(u_t*(5.+f.x*5.));c=mix(c,vec3(1),f.x*(.10+.32*pu)*pow(1.-e,4.)*(1.-soft));c=mix(c,vec3(1),f.y);
 float aa=max(fwidth(e),.002);float al=u.x>5.?smoothstep(0.,.75,e)*.85:smoothstep(0.,aa*1.6,e);o=vec4(c,1)*al;}`;
const DV = HEAD + `layout(location=0)in vec2 a_p;layout(location=1)in vec2 a_q;layout(location=2)in vec4 a_c;layout(location=3)in float a_k;out vec2 q,p;out vec4 c;flat out float k;void main(){q=a_q;c=a_c;k=a_k;p=a_p;vec2 s=(a_p*u_view.z+u_view.xy)/u_res*2.-1.;gl_Position=vec4(s.x,-s.y,0,1);}`;
const DF = HEAD + `in vec2 q,p;in vec4 c;flat in float k;out vec4 o;void main(){float r=length(q);if(r>1.)discard;
 if(k<.5){float z=sqrt(1.-r*r);vec3 N=vec3(q,z);float d=clamp(dot(N,normalize(vec3(-.45,-.75,.6)))*.5+.5,0.,1.);vec3 b=mix(c.rgb*c.rgb*.5,c.rgb,smoothstep(.15,.75,d));b+=c.rgb*.6*pow(max(0.,dot(q,vec2(.4,.75))),2.);b=mix(b,vec3(1),smoothstep(.3,.2,length(q-vec2(-.35,-.42))));o=vec4(b,1)*c.a*smoothstep(1.,.86,r);}
 else if(k<1.5){float g=pow(1.-r,2.);o=vec4(c.rgb*g*c.a,0);}
 else if(k<2.5){float g=exp(-pow((r-.86)/.07,2.));o=vec4(c.rgb*g*c.a,0);}
 else{vec2 a=abs(q);float g=max(0.,1.-a.x*a.y*60.)*pow(1.-r,2.);o=vec4(c.rgb*g*c.a,0);}}`;

class GL {
  constructor(cv) {
    const g = this.g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!g) throw Error('no webgl2'); this.cv = cv;
    const mk = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = g.getUniformLocation(p, a); } return { p, u }; };
    this.pBg = mk(QUAD, BG); this.pBlit = mk(QUAD, BLIT); this.pCup = mk(QUAD, CUP); this.pBody = mk(BV, BF); this.pDisc = mk(DV, DF);
    this.vq = g.createVertexArray(); this.vb = this.vao([[2], [4], [2], [3], [4], [2]]); this.vd = this.vao([[2], [2], [4], [1]]);
    this.ib = g.createBuffer(); this.fb = g.createFramebuffer(); this.tx = g.createTexture(); this.v = new Float32Array(17 * 30000); this.i = new Uint16Array(150000); this.d = new Float32Array(9 * 6 * 1400); this.clear();
  }
  vao(parts) { const g = this.g, a = g.createVertexArray(), b = g.createBuffer(), n = parts.reduce((x, p) => x + p[0], 0); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); let o = 0; parts.forEach(([s], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, s, g.FLOAT, false, n * 4, o * 4); o += s; }); return { a, b }; }
  clear() { this.nv = 0; this.ni = 0; this.nd = 0; }
  // one slime: a smoothed outline, an inner ring and a middle point
  body(b, o = {}) {
    const n = b.n, X = b.dx || b.x, Y = b.dy || b.y, S = n > 15 ? 3 : 4, m = n * S, v = this.v, base = this.nv; if (base + m * 3 + 1 > 29000) return; const T = TYPES[b.type], c = COL[b.type];
    const px = GL.px, py = GL.py, us = GL.us, vs = GL.vs; let k = 0, R = 34 * b.s;
    for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, d = (i + 1) % n, e = (i + 2) % n; for (let j = 0; j < S; j++, k++) { const t = j / S, t2 = t * t, t3 = t2 * t, w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2; px[k] = X[a] * w0 + X[i] * w1 + X[d] * w2 + X[e] * w3; py[k] = Y[a] * w0 + Y[i] * w1 + Y[d] * w2 + Y[e] * w3; us[k] = (b.ox[a] * w0 + b.ox[i] * w1 + b.ox[d] * w2 + b.ox[e] * w3) / R; vs[k] = (b.oy[a] * w0 + b.oy[i] * w1 + b.oy[d] * w2 + b.oy[e] * w3) / R; } }
    const glow = b.size >= 4 ? 1 : b.size >= 3 ? .45 : 0, flash = Math.min(.8, (b.pop || 0) * 2.1) + (o.flash || 0), sp = b.type === RAINBOW ? 1 : b.type === BOMB ? 3 : 0, grey = b.bite > 0 ? 1 : 0, seed = (b.id * .37) % 1, cx = b.dx ? b.ux : b.cx, cy = b.dy ? b.uy : b.cy;
    let q = base * 17; const put = (x, y, nx, ny, e, soft, u, w) => { v[q++] = x; v[q++] = y; v[q++] = nx; v[q++] = ny; v[q++] = e; v[q++] = soft; v[q++] = u; v[q++] = w; v[q++] = c[0]; v[q++] = c[1]; v[q++] = c[2]; v[q++] = glow; v[q++] = flash; v[q++] = 0; v[q++] = sp; v[q++] = seed; v[q++] = grey; };
    const seams = o.seams?.get(b);
    for (const [e, z] of [[0, 1.025], [.42, .74]]) for (let i = 0; i < m; i++) { const a = (i + m - 1) % m, d = (i + 1) % m, tx = px[d] - px[a], ty = py[d] - py[a], l = Math.hypot(tx, ty) || 1; let soft = 0; if (seams) for (const s of seams) { const h = Math.hypot(px[i] - s.x, py[i] - s.y); if (h < 24) soft = Math.max(soft, Math.min(1, (24 - h) / 13) * s.w); } put(cx + (px[i] - cx) * z, cy + (py[i] - cy) * z, ty / l, -tx / l, e, soft, us[i] * z, vs[i] * z); }
    put(cx, cy, 0, 0, 1, 0, 0, 0);
    const I = this.i; let ni = this.ni; for (let i = 0; i < m; i++) { const d = (i + 1) % m, a = base + i, b2 = base + d, c2 = base + m + i, d2 = base + m + d; I[ni++] = a; I[ni++] = b2; I[ni++] = c2; I[ni++] = b2; I[ni++] = d2; I[ni++] = c2; I[ni++] = c2; I[ni++] = d2; I[ni++] = base + 2 * m; }
    this.ni = ni; this.nv = base + 2 * m + 1;
  }
  neck(l, w) { // flat patch of goo that hides the seam between two matches
    const base = this.nv, v = this.v, c = COL[l.a.type], dx = l.b.cx - l.a.cx, dy = l.b.cy - l.a.cy, d = Math.hypot(dx, dy) || 1, ax = dx / d, ay = dy / d; let q = base * 17; if (base > 29000) return;
    const put = (x, y, e) => { for (const z of [x, y, 0, 0, e, .9, 9, 9, c[0], c[1], c[2], l.a.size >= 4 ? .8 : .3, Math.min(.8, l.a.pop * 2.1), 0, 0, .5, 0]) v[q++] = z; }; put(l.x, l.y, 1); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, u = Math.cos(a) * 12, s = Math.sin(a) * (5 + 14 * w); put(l.x + ax * u - ay * s, l.y + ay * u + ax * s, 0); } for (let i = 0; i < 14; i++) { this.i[this.ni++] = base; this.i[this.ni++] = base + 1 + i; this.i[this.ni++] = base + 1 + (i + 1) % 14; } this.nv = base + 15;
  }
  disc(x, y, r, c, a, k = 0, ry = r) { if (this.nd > 1390) return; const d = this.d; let q = this.nd++ * 54; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) { d[q++] = x + i * r; d[q++] = y + j * ry; d[q++] = i; d[q++] = j; d[q++] = c[0]; d[q++] = c[1]; d[q++] = c[2]; d[q++] = a; d[q++] = k; } }
  use(P, s) { const g = this.g, u = P.u, r = (n, f, ...a) => u[n] !== undefined && g[f](u[n], ...a); g.useProgram(P.p); r('u_res', 'uniform2f', s.w, s.h); r('u_view', 'uniform3f', s.ox, s.oy, s.k); r('u_t', 'uniform1f', s.t % 900); r('u_beat', 'uniform1f', s.beat || 0); r('u_fever', 'uniform1f', s.fever || 0); const A = WORLDS[s.wa], B = WORLDS[s.wb]; r('u_a', 'uniform3fv', [...A.c.flat(), ...A.a]); r('u_b', 'uniform3fv', [...B.c.flat(), ...B.a]); r('u_m', 'uniform2f', A.m, B.m); r('u_wipe', 'uniform1f', s.wipe); r('u_shock', 'uniform4f', ...(s.shock || [0, 0, 0, 0])); const c = s.cup; r('u_cup', 'uniform4f', c[0], c[1], c[2], c[3]); r('u_corner', 'uniform1f', c[4]); r('u_bg', 'uniform1i', 0); r('u_mat', 'uniform1i', s.mat || 0); }
  flushBodies(s) { if (!this.ni) return; const g = this.g; this.use(this.pBody, s); g.bindVertexArray(this.vb.a); g.bindBuffer(g.ARRAY_BUFFER, this.vb.b); g.bufferData(g.ARRAY_BUFFER, this.v.subarray(0, this.nv * 17), g.STREAM_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, this.i.subarray(0, this.ni), g.STREAM_DRAW); g.drawElements(g.TRIANGLES, this.ni, g.UNSIGNED_SHORT, 0); this.nv = this.ni = 0; }
  flushDiscs(s) { if (!this.nd) return; const g = this.g; this.use(this.pDisc, s); g.bindVertexArray(this.vd.a); g.bindBuffer(g.ARRAY_BUFFER, this.vd.b); g.bufferData(g.ARRAY_BUFFER, this.d.subarray(0, this.nd * 54), g.STREAM_DRAW); g.drawArrays(g.TRIANGLES, 0, this.nd * 6); this.nd = 0; }
  begin(s) { // background is drawn small, then stretched: soft, cheap, and slimes can refract it
    const g = this.g, w = Math.max(2, Math.round(s.w / 3)), h = Math.max(2, Math.round(s.h / 3)); if (this.tw !== w || this.th !== h) { this.tw = w; this.th = h; g.bindTexture(g.TEXTURE_2D, this.tx); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tx, 0); }
    g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, w, h); this.use(this.pBg, { ...s, w, h, ox: s.ox * w / s.w, oy: s.oy * h / s.h, k: s.k * w / s.w }); g.bindVertexArray(this.vq); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, s.w, s.h); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tx); this.use(this.pBlit, s); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  cup(s, mode, lv = 0, waves, juice) { const g = this.g, u = this.pCup.u; this.use(this.pCup, s); g.uniform1i(u.u_mode, mode); if (mode) { g.uniform1f(u.u_lv, lv); g.uniform1fv(u.u_h, waves); g.uniform3fv(u.u_j, juice); } g.bindVertexArray(this.vq); g.drawArrays(g.TRIANGLES, 0, 3); }
}
GL.px = new Float32Array(120); GL.py = new Float32Array(120); GL.us = new Float32Array(120); GL.vs = new Float32Array(120);
window.Pic = { GL, WORLDS, LOOKS, COL, hex };
})();
