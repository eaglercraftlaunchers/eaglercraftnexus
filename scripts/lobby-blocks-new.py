# data/lobby/776.json to 778.json (26.2, 26.3, 26.4; 26.4.1 numbers its blocks like 26.4): minecraft-data stops at 26.1, so these
# are worked out from 775.json and the tables in ViaVersion's jar (modrinth.com/plugin/viaversion), which say what each old number
# became and the names of all blocks, in order. A new block gets the properties of its kind (stairs, slabs...), or those in EX.
# The counts have to add up, or it stops.   python3 scripts/lobby-blocks-new.py ViaVersion.jar
import sys,json,re,struct,gzip,zipfile,os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../data/lobby')
jar=zipfile.ZipFile(sys.argv[1])
SPIKE='thickness=tip_merge,tip,frustum,middle,base|vertical_direction=up,down|waterlogged=true,false'
# the names of these properties are guesses when nothing draws them: only how many there are matters
EX={'potent_sulfur':'a=1,2,3,4,5','sulfur_spike':SPIKE,'icicle':'a=true,false|'+SPIKE,'poplar_sapling':'stage=0,1',
    'straw_bed':'facing=north,south,west,east|occupied=true,false|part=head,foot','shelf_mushroom':'facing=north,south,west,east|age=0,1',
    'jukebox':'has_record=true,false|a=true,false','brittle_ice':'age=0,1,2,3','calcite_pillar':'axis=x,y,z',
    'ice_crystal':'facing=north,east,south,west,up,down|waterlogged=true,false'}
def load(name):
    b=jar.read('assets/viaversion/data/'+name+'.nbt')
    if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
    i=0
    def g(fmt):
        nonlocal i; s=struct.calcsize('>'+fmt); v=struct.unpack_from('>'+fmt,b,i); i+=s; return v
    def st():
        nonlocal i; n,=g('H'); s=b[i:i+n].decode('utf8','replace'); i+=n; return s
    def p(t):
        nonlocal i
        if t==1: return g('b')[0]
        if t==2: return g('h')[0]
        if t==3: return g('i')[0]
        if t==4: return g('q')[0]
        if t==5: return g('f')[0]
        if t==6: return g('d')[0]
        if t==7: n,=g('i'); return list(g(f'{n}b'))
        if t==8: return st()
        if t==9: k,=g('b'); n,=g('i'); return [p(k) for _ in range(n)]
        if t==10:
            o={}
            while True:
                k,=g('b')
                if not k: return o
                s=st(); o[s]=p(k)
        if t==11: n,=g('i'); return list(g(f'{n}i'))
        if t==12: n,=g('i'); return list(g(f'{n}q'))
    t,=g('b'); 
    try:
        j=i; st(); return p(t)
    except Exception: i=j; return p(t)
def vs(b):
    o=[];n=s=0
    for x in b:
        x&=255; n|=(x&127)<<s; s+=7
        if not x&128: o.append(n); n=s=0
    return o
z=lambda n:n>>1^-(n&1)
def full(m):
    v=vs(m['val']); N=m['size']
    if m['id']==0:
        o=[];c=0
        for x in v: c+=z(x); o.append(c)
        return o
    if m['id']==3: return list(range(N))
    a,b=[],[];p=-1;q=0
    for i in range(0,len(v),2): p+=1+v[i]; q+=z(v[i+1]); a.append(p); b.append(q)
    if m['id']==1:
        o=list(range(a[0]))
        for i,s in enumerate(a):
            for k in range(s,a[i+1] if i+1<len(a) else N): o.append(b[i]+k-s)
        return o
    o=list(range(N))
    for s,t in zip(a,b): o[s]=t
    return o
T=load('identifier-table')['blocks']
def names(v): return [T[i] for i in full(load(f'identifiers-{v}')['blocks'])]
L=json.load(open(f'{OUT}/775.json'))
def size(l):
    n=1
    for p in l.split('|')[1:]: n*=p.count(',')+1
    return n
SUF={}
for l in L:
    n,*p=l.split('|')
    for s in ('_slab','_stairs','_wall','_fence_gate','_fence','_trapdoor','_door','_button','_pressure_plate','_log','_wood','_leaves','_sapling','_wall_hanging_sign','_hanging_sign','_wall_sign','_sign','_shelf','_wood','_planks'):
        if n.endswith(s) and not (s in('_wall_sign',) and 'hanging' in n): SUF.setdefault(s,{}).setdefault('|'.join(p),[]).append(n); break
for s in SUF: SUF[s]=max(SUF[s],key=lambda k:len(SUF[s][k]))
def guess(n):
    if n in EX: return EX[n]
    for s in sorted(SUF,key=len,reverse=True):
        if n.endswith(s): return SUF[s]
    return ''
cur=L
for a,b,p in(('26.1','26.2',776),('26.2','26.3',777),('26.3','26.4',778)):
    M=load(f'mappings-{a}to{b}'); st=full(M['blockstates']); bl=full(M['blocks']); N=names(b)
    at=0;pos={}
    for i,l in enumerate(cur):
        k=size(l); r=st[at:at+k]; nm=l.split('|')[0]; nn=N[bl[i]]; at+=k
        if nn!=nm: print(' renamed',nm,nn); l='|'.join([nn]+l.split('|')[1:])
        if r!=list(range(r[0],r[0]+k)): print(' odd',nm,nn,r,k); continue
        pos[bl[i]]=(r[0],l)
    i=e=0;out=[];bad=0
    while i<len(N):
        if i in pos:
            assert pos[i][0]==e,(N[i],pos[i][0],e); out.append(pos[i][1]); e+=size(out[-1]); i+=1; continue
        j=i
        while j<len(N) and j not in pos: j+=1
        end=pos[j][0] if j in pos else M['blockstates']['mappedSize']
        ls=[n+('|'+guess(n) if guess(n) else '') for n in N[i:j]]; tot=sum(map(size,ls))
        if tot!=end-e: bad=1; print('  gap',b,e,end-e,'guess',tot,[n for n in N[i:j] if not guess(n)])
        out+=ls; e=end; i=j
    print(b,len(out),sum(map(size,out)),M['blockstates']['mappedSize'],'BAD' if bad else 'ok')
    if bad: sys.exit('a new block has other properties: add it to EX')
    open(f'{OUT}/{p}.json','w').write(json.dumps(out,separators=(',\n',':'))+'\n')
    cur=out
