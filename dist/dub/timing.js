export function energy(data,rate){
 const hop=Math.round(rate/100),db=[]
 let peak=0
 for(let i=0;i<data.length;i+=hop){
  let total=0,end=Math.min(i+hop,data.length)
  for(let j=i;j<end;j++){const a=data[j];peak=Math.max(peak,Math.abs(a));total+=a*a}
  db.push(10*Math.log10(total/(end-i)+1e-12))
 }
 if(!Number.isFinite(peak)||peak<.001)throw Error('No clear speech here. Select another section.')
 const top=[...db].sort((a,b)=>b-a)[Math.floor(.08*db.length)]
 const threshold=Math.max(-65,top-26),active=db.filter(x=>x>threshold)
 if(!active.length)throw Error('Select a louder section.')
 return {peak,level:10*Math.log10(active.reduce((s,a)=>s+10**(a/10),0)/active.length),from:Math.max(0,db.findIndex(x=>x>threshold)-2)*hop,to:Math.min(data.length,(db.length-db.slice().reverse().findIndex(x=>x>threshold)+3)*hop)}
}
export function resample(data,rate,target){
 const step=rate/target,out=new Float32Array(Math.round(data.length/step))
 for(let i=0;i<out.length;i++){
  const u=i*step,j=Math.min(data.length-1,Math.floor(u))
  if(Number.isInteger(step)){
   const end=Math.min(data.length,j+step)
   let sum=0
   for(let k=j;k<end;k++)sum+=data[k]
   out[i]=sum/(end-j)
  }else out[i]=data[j]+(u-j)*(data[Math.min(j+1,data.length-1)]-data[j])
 }
 return out
}
// Match waveform phase before each crossfade to keep pitch steady.
function stretch(x,length){
 const frame=960,hop=480,y=new Float32Array(length)
 if(Math.min(length,x.length)<1920)throw Error('Include a little more of the phrase.')
 y.set(x.subarray(0,frame))
 for(let k=hop;k<length;k+=hop){
  const size=Math.min(frame,length-k)
  if(size<=hop)break
  const nominal=Math.round(k*(x.length-frame)/(length-frame))
  let best=-Infinity,pos=0
  function search(lo,hi,inc){
   for(let i=Math.max(0,lo);i<=Math.min(x.length-size,hi);i+=inc){
    let z=0,a=0,b=0
    for(let j=0;j<hop;j++){
     const l=x[i+j],r=y[k+j]
     z+=l*r;a+=l*l;b+=r*r
    }
    const score=z/Math.sqrt(1e-15+a*b)-.12*Math.abs(i-nominal)/288
    if(score>best){best=score;pos=i}
   }
  }
  search(nominal-288,nominal+288,4);search(pos-4,pos+4,1)
  for(let j=0;j<hop;j++)y[k+j]+=(x[pos+j]-y[k+j])*(.5-.5*Math.cos(Math.PI*j/hop))
  y.set(x.subarray(pos+hop,pos+size),k+hop)
 }
 return y
}
// Keep a shared phrase break in place, without stretching through a breath.
// Only use a quiet interval found in BOTH takes.
function breaks(x,rate,limit){
 const hop=rate/100,result=[]
 let start=-1
 for(let i=0;i+hop<=x.length;i+=hop){
  let sum=0
  for(let j=i;j<i+hop;j++)sum+=x[j]*x[j]
  const quiet=sum/hop<10**(limit/10)
  if(quiet&&start<0)start=i
  if(!quiet&&start>=0){
   if(i-start>=.08*rate&&start>.19*rate&&x.length-i>.19*rate)result.push([start,i])
   start=-1
  }
 }
 return result.sort((a,b)=>b[1]-b[0]-a[1]+a[0])
}
function delivery(original,body,wanted,src,cand){
 const phrase=original.subarray(src.from,src.to)
 const pauses=breaks(phrase,48000,Math.min(-38,src.level-22))
 const options=breaks(body,24000,cand.level-20)
 let anchor
 for(const [a,b] of pauses){
  if(b-a<.15*48000)continue
  const left=a/2+480,right=b/2-480
  const gap=options.find(([i,j])=>{
   const r1=(i+480)/left,r2=(body.length-j+480)/(wanted-right)
   return r1>.73&&r1<1.30&&r2>.73&&r2<1.30&&Math.abs((a+b)/phrase.length-(i+j)/body.length)<.25
  })
  if(gap){
   const [i,j]=gap
   const fit=new Float32Array(wanted)
   fit.set(stretch(body.subarray(0,i+480),left))
   fit.set(stretch(body.subarray(j-480),wanted-right),right)
   anchor={fit,left:left*2,right:right*2}
   break
  }
 }
 const speech=resample(anchor?.fit||stretch(body,wanted),24000,48000)
 // Move broad changes in emphasis towards the original, capped at 2.5 dB.
 const step=4800
 const level=(x,i)=>{
  const start=Math.max(0,i-step*2),end=Math.min(x.length,i+step*2)
  let sum=0
  for(let j=start;j<end;j++)sum+=x[j]*x[j]
  return 10*Math.log10(sum/Math.max(1,end-start)+1e-10)
 }
 let previous=1
 for(let i=0;i<speech.length;i+=step){
  const a=level(phrase,i+step),b=level(speech,i+step)
  const db=a<src.level-14||b<cand.level-14?0:Math.max(-2.5,Math.min(2.5,(a-src.level-b+cand.level)*.55))
  const next=.42*previous+.58*10**(db/20)
  for(let j=i;j<Math.min(i+step,speech.length);j++)speech[j]*=previous+(next-previous)*(j-i)/step
  previous=next
 }
 return {speech,anchor}
}
function quietRoom(out,original,src,anchor){
 const gate=10**(Math.min(-36,src.level-22)/20)
 // Only copy low-level room sound in the margins. Never loop the old words.
 let count=0
 function add(a,b){
  if(b-a<480)return
  for(let i=a;i<b;i+=480){
   const end=Math.min(i+480,b)
   let power=0
   for(let j=i;j<end;j++)power+=original[j]**2
   if(power/(end-i)>gate**2)return
  }
  for(let j=a;j<b;j++)out[j]=original[j]*Math.min(1,(j-a)/380,(b-1-j)/380)
  count++
 }
 add(0,src.from);add(src.to,original.length)
 if(anchor){
  const a=src.from+anchor.left,b=src.from+anchor.right
  for(let i=0;i<240;i++){
   out[a-1-i]*=i/240;out[b+i]*=i/240
  }
  add(a,b)
 }
 return count
}

export function alignVoice(original,generated,natural=true){
 const src=energy(original,48000),cand=energy(generated,24000)
 const body=generated.subarray(cand.from,cand.to),wanted=Math.round((src.to-src.from)/2)
 const ratio=body.length/wanted
 if(ratio>1.32||ratio<.70)throw Error(ratio>1.32?'Too long to keep the pace. Shorten the wording or include more of the original line.':'Too short to keep the pace. Add words or select less speech.')
 const {speech:fitted,anchor}=natural?delivery(original,body,wanted,src,cand):{speech:resample(stretch(body,wanted),24000,48000)}
 const gain=10**((src.level-energy(fitted,48000).level)/20)
 const audio=new Float32Array(original.length)
 for(let i=0;i<fitted.length;i++){
  let v=fitted[i]*gain
  if(Math.abs(v)>.89)v=Math.sign(v)*(.89+.10*Math.tanh((Math.abs(v)-.89)/.1))
  audio[src.from+i]=v*Math.min(1,i/320,(fitted.length-i-1)/320)
 }
 const ambience=natural?quietRoom(audio,original,src,anchor):0
 const delta=energy(audio,48000).level-src.level
 if(Math.abs(delta)>1.2)throw Error('Speech level could not be matched. Try another take.')
 return {audio,delta,ratio,ambience,anchored:!!anchor}
}
export function windows(pcm,rate=16000){
 if(pcm.length<=17*rate)return [[0,pcm.length]]
 let min=Infinity,split=15*rate
 for(let j=12*rate;j<16.9*rate;j+=Math.round(rate*.02)){
  let power=0
  for(let i=j;i<j+rate*.1;i++)power+=pcm[i]**2
  if(power<min){min=power;split=j+Math.round(.05*rate)}
 }
 return [[0,split],[split,pcm.length]]
}
export function groupWords(out,start,duration){
 const rows=[],chunks=out.chunks||[]
 let words=[]
 function flush(){
  if(!words.length)return
  rows.push({a:words[0].a,b:words.at(-1).b,text:words.map(w=>w.text).join(' '),words})
  words=[]
 }
 for(let i=0;i<chunks.length;i++){
  const {text,timestamp}=chunks[i]
  if(!text?.trim()||!timestamp)continue
  const a=start+Math.max(0,timestamp[0]??0),b=start+Math.min(duration,timestamp[1]??chunks[i+1]?.timestamp?.[0]??duration)
  if(b<=a)continue
  if(words.length&&(a-words.at(-1).b>.58||words.length>=16||b-words[0].a>6.8))flush()
  words.push({a,b,text:text.trim()})
  if(/[.?!।]$/.test(text.trim()))flush()
 }
 flush()
 return rows
}
