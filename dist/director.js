// Speech measurements are taken from the local audio, never the music bed.
export const treatments={
 intimate:{name:'Intimate conversation',mode:'calm',look:'Portrait',hint:'Keep longer breaths, warm skin tones and hold the shot.'},
 cinema:{name:'Cinematic storytelling',mode:'balanced',look:'Film',hint:'Hold dramatic pauses and use gentle contrast with a slow push in.'},
 teach:{name:'Educational commentary',mode:'balanced',look:'Neutral',hint:'Keep explanations clear with timed emphasis and chapter labels.'},
 energy:{name:'High engagement',mode:'lively',look:'Cool',hint:'Shorter gaps, stronger accents and quicker changes of framing.'}
}
const bound=(v,l,h)=>Math.min(h,Math.max(l,v))
const quantile=(a,q)=>a[Math.floor((a.length-1)*q)]
export function voiceProfile(analysis){
 if(!analysis?.spans?.length)return null
 const db=Object.values(analysis.features||{}).filter(Boolean).map(f=>f[0]).filter(v=>v>-62).sort((a,b)=>a-b)
 const env=Object.values(analysis.envelope||{}).filter((v,i)=>i%5===0).sort((a,b)=>a-b)
 const level=db.length>5?quantile(db,.55):quantile(env.filter(n=>n>-50),.7)
 if(!Number.isFinite(level))return null
 const floor=Math.min(level-13,Math.max(-60,(quantile(env,.18)??-64)+6))
 return {level,floor,peak:analysis.peak||.8}
}
export function matchLevel(profile,target=-21){
 const adj=bound(target-profile.level,-6,6)
 return Math.min(10**(adj/20),.96/profile.peak)
}
// Smooth a soft expander over recorded room noise and compress loud syllables.
// Keep a continuous state over export chunks and never filter music.
export function cleanSpeech(buffer,voice,memory={}){
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))
 const rate=buffer.sampleRate,block=Math.max(1,Math.round(rate*.01))
 for(let c=0;c<channels.length;c++){
  const data=channels[c],hp=Math.exp(-2*Math.PI*72/rate)
  let {last=0,out=0,gain=1,env=0}=memory[c]||{}
  for(let k=0;k<data.length;k+=block){
   let power=0,end=Math.min(data.length,k+block)
   for(let i=k;i<end;i++){
    const v=data[i]
    out=hp*(out+v-last);last=v;data[i]=out;power+=out*out
   }
   const rms=Math.sqrt(power/(end-k))
   env=Math.max(rms,env*.89)
   const db=20*Math.log10(env+.000001)
   const delta=bound((db-voice.floor+5)/10,0,1)
   const reduction=13*(1-delta)+Math.max(0,db+14)*.55
   const next=gain+(10**(-reduction/20)-gain)*(db>voice.floor+.5?.85:.23)
   const inc=(next-gain)/(end-k)
   for(let i=k;i<end;i++)data[i]*=(gain+=inc)
  }
  memory[c]={last,out,gain,env}
 }
 return buffer
}
function words(s){return s.toLowerCase().match(/[\p{L}\p{N}\p{M}’']+/gu)||[]}
const filler=/^(um+|uh+|erm+|ah+|hmm+|umm+|अं+|उम्म+|हम्म+)$/u
function clarity(h,stats){
 const d=h.d,pace=words(h.text).length/d
 const data=stats(h.t,h.d)
 return (data?bound((data+45)/22,0,1):0)-Math.abs(pace-2.45)*.22-(pace>4?.4:0)
}
export function inspectLines(captions,stats=()=>null){
 const rows=captions.filter(x=>x.cap&&x.d>0).sort((a,b)=>a.t-b.t)
 const seen=new Map(),suggestions=new Map()
 for(const row of rows){
  const w=words(row.text),key=w.join(' ')
  if(w.length>=3){
   const other=seen.get(key)
   if(other&&row.t-other.t<65&&row.t>=other.t+other.d-.015){
    const keep=clarity(row,stats)>=clarity(other,stats)?row:other
    const drop=keep===other?row:other
    suggestions.set(drop.id,{why:'Repeated take · keep '+keep.t.toFixed(1)+' s',a:drop.t,b:drop.t+drop.d,repeat:true})
    seen.set(key,keep)
   }else seen.set(key,row)
  }
  const i=w.findIndex((v,i)=>filler.test(v)||i>0&&v===w[i-1]&&v.length>1)
  if(i>=0&&!suggestions.has(row.id))suggestions.set(row.id,{why:filler.test(w[i])?'Possible filler':'Repeated word',a:row.t+row.d*i/w.length,b:row.t+row.d*(i+1)/w.length,estimate:w.length>1,token:i+1})
 }
 return {rows,suggestions}
}
export function reviewNotes(analysis,texts,duration){
 const notes=[],rows=inspectLines(texts).rows
 const add=(t,kind,msg,visual=false)=>notes.push({t,kind,msg,visual})
 const first=analysis.spans[0]?.[0]
 if(first>1.45)add(0,'Opening','Speech starts at '+first.toFixed(1)+' s. Check whether the silent lead-in earns its place.')
 if(rows[0]&&/^(hello|hi everyone|welcome|hey guys|namaste|नमस्ते|तो दोस्तों)/iu.test(rows[0].text.trim()))
  add(rows[0].t,'Opening','Try starting with the question or payoff before the greeting.')
 for(const [a,b] of analysis.gaps.filter(([a,b])=>b-a>1.8).sort((a,b)=>b[1]-b[0]-a[1]+a[0]).slice(0,5))
  add(a,'Pause','Review this '+(b-a+.34).toFixed(1)+' s break. Keep it if it adds emphasis.')
 for(const [a,b] of analysis.spans.filter(([a,b])=>b-a>21).slice(0,6))
  add(a+10,'Long passage','Break up this '+Math.round(b-a)+' s run with a relevant cutaway.',true)
 let next=0
 for(const h of rows){
  const w=words(h.text)
  if(w.length/h.d>4.3&&w.length>=6)add(h.t,'Pace','Dense line. Check that viewers have time to follow it.')
  if(h.t<next)continue
  const suggestion=/\d|percent|lakh|crore|प्रतिशत/iu.test(h.text)?'Show the figure or a simple chart.':
   /step|click|button|screen|tap|कैसे|पहले|बाद में|kaise|pehle/iu.test(h.text)?'Show the step on screen.':
   /example|imagine|suppose|story|socho|उदाहरण|मान लो|सोचो/iu.test(h.text)?'Cut to a photo or scene illustrating this example.':''
  if(suggestion){add(h.t,'Visual',suggestion+' “'+h.text.slice(0,85)+'”',true);next=h.t+10}
 }
 if(!notes.some(n=>n.visual)&&duration>15){
  const moment=analysis.spans.find(([a,b])=>a>8&&b-a>=1.2)
  if(moment)add(moment[0],'Visual','A new phrase begins here. Try a supporting image while the voice continues.',true)
 }
 return notes.sort((a,b)=>a.t-b.t).slice(0,36)
}
