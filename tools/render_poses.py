import json,struct,sys,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
d=open(sys.argv[1],'rb').read(); L=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+L]); B=d[20+L+8:]
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
  a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; dt={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]; n=NC[a['type']]
  return np.frombuffer(B,dtype=dt,count=a['count']*n,offset=bv['byteOffset']).reshape(a['count'],n).astype(float)
def R(ax,a):
  c,s=np.cos(a),np.sin(a)
  return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
eul=lambda e:R('x',e[0])@R('y',e[1])@R('z',e[2])
skin=j['skins'][0]; joints=skin['joints']; ibm=acc(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
parent={c:k for k,n in enumerate(j['nodes']) for c in n.get('children',[])}
prims=[(acc(p['attributes']['POSITION']),acc(p['attributes']['JOINTS_0']).astype(int),acc(p['attributes']['WEIGHTS_0']),acc(p['indices']).astype(int).ravel()) for p in j['meshes'][0]['primitives']]
poses=json.load(open(sys.argv[2]))
names=list(poses); cols=7; rows=(len(names)+cols-1)//cols
fig,axs=plt.subplots(rows*2,cols,figsize=(2.6*cols,5.2*rows))
for idx,nm in enumerate(names):
  ps=poses[nm]; o=ps['o']; G={}
  def g(k):
    if k in G: return G[k]
    n=j['nodes'][k]; M=np.eye(4); t=np.array(n.get('translation',[0,0,0]),float)
    if n['name']=='Hips': t=t+[0,o['hipY'],0]
    M[:3,3]=t; M[:3,:3]=eul(o.get(n['name'],[0,0,0]))
    G[k]=(g(parent[k]) if parent.get(k) in joints else np.eye(4))@M; return G[k]
  W0=np.eye(4); W0[:3,:3]=R('y',o['yawOff']); W0[1,3]=ps['air']
  S=np.array([W0@g(k)@ibm[i] for i,k in enumerate(joints)])
  T=[];
  for P,J,W,I in prims:
    Ph=np.c_[P,np.ones(len(P))]; out=np.zeros((len(P),3))
    for m in range(4): out+=W[:,m:m+1]*np.einsum('nij,nj->ni',S[J[:,m]],Ph)[:,:3]
    T.append(out[I.reshape(-1,3)])
  T=np.vstack(T)
  for row,(xi,yi,di,sg,lab) in enumerate([(0,1,2,1,'front'),(2,1,0,-1,'side')]):
    a=axs[(idx//cols)*2+row, idx%cols]; dep=T[:,:,di].mean(1)*sg; od=np.argsort(dep)
    nr=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9; sh=np.clip(np.abs(nr[:,di]),0.2,1)
    a.add_collection(PolyCollection(T[od][:,:,[xi,yi]],facecolors=plt.cm.copper(sh[od]),edgecolors='none'))
    a.axhline(0,color='k',lw=.5); a.set_aspect('equal'); a.set_xlim(-1.3,1.3); a.set_ylim(-0.2,3.2); a.set_xticks([]); a.set_yticks([]); a.set_title(f'{nm} ({lab})',fontsize=8)
for k in range(len(names),rows*cols):
  for r in range(2): axs[(k//cols)*2+r,k%cols].axis('off')
plt.savefig(sys.argv[3],dpi=60,bbox_inches='tight'); print('ok')
