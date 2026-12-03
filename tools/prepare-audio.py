"""Build browser audio derivatives; original user recordings are never modified."""
import array, hashlib, json, math, pathlib, re, subprocess
ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = pathlib.Path(r'D:\Desktop\石斛小铺\音效')
DEST = ROOT / 'assets/audio'
DEST.mkdir(parents=True, exist_ok=True)
def run(args):
    return subprocess.run(args, check=True, capture_output=True)
def source(label):
    return next(p for p in SOURCE.glob('*.flac') if label in p.name)
def loud_window(path, duration):
    raw=run(['ffmpeg','-v','error','-i',str(path),'-ar','8000','-ac','1','-f','s16le','-']).stdout
    samples=array.array('h',raw); block=2000
    energies=[sum(v*v for v in samples[i:i+block]) for i in range(0,len(samples),block)]
    n=max(1,round(duration*4)); start=max(range(max(1,len(energies)-n)),key=lambda i:sum(energies[i:i+n]))
    return round(start/4,3)
specs=[
 ('theme','BGM1',.65,92.3,'music'),('cooking','BGM2',.85,106.5,'music'),
 ('rain','下雨声',30,60,'ambient'),('crickets','夜晚蟋蟀',.5,10.1,'ambient'),
 ('click','按钮声音',0,.209,'sfx'),('success','成功提示',0,.65,'sfx'),
 ('error','错误提示',0,.9,'sfx'),('arrival','新订单',0,.55,'sfx'),
 ('pour','倒水声',None,.9,'sfx'),('stir','搅拌声',None,1.25,'sfx'),
 ('paper','纸张翻动',None,.65,'sfx')]
manifest={}
for key,label,start,duration,group in specs:
    path=source(label)
    if start is None:start=loud_window(path,duration)
    # Balance source levels before applying the user's three volume controls.
    analysis=run(['ffmpeg','-hide_banner','-ss',str(start),'-t',str(duration),'-i',str(path),'-af','volumedetect','-f','null','NUL']).stderr.decode(errors='replace')
    peak=float(re.search(r'max_volume: ([\-\d.]+)',analysis)[1])
    gain=min(24,(-6 if group=='sfx' else -12)-peak)
    seam=.6 if group=='music' else .3
    base=f'atrim=duration={duration},asetpts=PTS-STARTPTS,volume={gain}dB'
    if group!='sfx':
        # Move the head to the end and crossfade the seam. BufferSource looping
        # then joins two adjacent samples from the unmodified middle of the clip.
        graph=f'[0:a]{base},asplit=3[a][b][c];[a]atrim=start={seam}:end={duration-seam},asetpts=PTS-STARTPTS[mid];[b]atrim=start={duration-seam},asetpts=PTS-STARTPTS[tail];[c]atrim=end={seam},asetpts=PTS-STARTPTS[head];[tail][head]acrossfade=d={seam}:c1=tri:c2=tri[join];[mid][join]concat=n=2:v=0:a=1[out]'
        filters=['-filter_complex',graph,'-map','[out]']
    else:
        filters=['-af',base+f',afade=t=in:d=0.008,afade=t=out:st={max(0,duration-.06)}:d=0.06']
    target=DEST/(key+'.mp3')
    run(['ffmpeg','-v','error','-y','-ss',str(start),'-t',str(duration),'-i',str(path),*filters,'-ar','44100' if group=='music' else '22050','-ac','2' if group=='music' else '1','-c:a','libmp3lame','-b:a','160k' if group=='music' else '80k',str(target)])
    manifest[key]={'src':'./assets/audio/'+target.name,'group':group,'source':path.name,'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'sourceStart':start,'sourceLength':duration,'loopCrossfade':0 if group=='sfx' else seam,'gainDb':round(gain,2),'bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest()}
    print(key,start,duration,target.stat().st_size)
(DEST/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print('Total bytes:',sum(x['bytes'] for x in manifest.values()))
