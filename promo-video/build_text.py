"""Shape Arabic/Latin words with HarfBuzz, union the glyphs, and inflate them into balloon meshes.
Height comes from solving -lap(u)=1 on the outline (P1 FEM), h = k*sqrt(u): a smooth tube-like puff."""
import json, base64, sys, numpy as np, uharfbuzz as hb, pathops
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely import contains_xy, prepare
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
SRC, OUT = sys.argv[1], sys.argv[2]
LINES = {  # id: (text)
 's1a':'تايه في','s1b':'شغلك؟','s2a':'كل الطرق','s2b':'شبه بعض','s3a':'محتاج','s3b':'بوصلة',
 's4a':'خطوة','s4b':'بخطوة','s5a':'توصل','s5b':'لهدفك','s6a':'The Career','s6b':'Doctor','s6c':'ابدأ رحلتك',
 'b1':'وظيفة','b2':'فريلانس','b3':'ماستر','b4':'كورس','cn':'ش','cs':'ج','ce':'ق','cw':'غ',
 'nm':'Dr. Hazem Emad El Dein',
 'y1':'تابع','y2':'X-Ray','y3':'على اليوتيوب',
 'b3x':'بيزنس','i1':'الوسائل','i2':'إنت','n1':'لخطوتك','n2':'الجاية',
 'h1':'تفكيرك','h2':'شخصيتك','h3':'عقليتك','h4':'اهتماماتك','h5':'قيمك',
 't1':'تقييم أولويات 2027','as':'Assessor & Assessment Innovator','d1':'اعرف نفسك','d2':'بـ5 أسئلة','t2':'ابعت لي كلمة','h6':'وأكتر','n4x':'خطواتك الجاية','k1':'بكشف لك','q1':'عشان تقرر','q2':'بنفسك','n3':'وبساعدك في','n4':'خطوتك الجاية',
 'c1':'CV','c2':'LinkedIn','c3':'منصات العمل','c5':'مشروع','v1a':'كل دي','v1b':'وسائل','v2a':'ودي كمان',
 'v3a':'الهدف الأسمى','v3b':'تحقيق ذاتك','v3c':'الرضا والتميز في الحياة','v3d':'Fulfillment & Excellence in Life','w2a':'الأصل','w2b':'تحت السطح','w3a':'نكشف','w3b':'اللي جواك','w4a':'ونوجهك','w4b':'زي البوصلة'}
f = instantiateVariableFont(TTFont(SRC), {'wght':800}); f.save('fonts/bold.ttf')
f = TTFont('fonts/bold.ttf'); gs = f.getGlyphSet(); order = f.getGlyphOrder(); upm = f['head'].unitsPerEm
hbf = hb.Font(hb.Face(open('fonts/bold.ttf','rb').read()))

def shape(word):
    b = hb.Buffer(); b.add_str(word); b.guess_segment_properties(); hb.shape(hbf, b)
    path = pathops.Path(); x = 0
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        g = pathops.Path(); gs[order[i.codepoint]].draw(g.getPen(glyphSet=gs))
        path.addPath(g.transform(1,0,0,1, x+p.x_offset, p.y_offset)) if hasattr(path,'addPath') else g.transform(1,0,0,1,x+p.x_offset,p.y_offset).draw(path.getPen())
        x += p.x_advance
    path.simplify(fix_winding=True, keep_starting_points=False)
    return path, x/upm

def flatten(path):
    rings, cur = [], []
    def done():
        if len(cur) > 2: rings.append(np.array(cur)/upm)
    V = pathops.PathVerb
    for verb, pts in path:
        if verb == V.MOVE: done(); cur = [pts[0]]
        elif verb == V.LINE: cur.append(pts[0])
        elif verb == V.QUAD:
            a,(c,e) = cur[-1],pts
            cur += [tuple((1-t)**2*a[k]+2*t*(1-t)*c[k]+t*t*e[k] for k in (0,1)) for t in np.linspace(0,1,13)[1:]]
        elif verb == V.CUBIC:
            a,(b_,c,e) = cur[-1],pts
            cur += [tuple((1-t)**3*a[k]+3*t*(1-t)**2*b_[k]+3*t*t*(1-t)*c[k]+t**3*e[k] for k in (0,1)) for t in np.linspace(0,1,17)[1:]]
        elif verb == V.CLOSE: done(); cur = []
        else: raise ValueError(verb)
    done()
    polys = sorted([Polygon(r).buffer(0) for r in rings], key=lambda p:-p.area)
    shape_ = None
    for p in polys:  # even-odd nesting
        shape_ = p if shape_ is None else shape_.symmetric_difference(p)
    # soften corners a touch so highlights roll instead of snapping
    return shape_.buffer(-.006).buffer(.012).buffer(-.006)

def resample(ring, d):
    n = max(8, int(ring.length/d)); return np.array([ring.interpolate(i/n, normalized=True).coords[0] for i in range(n)])

def inflate(poly, k=1.18):
    D = .011; P=[resample(r,D) for r in [poly.exterior,*poly.interiors]]; nb = sum(map(len,P))
    for e,d in ((.004,.011),(.011,.013),(.021,.016),(.034,.02)):
        q = poly.buffer(-e)
        for g in getattr(q,'geoms',[q]):
            if not g.is_empty: P += [resample(r,d) for r in [g.exterior,*g.interiors] if r.length > d*6]
    core = poly.buffer(-.044)
    if not core.is_empty:
        x0,y0,x1,y1 = core.bounds; h=.022
        gx,gy = np.meshgrid(np.arange(x0,x1+h,h),np.arange(y0,y1+h,h*.866)); gx[1::2]+=h/2
        m = contains_xy(core,gx.ravel(),gy.ravel()); P.append(np.c_[gx.ravel()[m],gy.ravel()[m]])
    V = np.vstack(P); T = Delaunay(V).simplices; c = V[T].mean(1); T = T[contains_xy(poly,c[:,0],c[:,1])]
    a,b,cc = V[T[:,0]],V[T[:,1]],V[T[:,2]]
    A2 = (b[:,0]-a[:,0])*(cc[:,1]-a[:,1])-(b[:,1]-a[:,1])*(cc[:,0]-a[:,0])
    T[A2<0] = T[A2<0][:,[0,2,1]]; T = T[np.abs(A2)>1e-9]
    a,b,cc = V[T[:,0]],V[T[:,1]],V[T[:,2]]; A2=(b[:,0]-a[:,0])*(cc[:,1]-a[:,1])-(b[:,1]-a[:,1])*(cc[:,0]-a[:,0])
    G = np.stack([np.stack([b[:,1]-cc[:,1],cc[:,0]-b[:,0]],1),np.stack([cc[:,1]-a[:,1],a[:,0]-cc[:,0]],1),np.stack([a[:,1]-b[:,1],b[:,0]-a[:,0]],1)],1)/A2[:,None,None]
    K = np.einsum('nik,njk->nij',G,G)*(A2/2)[:,None,None]; N=len(V)
    M = coo_matrix((K.ravel(),(np.repeat(T,3,1).ravel(),np.tile(T,(1,3)).ravel())),(N,N)).tocsr()
    F = np.bincount(T.ravel(),np.repeat(A2/6,3),N); free = np.setdiff1d(np.unique(T),np.arange(nb)); u=np.zeros(N)
    u[free] = spsolve(M[free][:,free].tocsc(),F[free]); u=np.maximum(u,0)
    gt = np.einsum('nik,ni->nk',G,u[T]); w=np.bincount(T.ravel(),np.repeat(A2,3),N)+1e-12
    gu = np.stack([np.bincount(T.ravel(),np.repeat(gt[:,j]*A2,3),N)/w for j in (0,1)],1)
    h = k*np.sqrt(u); n = np.c_[-k*k*gu, 2*h]; n/= np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    pos = np.vstack([np.c_[V,h],np.c_[V,-h]]); nor=np.vstack([n,n*[1,1,-1]]); idx=np.vstack([T,T[:,::-1]+N])
    return pos,nor,idx
b64 = lambda a,t: base64.b64encode(a.astype(t).tobytes()).decode()
out = {}
sp = f['hmtx'][f.getBestCmap()[32]][0]/upm*1.0
for id_,text in LINES.items():
    words = text.split(' '); rtl = ord(words[0][0])>0x590; seq = words[::-1] if rtl else words
    items=[]; x=0
    for w in seq:
        path,adv = shape(w); poly = flatten(path); P=[];N=[];I=[];o=0
        for g in getattr(poly,'geoms',[poly]):
            if g.area<1e-4: continue
            p,n,i = inflate(g); P.append(p);N.append(n);I.append(i+o);o+=len(p)
        P=np.vstack(P); cx=adv/2; cy=.28; P[:,0]-=cx; P[:,1]-=cy
        items.append(dict(word=w,x=x+cx,adv=adv,pos=b64(P,'<f4'),nor=b64(np.vstack(N),'<f4'),idx=b64(np.vstack(I),'<u4'),n=len(P)))
        x += adv+sp
    width = x-sp
    for it in items: it['x']-=width/2
    if rtl: items.reverse()
    out[id_]=dict(width=width,words=items); print(id_,round(width,2),[i['n'] for i in items])
# a balloon star in the same style as the letters (radius .5)
a = np.arange(10)*np.pi/5+np.pi/2; r = np.where(np.arange(10)%2, .262, .5)
p,n,i = inflate(Polygon(np.c_[r*np.cos(a), r*np.sin(a)]).buffer(-.05).buffer(.095).buffer(-.045), 1.02)
out['star'] = dict(width=1, words=[dict(word='', x=0, adv=1, pos=b64(p,'<f4'), nor=b64(n,'<f4'), idx=b64(i,'<u4'), n=len(p))])
json.dump(out,open(OUT,'w'),ensure_ascii=False)
