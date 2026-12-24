import json,subprocess,sys
cues=json.load(open('cues.json'))
only=sys.argv[1:] 
for cid,img,aud,lufs,fin,label in cues:
    if only and cid not in only: continue
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','src/'+aud]))
    n=int(d*30)+1
    fo=min(1.5,d*0.15)
    af=f"loudnorm=I={lufs}:TP=-1.5:LRA=11,afade=t=out:st={d-fo:.2f}:d={fo:.2f}"
    if fin>0: af=f"afade=t=in:d={fin}," + af
    vf=(f"scale=2112:1188:flags=lanczos,zoompan=z='1+0.07*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s=1920x1080:fps=30,"
        f"fade=t=in:d=0.4,format=yuv420p")
    out=f"out/{cid}.mp4"
    subprocess.check_call(['ffmpeg','-v','error','-y','-loop','1','-i','src/'+img,'-i','src/'+aud,'-filter_complex',f"[0]{vf}[v];[1]{af},aresample=48000[a]",
      '-map','[v]','-map','[a]','-t',f'{d:.3f}','-c:v','libx264','-preset','veryfast','-crf','20','-r','30','-c:a','aac','-b:a','192k','-movflags','+faststart',out])
    print(cid,round(d,1),flush=True)
