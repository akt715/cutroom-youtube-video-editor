// Shared by the native preview, effects, thumbnails and export.
export function frameRect(w,h,el,c){
 const u=el.videoWidth||el.naturalWidth||el.displayWidth||el.width
 const v=el.videoHeight||el.naturalHeight||el.displayHeight||el.height
 if(!(u>0&&v>0))return null
 const r=(c.fit?Math.min(w/u,h/v):Math.max(w/u,h/v))*c.zoom
 const dx=u*r,dy=v*r
 const axis=(a,b,f)=>b<a?(a-b)/2:Math.max(a-b,Math.min(0,a*.5-f*b))
 return {x:axis(w,dx,c.x),y:axis(h,dy,c.y),dx,dy}
}
export function nativeVolume(el,level,mute){
 const off=!!mute||level<=0
 if(el.muted!==off)el.muted=off
 // iPad may reserve playback volume control for hardware.
 const volume=Math.max(0,Math.min(1,level))
 if(el.volume!==volume)try{el.volume=volume}catch{}
}
// Never seek ahead to catch up with wall time during a stall.
export function videoClock(el,c,start,now,until){
 if(el.seeking||el.readyState<2&&!el.ended)return now
 const edge=start+(c.end-c.begin)/c.speed
 if(el.ended||el.currentTime>=c.end-.00001)return Math.min(until,edge)
 return Math.min(until,edge,Math.max(now,start+(el.currentTime-c.begin)/c.speed))
}
export function fileType(f){
 const type=f.type.split('/')[0]
 if(['audio','image','video'].includes(type))return type
 if(/\.(mp3|wav|flac|ogg|aac|m4a|aif|aiff)$/i.test(f.name))return 'audio'
 if(/\.(jpe?g|png|gif|heic|webp|avif)$/i.test(f.name))return 'image'
 if(/\.(mov|mp4|m4v|3gp|webm|mkv)$/i.test(f.name))return 'video'
 return ''
}
export async function trackInfo(file){
 const lib=await import('./mux.js')
 const input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
 try{
  const track=await input.getPrimaryAudioTrack()
  const video=await input.getPrimaryVideoTrack().catch(()=>null)
  const stats=await video?.computePacketStats(120).catch(()=>null)
  const fps=Number.isFinite(stats?.averagePacketRate)?stats.averagePacketRate:null
  if(!track)return {audio:false,fps}
  const codec=await track.getCodec().catch(()=>null)
  return {audio:true,fps,codec:codec?.toUpperCase()||'Audio'}
 }finally{input.dispose()}
}
export async function measuredDuration(file,reported,audio=false){
 const lib=await import('./mux.js')
 const input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
 try{
  const track=audio?await input.getPrimaryAudioTrack():await input.getPrimaryVideoTrack()
  if(!track)return reported
  const from=await track.getFirstTimestamp(),until=await track.computeDuration()
  const span=until-from
  if(!Number.isFinite(span)||span<=0)return reported
  return Math.min(span,reported)
 }finally{input.dispose()}
}
