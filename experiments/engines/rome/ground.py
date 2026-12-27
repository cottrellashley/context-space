import json, numpy as np
D='/tmp/hkp-engines/data/'
def nets(level,year):
    m=json.load(open(f'{D}{level}-{year}.json')); n=m['n']; T=m['tiles']
    g=np.fromfile(f'{D}{level}-{year}.ground',np.float32).reshape(T,n,n,5); c=np.fromfile(f'{D}{level}-{year}.cover',np.uint8).reshape(T,n,n,8)
    return m,g,c,n,T
def grid(level,year,half,N,want):
    """N by N points over a square of 2*half metres round home: x runs east, the second axis south."""
    m,g,c,n,T=nets(level,year); out={k:np.full((N,N)+((4,) if k in('cover','bare') else ()),np.nan,np.float32) for k in want}
    xs=np.linspace(-half,half,N); step=xs[1]-xs[0]; worst=0
    for t in range(T):
        P=g[t][:,:,[0,2]]; o=P[0,0]; a=(P[0,-1]-o)/(n-1); b=(P[-1,0]-o)/(n-1)
        fit=o+np.arange(n)[None,:,None]*a+np.arange(n)[:,None,None]*b; worst=max(worst,np.abs(P-fit).max())
        lo=P.reshape(-1,2).min(0)-0.5; hi=P.reshape(-1,2).max(0)+0.5
        i0,i1=np.searchsorted(xs,lo[0]),np.searchsorted(xs,hi[0]); j0,j1=np.searchsorted(xs,lo[1]),np.searchsorted(xs,hi[1])
        if i0>=i1 or j0>=j1: continue
        X,Z=np.meshgrid(xs[i0:i1],xs[j0:j1]); inv=np.linalg.inv(np.array([[a[0],b[0]],[a[1],b[1]]])); q=np.stack([X-o[0],Z-o[1]],-1)@inv.T
        ok=((q>=-0.02)&(q<=n-1+0.02)).all(-1); q=np.clip(q,0,n-1-1e-4); f=np.floor(q).astype(int); r=q-f
        def look(V):
            r0,r1=(r[...,0],r[...,1]) if V.ndim==2 else (r[...,0,None],r[...,1,None])
            i,j=f[...,0],f[...,1]
            return V[j,i]*(1-r0)*(1-r1)+V[j,i+1]*r0*(1-r1)+V[j+1,i]*(1-r0)*r1+V[j+1,i+1]*r0*r1
        V={'high':g[t][:,:,1],'bank':g[t][:,:,3],'shore':g[t][:,:,4],'cover':c[t][:,:,:4].astype(np.float32),'bare':c[t][:,:,4:].astype(np.float32)}
        for k in want:
            v=look(V[k]); s=out[k][j0:j1,i0:i1]; s[ok]=v[ok]
    return out,xs,worst
if __name__=='__main__':
    o,xs,w=grid(15,100,3072,513,['high','bank','cover']); print('net is even to',w,'m; holes',np.isnan(o['high']).sum(),'height',np.nanmin(o['high']),np.nanmax(o['high']),'bank',np.nanmin(o['bank']),np.nanmax(o['bank']))
    for y in (-100,400):
        q,_,_=grid(15,y,3072,513,['high']); print(y,'heights differ by at most',np.nanmax(np.abs(q['high']-o['high'])))
    o,xs,w=grid(13,100,14000,513,['high','bank','cover']); print('13: even to',w,'holes',np.isnan(o['high']).sum(),np.nanmin(o['high']),np.nanmax(o['high']))
