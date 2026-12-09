import sys,subprocess,numpy as np,wave,mido,os
from songs import SONGS
SF='/usr/share/sounds/sf2/FluidR3_GM.sf2';TPB=480
PC={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n):
    p=PC[n[0]];i=1
    if n[i]=='#':p+=1;i+=1
    elif n[i]=='b':p-=1;i+=1
    return p+12*(int(n[i:])+1)
CH={'':[0,4,7],'m':[0,3,7],'7':[0,4,7,10],'m7':[0,3,7,10],'dim':[0,3,6]}
def chord(name):
    r=name[0];i=1
    if len(name)>1 and name[1] in '#b':i=2
    root=PC[r]+(1 if name[1:2]=='#' else -1 if name[1:2]=='b' else 0)
    return root%12,[ (root+x)%12 for x in CH[name[i:]]]
def parse(m):
    out=[];t=0
    for tok in m.split():
        n,d=tok.split(':');d=float(d)
        out.append((t,d,None if n=='R' else midi(n)));t+=d
    return out,t
DIA={'C':['C','Dm','F','G7','Am','Em'],'Am':['Am','Dm','E7','C','F','G'],'A':['A','Bm','D','E7','F#m','C#m'],'E':['E','F#m','A','B7','C#m','G#m'],'Em':['Em','Am','B7','G','C','D']}
def harmonize(notes,key,bar,total):
    segs=[];b=0
    while b<total:
        cands=DIA[key];best=None
        for pri,c in enumerate(cands):
            _,tones=chord(c);sc=-pri*0.05
            for (t,d,n) in notes:
                ov=min(t+d,b+bar)-max(t,b)
                if ov<=0 or n is None:continue
                w=ov*(1.6 if abs(t-b)<1e-6 else 1)
                sc+= w if n%12 in tones else -0.5*w
            if best is None or sc>best[0]:best=(sc,c)
        segs.append((b,bar,best[1]));b+=bar
    return segs
def chordsegs(S,notes,total):
    if 'chordmap' not in S:return harmonize(notes,S['key'],S['bar'],total)
    segs=[];b=0
    for tok in S['chordmap'].split():
        for part in tok.split(','):
            if ':' in part:c,d=part.split(':');d=float(d)
            else:c,d=part,S['bar']
            segs.append((b,d,c));b+=d
    return segs
class Trk:
    def __init__(s):s.ev=[]
    def note(s,ch,t,d,n,v):
        if n is None or d<=0:return
        s.ev.append((t,1,mido.Message('note_on',channel=ch,note=int(n),velocity=int(max(1,min(127,v))))))
        s.ev.append((t+d*0.95,0,mido.Message('note_off',channel=ch,note=int(n),velocity=0)))
    def msg(s,t,m):s.ev.append((t,-1,m))
def build(name):
    S=SONGS[name];notes,total=parse(S['mel']);bar=S['bar']
    if total%bar:notes.append((total,bar-total%bar,None));total+=bar-total%bar
    segs=chordsegs(S,notes,total)
    T=Trk();tempos=[];t0=0
    # channels: 0 lead,1 lead2,2 chords,3 bass,9 drums
    for pi,P in enumerate(S['passes']):
        lead=P.get('lead',S['lead']);oct=P.get('oct',0);vel=P.get('vel',96);bpm=P.get('bpm',S['bpm'])
        tempos.append((t0,bpm))
        T.msg(t0,mido.Message('program_change',channel=0,program=lead[0]))
        T.msg(t0,mido.Message('program_change',channel=1,program=lead[1]))
        T.msg(t0,mido.Message('program_change',channel=2,program=S['chords']))
        T.msg(t0,mido.Message('program_change',channel=3,program=S['bass']))
        for ch,val in ((0,100),(1,70),(2,64),(3,90)):T.msg(t0,mido.Message('control_change',channel=ch,control=7,value=val))
        for ch,pan in ((0,64),(1,40),(2,88),(3,64)):T.msg(t0,mido.Message('control_change',channel=ch,control=10,value=pan))
        for ch in (0,1,2,3):T.msg(t0,mido.Message('control_change',channel=ch,control=91,value=50))
        echo=S.get('echo',[])
        for (t,d,n) in notes:
            barno=int(t//bar)+1;ev=vel
            if any(a<=barno<=b for a,b in echo):ev*=0.55
            acc=1.1 if abs((t%bar))<1e-6 else 1
            if n is not None:
                T.note(0,t0+t,d,n+oct,ev*acc)
                T.note(1,t0+t,d,n+oct-12 if lead[1] not in (8,9,10,13,72) else n+oct,ev*0.6)
        st=S['style']
        for (b,d,c) in segs:
            root,tones=chord(c);bt=t0+b
            bn=36+root if root<8 else 24+root  # E2..G2 range
            ch3=sorted(52+((x-52)%12) for x in tones)  # around E3..D#4
            beats=int(round(d))
            if st in('polka','march','country'):
                for k in range(beats):
                    if k%2==0:T.note(3,bt+k,0.9,bn+(7 if k%4==2 else 0),95)
                    else:
                        for x in ch3:T.note(2,bt+k,0.45,x,70)
            elif st=='waltz':
                T.note(3,bt,2.5,bn,80)
                for k in range(1,beats):
                    for x in ch3:T.note(2,bt+k,0.9,x+12,50)
            elif st=='arp':
                pat=[0,1,2,1]
                arp=[bn+12]+[x+12 for x in ch3]
                T.note(3,bt,d*0.9,bn,80)
                for k in range(int(d*2)):T.note(2,bt+k*0.5,0.6,arp[[0,1,2,3,2,1][k%6]%len(arp)],55)
            elif st=='stomp':
                for k in range(beats):
                    T.note(3,bt+k,0.4,bn,100 if k%2==0 else 75)
                    if k%2==1:
                        for x in ch3:T.note(2,bt+k,0.3,x,60)
            elif st=='baroque':
                for k in range(beats):T.note(3,bt+k,0.8,bn+(12 if k%2 else 0),80)
                for k in range(0,beats,2):
                    for x in ch3:T.note(2,bt+k,1.8,x+12,55)
            elif st=='pizz':
                for k in range(beats):
                    if k%2==0:T.note(3,bt+k,0.5,bn+12,75)
                    else:
                        for x in ch3:T.note(2,bt+k,0.3,x+12,55)
            elif st=='swing':
                walk=[0,4,7,9]
                for k in range(beats):T.note(3,bt+k,0.85,bn+walk[k%4]-(12 if walk[k%4]>7 and False else 0),95)
                for k in (1,3):
                    if k<beats:
                        for x in ch3:T.note(2,bt+k,0.4,x,72)
        # drums
        dr=S['drums']
        for k in range(int(total)):
            t=t0+k;inbar=k%bar
            if dr=='sleigh':
                T.note(9,t,0.2,54,70);T.note(9,t+0.5,0.2,54,50)
                if inbar==0:T.note(9,t,0.3,36,70)
            elif dr=='timp':
                if inbar%2==0:T.note(9,t,0.3,45 if k%8<4 else 41,60+pi*12)
                if pi>=2:T.note(9,t+0.5,0.2,42,40)
            elif dr=='shaker':
                T.note(9,t,0.2,70,45);T.note(9,t+0.5,0.2,70,30)
            elif dr=='country':
                T.note(9,t,0.2,36 if inbar%2==0 else 38,65 if inbar%2==0 else 55)
                T.note(9,t+0.5,0.2,42,35)
            elif dr=='light':
                if inbar==0:T.note(9,t,0.3,81,40)
            elif dr=='march':
                T.note(9,t,0.2,38,55+(20 if inbar==0 else 0));T.note(9,t+0.5,0.2,38,35)
                if inbar==0:T.note(9,t,0.3,36,80)
                if P.get('claps') and k>=bar:T.note(9,t,0.2,39,85)
            elif dr=='swing':
                T.note(9,t,0.2,51,50);
                if inbar in(1,3):T.note(9,t,0.2,38,55)
                T.note(9,t+0.66,0.2,51,35)
                if inbar in(0,2):T.note(9,t,0.2,36,65)
            elif dr=='galop':
                T.note(9,t,0.2,36 if inbar%2==0 else 38,75);T.note(9,t+0.5,0.2,42,45)
        t0+=total
    # write midi
    mf=mido.MidiFile(ticks_per_beat=TPB);tr=mido.MidiTrack();mf.tracks.append(tr)
    for (t,bpm) in tempos:T.msg(t,mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(bpm)))
    ev=sorted(T.ev,key=lambda e:(e[0],e[1]));last=0
    for t,_,m in ev:
        tk=int(round(t*TPB));m=m.copy(time=tk-last);tr.append(m);last=tk
    tr.append(mido.MetaMessage('end_of_track',time=TPB*8))
    # loop length in seconds
    secs=0;tl=tempos+[(t0,None)]
    for (a,bpm),(b,_) in zip(tl,tl[1:]):secs+=(b-a)*60/bpm
    mf.save(f'out/{name}.mid');return secs
def render(name):
    secs=build(name)
    subprocess.run(['fluidsynth','-ni','-q','-g','0.5','-r','44100','-F',f'out/{name}.wav',SF,f'out/{name}.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    w=wave.open(f'out/{name}.wav');a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).reshape(-1,2).astype(np.float32);w.close()
    L=int(round(secs*44100));tail=a[L:];a=a[:L].copy();n=min(len(tail),L);a[:n]+=tail[:n]
    a/=32767;a*=10**(-17/20)/np.sqrt((a**2).mean());pk=np.abs(a)>0.8;a[pk]=np.sign(a[pk])*(0.8+0.18*np.tanh((np.abs(a[pk])-0.8)/0.18));a*=32767
    w=wave.open(f'out/{name}.loop.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(44100);w.writeframes(a.astype(np.int16).tobytes());w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'out/{name}.loop.wav','-c:a','libmp3lame','-b:a','96k',f'out/{name}.mp3'],check=True)
    print(name,round(secs,1),'s',os.path.getsize(f'out/{name}.mp3')//1024,'KB')
os.makedirs('out',exist_ok=True)
for n in (sys.argv[1:] or SONGS):render(n)
