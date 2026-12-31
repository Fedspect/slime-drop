import bpy, sys, math, random, colorsys
from mathutils import Vector, noise
EXP=[-.1,.0,-.25,-.1,.0]
W=int(sys.argv[1]); SCALE=float(sys.argv[2]); SAMP=int(sys.argv[3]); OUT=sys.argv[4]
# 1 unit = 100 game units. The glass stands at (0.34, 0, 0). Picture covers game x -400..800, y -90..850.
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; R=random.Random(W*7+3)
def lin(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in (1,3,5))+(1,)
def mat(name,col,rough=.55,sss=.0,emit=0,metal=0,trans=0,coat=0,bump=0,bs=6,col2=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; b=N.nodes['Principled BSDF']; i=b.inputs
    i['Base Color'].default_value=lin(col); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal; i['Subsurface Weight'].default_value=sss; i['Subsurface Radius'].default_value=(.3,.2,.15); i['Subsurface Scale'].default_value=.3
    i['Transmission Weight'].default_value=trans; i['Coat Weight'].default_value=coat; i['IOR'].default_value=1.4
    if emit: i['Emission Color'].default_value=lin(col); i['Emission Strength'].default_value=emit
    if bump or col2:
        t=N.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bs; t.inputs['Detail'].default_value=3; c=N.nodes.new('ShaderNodeTexCoord'); N.links.new(c.outputs['Object'],t.inputs['Vector'])
        if bump: u=N.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.12; N.links.new(t.outputs['Fac'],u.inputs['Height']); N.links.new(u.outputs['Normal'],i['Normal'])
        if col2:
            r=N.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.38; r.color_ramp.elements[1].position=.62; r.color_ramp.elements[0].color=lin(col); r.color_ramp.elements[1].color=lin(col2); N.links.new(t.outputs['Fac'],r.inputs['Fac']); N.links.new(r.outputs['Color'],i['Base Color'])
            if emit: N.links.new(r.outputs['Color'],i['Emission Color'])
    return m
def fin(o,m,smooth=True):
    if m: o.data.materials.append(m)
    if smooth: o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
    return o
def ball(p,s,m,wob=0,sub=4,f=1.3,rot=(0,0,0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=p,rotation=rot); o=bpy.context.object; s=(s,s,s) if isinstance(s,(int,float)) else s; o.scale=s
    if wob:
        k=R.random()*90
        for v in o.data.vertices: v.co*=1+wob*noise.noise(v.co*f+Vector((k,k*.7,0)))
    return fin(o,m)
def cyl(p,r1,r2,h,m,rot=(0,0,0),bev=.05,v=40):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r2,depth=h,location=p,rotation=rot); o=bpy.context.object
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; b.limit_method='ANGLE'
    return fin(o,m)
def tor(p,a,b,m,rot=(0,0,0)): bpy.ops.mesh.primitive_torus_add(major_radius=a,minor_radius=b,location=p,rotation=rot,major_segments=64,minor_segments=24); return fin(bpy.context.object,m)
def tube(pts,r,m,radii=None):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for i,(b,p) in enumerate(zip(s.bezier_points,pts)): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'; b.radius=radii[i] if radii else 1
    o=bpy.data.objects.new('t',c); S.collection.objects.link(o); c.materials.append(m); return o
def land(m,h,y0=-7,y1=30,x=16,n=170):
    v=[];f=[]
    for j in range(n+1):
        for i in range(n+1): X=-x+2*x*i/n; Y=y0+(y1-y0)*(j/n)**1.4; v.append((X,Y,h(X,Y)))
    for j in range(n):
        for i in range(n): a=j*(n+1)+i; f.append((a,a+1,a+n+2,a+n+1))
    e=bpy.data.meshes.new('l'); e.from_pydata(v,[],f); o=bpy.data.objects.new('l',e); S.collection.objects.link(o); return fin(o,m)
def cloud(p,s,m,n=9):
    for i in range(n): u=(i/(n-1)-.5)*2; ball((p[0]+u*s*1.5,p[1]+R.uniform(-.3,.3)*s,p[2]+R.uniform(0,.35)*s*(1-abs(u))),s*(.35+.45*(1-u*u))*R.uniform(.85,1.1),m,sub=4)
def sky(top,bot,power=1.0):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; N=w.node_tree; bg=N.nodes['Background']; t=N.nodes.new('ShaderNodeTexCoord'); s=N.nodes.new('ShaderNodeSeparateXYZ'); r=N.nodes.new('ShaderNodeValToRGB'); N.links.new(t.outputs['Generated'],s.inputs[0]); N.links.new(s.outputs['Z'],r.inputs[0]); r.color_ramp.elements[0].color=lin(bot); r.color_ramp.elements[0].position=.0; r.color_ramp.elements[1].color=lin(top); r.color_ramp.elements[1].position=.24; N.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=power
def sun(rot,power,col,ang=.12): d=bpy.data.lights.new('s','SUN'); d.energy=power; d.color=lin(col)[:3]; d.angle=ang; o=bpy.data.objects.new('s',d); o.rotation_euler=[math.radians(a) for a in rot]; S.collection.objects.link(o)
def area(p,size,power,col): d=bpy.data.lights.new('a','AREA'); d.energy=power; d.size=size; d.color=lin(col)[:3]; o=bpy.data.objects.new('a',d); o.location=p; o.rotation_euler=(Vector((.3,0,2))-Vector(p)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
nz=lambda x,y,f,k=0: noise.noise(Vector((x*f+k,y*f,k)))
flat=lambda x,y: min(1,max(0,(math.hypot((x-.34)/2.2,(y)/1.6)-.7)/1.2))   # keeps the ground level where the glass stands
sides=lambda n,a,b: [(s*R.uniform(a,b)+.2,R.uniform(-1.5,9)) for s in (-1,1) for _ in range(n)]

if W==0: # Tide Pool: a sunny cove
    sky('#1b9be8','#bff2f5',1.0); sun((48,8,-38),4.2,'#fff0d0')
    sand=mat('sand','#ffe0a3',.85,.1,bump=.35,bs=9,col2='#ffd48a'); rock=mat('rock','#7c8fc4',.8,bump=.5,bs=2.5,col2='#5b6bab'); sea=mat('sea','#12c4c8',.08,trans=.0,coat=.6,bump=.5,bs=1.6,col2='#0fa6d6'); wh=mat('wh','#ffffff',.9,.3); grass=mat('gr','#63cf5a',.8,.1,bump=.6,bs=5,col2='#3fb556')
    land(sand,lambda x,y: .28*nz(x,y,.5)*flat(x,y)+(.0 if y<2.2 else -.35*(y-2.2)))
    land(sea,lambda x,y: -.32+.03*nz(x,y,1.4),y0=1,y1=60,x=60)
    for x,y,s,h in ((-5.2,9,2.2,4.6),(-3.0,12,1.7,3.0),(5.0,8,2.3,5.4),(3.2,13,1.8,3.3),(8.5,14,3.4,6.6),(-9.5,15,3.8,6.0),(.2,24,2.6,3.0)): ball((x,y,h*.38),(s*.8,s*.7,h*.62),rock,.35,5); ball((x,y-.1,h*.38+h*.42),(s*.7,s*.62,h*.24),grass,.35,5,2)
    cor=[mat('c%d'%i,c,.5,.3) for i,c in enumerate(('#ff5f8a','#ff9d3c','#b06bff','#ffd23e'))]
    for k,(x,y) in enumerate(((-1.55,1.7),(2.35,1.9),(-3.1,.8),(3.9,.6),(-4.6,2),(5.6,1.4),(1.3,3.0))):
        for j in range(7): a=R.uniform(-.8,.8); l=R.uniform(.7,1.5); tube([(x+a*.2,y,-.1),(x+a*.6,y+R.uniform(-.2,.2),l*.5),(x+a*l,y,l)],.12,cor[k%4],[1.2,1,1.35])
    for x,y,s in ((-1.75,-.8,.2),(1.9,-1.1,.17),(-2.7,-.6,.3),(3.4,-.9,.32),(-1.2,.3,.16),(2.6,.2,.2),(.9,-2.0,.13)): ball((x,y,s*.5),(s*1.2,s,s*.8),rock,.3,4)
    for x,y,s,c in ((-1.35,-1.5,.2,3),(1.55,-1.7,.18,0)):
        for i in range(5): a=i/5*6.283+.3; tube([(x,y,.09),(x+math.cos(a)*s,y+math.sin(a)*s,.07)],.075,cor[c],[1.3,.6])
    for p,s in (((-2.6,30,8.4),1.7),((3.0,34,9.8),2.0),((-9,34,11),2.3),((11,32,8),2.1),((.4,40,7.2),1.5)): cloud(p,s,wh)
if W==1: # Magma Lounge: warm rocks at sunset
    sky('#8a2f7d','#ffb066',1.0); sun((62,0,-30),3.2,'#ffb37a')
    rk=mat('rk','#6b3a5e',.75,bump=.6,bs=2.2,col2='#4d2a52'); rk2=mat('rk2','#a4506a',.8,bump=.5,bs=2,col2='#7c3a62'); lava=mat('lava','#ff5a10',.5,emit=3.2,col2='#ffc02e',bs=1.2); sm=mat('sm','#ffd9c9',.95,.3); gl=mat('glow','#ffd35c',.4,emit=5)
    land(rk,lambda x,y: (.35*nz(x,y,.6)+.12*nz(x,y,1.7))*flat(x,y)-.9*math.exp(-((x+1.9+.5*math.sin(y*.9))/.45)**2)*(y>-.2)-.9*math.exp(-((x-3.0-.5*math.sin(y*.8+1))/.5)**2)*(y>-.5))
    land(lava,lambda x,y:-.28+.03*nz(x,y,2),y0=-3,y1=30)
    for x,y,r,h in ((-3.9,13,3.6,5.6),(4.6,15,4.2,7.2),(.4,24,4.2,5.0),(-11,20,5,7),(12.5,20,5.2,6.6)):
        o=cyl((x,y,h/2-.3),r,r*.24,h,rk2,bev=0,v=90); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=14); bpy.ops.object.mode_set(mode='OBJECT')
        for v in o.data.vertices:
            a=math.atan2(v.co.y,v.co.x); d=1+.16*math.sin(a*7+x)+.18*noise.noise(v.co*.8); v.co.x*=d; v.co.y*=d
        ball((x,y,h-.34),(r*.27,r*.27,.22),lava)
        for a in (-1.9,-1.35): tube([(x+math.cos(a)*r*(.22+.8*u),y+math.sin(a)*r*(.22+.8*u)-.12,h-.35-h*u*.98) for u in (0,.2,.45,.7,1)],.16,lava,[1,1.3,.9,1.4,1.7])
        cloud((x+.5,y+1,h+1.0),1.0,sm,7)
    for x,y in sides(12,1.75,8): s=R.uniform(.25,.8); ball((x,y,s*.3),(s,s*.8,s*R.uniform(.7,1.6)),rk2 if R.random()<.5 else rk,.4,4)
    for x,y,s in ((-1.35,-1.2,.17),(1.95,-1.3,.2),(-2.3,-.5,.25),(3.2,-.9,.3)): ball((x,y,s*.4),(s*1.2,s,s*.9),rk2,.35,4)
    for i in range(46): ball((R.uniform(-7,7),R.uniform(1,12),R.uniform(.6,8)),R.uniform(.02,.055),gl,sub=2)
if W==2: # Frost Crypt: snowy hills
    sky('#3a86ea','#e4f4ff',1.0); sun((52,5,-40),3.6,'#fff3df')
    sn=mat('sn','#f4faff',.7,.35,bump=.18,bs=6); pine=mat('pine','#1f8f86',.8,bump=.4,bs=8,col2='#19766f'); ice=mat('ice','#8fe0ff',.08,.2,trans=.55,coat=1); bark=mat('bark','#8a5a4a',.8); wh=mat('wh','#ffffff',.9,.3); blue=mat('bl','#9cc7f5',.7,.2)
    land(sn,lambda x,y: (.35*nz(x,y,.4))*flat(x,y))
    for x,y,s in ((-6,12,5),(6.5,13,5.4),(.5,20,6),(-15,19,7),(15,18,7)): ball((x,y,-1.2),(s,s*.7,s*.72),sn,.12,5)
    for x,y,h in ((-6.5,30,10),(-1.5,34,8.4),(4.6,32,11),(12,34,9.5),(-13,34,9)):
        o=cyl((x,y,h/2-1),h*.62,.1,h,blue,bev=0,v=9); o.data.polygons.foreach_set('use_smooth',[False]*len(o.data.polygons)); cyl((x,y-.05,h-1-h*.16),h*.21,.05,h*.34,sn,bev=0,v=9)
    def tree(x,y,s,z=0):
        cyl((x,y,z+.2*s),.12*s,.1*s,.5*s,bark)
        for k,(r,h) in enumerate(((.78,1.0),(.62,.9),(.44,.8))): cyl((x,y,z+(.75+k*.52)*s),r*s,.06*s,h*s,pine,bev=.09*s); cyl((x,y,z+(.95+k*.52)*s),r*.62*s,.04*s,h*.66*s,sn,bev=.09*s)
    for x,y,s in ((-1.75,3.2,1.35),(2.75,3.6,1.6),(-3.2,2.2,1.8),(4.3,2.4,1.9),(-5.2,4,2.2),(6.4,4,2.3),(-2.7,7,2.1),(3.9,7.5,2.2),(.4,9,1.5),(1.6,10,1.8),(-.8,11,1.7),(-7.5,6,2.6),(8.8,6,2.6)): tree(x,y,s)
    for x,y,s,a in ((-1.45,-.6,.42,.2),(-1.75,-.5,.6,-.18),(2.15,-.7,.5,.2),(2.5,-.5,.68,-.12),(-2.9,-.4,.9,.25),(3.7,-.5,1.0,-.2)): o=cyl((x,y,s*.45),s*.2,s*.26,s,ice,rot=(0,a,0),bev=0,v=6); cyl((x+math.sin(a)*s*.66,y,s*.45+s*.66*math.cos(a)),s*.26,.0,s*.34,ice,rot=(0,a,0),bev=0,v=6)
    for x,y,s in ((-1.2,-1.6,.22),(1.7,-1.7,.26),(3.0,-1.2,.4),(-2.4,-1.3,.36)): ball((x,y,0),(s*1.3,s,s*.7),sn,.15,4)
    for p,s in (((-3,40,13),2.2),((4.5,44,14.5),2.6),((-12,44,14),3),((13,42,12),2.7)): cloud(p,s,wh)
if W==3: # Spore Garden: giant mushrooms
    sky('#49b8e6','#f4f7c2',1.0); sun((46,6,-36),3.9,'#fff1c4')
    gr=mat('gr','#7fd34a',.85,.15,bump=.8,bs=7,col2='#58bb45'); gr2=mat('gr2','#9be055',.85,.15,bump=.6,bs=3,col2='#79cf4c'); st=mat('st','#fff1d8',.7,.35); wh=mat('wh','#ffffff',.6,.3); caps=[mat('cap%d'%i,c,.32,.25,coat=.6) for i,c in enumerate(('#ff4f64','#ff9a2e','#c05cf0','#29b9d8'))]; gill=mat('gill','#ffd9b8',.8,.2); cl=mat('cl','#ffffff',.9,.3)
    land(gr,lambda x,y: (.4*nz(x,y,.45))*flat(x,y))
    for x,y,s in ((-5.5,12,4.6),(6.5,13,5),(.6,19,5.4),(-14,17,6.5),(15,18,7)): ball((x,y,-1.3),(s,s*.7,s*.74),gr2,.1,5)
    def shroom(x,y,s,c,lean=0,z=0):
        h=1.7*s; tx=x+lean*s; tube([(x,y,z-.1),(x+lean*s*.3,y,z+h*.5),(tx,y,z+h)],.2*s,st,[1.35,.9,.85])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=1,location=(tx,y,z+h)); o=bpy.context.object; o.rotation_euler=(0,lean*.5,0)
        for v in o.data.vertices:
            if v.co.z<0: v.co.z*=.16; q=1-.0*v.co.z
        o.scale=(.92*s,.92*s,.68*s); fin(o,caps[c]); cyl((tx,y,z+h-.07*s),.6*s,.84*s,.1*s,gill,bev=.02)
        for a,e,q in ((-1.6,.5,.15),(-2.4,.75,.1),(-.8,.8,.12),(-1.4,1.12,.13),(-2.9,.35,.12),(-.25,.35,.11),(-1.95,.22,.09),(-1.05,.25,.09)):
            d=Vector((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))); ball((tx+d.x*.9*s,y+d.y*.9*s,z+h+d.z*.66*s),(q*s,q*s,q*s*.55),wh,sub=3,rot=Vector(d).to_track_quat('Z','Y').to_euler())
    for a in ((-1.85,2.6,1.05,0,-.1),(2.9,2.9,1.3,2,.1),(-3.6,3.2,1.8,1,.12),(4.6,2.6,1.7,0,-.1),(-1.0,8,1.7,2,.1),(1.9,9,2.0,1,-.1),(-3.6,10,2.6,3,.1),(4.9,10,2.8,3,-.12),(-6.6,6,2.6,0,-.1),(8,6,2.7,1,.1),(-1.55,.2,.3,3,-.2),(-1.85,0,.42,3,.15),(2.3,-.2,.36,0,.2),(2.65,.1,.5,0,-.1),(-1.3,-1.3,.17,1,.2),(1.85,-1.5,.2,2,-.2)): shroom(*a)
    bl=mat('blade','#4fae3c',.8,.2)
    for k in range(150): x,y=R.uniform(-6,6.6),R.uniform(-2.6,4); 
    for k in range(230):
        x,y=R.uniform(-6.5,7),R.uniform(-2.8,5)
        if flat(x,y)<.25 and y>-1: continue
        l=R.uniform(.15,.42); a=R.uniform(-.16,.16); tube([(x,y,-.05),(x+a*.5,y,l*.6),(x+a,y,l)],.03,bl,[1.3,1,.2])
    for p,s in (((-2.8,38,10),2.0),((3.6,42,12),2.4),((-12,42,12),2.6),((13,40,10),2.4)): cloud(p,s,cl)
if W==4: # Midnight Candy: sweets under a big moon
    sky('#2b1a78','#d06be0',.8); sun((55,0,-34),2.6,'#ffd9f2'); area((-6,-6,7),5,420,'#ff9be0'); area((8,-4,5),5,300,'#7fd6ff')
    ice=mat('ice','#ff9fd2',.5,.4,coat=.3,bump=.15,bs=3,col2='#ff86c4'); ch=mat('ch','#8a4b8f',.45,.1,coat=.5); mint=mat('mint','#7ef0d0',.4,.4,coat=.5); wh=mat('wh','#fff6fb',.45,.4,coat=.5); red=mat('red','#ff3d74',.3,.3,coat=.8); yl=mat('yl','#ffd445',.35,.3,coat=.6); bl=mat('bl','#52b8ff',.3,.3,coat=.8); pu=mat('pu','#a869ff',.3,.3,coat=.8); moon=mat('moon','#fff3c9',.9,emit=1.5,col2='#ffe6a3',bs=1.2); star=mat('star','#fff6d8',.5,emit=7); C=[red,yl,bl,pu,mint]
    land(ice,lambda x,y: (.35*nz(x,y,.45))*flat(x,y))
    for x,y,s,m in ((-5.8,12,4.6,ch),(6.4,13,5,mint),(.6,18,5.2,pu),(-14,17,6.4,mint),(15,17,6.6,ch)):
        ball((x,y,-1.3),(s,s*.7,s*.72),m,.08,5); ball((x,y,-1.3+s*.30),(s*.74,s*.54,s*.49),wh,.16,5,2.2)
    def lolly(x,y,s,a,b):
        z=2.1*s; cyl((x,y,z*.45),.07*s,.07*s,z,wh,bev=0); o=cyl((x,y,z+.45*s),.72*s,.72*s,.26*s,a,rot=(math.pi/2,0,0),bev=.1*s,v=64)
        pts=[(x+math.cos(t*.42)*.62*s*t/34,y-.15*s,z+.45*s+math.sin(t*.42)*.62*s*t/34) for t in range(2,35)]; tube(pts,.055*s,b)
    for a in ((-1.75,2.4,.95,red,wh),(2.85,2.8,1.15,bl,wh),(-3.3,3.4,1.6,yl,red),(4.4,3,1.55,pu,wh),(-1.2,8,1.5,mint,wh),(1.7,9,1.7,red,yl),(-6.4,6,2.2,bl,yl),(7.6,6,2.3,red,wh)): lolly(*a)
    def cane(x,y,s,f=1):
        P=[(x,y,-.1),(x,y,.7*s),(x,y,1.5*s)]+[(x+f*(.32-.32*math.cos(t))*s,y,1.5*s+.32*math.sin(t)*s) for t in (.6,1.2,1.9,2.6,3.2)]; tube(P,.13*s,wh)
        for k in range(8): tor((x,y,(.12+k*.19)*s),.125*s,.035*s,red,(.5,0,0))
        for t in (.5,1.2,1.9,2.6): tor((x+f*(.32-.32*math.cos(t))*s,y,1.5*s+.32*math.sin(t)*s),.125*s,.035*s,red,(.3,f*t,0))
    for a in ((-2.7,1.6,1.1,1),(3.7,1.4,1.2,-1),(-4.8,2.6,1.8,1),(5.8,2.4,1.8,-1)): cane(*a)
    for x,y,s in [(-1.35,-1.1,.17),(1.95,-1.2,.2),(-1.8,-.4,.25),(2.55,-.5,.28),(-2.7,-1,.34),(3.4,-1,.36),(.9,-2.1,.12)]+[(x,y,R.uniform(.2,.5)) for x,y in sides(7,2.2,7)]: m=R.choice(C); cyl((x,y,s*.5),s*.8,s*.42,s*1.2,m,bev=s*.36)
    for x,y,s,m in ((-3.7,.4,.55,ch),(4.6,.2,.6,ch)): tor((x,y,s*.55),s*.72,s*.36,m,(1.1,0,.3)); tor((x,y-.09*s,s*.63),s*.72,s*.33,red,(1.1,0,.3))
    ball((-2.0,40,13.2),2.4,moon,.02,5)
    for i in range(90): ball((R.uniform(-22,24),45,R.uniform(5,20)),R.uniform(.03,.09),star,sub=2)
cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); S.collection.objects.link(o); S.camera=o; D=17; HZ=2.3
o.location=(0,-D,HZ); o.rotation_euler=(math.pi/2,0,0); cam.sensor_width=36; cam.lens=36*D/12; cam.shift_y=((712-380)/100-HZ)/12; cam.dof.use_dof=True; cam.dof.focus_distance=D-.5; cam.dof.aperture_fstop=.55; cam.clip_end=300
r=S.render; r.engine='CYCLES'; r.resolution_x=int(1200*SCALE); r.resolution_y=int(940*SCALE); r.resolution_percentage=100; S.cycles.samples=SAMP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.device='CPU'; S.view_settings.view_transform='Khronos PBR Neutral'; S.view_settings.exposure=EXP[W]; r.image_settings.file_format='PNG'; r.filepath=OUT
bpy.ops.render.render(write_still=True)
