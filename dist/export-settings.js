// Keep the preview small. Only allocate the full raster for an actual export.
export function outputSpec(ratio, quality, seconds=0, fps=24){
 const n=Number(quality)
 if(![24,25,30].includes(fps))throw Error('Unsupported frame rate.')
 if(![720,1080,2160].includes(n)||!['16:9','9:16','1:1'].includes(ratio))throw Error('Invalid export format.')
 const width=ratio==='16:9'?n*16/9:n,height=ratio==='9:16'?n*16/9:n
 const uhd=n===2160,bitrate=uhd?(ratio==='1:1'?24000000:40000000):n===1080?8500000:4800000
 const audioBitrate=uhd?256000:192000
 const megabytes=(bitrate+audioBitrate)*seconds/8000000
 const estimate=megabytes>=1000?(megabytes/1000).toFixed(1)+' GB':Math.max(1,Math.round(megabytes))+' MB'
 const label=uhd&&ratio!=='1:1'?'4K':n+'p'
 return {width,height,uhd,bitrate,audioBitrate,estimate,label,fps,pixels:width+' × '+height}
}

export function needsUpscale(clip,el,spec){
 const w=el?.videoWidth||el?.naturalWidth,h=el?.videoHeight||el?.naturalHeight
 if(!w||!h)return false
 const scale=(clip.fit?Math.min:Math.max)(spec.width/w,spec.height/h)
 return scale*clip.zoom>1.00001
}

export async function codecs(lib,spec){
 const {width,height,bitrate,fps,audioBitrate}=spec
 const video=codec=>lib.canEncodeVideo(codec,{width,height,bitrate,frameRate:fps}).catch(()=>false)
 const audio=codec=>lib.canEncodeAudio(codec,{numberOfChannels:2,sampleRate:48000,bitrate:audioBitrate}).catch(()=>false)
 if(await video('avc')&&await audio('aac'))return {mp4:true,vc:'avc',ac:'aac'}
 if(await audio('opus')){
  for(const vc of ['vp9','vp8'])if(await video(vc))return {mp4:false,vc,ac:'opus'}
 }
 throw Error('This device has no compatible encoder for '+spec.pixels+'.')
}

// Keep compressed chunks as Blobs. MP4 and WebM writers can patch earlier
// bytes during finalization, so writes must honor the supplied position.
export function fileTarget(lib,spec,seconds=0){
 if(!spec.uhd&&spec.bitrate*seconds<8*128*1024*1024){
  const target=new lib.BufferTarget()
  return {target,finish:type=>new Blob([target.buffer],{type})}
 }
 let file=new Blob()
 const target=new lib.StreamTarget(new WritableStream({
  write({position,data}){
   if(position===file.size){file=new Blob([file,data]);return}
   if(position>file.size){
    file=new Blob([file,new Uint8Array(position-file.size),data]);return
   }
   file=new Blob([file.slice(0,position),data,file.slice(position+data.byteLength)])
  }
 }),{chunked:true,chunkSize:4*1024*1024})
 return {target,finish:type=>file.slice(0,file.size,type)}
}
export async function checkSize(lib,blob,spec,expected=0,sound=false,tolerance=.15){
 const input=new lib.Input({source:new lib.BlobSource(blob),formats:lib.ALL_FORMATS})
 try{
  const track=await input.getPrimaryVideoTrack()
  if(!track)throw Error('The export contains no video track.')
  const w=await track.getDisplayWidth(),h=await track.getDisplayHeight()
  if(w!==spec.width||h!==spec.height)throw Error('The encoder returned '+w+' × '+h+' instead of '+spec.pixels+'.')
  if(expected>0){
   const verify=async (t,name)=>{
    if(!t)throw Error('Missing '+name+' track in the exported file.')
    const span=(await t.computeDuration())-(await t.getFirstTimestamp())
    if(!Number.isFinite(span)||Math.abs(span-expected)>tolerance)throw Error('The exported '+name+' length does not match the timeline.')
   }
   await verify(track,'video')
   if(sound){
    const audio=await input.getPrimaryAudioTrack()
    await verify(audio,'audio')
    const drift=Math.abs((await audio.getFirstTimestamp())-(await track.getFirstTimestamp()))
    if(!Number.isFinite(drift)||drift>.12)throw Error('Audio and picture start out of sync.')
   }
  }
 }finally{input.dispose()}
}

// Favor a whole-number cadence compatible with tablet encoders. Choose
// by edited screen time, so a short intro cannot set the entire video rate.
export function timelineRate(clips,asset){
 const weights=new Map()
 for(const c of clips){
  const raw=asset(c.broll?.src||c.src)?.fps
  if(!Number.isFinite(raw)||raw<12||raw>250)continue
  const nearest=[24,25,30,48,50,60,100,120].reduce((a,b)=>Math.abs(a-raw)<=Math.abs(b-raw)?a:b)
  const fps=nearest%25===0?25:nearest%24===0&&nearest!==120?24:30
  weights.set(fps,(weights.get(fps)||0)+(c.end-c.begin)/c.speed)
 }
 return [...weights].sort((a,b)=>b[1]-a[1])[0]?.[0]||24
}

// Stereo-linked sample peak limiter. The backward pass ramps down before
// a transient, including those at the start of the next audio chunk.
// Release persists between buffers. The master never changes the timebase.
export function protectMix(buffer,next,state){
 const a=buffer.getChannelData(0),b=buffer.getChannelData(1)
 const rate=buffer.sampleRate,n=a.length,look=Math.round(rate*.005)
 const goal=new Float32Array(n),release=1-Math.exp(-1/(rate*.095))
 const u=next?.getChannelData(0),v=next?.getChannelData(1)
 let target=1
 for(let i=n+Math.min(look,u?.length||0)-1;i>=0;i--){
  const peak=i<n?Math.max(Math.abs(a[i]),Math.abs(b[i])):Math.max(Math.abs(u[i-n]),Math.abs(v[i-n]))
  if(!Number.isFinite(peak))throw Error('Invalid audio sample in mix.')
  target=Math.min(1,target+1/look,.89/Math.max(peak,.00001))
  if(i<n)goal[i]=target
 }
 let g=state.gain??1
 for(let i=0;i<n;i++){
  g=Math.min(goal[i],g+(1-g)*release)
  a[i]*=g;b[i]*=g
 }
 state.gain=g
 return buffer
}
