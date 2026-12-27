import json, numpy as np
from ground import grid
import sys
sys.path.insert(0,'/tmp/hkp-engines')
rng=np.random.default_rng(7)
OUT='/tmp/hkp-engines/public/rome/'
# --- the ground: a fine square in the middle, a coarse one round it
FH,FN,CH,CN=2304.,513,14336.,513
f,xs,_=grid(15,100,FH,FN,['high','bank','cover','bare']); c,cx,_=grid(13,100,CH,CN,['high','bank','cover','bare'])
for g in (f,c):
    for k in g:
        a=g[k]; bad=np.isnan(a)
        while bad.any():  # carry the nearest known value outward into the corners
            b=a.copy()
            for ax,s in ((0,1),(0,-1),(1,1),(1,-1)):
                r=np.roll(a,s,ax); m=np.isnan(b)&~np.isnan(r); b[m]=r[m]
            a=b; bad=np.isnan(a)
        g[k]=a
def bil(G,H,N,x,z):
    u=(x+H)/(2*H)*(N-1); v=(z+H)/(2*H)*(N-1); i=np.clip(np.floor(u).astype(int),0,N-2); j=np.clip(np.floor(v).astype(int),0,N-2); a=np.clip(u-i,0,1); b=np.clip(v-j,0,1)
    return G[j,i]*(1-a)*(1-b)+G[j,i+1]*a*(1-b)+G[j+1,i]*(1-a)*b+G[j+1,i+1]*a*b
X,Z=np.meshgrid(xs,xs); edge=np.maximum(np.abs(X),np.abs(Z)); w=np.clip((edge-(FH-340))/300,0,1); w=w*w*(3-2*w)
f['high']=f['high']*(1-w)+bil(c['high'],CH,CN,X,Z)*w
def height(x,z):
    inn=np.maximum(np.abs(x),np.abs(z))<FH
    return np.where(inn,bil(f['high'],FH,FN,np.clip(x,-FH,FH),np.clip(z,-FH,FH)),bil(c['high'],CH,CN,x,z))
np.concatenate([f['high'].ravel(),c['high'].ravel()]).astype(np.float32).tofile(OUT+'ground.bin')
# --- the things
u=np.load('/tmp/hkp-engines/data/union.npz'); A,S,K=u['A'].astype(np.float64),u['S'],u['K']
years=np.arange(-100,401,20); first=np.full(len(A),9999.); last=np.full(len(A),-9999.)
key=lambda a,s: list(zip(s.tolist(),np.round(a[:,6]*10).astype(int).tolist(),np.round(a[:,0]).astype(int).tolist(),np.round(a[:,2]).astype(int).tolist()))
index={k:i for i,k in enumerate(key(A.astype(np.float32),S))}
for y in years:
    a=np.fromfile(f'/tmp/hkp-engines/data/15-{y}.things',np.float32).reshape(-1,8); s=np.fromfile(f'/tmp/hkp-engines/data/15-{y}.seeds',np.uint32)
    ii=np.array([index[k] for k in key(a,s)]); first[ii]=np.minimum(first[ii],y); last[ii]=np.maximum(last[ii],y)
f0,t0=A[:,6].copy(),A[:,7].copy(); jit=rng.random((2,len(A)))*18+1
late=A[:,6]<first-20; A[late,6]=(first-jit[0])[late]; A[(first==-100)&(f0<=-100),6]=f0[(first==-100)&(f0<=-100)]
soon=A[:,7]>last+20; A[soon,7]=(last+jit[1])[soon]; A[(last==400)&(t0>=400),7]=t0[(last==400)&(t0>=400)]
print('spans cut by the edge of the town: starts',int(late.sum()),'ends',int(soon.sum()))
def outer(year):
    m=json.load(open(f'/tmp/hkp-engines/data/13-{year}.json')); a=np.fromfile(f'/tmp/hkp-engines/data/13-{year}.things',np.float32).reshape(-1,8).astype(np.float64); s=np.fromfile(f'/tmp/hkp-engines/data/13-{year}.seeds',np.uint32); k=np.fromfile(f'/tmp/hkp-engines/data/13-{year}.kind',np.uint8)
    return a,s,np.array([m['kinds'][i] for i in k])
far=np.hypot
O=[];OS=[];OK=[]; seen=set()
for y in (-100,0,100,200,300,400):
    a,s,k=outer(y); d=np.hypot(a[:,0],a[:,2]); near=(d>=3300)&(d<13500); a,s,k=a[near],s[near],k[near]
    for q,(i,b) in enumerate(zip(s.tolist(),np.round(a[:,0]).tolist())):
        t=(i,b,round(a[q,6]))
        if t in seen: continue
        seen.add(t); O.append(a[q]); OS.append(i); OK.append(k[q])
O=np.array(O); print('beyond 3.3 km',len(O))
A=np.concatenate([A,O]); S=np.concatenate([S,np.array(OS,np.uint32)]); K=np.concatenate([K,np.array(OK)])
# which model, and how large
SIZE=json.load(open('/tmp/hkp-engines/data/sizes.json')) # name -> [first, [[wide, high, deep]...]]
def choose(kind,wide,high,seed):
    if kind in('courtyard-house-classical','roman-villa'): n='domus'
    elif kind=='apartment-block-roman': n='insula'
    elif kind=='temple-columns-classical': n='temple'
    elif kind=='daub-house-europe-old': n='hut'
    elif kind in('olive-grove-tree','olive-wild'): n='olive'
    elif kind in('english-oak','holm-oak'): n='oak'
    elif kind=='tree-wild': n='cypress' if wide/high<0.42 else 'pine'
    else: return None
    a,l=SIZE[n]; i=(seed>>7)%len(l)
    if n=='insula': i=min(range(len(l)),key=lambda j:abs(l[j][0]/l[j][1]-wide/high)*4+((seed>>(j+3))&7)*0.12)
    return a+i,l[i],n
rec=[]
for a,s,k in zip(A,S.tolist(),K):
    c_=choose(k,a[4],a[3],s)
    if c_ is None: continue
    m,(w,h,d),n=c_; sx=a[4]/w; sy=a[3]/h
    if n=='domus': sy=min(max(a[3]/6.2*1.0,0.85),1.3); sz=min(d*sx,19.)/d if a[4]<=20.5 else sx
    elif n=='temple': sz=sx*0.8
    else: sz=sx
    rec.append((a[0],0,a[2],a[5],sx,sy,sz,m,a[6],a[7],(s%65521)/65521,0))
R=np.array(rec,np.float64); R[:,1]=height(R[:,0],R[:,2])
# in squares of 512 m, and in each square by model
cell=512.; ci=np.floor(R[:,0]/cell).astype(int); cj=np.floor(R[:,2]/cell).astype(int); o=np.lexsort((R[:,7],ci,cj)); R=R[o]; ci,cj=ci[o],cj[o]
R.astype(np.float32).tofile(OUT+'block.bin')
al=(R[:,8]<=100)&(R[:,9]>100); N=R[al]; N.astype(np.float32).tofile(OUT+'city.bin'); d=np.hypot(N[:,0],N[:,2])
print('all records',len(R),'alive in AD 100',len(N),'within 1 km',int((d<1000).sum()),'within 3.3 km',int((d<3300).sum()))
print('at a date:',{int(y):int(((R[:,8]<=y)&(R[:,9]>y)).sum()) for y in range(-100,401,50)})
# --- what covers the ground, for every fifty years, and the river
def cover(y):
    g,_,_=grid(15,y,FH,FN,['cover','bare']); h,_,_=grid(13,y if y in(-100,0,100,200,300,400) else int(round(y/100)*100),CH,CN,['cover','bare']); return g,h
from PIL import Image
for y in range(-100,401,100):
    g,h=cover(y)
    for name,q in (('fine',g),('wide',h)):
        v=np.nan_to_num(q['cover']).round().clip(0,255).astype(np.uint8); Image.fromarray(np.dstack([v[...,0],v[...,1],v[...,2]])).save(f'{OUT}{name}{y}.png')
for name,g in (('fine',f),('wide',c)):
    b=g['bank']; Image.fromarray((np.clip(b*(1 if name=='fine' else 0.25)+64,0,255)).round().astype(np.uint8)).save(f'{OUT}{name}-bank.png')
    v=g['bare'].round().clip(0,255).astype(np.uint8); Image.fromarray(v[...,:3]).save(f'{OUT}{name}-bare.png'); w_=g['cover'][...,3].round().clip(0,255).astype(np.uint8); Image.fromarray(w_).save(f'{OUT}{name}-water.png')
json.dump({'fine':[FH,FN],'wide':[CH,CN],'records':len(R),'city':len(N)},open(OUT+'rome.json','w'))
