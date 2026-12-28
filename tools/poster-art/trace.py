"""raw/*.png, one flat ink per pixel, into paths: art.json. Needs potrace."""
import numpy as np,subprocess,re,os,json,glob,tempfile
TMP=tempfile.gettempdir()
from PIL import Image
from scipy import ndimage as nd
INK='krgybmlw'   # bit0 r, bit1 g, bit2 b
names=sorted(f[4:-4] for f in glob.glob('raw/*.png') if '_shut' not in f)
def index(f):
    a=np.array(Image.open(f).convert('RGBA'));i=(a[...,0]>127)*1+(a[...,1]>127)*2+(a[...,2]>127)*4;i=np.where(a[...,3]>127,i,8).astype(np.uint8)
    cnt=np.stack([nd.uniform_filter((i==q).astype(np.float32),5) for q in range(9)]);return cnt.argmax(0).astype(np.uint8)
def pot(m,tag,t,off=(0,0)):
    if m.sum()<60:return ''
    H,W=m.shape;p=f'{TMP}/tr_{tag}.pbm'
    with open(p,'wb') as f:f.write(b'P4\n%d %d\n'%(W,H));f.write(np.packbits(m,axis=1).tobytes())
    s=subprocess.run(['potrace','-b','svg','--flat','-u','1','-t',str(t),'-a','1.1','-O','2.5','-o','-',p],capture_output=True,text=True).stdout
    d=re.search(r' d="([^"]*)"',s,re.S)
    if not d:return ''
    # potrace: y up, 1 unit a pixel. To half size, y down, whole numbers
    out=[];x=y=0.;ex=ey=0;d=d.group(1)
    toks=re.findall(r'[MmCcLlZz]|-?\d+',d);i=0;cmd=''
    X=lambda v:round((v+off[0])/2);Y=lambda v:round((H-v+off[1])/2)
    cx=cy=0;start=(0,0)
    while i<len(toks):
        if toks[i].isalpha():
            cmd=toks[i];i+=1
            if cmd in 'zZ':out.append('z');x,y=start;cx,cy=X(x),Y(y);continue
        n={'m':2,'l':2,'c':6}[cmd.lower()];v=[float(q) for q in toks[i:i+n]];i+=n
        if cmd.islower():v=[v[k]+(x if k%2==0 else y) for k in range(n)]
        x,y=v[-2],v[-1]
        q=[X(v[k]) if k%2==0 else Y(v[k]) for k in range(n)]
        if cmd in 'mM':
            start=(x,y);out.append('M%d %d'%tuple(q));cmd='l' if cmd=='m' else 'L'
        elif q[-2]==cx and q[-1]==cy and n==2:continue
        else:out.append(('l' if n==2 else 'c')+' '.join(str(q[k]-(cx if k%2==0 else cy)) for k in range(n)))
        cx,cy=q[-2],q[-1]
    s=''.join(out);s=re.sub(r' -','-',s);return re.sub(r'(?<=[lc])((?:-?\d+[ ]?)+)',lambda m:m.group(0),s)
def layers(i,box=None,t=30,tag=''):
    r={};off=(0,0)
    if box:y0,y1,x0,x1=box;i=i[y0:y1,x0:x1];off=(x0,y0)
    sil=i<8
    if box:r['k']=pot(np.ones_like(sil)&sil,tag,t,off)
    else:r['k']=pot(sil,tag,t,off)
    for q in [4,6,5,1,3,2,7]:
        m=i==q
        if m.sum()<80:continue
        # grow by a pixel under its neighbours that are painted later or are not black, so no black shows between two inks
        near=nd.binary_dilation(m,iterations=2)&sil&(i!=0);d=pot(m|near,tag,t,off)
        if d:r[INK[q]]=d
    return r
from concurrent.futures import ProcessPoolExecutor
def one(n):
    i=index(f'raw/{n}.png');o={'d':layers(i,tag=n,t=40 if n in('full','fall','cut4','saucer','star','tvman') else 200 if n in('fuzz','lion','grab') else 90)}
    s=f'raw/{n}_shut.png'
    if os.path.exists(s):
        j=index(s);df=nd.binary_opening(i!=j,iterations=2);
        if df.sum()>200:
            ys,xs=np.where(df);b=(max(0,ys.min()-6)//2*2,min(i.shape[0],ys.max()+7)//2*2,max(0,xs.min()-6)//2*2,min(i.shape[1],xs.max()+7)//2*2);o['s']=layers(j,b,30,n)
    return n,o
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:R=dict(ex.map(one,names))
    json.dump(R,open('art.json','w'),separators=(',',':'))
    for n in R:print(n,sum(len(v) for v in R[n]['d'].values()),sum(len(v) for v in R[n].get('s',{}).values()))
    print(os.path.getsize('art.json'))
