import bpy, sys, numpy as np, math, os
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd, sparse
from scipy.sparse.linalg import splu
X0,Y0,W,H,K=0,40,400,240,2      # part of the 400x760 stage that is rendered, and pixels per unit
GW,GH=W*K,H*K; N=40
yy,xx=np.mgrid[0:GH,0:GW]; UX=X0+(xx+.5)/K; UY=Y0+(yy+.5)/K
lin=lambda h:np.array([(int(h[i:i+2],16)/255)**2.2 for i in (1,3,5)])
COL=[lin(c) for c in ('#5fe010','#ffa000','#08a8ff','#ff1f68','#8a42ff')]; CREAM=lin('#fff0d2')
FONT='dela.ttf'
def noise(x,seed): return sum(np.sin(x*f+seed*g)*a for f,g,a in ((.045,3.1,.5),(.093,5.3,.3),(.19,1.7,.2)))
def glyph(ch,size,cx,base,rot):
    S=4; f=ImageFont.truetype(FONT,size*K*S); im=Image.new('L',(GW*S//2,GH*S//2))
    f=ImageFont.truetype(FONT,int(size*K*S/2)); d=ImageDraw.Draw(im); s=S/2
    d.text(((cx-X0)*K*s,(base-Y0)*K*s),ch,font=f,fill=255,anchor='ms'); im=im.rotate(rot,center=((cx-X0)*K*s,(base-Y0)*K*s),resample=Image.BICUBIC)
    return np.asarray(im.resize((GW,GH),Image.LANCZOS),float)/255
def widths(word,size):
    f=ImageFont.truetype(FONT,400); return [f.getlength(c)*size/400 for c in word]
def ease(u): u=np.clip(u,0,1); return u*u*(3-2*u)
def drip(m,x,y,L,r,ph,T,fall=70,go=True):
    """one string of goo: stretches, thins, lets go of a drop, springs back"""
    p=(T+ph)%1
    if go:
        l=L*(.5+.62*ease(p/.62)) if p<.62 else L*(.5+.62*(1-ease((p-.62)/.16))); bulb=r*(1.0+.35*ease(p/.62)) if p<.62 else r*(1.35-.35*ease((p-.62)/.16))
        neck=r*(.86-.42*ease(p/.62)) if p<.62 else r*(.44+.42*ease((p-.62)/.2))
    else: l=L*(1+.14*math.sin(2*math.pi*p)); bulb=r*1.12; neck=r*.8
    s=np.clip((UY-y)/max(l,1),0,1); half=neck+(r*1.5)*np.exp(-np.clip(UY-y-3,0,None)/5)+(bulb-neck)*ease((s-.45)/.55)
    half=np.where((UY>y-1)&(UY<y+l),half,0); wob=1.1*np.sin((UY-y)*.09+2*math.pi*T+x)*s
    m=np.maximum(m,np.clip((half-np.abs(UX-x-wob))*K+.5,0,1)); cxw=x+1.1*math.sin(l*.09+2*math.pi*T+x)
    m=np.maximum(m,np.clip((bulb-np.hypot(UX-cxw,(UY-y-l)*.92))*K+.5,0,1))
    if go and p>.62:
        q=(p-.62)/.38; yd=y+L*1.12+fall*q*q+2; rd=r*1.2*(1-ease((q-.72)/.28))
        if rd>.3: st=1+.5*q; m=np.maximum(m,np.clip((rd-np.hypot((UX-cxw)*st**.5,(UY-yd)/st**.5))*K+.5,0,1))
    return m
def melt(g,top,base,seed,T,amt):
    """sag: lower parts run further down, more in some columns than others"""
    v=np.clip((UY-top)/(base-top),0,1.5); a=(noise(UX,seed)*.7+.62)*amt; flow=1.2*np.sin(2*math.pi*(T)+UX*.05+seed)
    dy=(a+flow*.5)*v**1.7; dx=1.7*np.sin(UY*.085+seed*2)*v+.8*np.sin(UY*.06-2*math.pi*T+seed)
    g=nd.map_coordinates(g,[yy-dy*K,xx-dx*K],order=1); b=nd.gaussian_filter(g,3.1*K/2)
    thr=.55-.23*np.clip(v,0,1)**1.5   # thin at the top, fat and heavy at the foot
    return np.clip((b-thr)*9+.5,0,1)
def layer(kind,T):
    parts=[]
    if kind=='slime':
        size,base,top,word=82,117,57,'SLIME'; w=widths(word,size); gap=-2.5
        D={0:[(-12,5,15,3.8,.05,1),(13,4,27,4.8,.55,1),(1,6,8,3.2,.3,0)],1:[(-15,6,27,4.7,.8,1),(1,8,9,3.5,.1,0),(14,7,16,4,.35,1)],2:[(-10,7,11,3.7,.45,0),(6,7,28,4.9,.2,1)],3:[(-22,5,4,4.3,.68,0),(20,6,20,4.6,.0,1)],4:[(-12,6,17,4.2,.42,1),(3,8,9,3.4,.9,0),(14,7,26,4.5,.12,1)]}
    else:
        size,base,top,word=90,217,150,'DROP'; w=widths(word,size); w[2]=75; gap=-1.5
        D={0:[(-16,3,17,4.5,.3,1),(2,4,8,3.7,.7,0)],1:[(-18,3,11,4.1,.1,0),(18,3,18,4.5,.75,1)],3:[(-12,3,19,4.9,.5,1)],2:[(-9,2,9,4.6,.9,0),(12,0,15,4.4,.15,1)]}
    tot=sum(w)+gap*(len(w)-1); x=200-tot/2
    for i,ch in enumerate(word):
        cx=x+w[i]/2; x+=w[i]+gap; u=(cx-200)/(tot/2); b=base+(u*u*9 if kind=='slime' else -u*u*3); rot=(-u*4 if kind=='slime' else u*1.5)+(1.6 if i%2 else -1.6)
        if ch=='O' and kind=='drop':
            r=36.5; m=np.clip((r-np.hypot((UX-cx)*(1-.02*math.sin(2*math.pi*T)),(UY-(b-31))*(.97+.02*math.sin(2*math.pi*T))))*K+.5,0,1); b2=b+3; global OC; OC=(cx,b-31)
        else: m=melt(glyph(ch,size,cx,b,rot),top+(b-base),b,i*2.3+(9 if kind=='drop' else 0),T,14 if kind=='slime' else 9); b2=b+3
        letter=m
        for dx,dy,L,r,ph,go in D.get(i,[]):
            band=(letter>.5)&(np.abs(UX-cx-dx)<2.5); foot=np.percentile(np.where(band,UY,0).max(0)[np.abs(UX[0]-cx-dx)<2.5],30)-4
            m=drip(m,cx+dx,foot,L+3,r,ph,T,60 if kind=='slime' else 34,bool(go))
        parts.append((m,COL[i] if kind=='slime' else COL[0] if ch=='O' else CREAM))
    return parts
def surface(parts,soft):
    total=np.max([p[0] for p in parts],0); total=nd.gaussian_filter(total,1.5); ins=total>.5
    lab=[nd.gaussian_filter(p[0],7)+1e-5 for p in parts]; s=sum(l**3 for l in lab); col=sum((l**3/s)[...,None]*p[1] for l,p in zip(lab,parts))  # colours bleed into each other
    idx=-np.ones(ins.shape,int); n=ins.sum(); idx[ins]=np.arange(n); r,c=np.nonzero(ins); rows=[np.arange(n)];cols=[np.arange(n)];vals=[np.full(n,4.+(.0002 if soft else .0016))]
    for dy,dx in ((0,1),(1,0),(0,-1),(-1,0)):
        q=idx[np.clip(r+dy,0,GH-1),np.clip(c+dx,0,GW-1)]; k=q>=0; rows.append(np.nonzero(k)[0]); cols.append(q[k]); vals.append(np.full(k.sum(),-1.))
    A=sparse.csc_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),(n,n)); u=np.zeros(ins.shape); u[ins]=splu(A).solve(np.full(n,2.2))
    h=np.sqrt(np.clip(u,0,None))/K; h=nd.gaussian_filter(h,1.2)*ins; cap=30 if soft else 22; h=cap*np.tanh(h/cap*1.35); v=np.clip((UY-UY[ins].min())/np.ptp(UY[ins]),0,1); col=col*(1.08-.42*v**1.4)[...,None]
    return total,ins,h,col
def mesh(name,total,ins,h,col,T):
    amp=.4 if name=='drop' else 1
    fl=nd.gaussian_filter(ins.astype(float),4)
    h=h+amp*(.75*np.sin(UY*.16-2*math.pi*T*2+1.6*np.sin(UX*.07))+.5*np.sin(UY*.27-2*math.pi*T*3+UX*.11))*np.clip(fl*2-1,0,1)  # ripples run down through the goo
    near=nd.binary_dilation(ins,iterations=1); gy,gx=np.gradient(total); gg=np.maximum(gx*gx+gy*gy,1e-4); px=UX.copy(); py=UY.copy(); o=near&~ins; t=(.5-total)/gg
    px[o]+=np.clip(gx*t,-1.2,1.2)[o]/K; py[o]+=np.clip(gy*t,-1.2,1.2)[o]/K
    idx=-np.ones(ins.shape,int); idx[near]=np.arange(near.sum()); q=near[:-1,:-1]&near[1:,:-1]&near[1:,1:]&near[:-1,1:]
    F=np.stack([idx[:-1,:-1][q],idx[1:,:-1][q],idx[1:,1:][q],idx[:-1,1:][q]],1); V=np.stack([px[near],-py[near],h[near]],1)
    me=bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel().astype('f')); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel().astype('i')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype='i')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([col[near],np.ones((len(V),1))],1).ravel().astype('f')); ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob); me.materials.append(MAT); return ob
def setup():
    global MAT
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.max_bounces=4; sc.render.threads_mode='FIXED'; sc.render.threads=THREADS
    sc.render.resolution_x=GW; sc.render.resolution_y=GH; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.color_mode='RGBA'
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=W; co=bpy.data.objects.new('c',cam); co.location=(X0+W/2,-(Y0+H/2),200); cam.clip_end=1000; sc.collection.objects.link(co); sc.camera=co
    def area(loc,sx,sy,e,c=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=e; l.color=c; o=bpy.data.objects.new('l',l); o.location=loc; from mathutils import Vector; o.rotation_euler=(Vector((200,-150,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    area((60,150,190),240,60,1.45e6); area((420,-20,120),40,220,4.2e5,(.8,.9,1)); area((200,-420,90),420,60,1.6e5,(1,.85,.95))
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.75,.8,1,1); bg.inputs[1].default_value=.34
    MAT=bpy.data.materials.new('goo'); MAT.use_nodes=True; nt=MAT.node_tree; b=nt.nodes['Principled BSDF']; at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='Col'; nt.links.new(at.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.16; b.inputs['Subsurface Weight'].default_value=.35; b.inputs['Subsurface Radius'].default_value=(1,1,1); b.inputs['Subsurface Scale'].default_value=7; b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.03; b.inputs['Specular IOR Level'].default_value=.6
def outline(a,r):
    d=nd.distance_transform_edt(a<.5); return np.clip(r*K-d+.5,0,1)
def frame(i):
    T=i/N; out=np.zeros((GH,GW,4)); ink=np.array([22,10,43])/255.
    def over(rgb,al): out[...,:3]=rgb*al[...,None]+out[...,:3]*(1-al[...,None]); out[...,3]=al+out[...,3]*(1-al)
    for kind in ('drop','slime'):
        t,ins,h,col=surface(layer(kind,T),kind=='drop'); ob=mesh(kind,t,ins,h,col,T); f=f'{OUT}/_{kind}{i}.png'; bpy.context.scene.render.filepath=os.path.abspath(f); bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(ob); im=np.asarray(Image.open(f),float)/255; os.remove(f); al=np.clip((nd.gaussian_filter(t,.6)-.5)*3+.5,0,1); al=np.minimum(al,1)
        o=outline(t,4.4 if kind=='drop' else 3.4); o=np.maximum(o,np.roll(o,int(3.4*K),0)); o=nd.gaussian_filter(o,.7); over(ink,o); over(im[...,:3],im[...,3])
    rgb=np.where(out[...,3:]>0,out[...,:3]/np.maximum(out[...,3:],1e-4),0); Image.fromarray((np.clip(np.concatenate([rgb,out[...,3:]],-1),0,1)*255+.5).astype('uint8')).save(f'{OUT}/m{i:02d}.png'); print('frame',i,'O',OC,flush=True)
if __name__=='__main__':
    OUT=sys.argv[1]; THREADS=int(sys.argv[2]); SAMPLES=int(sys.argv[3]); os.makedirs(OUT,exist_ok=True); setup()
    for i in map(int,sys.argv[4:]): frame(i)
