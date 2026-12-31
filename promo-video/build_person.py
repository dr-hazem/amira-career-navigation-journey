"""Sculpt a person celebrating (arms up) from smooth signed-distance shapes and mesh each material separately.
python3 build_person.py person.json   (metres, feet at y=0, facing +z)"""
import os; os.environ.setdefault('OMP_NUM_THREADS', '1')
import sys, json, base64, multiprocessing, numpy as np
from skimage.measure import marching_cubes
F = np.float32
A = lambda *v: np.array(v, F)
clip = np.clip
def smin(a, b, k): h = clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def cr(P, n):   # Catmull-Rom through control points
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(Q)-2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = Q[i-1:i+3]; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(out+[P[-1]], F)
def limb(p, pts, rad, n=5):
    """Tube of varying radius along a smooth path."""
    C = cr(np.c_[np.asarray(pts, float), rad], 2*n); d = None
    for a, b in zip(C[:-1], C[1:]):
        ba = b[:3]-a[:3]; pa = p-a[:3]; t = clip(pa@ba/(ba@ba), 0, 1)
        q = pa-t[..., None]*ba; e = np.sqrt((q*q).sum(-1))-(a[3]+(b[3]-a[3])*t); d = e if d is None else np.minimum(d, e)
    return d
def ell(p, c, r, R=None):
    q = p-A(*c)
    if R is not None: q = q@R.astype(F)
    r = A(*r); k0 = np.sqrt(((q/r)**2).sum(-1)); k1 = np.sqrt(((q/(r*r))**2).sum(-1))+1e-6; return k0*(k0-1)/k1
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); return {'x': np.array([[1,0,0],[0,c,-s],[0,s,c]]), 'y': np.array([[c,0,s],[0,1,0],[-s,0,c]]), 'z': np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def loft(p, Y, RX, RZ, CZ, e=2.35):
    """Body section: a superellipse whose half-widths follow smooth profiles."""
    from scipy.interpolate import PchipInterpolator as I
    y = clip(p[..., 1], Y[0], Y[-1]); rx, rz, cz = (I(Y, V)(y).astype(F) for V in (RX, RZ, CZ))
    k = (np.abs(p[..., 0]/rx)**e+np.abs((p[..., 2]-cz)/rz)**e)**(1/e); d = (k-1)*np.minimum(rx, rz)
    return smax(d, np.maximum(Y[0]-p[..., 1], p[..., 1]-Y[-1]), .02)
def grid(lo, hi, h):
    ax = [np.arange(a, b+h, h, dtype=F) for a, b in zip(lo, hi)]; return np.stack(np.meshgrid(*ax, indexing='ij'), -1)
b64 = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
JOBS = []
def add(name, f, lo, hi, h=.006, e=1.2e-3): JOBS.append((name, f, lo, hi, h, e))
LEG = .24, .17, .955   # cartoon proportions: the leg between shoe and belt is this much shorter
def build(i):
    name, f, lo, hi, h, e = JOBS[i]; p = grid(lo, hi, h); d = f(p); v, t, _, _ = marching_cubes(d, 0, spacing=(h,)*3); v += np.array(lo)
    # normals straight from the field, so nothing looks faceted
    g = np.stack([f((v+np.eye(3)[i]*e).astype(F)[None])[0]-f((v-np.eye(3)[i]*e).astype(F)[None])[0] for i in range(3)], -1); g /= np.linalg.norm(g, axis=1, keepdims=True)+1e-9
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if (np.cross(b-a, c-a)*g[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    k, y0, y1 = LEG; y = v[:, 1].copy(); inside = (y > y0) & (y < y1); v[:, 1] = y-k*(clip(y, y0, y1)-y0)
    g[inside, 1] /= 1-k; g /= np.linalg.norm(g, axis=1, keepdims=True)+1e-9
    return name, dict(pos=b64(v, '<f4'), nor=b64(g, '<f4'), idx=b64(t, '<u4')), len(v)

# ---------- skeleton: weight a little on one leg, chest open, arms thrown up ----------
S = (1, -1)
SH = {1: (.178, 1.418, -.012), -1: (-.178, 1.418, -.012)}
EL = {1: (.352, 1.585, -.006), -1: (-.345, 1.60, -.006)}
WR = {1: (.432, 1.815, .045), -1: (-.415, 1.832, .045)}
HIP = {1: (.088, .90, .0), -1: (-.088, .90, .0)}
KN = {1: (.150, .485, .035), -1: (-.128, .485, .022)}
AN = {1: (.205, .085, -.012), -1: (-.150, .085, -.012)}
HD = (0, 1.682, .022)
mid = lambda a, b, t, o=(0, 0, 0): tuple(np.array(a)*(1-t)+np.array(b)*t+np.array(o))
def torso(p, o=0):
    d = loft(p, [.90, .98, 1.06, 1.14, 1.24, 1.33, 1.40, 1.455], np.array([.158, .152, .138, .140, .164, .178, .165, .10])+o, np.array([.112, .106, .096, .098, .112, .114, .098, .070])+o, [-.004, 0, .004, .006, .006, .002, -.006, -.012])
    for s in S:
        d = smin(d, ell(p, (s*.078, 1.315, .068), (.082+o, .062+o, .052+o)), .045)                      # chest
        d = smin(d, limb(p, [(s*.03, 1.50, -.02), (s*.10, 1.462, -.02), SH[s]], np.array([.045, .046, .058])+o), .05)   # trapezius
        d = smin(d, ell(p, mid(SH[s], EL[s], .10), (.066+o, .070+o, .064+o)), .05)                      # deltoid
    return d
def arm(p, s, o=0, t0=0, t1=1):
    """Shoulder to wrist with biceps and forearm swell."""
    return limb(p, [SH[s], mid(SH[s], EL[s], .45, (0, .004, .004)), EL[s], mid(EL[s], WR[s], .32, (s*.004, 0, 0)), WR[s]], np.array([.056, .050, .040, .041, .0255])+o, 6)

# ---------- skin ----------
def hand(p, s):
    w = np.array(WR[s]); u = np.array([s*.24, .95, .12]); u /= np.linalg.norm(u); x = np.cross(u, [0, 0, 1.]); x /= np.linalg.norm(x); x *= s; z = np.cross(x, u)*s   # x: towards the little finger side
    P = lambda a, b, c=0: tuple(w+x*a+u*b+z*c)
    d = limb(p, [P(0, -.01), P(0, .03), P(0, .062)], [.0255, .031, .034], 4)
    d = smin(d, ell(p, P(.002, .055), (.043, .045, .021), np.stack([x, u, z], 1)), .02)
    for a, L, sp in ((-.031, .072, -.17), (-.0105, .083, -.045), (.011, .078, .075), (.031, .062, .22)):
        dx, dy = np.sin(sp), np.cos(sp); d = smin(d, limb(p, [P(a, .075), P(a+dx*L*.5, .078+dy*L*.5, .006), P(a+dx*L, .078+dy*L, .002)], [.0128, .0118, .0098], 3), .009)
    return smin(d, limb(p, [P(-.026, .022), P(-.058, .058, .008), P(-.074, .098, .010)], [.017, .0145, .0115], 4), .016)   # thumb
def H(f, k=1.74):
    """Head space: a cartoon-sized head, tilted back and to one side, pivoting on the neck."""
    c = A(0, 1.60, .0); R = (rot('x', -.10)@rot('z', -.06)).astype(F); return lambda p: f(((p-c-A(0, .034, .016))@R)/k+c)*k
def tri(p, a, b, c):
    """Distance to a triangle, for flat pieces of cloth."""
    a, b, c = A(*a), A(*b), A(*c); n = np.cross(b-a, c-a); n = n/np.linalg.norm(n); ins = True; e = None
    for u, v in ((a, b), (b, c), (c, a)):
        t = clip((p-u)@(v-u)/((v-u)@(v-u)), 0, 1); q = p-u-t[..., None]*(v-u); w = (q*q).sum(-1); e = w if e is None else np.minimum(e, w); ins = ins & (((p-u)@np.cross(n, v-u)) >= 0)
    return np.sqrt(np.where(ins, ((p-a)@n)**2, e))
EY = lambda s: (s*.0375, HD[1]+.002, HD[2]+.0690)                                                       # eye centre
def head(p):
    x, y, z = HD; d = ell(p, (x, y+.026, z-.010), (.091, .098, .100))                                     # skull
    d = smin(d, ell(p, (x, y-.034, z+.014), (.078, .070, .080)), .035)                                    # soft jaw
    d = smin(d, ell(p, (x, y-.088, z+.050), (.026, .020, .026)), .034)                                    # small chin
    for s in S:
        d = smin(d, ell(p, (s*.050, y-.036, z+.056), (.029, .024, .027)), .020)                         # round cheeks
        d = smax(d, -ell(p, (s*.0375, y+.002, z+.088), (.0275, .0330, .0225)), .010)                    # eye sockets
        d = smin(d, ell(p, (s*.095, y-.010, z-.004), (.013, .029, .021), rot('y', s*.55)), .008)         # ears
        d = smax(d, -ell(p, (s*.105, y-.008, z+.006), (.007, .017, .011)), .006)
    return smin(d, ell(p, (x, y-.026, z+.0985), (.0140, .0112, .0125)), .010)                             # button nose
def smile(p, a, b):
    """The mouth as a thin inlay on the face: a curved slice of an ellipse, from fraction a to b of its height."""
    x, y = p[..., 0], p[..., 1]-(HD[1]-.050); top = 7*x*x; low = -.0265+30*x*x; h = top-low
    return np.maximum(np.maximum(head(p)-.0011, np.maximum(y-(top-a*h), (top-b*h)-y)), .05-(p[..., 2]-HD[2]))
def tongue(p): return smax(np.maximum(head(p)-.0019, .05-(p[..., 2]-HD[2])), np.maximum(smile(p, .44, .97)-.0002, np.sqrt((p[..., 0]/.0165)**2+((p[..., 1]-HD[1]+.0755)/.0125)**2)*.0125-.0125), .001)
def eyeball(p, s): return ell(p, EY(s), (.0252, .0305, .0200))
def neck(p): return limb(p, [(0, 1.44, -.012), (0, 1.52, -.004), (0, 1.60, .010)], [.060, .049, .047], 5)
add('face', lambda p: smin(H(head)(p), neck(p), .014), (-.21, 1.43, -.21), (.21, 1.98, .28), .005, 2.2e-3)
for s in S:
    lo, hi = ((.29, 1.53, -.07), (.58, 2.03, .13)) if s > 0 else ((-.57, 1.53, -.07), (-.28, 2.05, .13))
    add('armR' if s > 0 else 'armL', lambda p, s=s: smax(smin(arm(p, s), hand(p, s), .018), -(p-A(*mid(SH[s], EL[s], .82)))@(lambda v: (v/np.linalg.norm(v)).astype(F))(np.array(EL[s])-np.array(SH[s])), .002), lo, hi, .004, 3e-3)

# ---------- hair, brows, eyes, teeth ----------
def hair(p):
    x, y, z = HD; d = ell(p, (x, y+.040, z-.016), (.101, .101, .107))
    d = smin(d, ell(p, (x+.026, y+.122, z+.044), (.074, .038, .060), rot('z', .26)), .035); d = smin(d, ell(p, (x-.040, y+.106, z+.042), (.050, .034, .056), rot('z', -.40)), .03)   # swept quiff
    q = p-A(x, y, z); strands = .0026*np.sin(q[..., 0]*120+q[..., 2]*55+16*q[..., 1]); u = clip(np.abs(q[..., 0])/.088, 0, 1)
    line = .083-.088*u**4.2-.005*np.sin(q[..., 0]*34)                                                    # hairline drops to the temples
    d = smax(d, np.where(q[..., 2] > .018, line-q[..., 1], np.maximum(-.066-q[..., 1], (q[..., 2]-.018)*.6)), .010)
    return smax(d, -np.minimum(*(ell(p, (s*.102, y-.010, z-.002), (.025, .036, .027)) for s in S)), .006)+strands
add('hair', H(hair), (-.23, 1.53, -.26), (.25, 2.09, .28), .005, 2.2e-3)
def brow(p):
    y, z = HD[1:]; return np.minimum(*(limb(p, [(s*.017, y+.0510, z+.0880), (s*.036, y+.0605, z+.0830), (s*.060, y+.0500, z+.0640)], [.0052, .0068, .0036], 5) for s in S))
def eye(p, r, o, dx=0, dy=0):
    """A disc lying on the front of each eyeball."""
    d = None
    for s in S:
        c = EY(s); q = np.sqrt((p[..., 0]-c[0]*.95-dx)**2+(p[..., 1]-c[1]-.0025-dy)**2)-r; e = np.maximum(np.maximum(eyeball(p, s)-o, q), c[2]-p[..., 2]); d = e if d is None else np.minimum(d, e)
    return d
def lid(p, lo, hi, o):
    """Upper lid (skin) and the lash line under it, following the eye's outer tilt."""
    d = None
    for s in S:
        c = EY(s); v = p[..., 1]-c[1]+7*(p[..., 0]-c[0])**2+.05*(p[..., 0]*s-abs(c[0])); e = np.maximum(np.maximum(eyeball(p, s)-o, np.maximum(lo-v, v-hi)), c[2]-.004-p[..., 2]); d = e if d is None else np.minimum(d, e)
    return d
box = ((-.145, 1.50, .03), (.145, 1.92, .29))
add('brow', H(brow), *box, .003)
add('eyes', H(lambda p: np.minimum(eyeball(p, 1), eyeball(p, -1))), *box, .003)
add('iris', H(lambda p: eye(p, .0168, .0008)), *box, .0021)
add('pupil', H(lambda p: eye(p, .0098, .0016)), *box, .0021)
add('glint', H(lambda p: np.minimum(eye(p, .0050, .0025, .0052, .0068), eye(p, .0023, .0025, -.0060, -.0062))), *box, .0016)
add('lash', H(lambda p: lid(p, .0215, .0252, .0030)), *box, .0021)
add('lid', H(lambda p: lid(p, .0250, .05, .0024)), *box, .0021)
add('teeth', H(lambda p: smile(p, 0, .42)), *box, .0021)
add('mouth', H(lambda p: smile(p, .42, 1)), *box, .0021)
add('tongue', H(tongue), *box, .0021)

# ---------- shirt: rolled sleeves, open collar, folds pulled up by the arms ----------
def folds(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = 0
    for s in S:
        u = (x*s-.10)*.80+(y-1.25)*.60; v = -(x*s-.10)*.60+(y-1.25)*.80; r = r+.0052*np.exp(-(u/.12)**2-(v/.10)**2)*np.sin(v*95+u*12)*(x*s > 0)
    return r+.0040*np.exp(-((y-1.045)/.045)**2)*np.sin(y*150+x*38+z*20)
def shirt(p):
    d = torso(p, .012)
    for s in S:
        ax = np.array(EL[s])-np.array(SH[s]); L = np.linalg.norm(ax); ax = (ax/L).astype(F); t = (p-A(*SH[s]))@ax
        sl = limb(p, [SH[s], mid(SH[s], EL[s], .45), mid(SH[s], EL[s], .92)], [.073, .066, .060], 6)+.0030*np.sin(t*120+p[..., 2]*30)*np.exp(-((t-.10)/.06)**2)
        d = smin(d, smax(sl, t-L*.86, .006), .035)
        c = A(*mid(SH[s], EL[s], .84)); q = p-c; h = q@ax; rad = np.sqrt(np.maximum((q*q).sum(-1)-h*h, 0)); cuff = np.sqrt(np.maximum(np.abs(h)-.012, 0)**2+(rad-.055)**2)-.0085; d = np.minimum(d, cuff)
    d = d+folds(p); d = smax(d, .955-p[..., 1], .008)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = smax(d, -limb(p, [(0, 1.40, .150), (0, 1.47, .05), (0, 1.56, .0)], [.012, .052, .064], 6), .006)       # neck opening
    place = np.maximum(np.maximum(np.abs(x)-.013, np.abs(y-1.18)-.20), -z); d = np.where(z > 0, np.minimum(d, np.maximum(d-.0032, place)), d)   # placket
    return d
def collar(p):
    d = None
    for s in S:
        a, b, c, e_ = (s*.004, 1.437, .098), (s*.060, 1.497, .030), (s*.098, 1.452, .040), (s*.066, 1.378, .134)
        e = smin(tri(p, a, b, e_), tri(p, b, c, e_), .004)-.0062
        e = smin(e, limb(p, [b, (s*.058, 1.512, -.030), (0, 1.518, -.072)], [.011, .012, .012], 6), .012); e = smin(e, tri(p, b, c, (s*.070, 1.490, -.055))-.006, .01); d = e if d is None else np.minimum(d, e)
    return d
add('shirt', shirt, (-.42, .93, -.17), (.43, 1.67, .17), .005, 3e-3)
add('collar', collar, (-.12, 1.36, -.11), (.12, 1.55, .16), .0034, 2.5e-3)
add('buttons', lambda p: np.minimum.reduce([ell(p, (0, y, z), (.0072, .0072, .0045)) for y, z in ((1.345, .1335), (1.27, .1365), (1.195, .1245), (1.12, .1175), (1.045, .1165))]), (-.015, 1.02, .09), (.015, 1.37, .155), .002)

# ---------- trousers, belt, shoes ----------
def trousers(p):
    d = loft(p, [.80, .86, .93, .985], [.150, .168, .170, .163], [.108, .122, .121, .116], [-.008, -.008, -.004, 0])
    for s in S:
        k, a = KN[s], AN[s]; l = limb(p, [HIP[s], mid(HIP[s], k, .5, (s*.006, 0, .008)), k, mid(k, a, .45, (0, 0, -.012)), (a[0], a[1]+.015, a[2])], [.098, .086, .066, .064, .058], 6)
        y = p[..., 1]; l = l+.0042*np.sin(y*105+p[..., 0]*30+s)*(np.exp(-((y-.15)/.055)**2)+.55*np.exp(-((y-k[1])/.05)**2)); d = smin(d, l, .022)
    d = smax(d, np.abs(p[..., 1]-.51)-.462, .008)
    crease = np.minimum(*(np.abs(p[..., 0]-np.interp(p[..., 1], [.05, .485, .9], [AN[s][0], KN[s][0], HIP[s][0]]).astype(F)) for s in S)); return d-.0032*np.exp(-(crease/.007)**2)*clip(p[..., 2]/.03, 0, 1)*clip((.80-p[..., 1])/.12, 0, 1)
add('trousers', trousers, (-.29, .03, -.16), (.33, 1.0, .17), .005, 3e-3)
add('belt', lambda p: smax(loft(p, [.90, 1.02], [.176, .172], [.127, .124], [-.002, 0]), np.abs(p[..., 1]-.968)-.0175, .005), (-.2, .93, -.15), (.2, 1.0, .15), .004)
add('buckle', lambda p: smax(ell(p, (0, .968, .124), (.027, .020, .012)), -ell(p, (0, .968, .134), (.017, .011, .010)), .003), (-.035, .94, .10), (.035, 1.0, .145), .0022)
def foot(p, s, part):
    q = (p-A(AN[s][0], 0, AN[s][2]))@rot('y', s*.30).astype(F); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    if part == 'sole': 
        k = np.sqrt((x/(.047+.006*np.sin(clip((z+.05)/.2, 0, 1)*3.14)))**4+((z-.055)/.142)**4)**.5; return smax((k-1)*.046, np.abs(y-.0165)-.0165, .008)
    d = ell(q, (0, .052, .098), (.045, .038, .088)); d = smin(d, ell(q, (0, .060, -.012), (.041, .052, .060)), .03); d = smin(d, limb(q, [(0, .075, .085), (0, .098, .035), (0, .120, .002)], [.026, .034, .040], 5), .025)
    d = smax(d, .026-y, .004)
    for i in range(4): d = smin(d, limb(q, [(-.022, .083+.0095*i, .098-.020*i), (0, .094+.0095*i, .098-.020*i), (.022, .083+.0095*i, .098-.020*i)], [.0035]*3, 3), .002)   # laces
    return d
for part in ('shoe', 'sole'): add(part, lambda p, part=part: np.minimum(foot(p, 1, part), foot(p, -1, part)), (-.30, -.01, -.12), (.36, .17, .22), .004)
with multiprocessing.get_context('fork').Pool(min(4, os.cpu_count())) as pool: out = pool.map(build, range(len(JOBS)), 1)
print(*(f'{n}:{k}' for n, _, k in out)); json.dump({n: m for n, m, _ in out}, open(sys.argv[1], 'w'))
