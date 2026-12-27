// Read only the requested section, without decoding the whole movie.
export async function extract(file,from,to){
 const lib=await import('./mux.js'),{mixSink}=await import('./speech-track.js?v=7')
 const input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
 try{
  const audio=await input.getPrimaryAudioTrack()
  if(!audio)throw Error('This recording has no readable audio.')
  const video=await input.getPrimaryVideoTrack()
  const zero=await (video||audio).getFirstTimestamp(),sink=await mixSink(lib,audio,48000)
  const ctx=new OfflineAudioContext(1,Math.round((to-from)*48000),48000)
  for await(const part of sink.buffers(Math.max(0,zero+from-.1),zero+to)){
   const t=part.timestamp-zero,start=Math.max(from,t),end=Math.min(to,t+part.buffer.duration)
   if(end<=start)continue
   const node=ctx.createBufferSource();node.buffer=part.buffer;node.connect(ctx.destination)
   node.start(start-from,start-t,end-start)
  }
  return await ctx.startRendering()
 }finally{input.dispose()}
}
// Trim the recorder's lead-in without speeding up or pitching the voice.
// Leave a little space on both sides and soften the two edges.
export function prepareLine(buffer,duration,unchanged=false){
 const length=Math.round(duration*48000),data=new Float32Array(buffer.length)
 const channels=buffer.numberOfChannels
 for(let c=0;c<channels;c++){
  const ch=buffer.getChannelData(c)
  for(let i=0;i<data.length;i++)data[i]+=ch[i]/channels
 }
 let max=0
 for(const v of data)max=Math.max(max,Math.abs(v))
 if(max<.001)throw Error('No sound detected. Check the microphone and try again.')
 let start=0,end=data.length
 const gate=Math.max(.001,max*.027)
 while(start<end&&Math.abs(data[start])<gate)start++
 while(end>start&&Math.abs(data[end-1])<gate)end--
 const rate=buffer.sampleRate
 if(unchanged){start=0;end=data.length}
 if((end-start)/rate>duration+.000001)throw Error('That take needs '+((end-start)/rate).toFixed(2)+' s. Select a longer range or record a shorter take.')
 const extra=Math.min(.065,(duration-(end-start)/rate)*.5)
 start=Math.max(0,start-Math.floor(extra*rate));end=Math.min(data.length,end+Math.floor(extra*rate))
 const n=Math.min(length,Math.round((end-start)*48000/rate))
 const bytes=new ArrayBuffer(44+length*2),view=new DataView(bytes)
 const label=(k,str)=>{for(let i=0;i<str.length;i++)view.setUint8(k+i,str.charCodeAt(i))}
 const u16=(k,v)=>view.setUint16(k,v,true),u32=(k,v)=>view.setUint32(k,v,true)
 label(0,'RIFF');u32(4,36+length*2);label(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);u32(24,48000);u32(28,96000);u16(32,2);u16(34,16);label(36,'data');u32(40,length*2)
 const gain=unchanged?Math.min(1,.999/max):Math.min(2.4,.82/max)
 for(let i=0;i<n;i++){
  const level=Math.min(1,i/360,(n-i-1)/360)
  view.setInt16(44+i*2,Math.round(data[start+Math.floor(i*rate/48000)]*32767*level*gain),true)
 }
 return new Blob([bytes],{type:'audio/wav'})
}
