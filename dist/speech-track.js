// Decode the sound track without loading the video payload into a single
// ArrayBuffer. Keep times in the source's presentation timebase until edit.
const RATE=16000, WINDOW=RATE*32, OVERLAP=RATE
const check=signal=>{if(signal?.aborted)throw Error('Cancelled')}
const pause=()=>new Promise(ok=>setTimeout(ok,0))
function combine(out,spans,offset,limit=Infinity){
 for(const interval of spans){
  const a=Math.max(0,offset+interval[0]),b=Math.min(limit,offset+interval[1])
  if(!(b>a))continue
  if(out.length&&a-out.at(-1)[1]<.12)out.at(-1)[1]=Math.max(b,out.at(-1)[1])
  else out.push([a,b])
 }
}
// Average channels except for strongly phase-cancelled stereo. In that
// case use the louder channel. Sample indices derive from timestamps, so
// resampling 44.1 kHz packets cannot accumulate rounding errors over time.
function monoPacket(buffer,start){
 const channels=Array.from({length:Math.min(8,buffer.numberOfChannels)},(_,j)=>buffer.getChannelData(j))
 let loudest=0,energy=0,sum=0
 const count=channels.length,rate=buffer.sampleRate
 if(count>1){
  const energies=channels.map(()=>0)
  for(let i=0;i<buffer.length;i+=8){
   let x=0
   for(let j=0;j<count;j++){const v=channels[j][i];x+=v;energies[j]+=v*v}
   sum+=x*x
  }
  energy=Math.max(...energies);loudest=energies.indexOf(energy)
 }
 const separate=count===1||sum<energy*.04
 const first=Math.round(start*RATE),last=Math.round((start+buffer.length/rate)*RATE)
 const data=new Float32Array(Math.max(0,last-first)),step=rate/RATE
 for(let i=0;i<data.length;i++){
  const pos=((i+first)-start*RATE)*step
  const left=Math.max(0,Math.min(buffer.length-1,Math.floor(pos)))
  const end=Math.min(buffer.length,Math.max(left+1,Math.floor(pos+step)))
  let value=0
  for(let k=left;k<end;k++){
   if(separate)value+=channels[loudest][k]
   else for(let j=0;j<count;j++)value+=channels[j][k]/count
  }
  data[i]=value/(end-left)
 }
 return {first,data}
}
async function decodeContainer(lib,packets,config,codec,format,rate){
 const target=new lib.BufferTarget()
 const output=new lib.Output({target,format})
 const source=new lib.EncodedAudioPacketSource(codec)
 output.addAudioTrack(source)
 await output.start()
 try{
  const zero=packets[0].timestamp
  for(const [i,packet] of packets.entries()){
   await source.add(packet.clone({timestamp:Math.max(0,packet.timestamp-zero)}),i?undefined:{decoderConfig:config})
  }
  await output.finalize()
  const ctx=new OfflineAudioContext(2,1,rate)
  return await ctx.decodeAudioData(target.buffer)
 }catch(e){if(output.state==='started')await output.cancel().catch(()=>{});throw e}
}
// iPad browsers without AudioDecoder can still decode a short, audio-only
// file. Remux packet groups, with pre-roll for AAC priming between groups.
async function* audioOnly(lib,track,signal,start=0,end=Infinity,rate=RATE){
 const codec=await track.getCodec(),config=await track.getDecoderConfig()
 if(!config||!codec)throw Error('No audio configuration')
 let packets=[],preferred
 async function batch(){
  const formats=codec==='aac'?[lib.Mp4OutputFormat,lib.AdtsOutputFormat]:
   codec==='mp3'?[lib.Mp3OutputFormat,lib.Mp4OutputFormat]:
   codec==='opus'?[lib.Mp4OutputFormat,lib.OggOutputFormat]:
   [lib.Mp4OutputFormat,lib.MovOutputFormat,lib.WavOutputFormat]
  let failure
  for(const Format of new Set([preferred,...formats])){
   if(!Format)continue
   check(signal)
   try{
    const buffer=await decodeContainer(lib,packets,config,codec,new Format(),rate)
    if(!buffer.length)continue
    preferred=Format
    return {buffer,timestamp:packets[0].timestamp}
   }catch(e){failure=e}
  }
  throw failure||Error('Empty audio')
 }
 const sink=new lib.EncodedPacketSink(track)
 const startPacket=start>.1?(await sink.getPacket(start-.1))??undefined:undefined
 for await(const packet of sink.packets(startPacket)){
  if(packet.timestamp>end+.05)break
  check(signal)
  if(packets.length&&packet.timestamp-packets[0].timestamp>=24){
   yield await batch()
   packets=packets.slice(-3)
  }
  packets.push(packet)
 }
 if(packets.length)yield await batch()
}
// Preserve stereo and the export sample rate when the codec only works
// through Web Audio. Never use the speech model's mono analysis samples
// for the exported mix. Fall back only before yielding audio in this range.
export async function mixSink(lib,track,rate){
 let native=await track.canDecode().catch(()=>false)?new lib.AudioBufferSink(track):null
 return {async *buffers(start,end){
  if(native){
   let emitted=false
   try{
    for await(const part of native.buffers(start,end)){emitted=true;yield part}
    if(emitted)return
   }catch(err){if(emitted)throw err;native=null}
  }
  yield* audioOnly(lib,track,null,start,end,rate)
 }}
}
// Compare short voiced frames in the same recording. Pitch is estimated
// from normalized autocorrelation at 4 kHz. The first-difference ratio
// describes brightness, independent of input gain. Ignore unvoiced frames.
export function voiceFeatures(data,base,frames){
 const wave=new Float32Array(180)
 for(let j=(1280-base%1280)%1280;j+720<=data.length;j+=1280){
  let mean=0,power=0,high=0
  for(let i=0;i<180;i++){
   const k=j+i*4
   wave[i]=(data[k]+data[k+1]+data[k+2]+data[k+3])*.25
   mean+=wave[i]
  }
  mean/=180
  for(let i=0;i<180;i++){
   wave[i]-=mean;power+=wave[i]**2
   if(i)high+=(wave[i]-wave[i-1])**2
  }
  if(power<.000005)continue
  const corr=[]
  let best=0,pick=0
  for(let lag=9;lag<=62;lag++){
   let a=0,b=0,c=0
   for(let i=lag;i<180;i++){
    a+=wave[i]*wave[i-lag];b+=wave[i]**2;c+=wave[i-lag]**2
   }
   corr[lag]=a/Math.sqrt(b*c+1e-14)
   if(lag>10&&corr[lag-1]>=corr[lag-2]&&corr[lag-1]>corr[lag]&&corr[lag-1]>best+.065){best=corr[lag-1];pick=lag-1}
  }
  if(best>=.56)frames[(base+j)/1280]=[10*Math.log10(power/180),12*Math.log2(4000/pick/100),10*Math.log10(high/power+.001)]
 }
}
export function modulation(source,time){
 const f=source?.features
 if(!f)return null
 const k=Math.round(time/.08)
 const block=(i,j)=>f.slice(Math.max(0,i),Math.max(0,j)).filter(Boolean)
 const before=block(k-130,k-2),after=block(k,k+14)
 if(before.length<7||after.length<4)return null
 const median=(xs,col)=>xs.map(x=>x[col]).sort((a,b)=>a-b)[Math.floor(xs.length/2)]
 const [level,pitch,texture]=[0,1,2].map(col=>median(after,col)-median(before,col))
 const score=level/5+pitch/3+texture/7
 return {level,pitch,texture,score}
}
async function analyzeStream(stream,zero,duration,options){
 const {signal,progress,detect}=options
 let data=new Float32Array(WINDOW),base=0,used=0,written=0,peak=0,approx=false,lastUpdate=0
 // Keep only compact 10 ms energy readings and near-zero sample offsets.
 const envelope=[],zeros=[],features=[]
 const spans=[]
 async function scan(){
  check(signal)
  if(!used)return
  const portion=data.slice(0,used)
  let max=0
  for(let i=0;i<used;i++)max=Math.max(max,Math.abs(portion[i]))
  peak=Math.max(max,peak)
  for(let j=0;j<used;j+=160){
   const block=(base+j)/160
   let energy=0,min=Infinity,pos=80
   for(let i=j;i<Math.min(j+160,used);i++){
    const x=portion[i]
    energy+=x*x
    const score=Math.abs(x)+Math.abs(i-j-80)*1e-8
    if(score<min){min=score;pos=i-j}
   }
   envelope[block]=Math.max(-96,10*Math.log10(energy/160+1e-10))
   zeros[block]=pos
  }
  if(max<1e-6)return
  voiceFeatures(portion,base,features)
  // Bring quiet voices into the model's working range without clipping.
  const gain=Math.min(12,.7/max)
  if(gain>1)for(let i=0;i<used;i++)portion[i]*=gain
  const result=await detect(portion,v=>progress(Math.min(.99,(base+used*(.5+.5*v))/RATE/duration),'Finding speech'))
  check(signal)
  approx ||= !!result.approx
  combine(spans,result.spans,base/RATE,Math.min(duration,(base+used)/RATE))
 }
 for await(const part of stream){
  check(signal)
  const {data:samples,first}=monoPacket(part.buffer,part.timestamp-zero)
  let idx=Math.max(0,-first,written-first)
  if(first>duration*RATE+RATE)break
  while(idx<samples.length){
   const dest=first+idx-base
   if(dest>=WINDOW){
    await scan();data.copyWithin(0,WINDOW-OVERLAP);data.fill(0,OVERLAP)
    base+=WINDOW-OVERLAP;used=OVERLAP
    if(first+idx-base>=WINDOW){base=first+idx;data.fill(0);used=0}
    continue
   }
   const n=Math.min(WINDOW-dest,samples.length-idx)
   data.set(samples.subarray(idx,idx+n),dest)
   idx+=n;used=Math.max(used,dest+n);written=first+idx
  }
  if(written-lastUpdate>RATE*.7){
   lastUpdate=written;progress(Math.min(.98,(base+used*.5)/RATE/duration),'Reading audio')
   await pause()
  }
 }
 if(!written)throw Error('No samples decoded')
 await scan();check(signal)
 return {spans,approx,peak,features,envelope:Int8Array.from(envelope),zeros:Uint8Array.from(zeros)}
}
export function speechDetector(signal){
 let worker,fallback=false
 const stop=()=>{worker?.terminate();worker=null}
 async function detect(data,progress){
  check(signal)
  if(!fallback&&typeof Worker!=='undefined'){
   try{
    worker??=new Worker(new URL('./voice.js?v=5',import.meta.url),{type:'module'})
    return await new Promise((resolve,reject)=>{
     let timer
     const finish=(fn,v)=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);fn(v)}
     const abort=()=>{stop();finish(reject,Error('Cancelled'))}
     const watch=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(reject,Error('Speech model timeout')),30000)}
     signal?.addEventListener('abort',abort,{once:true})
     worker.onerror=worker.onmessageerror=()=>finish(reject,Error('Worker could not load'))
     worker.onmessage=({data})=>{if(data.spans)finish(resolve,data);else{watch();progress(data.p)}}
     watch();worker.postMessage(data)
    })
   }catch{stop();fallback=true;check(signal)}
  }
  const voice=await import('./voice.js?v=5')
  try{return {spans:await voice.detect(data,n=>{check(signal);progress(n)})}}
  catch{check(signal);return {spans:voice.localVAD(data),approx:true}}
 }
 return {detect,stop}
}
export async function analyzeTrack(file,duration,options={}){
 const {signal,forceAudioOnly=false}=options
 const progress=options.progress||(()=>{})
 const lib=await import('./mux.js')
 const input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
 const detector=options.detect?null:speechDetector(signal)
 const params={signal,progress,detect:options.detect||detector.detect}
 let found=false,quiet=null
 try{
  check(signal)
  const first=await input.getPrimaryAudioTrack(),all=await input.getAudioTracks()
  const tracks=[...new Set([first,...all].filter(Boolean))]
  if(!tracks.length)return {missing:true,spans:[]}
  found=true
  const video=await input.getPrimaryVideoTrack().catch(()=>null)
  const zero=(await video?.getFirstTimestamp().catch(()=>0))||0
  for(const track of tracks){
   const native=!forceAudioOnly&&await track.canDecode().catch(()=>false)
   for(const mode of native?['samples','audio-only']:['audio-only']){
    check(signal)
    try{
     progress(0,mode==='samples'?'Reading audio':'Extracting audio track')
     const frames=mode==='samples'?new lib.AudioBufferSink(track).buffers():audioOnly(lib,track,signal)
     const result=await analyzeStream(frames,zero,duration,params)
     if(result.peak>1e-6)return {...result,mode}
     quiet={...result,mode}
    }catch(e){check(signal);console.warn('Audio decoding failed',mode,e.name)}
   }
  }
  if(quiet)return quiet
 }catch(e){check(signal);console.warn('Cannot open media tracks',e.name)}
 finally{input.dispose();detector?.stop()}
 // Last resort for small files outside the demuxer's supported containers.
 if(!forceAudioOnly&&file.size<=32*1024*1024&&duration<=240){
  check(signal)
  try{
   const buffer=await new OfflineAudioContext(1,1,RATE).decodeAudioData(await file.arrayBuffer())
   return {...await analyzeStream([{buffer,timestamp:0}],0,duration,params),mode:'native'}
  }catch{check(signal)}
  finally{detector?.stop()}
 }
 return {unreadable:true,found,spans:[]}
}

// Convert source timestamps to timeline seconds after trimming, splitting
// and speed changes. Never classify an image or an unreadable clip as a pause.
export function mapSpeech(clips,analyses){
 const spans=[],gaps=[],protectedRanges=[]
 let offset=0
 for(const clip of clips){
  const source=clip.take?null:analyses.get(clip.src),end=offset+(clip.end-clip.begin)/clip.speed
  const local=[]
  for(const [x,y] of source?.spans||[]){
   const a=offset+Math.max(0,x-clip.begin)/clip.speed
   const b=offset+(Math.min(clip.end,y)-clip.begin)/clip.speed
   if(b>a)combine(local,[[a,b]],0,end)
  }
  if(!local.length)protectedRanges.push([offset,end])
  combine(spans,local,0,end)
  offset=end
 }
 for(let i=1;i<spans.length;i++){
  const start=spans[i-1][1],end=spans[i][0]
  if(end-start<=.85||protectedRanges.some(([a,b])=>a<end&&b>start))continue
  gaps.push([start+.17,end-.17])
 }
 return {spans,gaps,protectedRanges}
}
