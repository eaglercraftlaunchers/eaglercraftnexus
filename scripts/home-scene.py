"""Nexus's home background: an amethyst hall, built from blocks and drawn with Blender (pip install bpy numpy pillow).
   python scene.py out.png [width] [samples] [light]
   The camera here and in js/home.js (CAM) have to match: the player is drawn on top, live, standing at 0,0,0."""
import bpy, sys, math, random, os, tempfile, numpy as np
out=sys.argv[1]; W=int(sys.argv[2]) if len(sys.argv)>2 else 960; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 24; LIGHT="light" in sys.argv
R=random.Random(7); rng=np.random.default_rng(7)
CAM=dict(y=-8.2,z=4.05,pitch=12.2,fov=40)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; tmp=tempfile.mkdtemp()
# ---------- textures: 16x16, all drawn here ----------
def hexc(h): return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def noise(base,amp,cols=None):
    t=np.ones((16,16,3))*hexc(base); n=rng.normal(0,amp,(16,16,1)); n+=np.kron(rng.normal(0,amp*.7,(8,8,1)),np.ones((2,2,1))); return np.clip(t*(1+n),0,1)
def bricks(base,line,amp=.1,rows=2,cols=1,edge=.16):
    t=noise(base,amp); h=16//rows; w=16//cols
    for r in range(rows):
        y=r*h; t[y+h-1]=hexc(line); t[y]*=1+edge
        off=(w//2 if r%2 else 0)
        for c in range(cols): t[y:y+h,(off+c*w+w-1)%16]=hexc(line)
    return np.clip(t,0,1)
def tile(base,line,amp=.07):
    t=noise(base,amp); t[0]*=1.25; t[:,0]*=1.2; t[15]=hexc(line); t[:,15]=hexc(line); return np.clip(t,0,1)
def planks(base,line):
    t=noise(base,.05); t*=1+rng.normal(0,.07,(16,1,1))
    for y in (3,7,11,15): t[y]=hexc(line)
    for y,x in ((0,5),(4,12),(8,3),(12,9)): t[y:y+4,x]=hexc(line)
    return np.clip(t,0,1)
def log():
    t=noise('3b2a3f',.05); t*=1+rng.normal(0,.13,(1,16,1)); return np.clip(t,0,1)
def crystal(base):
    t=noise(base,.1)
    for _ in range(9):
        x,y,l=rng.integers(0,16),rng.integers(0,12),rng.integers(2,5); v=rng.choice([.72,1.35])
        for k in range(l): t[(y+k)%16,(x+k//2)%16]*=v
    return np.clip(t,0,1)
def carpet(base,edge=None):
    t=noise(base,.045)
    if edge: t[:,1:3]=hexc(edge)*(1+rng.normal(0,.05,(16,2,1)))
    return np.clip(t,0,1)
def lamp():
    t=np.ones((16,16,3))*hexc('f59bff'); yy,xx=np.mgrid[0:16,0:16]; d=np.hypot(yy-7.5,xx-7.5)
    t=np.where((d<4.5)[...,None],hexc('fff0ff'),t); t*=1+rng.normal(0,.06,(16,16,1))
    t[[0,15]]=hexc('241a2c'); t[:,[0,15]]=hexc('241a2c'); t[7:9,1:15]=t[7:9,1:15]*.8; return np.clip(t,0,1)
def portal():
    yy,xx=np.mgrid[0:16,0:16]; s=np.sin(xx*.8+2.2*np.sin(yy*.55))+np.sin(yy*.9+1.7*np.cos(xx*.6)); s=(s+2)/4+rng.normal(0,.08,(16,16)); s=np.round(np.clip(s,0,1)*4)/4
    return np.clip(hexc('7a10b8')[None,None]*(1-s[...,None])+hexc('f58bff')[None,None]*s[...,None],0,1)
def plant(c1,c2,tall):
    t=np.zeros((16,16,4))
    for _ in range(9):
        x=rng.integers(3,13); h=rng.integers(tall//2,tall); lean=rng.choice([-1,0,1]); c=hexc(c1 if rng.random()<.6 else c2)
        for k in range(h): t[15-k,int(np.clip(x+lean*(k//3),0,15))]=[*(c*(.6+.5*k/h)),1]
    return t
def flower(c1):
    t=plant('3e6b4d','4f8a5e',9)
    for x,y in ((5,6),(10,4),(8,8)):
        for dx,dy in ((0,0),(1,0),(-1,0),(0,1),(0,-1)): t[y+dy,x+dx]=[*(hexc(c1)*(1 if (dx or dy) else 1.0)),1]
        t[y,x]=[1,.9,.7,1]
    return np.clip(t,0,1)
def cluster():
    t=np.zeros((16,16,4))
    for x,h in ((3,7),(6,12),(8,15),(11,10),(13,6)):
        for k in range(h):
            w=1 if k>h-3 else 2
            for d in range(w): t[15-k,min(15,x+d)]=[*(hexc('c865f5' if d else 'eeb0ff')*(.65+.4*k/h)),1]
    return np.clip(t,0,1)
def chain():
    t=np.zeros((16,16,4)); c=hexc('4b4358')
    for y in range(16):
        if y%8<5: t[y,7]=t[y,9]=[*c,1]
        if y%8 in(0,4,5,6,7): t[y,8]=[*(c*1.3),1]
    return t
def banner(part):
    # one tall banner: 16x48, cut in three
    t=np.ones((48,16,3))*hexc('7d1cb4'); t*=1+rng.normal(0,.04,(48,16,1)); t[:,[0,15]]=hexc('c98bff'); t[:2]=hexc('c98bff')
    N=["X....X","XX...X","XXX..X","X.XX.X","X..XXX","X...XX","X....X"]
    for r,row in enumerate(N):
        for c,ch in enumerate(row):
            if ch=="X": t[14+r*2:16+r*2,2+c*2:4+c*2]=hexc('f6eaff')
    a=np.ones((48,16,1))
    for k in range(8):
        a[47-k,8-(8-k)+0:8+(8-k)]= a[47-k,8-(8-k):8+(8-k)]
        m=8-k; a[47-k,8-m if m<8 else 0:8+m]=0
    f=np.concatenate([np.clip(t,0,1),a],2); return f[part*16:part*16+16]
T={
 'floor':lambda:tile('4a4356','2a2532'),'floor2':lambda:tile('5c5369','332d3d'),'dark':lambda:tile('2f2938','1b1722'),
 'brick':lambda:bricks('443c50','241f2c'),'brick2':lambda:bricks('50475d','2a2433',rows=4,cols=2),'stone':lambda:noise('3a3444',.11),
 'moss':lambda:np.where((rng.random((16,16,1))<.5),noise('3f5a48',.13),noise('3a3444',.1)),
 'pale':lambda:tile('a99bbb','776a88',.04),'amey':lambda:crystal('a34ccf'),'amey2':lambda:crystal('6b2f92'),
 'wood':lambda:planks('4d3650','2c1e30'),'log':log,'carpet':lambda:carpet('8a1fb8'),'carpetL':lambda:carpet('6a22b8','c58bff'),
 'frame':lambda:bricks('5a3a86','2a1842',.16,rows=2,cols=2),'lampB':lamp,'portal':portal,
}
TA={'grass':lambda:plant('3f7a55','5a9a68',12),'fern':lambda:plant('6a3f9a','9a5fd0',13),'flower':lambda:flower('e59bff'),'cluster':cluster,'chain':chain,'ban0':lambda:banner(0),'ban1':lambda:banner(1),'ban2':lambda:banner(2)}
GLOW={'lampB':(7 if not LIGHT else 4),'portal':(1.5 if not LIGHT else 1.3),'amey':.10,'cluster':.35,'fern':.12,'flower':.15}
def image(name,a):
    if a.shape[2]==3: a=np.concatenate([a,np.ones((16,16,1))],2)
    im=bpy.data.images.new(name,16,16,alpha=True); im.colorspace_settings.name='sRGB'; im.pixels=a[::-1].astype(np.float32).ravel().tolist(); im.update()
    im.filepath_raw=os.path.join(tmp,name+'.png'); im.file_format='PNG'; im.save(); return im
MAT={}
def material(name):
    if name in MAT: return MAT[name]
    al=name in TA; im=image(name,(TA if al else T)[name]())
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; t=n.nodes.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Closest'
    n.links.new(t.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45 if name in('floor','floor2','dark','pale','amey') else .85
    if al: n.links.new(t.outputs['Alpha'],b.inputs['Alpha'])
    if name in GLOW: n.links.new(t.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=GLOW[name]
    MAT[name]=m; return m
# ---------- blocks ----------
B={}
def put(x,y,z,t): B[(x,y,z)]=t
def fill(x0,x1,y0,y1,z0,z1,t):
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            for z in range(z0,z1+1): put(x,y,z,t() if callable(t) else t)
mix=lambda *o:(lambda:R.choice(o))
quads={}  # material -> list of (4 corners)
def quad(m,p): quads.setdefault(m,[]).append(p)
def cross(x,y,z,m,s=1.0):
    for a in (.785,-.785):
        dx,dy=math.cos(a)*s*.6,math.sin(a)*s*.6; quad(m,[(x-dx,y-dy,z),(x+dx,y+dy,z),(x+dx,y+dy,z+s),(x-dx,y-dy,z+s)])
# A block at x,y,z fills x-.5..x+.5, y-.5..y+.5, z-1..z: a block at z=0 is the floor.
floor=mix('floor','floor','floor','floor2','brick')
fill(-26,26,-9,26,0,0,floor)
F=[((1,0,0),[(.5,-.5,-1),(.5,.5,-1),(.5,.5,0),(.5,-.5,0)]),((-1,0,0),[(-.5,.5,-1),(-.5,-.5,-1),(-.5,-.5,0),(-.5,.5,0)]),((0,1,0),[(.5,.5,-1),(-.5,.5,-1),(-.5,.5,0),(.5,.5,0)]),
   ((0,-1,0),[(-.5,-.5,-1),(.5,-.5,-1),(.5,-.5,0),(-.5,-.5,0)]),((0,0,1),[(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0)]),((0,0,-1),[(-.5,.5,-1),(.5,.5,-1),(.5,-.5,-1),(-.5,-.5,-1)])]
def cube(m,x,y,z,w,h):   # a smaller box, its bottom at z
    for d,c in F: quad(m,[(x+a*w,y+b*w,z+(e+1)*h) for a,b,e in c])
def lantern(x,y,z,hung=False):
    z0=z-1+(.25 if hung else 0); cube('frame',x,y,z0,.62,.08); cube('lampB',x,y,z0+.08,.5,.5); cube('frame',x,y,z0+.58,.62,.1); cube('frame',x,y,z0+.68,.34,.12)
    if hung: cross(x,y,z0+.78,'chain',1)
# the path to the gate, and the round stand under the player
PX=3
def path(y): return 0 if y<3 else (0 if y<4 else min(PX,y-3))
for y in range(-9,13):
    c=path(y)
    for x in range(c-2,c+3): put(x,y,0,'carpetL' if False else ('carpet' if abs(x-c)<2 else 'pale'))
for x in range(-3,4):
    for y in range(-3,4):
        d=math.hypot(x,y)
        if d<3.7: put(x,y,0,'dark' if d>2.9 else 'pale' if 1.9<d<=2.9 else 'amey' if d<.5 else 'floor2')
# steps up to the gate
for i,(y0,z) in enumerate(((12,1),(13,2))): fill(PX-5+i,PX+5-i,y0,18,z,z,'brick2'); fill(PX-1,PX+1,y0,18,z,z,'carpet')
# the gate
G=15
fill(PX-2,PX+2,G,G,3,7,'frame'); 
for x in range(PX-1,PX+2):
    for z in range(3,7): B.pop((x,G,z),None); quad('portal',[(x-.5,G,z-1),(x+.5,G,z-1),(x+.5,G,z),(x-.5,G,z)])
for sx in (-1,1):
    fill(PX+sx*4,PX+sx*4,G-1,G,3,4,'brick2'); lantern(PX+sx*4,G-1,5)
# pillars along the hall
def pillar(x,y,h,lamp=True,ban=True):
    fill(x-1,x+1,y-1,y+1,1,1,'brick2'); fill(x,x,y,y,2,h,'brick'); fill(x-1,x+1,y-1,y+1,h+1,h+1,'brick2')
    for z in range(2,h): 
        if R.random()<.25: put(x,y,z,'moss')
    if ban:
        for k in range(3): quad('ban%d'%k,[(x-.5,y-.53,4.3-k+.0),(x+.5,y-.53,4.3-k),(x+.5,y-.53,5.3-k),(x-.5,y-.53,5.3-k)])
for x,y in ((-6,6),(-9,12),(10,7),(12,13)): pillar(x,y,9)
# left: a raised stone terrace with steps and crystals
for i in range(4): fill(-20,-7-i*1,1+i*2,26,i+1,i+1,mix('brick2','stone','brick','moss'))
# right: rocks and a wooden walkway
for x in range(8,24):
    for y in range(-3,24):
        h=int(max(0,(x-9)*.42+1.3*math.sin(x*.9+y*.4)+.9*math.cos(y*.7)))
        for z in range(1,min(h,7)+1): put(x,y,z,R.choice(['stone','stone','moss','amey2','brick']))
# back wall and ceiling of the cave
for x in range(-26,27):
    for y in range(17,25):
        h=int(3+(y-17)*1.5+2*math.sin(x*.55)+1.5*math.cos(x*.23+y))
        for z in range(1,min(h,14)+1):
            if not (abs(x-PX)<5 and y<18): put(x,y,z,R.choice(['stone','stone','stone','amey2','amey2','amey','dark']))
# crystals growing out of the rock
def crystalpile(x,y,z,n):
    for _ in range(n):
        cx,cy=x+R.randint(-1,1),y+R.randint(-1,1); h=R.randint(1,3)
        for k in range(h): put(cx,cy,z+k,'amey')
        cross(cx,cy,z+h-1,'cluster',1.1)
for p in ((-7,4,2,3),(-5,9,1,4),(-12,8,5,4),(8,10,1,4),(7,3,1,2),(-10,16,5,5),(13,10,4,4),(-4,15,1,4),(10,15,2,5)): crystalpile(*p)
# lamps standing around, and hanging on chains
for p in ((-5,2,1),(-8,8,4),(6,6,1),(9,2,2),(-13,13,6),(-3,12,1),(16,14,7),(-18,20,9)): lantern(*p)
def hang(x,y,z):
    lantern(x,y,z,True)
    for k in range(z,14): cross(x,y,k,'chain',1)
for p in ((-4,7,6),(7,11,7),(-11,6,7),(-1,18,8),(15,9,8)): hang(*p)
# small plants
for _ in range(150):
    x,y=R.randint(-14,14),R.randint(-4,16)
    if abs(x-path(y))<3 or math.hypot(x,y)<4.2: continue
    z=0
    while (x,y,z+1) in B: z+=1
    if B.get((x,y,z)) in ('lampB','amey',None) or (x,y,z+1) in B: continue
    if (x,y,z) in B and any((x,y,k) in B for k in range(z+1,z+3)): continue
    cross(x+R.uniform(-.2,.2),y+R.uniform(-.2,.2),z,R.choice(['grass','grass','fern','flower']),R.uniform(.7,1))
# faces
for (x,y,z),t in B.items():
    for d,c in F:
        if (x+d[0],y+d[1],z+d[2]) not in B: quad(t,[(x+a,y+b,z+e) for a,b,e in c])
for m,qs in quads.items():
    me=bpy.data.meshes.new(m); v=[p for q in qs for p in q]; me.from_pydata(v,[],[(i,i+1,i+2,i+3) for i in range(0,len(v),4)])
    uv=me.uv_layers.new(); uv.data.foreach_set('uv',[c for _ in qs for c in (0,0,1,0,1,1,0,1)]); me.materials.append(material(m)); o=bpy.data.objects.new(m,me); S.collection.objects.link(o)
# ---------- light ----------
def light(kind,loc,e,col,size=2,rot=None):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col
    if kind=='AREA': l.size=size
    o=bpy.data.objects.new('l',l); o.location=loc; S.collection.objects.link(o)
    if rot: o.rotation_euler=rot
    return o
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
bg.inputs[0].default_value=(.42,.20,.52,1) if not LIGHT else (.95,.84,1,1); bg.inputs[1].default_value=.5 if not LIGHT else 3.2
light('AREA',(0,-1,8),130 if not LIGHT else 420,(.86,.74,1),3)             # over the player
light('AREA',(-5,-9,7),90 if not LIGHT else 500,(.72,.45,1),6,(.9,0,-.5)) # from the front
light('AREA',(PX,13.5,4.5),330,(.78,.22,1),4,(math.pi/2+.25,0,math.pi))      # out of the gate
# ---------- camera ----------
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o
o.location=(0,CAM['y'],CAM['z']); o.rotation_euler=(math.radians(90-CAM['pitch']),0,0); c.sensor_fit='VERTICAL'; c.angle_y=math.radians(CAM['fov'])
c.dof.use_dof=True; c.dof.focus_distance=8.9; c.dof.aperture_fstop=.3
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.sample_clamp_indirect=4; S.cycles.transparent_max_bounces=8
S.render.resolution_x=W; S.render.resolution_y=W*9//16; S.render.filepath=os.path.abspath(out); S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy' ; S.view_settings.exposure=(.3 if not LIGHT else .75)
bpy.ops.render.render(write_still=True)
# a soft glow round the lamps and the gate
from PIL import Image, ImageFilter
im=Image.open(out).convert('RGB'); a=np.asarray(im).astype(float)/255; hot=np.clip((a.max(2,keepdims=True)-.72)/.28,0,1)*a
g=sum(np.asarray(Image.fromarray((hot*255).astype('uint8')).filter(ImageFilter.GaussianBlur(W*k))).astype(float)/255*v for k,v in ((.006,.35),(.02,.4),(.05,.45)))
g=g*np.array([1,.62,1.05])*(1 if not LIGHT else .4); Image.fromarray((np.clip(1-(1-a)*(1-np.clip(g,0,1)),0,1)*255).astype('uint8')).save(out)
