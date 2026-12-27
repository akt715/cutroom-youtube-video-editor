export function speech(probs){
 const spans=[];let a=-1,b=0
 for(let i=0;i<probs.length;i++){
  if(probs[i]>(a<0?.56:.34)){if(a<0)a=i;b=i+1}
  if(a>=0&&(i-b>4||i===probs.length-1)){if(b-a>=3)spans.push([a*.032,b*.032]);a=-1}
 }
 return spans
}
// Learn two sound-level distributions from the current recording when neural inference isn't available.
export function localVAD(data){
 const levels=[]
 for(let i=0;i<data.length;i+=512){
  let power=0
  for(let j=i+1;j<Math.min(data.length,i+512);j++)power+=(data[j]-.85*data[j-1])**2
  levels.push(Math.max(-85,10*Math.log10(power/512+1e-10)))
 }
 const sorted=[...levels].sort((a,b)=>a-b),mu=[sorted[Math.floor(levels.length*.12)],sorted[Math.floor(levels.length*.85)]],variance=[64,64],priors=[.5,.5]
 let probs
 for(let round=0;round<16;round++){
  const s=[0,0],s2=[0,0],n=[0,0]
  probs=levels.map(x=>{
   const w=mu.map((m,j)=>priors[j]/Math.sqrt(variance[j])*Math.exp(-.5*(x-m)**2/variance[j]))
   const p=w[1]/(w[0]+w[1]+1e-100)
   for(let j=0;j<2;j++){let weight=j?p:1-p;n[j]+=weight;s[j]+=weight*x;s2[j]+=weight*x*x}
   return p
  })
  for(let j=0;j<2;j++){mu[j]=s[j]/Math.max(.001,n[j]);variance[j]=Math.max(9,s2[j]/Math.max(.001,n[j])-mu[j]**2);priors[j]=n[j]/levels.length}
 }
 return mu[1]-mu[0]>8&&mu[1]>-65?speech(probs):[]
}
let session
export async function detect(data,progress=()=>{}){
 const ort=await import('./ml/ort.wasm.min.mjs')
 ort.env.wasm.numThreads=1;if(typeof window!=='undefined'||typeof WorkerGlobalScope!=='undefined')ort.env.wasm.wasmPaths=new URL('./ml/',import.meta.url).href
 session||=await ort.InferenceSession.create(new Uint8Array(await (await fetch(new URL('./ml/silero_vad_v5.onnx',import.meta.url))).arrayBuffer()),{executionProviders:['wasm']})
 const sr=new ort.Tensor('int64',[16000n]),probs=[]
 let state=new ort.Tensor('float32',new Float32Array(256),[2,1,128])
 for(let i=0;i<data.length;i+=512){
  const frame=new Float32Array(576)
  frame.set(data.subarray(Math.max(0,i-64),i+512),i===0?64:0)
  const input=new ort.Tensor('float32',frame,[1,576])
  const r=await session.run({input,state,sr})
  input.dispose();state.dispose();state=r.stateN;probs.push(r.output.data[0]);r.output.dispose()
  if(i%32768===0){progress(i/data.length);await new Promise(r=>setTimeout(r,0))}
 }
 sr.dispose();state.dispose();return speech(probs)
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=async({data})=>{
 try{postMessage({spans:await detect(data,p=>postMessage({p}))})}catch{postMessage({spans:localVAD(data),approx:true})}
}

