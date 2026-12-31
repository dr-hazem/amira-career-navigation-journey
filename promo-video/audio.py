"""Original score + sound design, 96 BPM: one bar = one scene (2.5 s)."""
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
MODE=sys.argv[2] if len(sys.argv)>2 else 'colour'; XR=MODE=='xray'
SR=48000; D={'xray':21.3,'bright':28.8,'short':22.55}.get(MODE,15.0); n=int(SR*D); B=.625; BAR=2.5; rg=np.random.default_rng(4)
dry=np.zeros((n+SR*3,2)); wet=np.zeros_like(dry)
f=lambda m:440*2**((m-69)/12); T=lambda d:np.arange(int(SR*d))/SR
def put(x,t,g=1,pan=0,rv=.2):
    if t<0: x=x[int(-t*SR):]; t=0
    i=int(t*SR); s=np.c_[x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)]*g*1.2; e=min(len(dry),i+len(s)); dry[i:e]+=s[:e-i]; wet[i:e]+=s[:e-i]*rv
def filt(x,lo,hi): return sosfilt(butter(2,[lo,min(hi,SR/2-100)],'band',fs=SR,output='sos'),x)
def marimba(m,d=.7):
    t=T(d);w=2*np.pi*f(m);return (np.sin(w*t)*np.exp(-6*t)+.32*np.sin(3.93*w*t)*np.exp(-16*t)+.1*np.sin(9.2*w*t)*np.exp(-34*t))*np.minimum(1,t*900)
def bell(m,d=1.6):
    t=T(d);w=2*np.pi*f(m);return sum(a*np.sin(w*k*t)*np.exp(-c*t) for k,a,c in((1,.6,3),(2.76,.25,5),(5.4,.12,9)))*np.minimum(1,t*700)
def pad(ms,d,cut):
    t=T(d);x=sum(np.sin(2*np.pi*f(m)*dt*t+rg.random()*6+.0)*a for m in ms for dt,a in((1,.6),(1.004,.5),(.996,.5),(2.001,.16)));return sosfilt(butter(2,cut,'low',fs=SR,output='sos'),x)*np.minimum(1,t/.25)*np.minimum(1,(d-t)/.3)/len(ms)
def bass(m,d):
    t=T(d);w=2*np.pi*f(m)*t;return np.tanh(1.5*(np.sin(w)+.25*np.sin(2*w)))*np.minimum(1,t*200)*np.exp(-2.2*t)*np.minimum(1,(d-t)/.03)
def kick(): t=T(.35);return np.sin(2*np.pi*(48*t+ 95/28*(1-np.exp(-28*t))))*np.exp(-9*t)+.2*rg.standard_normal(len(t))*np.exp(-400*t)
def clap(): t=T(.25);x=filt(rg.standard_normal(len(t)),900,5200);return x*(np.exp(-22*t)+.6*np.exp(-300*np.abs(t-.012)))
def hat(o=0): t=T(.12);return filt(rg.standard_normal(len(t)),7500,16000)*np.exp(-(22 if o else 60)*t)
def pop(p=1): t=T(.12);return np.sin(2*np.pi*(420*p*t+900*p*t*t*3))*np.exp(-32*t)*np.minimum(1,t*1500)
def thud(): t=T(.5);return np.sin(2*np.pi*(42*t+60/20*(1-np.exp(-20*t))))*np.exp(-8*t)+.35*filt(rg.standard_normal(len(t)),150,1400)*np.exp(-30*t)
def whoosh(d=.75,up=1):
    t=T(d);x=rg.standard_normal(len(t));o=np.zeros(len(t));e=np.sin(np.pi*np.clip(t/d,0,1))**2.4
    for k,(lo,hi) in enumerate(((250,700),(600,1600),(1400,3600),(3000,8000))): o+=filt(x,lo,hi)*np.exp(-((t/d-.5)*5)**2*(.6+.5*k))*(1-.17*k)
    return o*e
def heart(g=1): t=T(.3);return g*np.sin(2*np.pi*(38*t+40/30*(1-np.exp(-30*t))))*np.exp(-13*t)
def scan(d=1.35):
    t=T(d);e=np.sin(np.pi*t/d)**.6;return e*(.5*np.sin(2*np.pi*(180*t+60*t*t))+.25*np.sin(2*np.pi*120*t)+.5*filt(rg.standard_normal(len(t)),2200,5200)*(.6+.4*np.sin(2*np.pi*31*t)))
def score_xray():
    """lost -> under the surface -> inside (5 s) -> compass -> next step -> goal -> follow (3.8 s)."""
    S0=[0,2.5,5,10,12.5,15,17.5]
    ch=[(50,[62,65,69,72,76]),(46,[62,65,69,70,74]),(43,[58,62,65,69,74]),(45,[60,64,67,72,76]),(48,[64,67,72,74,79]),(46,[65,69,70,74,77]),(53,[65,69,72,77,81])]; pat=[0,2,1,3,4,2,3,1]
    for b,(r,ms) in enumerate(ch):
        t0=S0[b]; L={2:5,6:3.75}.get(b,BAR); put(pad(ms[:4],L+.3,[1000,700,600,1100,1500,1900,2100][b]),t0-.02,.21,0,.5)
        if b in(0,3,5):
            for k,p in enumerate(pat): put(marimba(ms[p]),t0+k*B/2,.2*(1 if k%2==0 else .7),(-.4 if k%2 else .4),.35)
        if b in(1,2):
            for k,p in enumerate((0,2,3,1)*(2 if b==2 else 1)): put(bell(ms[p],1.8),t0+k*B+.02,.08,(-.5 if k%2 else .5),.8)
        for z,l in (((0,2.2),) if b==1 else ((0,2.2),(4,2.2)) if b==2 else ((0,.9),(1.5,.45),(2.5,.6))): put(bass(r-12 if r>45 else r,l),t0+z*B,.34,0,.02)
        if b in(3,4,5,6):
            for z in range(4 if b<6 else 3): put(kick(),t0+z*B,.55,0,.03)
            for z in((1,3) if b<6 else (1,)): put(clap(),t0+z*B,.3 if b>3 else .2,.05,.25)
            for z in range(8 if b<6 else 4): put(hat(z%2),t0+z*B/2,.15 if z%2 else .1,.3,.05)
        elif b==0:
            for z in(0,2): put(kick(),t0+z*B,.5,0,.03)
        put(scan(3.6 if b==2 else 1.35),t0+.3,.05 if b!=2 else .12,0,.25)
        if b: put(whoosh(),t0+.03-.375,.7,0,.2)
        for k,x in enumerate((.2,.36) if b else (.02,)): put(pop(1+.18*k),t0+x,.2,-.2+.2*k,.2)
    # dive: splash at the waterline, bubbles, the core lights up
    t=T(.9); put(filt(rg.standard_normal(len(t)),300,2600)*np.exp(-5*t)*np.minimum(1,t*60),BAR+.72,.5,.1,.5); put(thud(),BAR+.74,.35,0,.4)
    for k in range(12): put(pop(.7+rg.random()*1.1)*.7,BAR+.95+k*.11+rg.random()*.05,.12,rg.random()*1.4-.7,.6)
    for k,m in enumerate((74,81,86)): put(bell(m,2),BAR+1.6+k*.06,.13,-.3+.3*k,.8)
    # heartbeat, stronger once the arrow reaches the heart
    for z in range(8): g=.3 if z<6 else .85; put(heart(),S0[2]+z*B,g,0,.1); put(heart(.7),S0[2]+z*B+.175,g,0,.1)
    for k,m in enumerate((67,70,74,77,82)): x=S0[2]+1.25+k*B; put(marimba(m,1.2),x,.4,(.45,-.45)[k%2],.5); put(bell(m+12,1.6),x,.09,(.45,-.45)[k%2],.7); put(pop(1.2+.1*k),x-.05,.16,(.45,-.45)[k%2],.2)
    for k,x in enumerate(np.cumsum(np.linspace(.05,.17,9))): put(filt(rg.standard_normal(900),2500,7000)*np.exp(-np.arange(900)/110),S0[3]+.2+x,.5,.1,.15)
    put(bell(81),S0[3]+1.25,.16,0,.6); put(bell(84),S0[3]+1.4,.1,.2,.6)
    for k,m in enumerate((67,72,74,79,84)): x=S0[4]+.625+k*.3125; put(marimba(m,1),x,.5,.5-.25*k,.4); put(marimba(m-12,.8),x,.22,0,.2)
    put(whoosh(.5),S0[5]+.625-.33,.45,.5,.1); put(thud(),S0[5]+.625,.8,0,.2)
    for k,m in enumerate((77,81,84,89,93)): put(bell(m,1.2),S0[5]+.66+k*.055,.12,-.5+k*.25,.6)
    # the tap on play
    x=S0[6]+1.25; put(pop(1.6),x,.5,0,.2); put(clap(),x,.18,0,.4); put(thud(),x,.45,0,.15)
    for k,m in enumerate((65,69,72,77,81,84)): put(marimba(m,1.4),x+k*.035,.26,-.5+.2*k,.5); put(bell(m+12,2.2),x+k*.035,.07,.5-.2*k,.7)
    for k in(2,3): put(marimba((81,84)[k-2],1.2),S0[6]+k*B*1.0+.625,.16,.2,.5)
def pluck(m,d=.9):   # ukulele-like string
    t=T(d);w=2*np.pi*f(m);return sum(np.sin(w*k*t+.3*k)*np.exp(-(3.2+1.9*k)*t)/k**1.25 for k in range(1,8))*np.minimum(1,t*1200)*.6
def groove(t0,r,ms,quiet=False,last=False,n=4):   # one sunny bar, or its first n beats
    pat=[0,2,3,1,4,2,3,1]
    L=1.25 if last else BAR*n/4; put(pad(ms[:4],L+.3,1500 if quiet else 2300),t0-.02,.17,0,.5)
    for z,l in (((0,2.2),) if quiet or last else ((0,.7),(.75,.4),(1.5,.5),(2,.7),(3,.5),(3.5,.35))):
        if z<n: put(bass(r+(7 if z in(2,3) and not quiet else 0),l),t0+z*B,.3,0,.02)
    if last: return
    for k in range(2*n): put(marimba(ms[pat[k]]+(12 if k%4==0 and not quiet else 0)),t0+k*B/2,.17*(1 if k%2==0 else .7),(-.4 if k%2 else .4),.35)
    if not quiet:
        for z,g in ((0,1),(.5,.45),(1,.8),(1.5,.6),(2.5,.7),(3,.9),(3.5,.6)):   # strum
            for j,m in enumerate(ms[:4] if z<n else ()): put(pluck(m),t0+z*B+j*.012,.11*g,-.35+.2*j,.2)
        for z in range(n): put(kick(),t0+z*B,.5,0,.03)
        for z in range(1,n,2): put(clap(),t0+z*B,.3,.05,.25)
        for z in range(2*n): put(hat(z%2),t0+z*B/2,.15 if z%2 else .09,.3,.05)
def score_bright():
    """C major, sunny: lost -> means -> more means -> purpose (5 s) -> inside (5 s) -> decide -> next step -> goal -> follow."""
    A=[0,2.5,5,7.5,12.5,17.5,20,22.5,25]   # scene starts
    C_=(48,[60,64,67,72,76]);G=(43,[59,62,67,71,74]);Am=(45,[60,64,69,72,76]);F=(41,[60,65,69,72,77]);Dm=(50,[62,65,69,74,77])
    bars=[Am,F,Dm,C_,F,Am,F,G,C_,F,C_,C_]; quiet={5,6}
    for b,(r,ms) in enumerate(bars): groove(b*BAR,r,ms,b in quiet,b==11)
    for x in A[1:]: put(whoosh(),x+.03-.375,.65,0,.2)
    for k,x in enumerate((.02,A[1]+.2,A[1]+.36,A[2]+.2,A[2]+.36,A[3]+.16,A[3]+.36,A[4]+.2,A[4]+.36,A[5]+.2,A[5]+.36,A[6]+.2,A[6]+.36,A[7]+.2,A[7]+.36,A[8]+.2,A[8]+.34,A[8]+.5)): put(pop(1+.15*(k%3)),x,.2,-.2+.2*(k%3),.2)
    # the two layers of means: one note per word
    for s,ns in ((A[1],(77,81,84)),(A[2],(74,77,81))):
        for k,m in enumerate(ns): x=s+.5+k*.3125; put(marimba(m,1.1),x,.4,(-.4,.4,-.2)[k],.4); put(pop(1.3+.15*k),x-.03,.22,(-.4,.4,-.2)[k],.2)
    # the X-ray film slides over the iceberg, then dives with us
    put(whoosh(.6),A[1]+1.42,.5,.5,.15); put(thud(),A[1]+1.95,.3,0,.15); put(scan(1.5),A[2]+.35,.07,0,.25); put(scan(1.5),A[3]+.35,.05,0,.25)
    t=T(.9); put(filt(rg.standard_normal(len(t)),300,2600)*np.exp(-5*t)*np.minimum(1,t*60),A[2]-.06,.5,.1,.5)
    for k in range(18): put(pop(.7+rg.random()*1.1)*.7,A[2]+.15+k*.14+rg.random()*.06,.09,rg.random()*1.4-.7,.6)
    # purpose: the person jumps up, then the stars
    x=A[3]+.6; put(thud(),x,.5,0,.2)
    for k,m in enumerate((60,64,67,72,76,79)): put(marimba(m,1.5),x+k*.03,.28,-.5+.2*k,.5); put(bell(m+12,2.2),x+k*.03,.07,.5-.2*k,.7)
    for k,m in enumerate((79,84,86,88,91,96)): put(bell(m,1.5),A[3]+.85+k*.12,.1,(-.6,.6)[k%2],.7)
    for k,m in enumerate((84,88,91)): put(bell(m,1.8),A[3]+1.85+k*.09,.09,-.3+.3*k,.7)
    # inside: film over the body, one note per word, heartbeat
    put(whoosh(.62),A[4]+.4,.5,.5,.15); put(thud(),A[4]+.98,.3,0,.15); put(scan(2.6),A[4]+1,.11,0,.25)
    for z in range(8): g=.3 if z<6 else .85; put(heart(),A[4]+z*B,g,0,.1); put(heart(.7),A[4]+z*B+.175,g,0,.1)
    for k,m in enumerate((69,72,76,77,81)): x=A[4]+1.25+k*B; p=(.45,-.45,.45,-.45,.45)[k]; put(marimba(m,1.2),x,.42,p,.5); put(bell(m+12,1.6),x,.09,p,.7); put(pop(1.2+.1*k),x-.05,.18,p,.2)
    # compass ticks, one note per stair, the hit, the tap
    for k,x in enumerate(np.cumsum(np.linspace(.05,.17,9))): put(filt(rg.standard_normal(900),2500,7000)*np.exp(-np.arange(900)/110),A[5]+.2+x,.5,.1,.15)
    put(bell(83),A[5]+1.25,.16,0,.6); put(bell(86),A[5]+1.4,.1,.2,.6)
    for k,m in enumerate((67,72,76,79,84)): x=A[6]+.625+k*.3125; put(marimba(m,1),x,.5,.5-.25*k,.4); put(marimba(m-12,.8),x,.22,0,.2)
    put(whoosh(.5),A[7]+.625-.33,.45,.5,.1); put(thud(),A[7]+.625,.8,0,.2)
    for k,m in enumerate((77,81,84,89,93)): put(bell(m,1.2),A[7]+.66+k*.055,.12,-.5+k*.25,.6)
    x=A[8]+1.25; put(pop(1.6),x,.5,0,.2); put(clap(),x,.18,0,.4); put(thud(),x,.45,0,.15)
    for k,m in enumerate((64,67,72,76,79,84)): put(marimba(m,1.4),x+k*.035,.26,-.5+.2*k,.5); put(bell(m+12,2.2),x+k*.035,.07,.5-.2*k,.7)
    for z,m in ((2.5,79),(3,84),(4,91)): put(marimba(m,1.2),A[8]+z*B+.3125,.2,.2,.5); put(pluck(m-12),A[8]+z*B+.3125,.2,-.2,.3)
def score_colour():
    # harmony: searching (Dm9, Bbmaj7, Gm9) -> rising (C) -> arrival (F)
    ch=[(50,[62,65,69,72,76]),(46,[62,65,69,70,74]),(43,[58,62,65,69,74]),(48,[64,67,71,72,76]),(53,[65,69,72,76,79]),(53,[65,69,72,77,81])]
    ch[3]=(48,[64,67,72,74,79])
    pat=[0,2,1,3,4,2,3,1]
    for b,(r,ms) in enumerate(ch):
        t0=b*BAR; put(pad(ms[:4],BAR+.3,700 if b==2 else 1100+250*b),t0-.02,.2,0,.5)
        if b!=5:
            for k,p in enumerate(pat):
                if b==3: break
                put(marimba(ms[p]+(0 if b<4 else 0)),t0+k*B/2,.2*(1 if k%2==0 else .7),(-.4 if k%2 else .4),.35)
        for q,l in (((0,.9),(1.5,.45),(2.5,.6)) if b not in(2,5) else ((0,2.2),)): put(bass(r-12 if r>45 else r,l),t0+q*B,.34,0,.02)
        if b in(1,3,4):
            for q in range(4): put(kick(),t0+q*B,.6,0,.03)
            for q in(1,3): put(clap(),t0+q*B,.34 if b>1 else .22,.05,.25)
            for q in range(8): put(hat(q%2),t0+q*B/2,.16 if q%2 else .1,.3,.05)
        elif b==0:
            for q in(0,2): put(kick(),t0+q*B,.5,0,.03)
        elif b==2: put(kick(),t0,.7,0,.2)
    for b in range(1,6): w=whoosh(); put(w,b*BAR+.03-.375,.75,.0,.2)
    # text + object pops
    for b,ts in enumerate([[.02],[.2,.3,.38],[.2,.36],[.2,.36],[.2,.36],[.2,.3,.4]]):
        for k,x in enumerate(ts): put(pop(1+.18*k),b*BAR+x,.2,-.2+.2*k,.2)
    for k in range(14): put(pop(2.4+.05*k)*.5,BAR+.12+k*.032,.09,-.5+k*.07,.1)               # maze walls
    for k,x in enumerate(np.cumsum(np.linspace(.05,.17,9))): put(filt(rg.standard_normal(900),2500,7000)*np.exp(-np.arange(900)/110),2*BAR+.2+x,.5,.1,.15)  # needle ticks
    put(bell(81),2*BAR+1.25,.16,0,.6); put(bell(86),2*BAR+1.4,.1,.2,.6)
    for k,m in enumerate((67,72,74,79,84)): x=3*BAR+.625+k*.3125; put(marimba(m,1),x,.5,.5-.25*k,.4); put(marimba(m-12,.8),x,.22,0,.2)   # one note per stair
    put(whoosh(.5),4*BAR+.625-.33,.45,.5,.1); put(thud(),4*BAR+.625,.8,0,.2)
    for k,m in enumerate((77,81,84,89,93)): put(bell(m,1.2),4*BAR+.66+k*.055,.12,-.5+k*.25,.6)
    put(thud(),5*BAR+.625,.75,0,.15); put(clap(),5*BAR+.625,.2,0,.4); put(pop(1.5),5*BAR+.92,.3,0,.3); put(marimba(84),5*BAR+.9375,.35,0,.4)
    for k,m in enumerate((65,69,72,77,81,84)): put(marimba(m,1.4),5*BAR+1.25+k*.035,.26,-.5+.2*k,.5); put(bell(m+12,2),5*BAR+1.25+k*.035,.07,.5-.2*k,.7)
def score_short():
    """Night in D minor speeding up into a hit, C major on "what is inside you" climbing one chord every two beats, then the sun on "decide for yourself"."""
    put(pad([38,45,50],5.05,300),0,.3,0,.35); put(pad([62,65,69],2.6,800),0,.12,-.3,.6); put(pad([61,64,70],2.45,900),BAR,.14,.3,.6)
    for t0,m in ((0,38),(BAR,34)): put(bass(m,2.3),t0,.24,0,.05)
    for k in range(16): put(filt(rg.standard_normal(1100),2600,7500)*np.exp(-np.arange(1100)/130),k*B/2,.32+.03*k,(-.5,.5)[k%2],.35)   # clock
    for z in (0,2,4,5,6,6.5,7): g=.36+.03*z; put(heart(),z*B,g,0,.1); put(heart(.7),z*B+.175,g,0,.1)
    for k,m in ((0,74),(1.5,69),(2.5,65),(4,73),(5,70),(5.5,67),(6,64),(6.5,70),(7,73)): put(marimba(m,1.3),k*B+.02,.24,(-.4,.4)[int(k)%2],.75); put(bell(m,2),k*B+.02,.04,(.4,-.4)[int(k)%2],.9)
    for k in range(14): put(pop(1.5+.03*k)*.5,BAR+.12+k*.032,.1,-.5+k*.07,.3)   # maze walls
    put(pop(.9),.02,.2,0,.3); put(pop(.95),BAR+.2,.2,-.2,.3); put(pop(1.1),BAR+.36,.2,.2,.3)
    # the clock doubles, then doubles again, and pulls into the first hit
    for x in [3.75+k*B/4 for k in range(4)]+[4.375+k*B/8 for k in range(8)]: put(filt(rg.standard_normal(900),2600,7500)*np.exp(-np.arange(900)/110),x,.3+.5*(x-3.75),.3 if int(x*40)%2 else -.3,.25)
    def riser(end,d,g):   # cut dead just before the hit
        t=T(d); u=t/d; e=np.minimum(1,(d-t)/.012); n_=rg.standard_normal(len(t))
        put((filt(n_,900,3000)*(1-u)+filt(n_,3000,11000)*u)*u**2.6*e,end-d,g,0,.15); put(np.sin(2*np.pi*(170*t+190*t**3))*u**2.2*e,end-d,.47*g,0,.2)
    riser(4.98,1.2,.24); riser(11.23,1.45,.34)
    # daylight music from the first hit; the sun is the second and biggest one
    A=[5,11.25,13.75,16.25,18.75]; C_=(48,[60,64,67,72,76]); Am=(45,[60,64,67,69,72]); F=(41,[60,65,69,72,77]); G=(43,[59,62,67,71,74])
    put(thud(),A[1],1.1,0,.25); put(clap(),A[1],.36,0,.6)
    for k,m in enumerate((60,64,67,72,76,79,84)): put(marimba(m,1.6),A[1]+k*.028,.3,-.5+.17*k,.5); put(bell(m+12,2.6),A[1]+k*.028,.08,.5-.17*k,.8)
    put(thud(),A[0],.8,0,.25); put(clap(),A[0],.28,0,.5)
    for k,m in enumerate((60,64,67,72,76)): put(marimba(m,1.4),A[0]+k*.028,.24,-.4+.2*k,.5); put(bell(m+12,2),A[0]+k*.028,.05,.4-.2*k,.8)
    for k,c in enumerate((C_,(50,[62,65,67,72,74]),(52,[64,67,71,76,79]),(53,[65,69,72,76,81]),(55,[67,71,74,79,83]))): groove(A[0]+k*2*B,*c,n=2)   # the bass walks up C D E F G
    shake=lambda x,g,p: put(filt(rg.standard_normal(1500),5000,12000)*np.exp(-np.arange(1500)/260),x,g,p,.08)
    for k in range(24): shake(7.5+k*B/4,(.16 if k%2 else .1)*(1+k/24),(-.4,.4)[k%2])            # sixteenths join half way
    for k in range(64): shake(A[1]+k*B/4,.17 if k%4==2 else .11,(-.4,.4)[k%2])                  # and stay until the last scene
    for x,g in [(10+k*B/2,.16) for k in range(2)]+[(10.625+k*B/4,.2) for k in range(2)]+[(10.9375+k*B/8,.23+.02*k) for k in range(4)]: put(clap(),x,g,0,.2)   # roll
    for k,m in enumerate((67,71,74,76,79,83,86,88)): put(marimba(m,.7),10+k*B/4,.2+.025*k,-.5+.14*k,.35)                                                    # run up to the sun
    put(bass(36,1.2),A[1],.34,0,.05); put(pad([60,64,67,72,76],1.4,3200),A[1],.16,0,.5)
    # every scene ends on a run that lifts into the next one
    for x,ms,g in ((A[1]+1.25,(60,64,67,72,67,72,76,77),.3),(A[2]+1.875,(77,81,84,86),.2),(A[3]+1.25,(67,71,74,79,74,79,83,86),.32)):
        for k,m in enumerate(ms): t0=x+k*B/4; put(marimba(m,.9),t0,g+.02*k,-.45+.12*k,.35); put(pluck(m),t0,.09+.01*k,.45-.12*k,.25)
        for k in range(4): put(clap(),x+len(ms)*B/4-B/2+k*B/8,.12+.03*k,.05,.2)
    for x,m in ((A[1]+1.25,43),(A[3]+1.25,43),(A[4]+1.25,48)): put(bass(m,1.0),x,.26,0,.03)
    for t0,c,n in ((A[1],C_,4),(A[2],F,4),(A[3],G,4),(A[4],C_,4)): groove(t0,*c,n=n)
    groove(21.25,*C_,last=True)
    for x in (BAR,*A[1:]): put(whoosh(),x+.03-.375,.65,0,.2)
    for x in A:
        for k,d in enumerate((.2,.36)): put(pop(1+.18*k),x+d,.2,-.2+.2*k,.2)
    # the film slides over the body, then one note per word, each higher than the last, up to "and more"
    put(whoosh(.62),A[0]+.4,.5,.5,.15); put(thud(),A[0]+.98,.3,0,.15); put(scan(2.6),A[0]+1,.09,0,.25)
    for k,m in enumerate((67,72,76,79,84,88)): x=A[0]+1.25+k*B; p=(.45,-.45,.45,-.45,.45,-.45)[k]; g=.5+.05*k; put(marimba(m,1.3),x,g,p,.5); put(marimba(m-12,1),x,.5*g,p,.3); put(bell(m+12,1.8),x,.09+.014*k,p,.7); put(pop(1.2+.12*k),x-.05,.18,p,.2)
    for k,m in enumerate((91,96,100,103)): put(bell(m,1.6),A[0]+4.375+.07+k*.07,.075,-.5+.33*k,.8)   # stars around the last one
    # the needle settles, one note per stair, the hit, the tap
    for k,x in enumerate(np.cumsum(np.linspace(.05,.17,9))): put(filt(rg.standard_normal(900),2500,7000)*np.exp(-np.arange(900)/110),A[1]+.2+x,.4,.1,.15)
    put(bell(84),A[1]+1.25,.16,0,.6); put(bell(88),A[1]+1.4,.1,.2,.6)
    for k,m in enumerate((65,69,72,77,81)): x=A[2]+.625+k*.3125; put(marimba(m,1),x,.5,.5-.25*k,.4); put(marimba(m-12,.8),x,.22,0,.2)
    put(whoosh(.5),A[3]+.625-.33,.45,.5,.1); put(thud(),A[3]+.625,.8,0,.2)
    for k,m in enumerate((79,83,86,91,95)): put(bell(m,1.2),A[3]+.66+k*.055,.12,-.5+k*.25,.6)
    x=A[4]+1.25; put(pop(1.6),x,.5,0,.2); put(clap(),x,.18,0,.4); put(thud(),x,.45,0,.15)
    for k,m in enumerate((64,67,72,76,79,84)): put(marimba(m,1.4),x+k*.035,.26,-.5+.2*k,.5); put(bell(m+12,2.2),x+k*.035,.07,.5-.2*k,.7)
    for z,m in ((3,79),(4,84),(4.5,91)): put(marimba(m,1.2),A[4]+z*B,.2,.2,.5); put(pluck(m-12),A[4]+z*B,.2,-.2,.3)
    e=np.interp(np.arange(len(dry))/SR,[0,2,3.75],[1.42,1.42,1])[:,None]; dry[:]*=e; wet[:]*=e   # the opening has to be heard on a phone
{'xray':score_xray,'bright':score_bright,'short':score_short}.get(MODE,score_colour)()
ir=rg.standard_normal((int(SR*1.5),2))*np.exp(-np.arange(int(SR*1.5))/SR*4.2)[:,None]; ir=sosfilt(butter(1,[300,6500],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
mix=dry+.55*np.c_[fftconvolve(wet[:,0],ir[:,0]),fftconvolve(wet[:,1],ir[:,1])][:len(dry)]
mix=mix[:n]; mix/=np.abs(mix).max()/1.6; mix=np.tanh(mix)*.88; e=np.ones(n); k=int(.35*SR); e[-k:]=np.cos(np.linspace(0,np.pi/2,k))**1; mix*=e[:,None]
wavfile.write(sys.argv[1],SR,(mix*32767).astype(np.int16)); print('peak',np.abs(mix).max(),'rms per bar',[round(float(20*np.log10(np.sqrt((mix[int(b*2.5*SR):int((b+1)*2.5*SR)]**2).mean()))),1) for b in range(int(D/2.5))])
