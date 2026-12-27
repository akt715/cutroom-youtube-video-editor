import * as ort from '../ml/ort.wasm.min.mjs'
const tensor=(a,dims)=>new ort.Tensor('float32',a,dims)
const empty=(n)=>tensor(new Float32Array(0),[1,0,n])
function initialize(manifest){
 const state={}
 for(const m of manifest){
  const N=m.shape.reduce((a,b)=>a*b,1)
  const a=m.dtype==='int64'?new BigInt64Array(N):m.dtype==='bool'?new Uint8Array(N):new Float32Array(N)
  if(m.fill==='nan')a.fill(NaN)
  if(m.fill==='ones')a.fill(1)
  state[m.input_name]=new ort.Tensor(m.dtype,a,m.shape)
 }
 return state
}
function advance(manifest,state,out){
 for(const m of manifest)state[m.input_name]=out[m.output_name]
}
export function bpe(text,entries){
 const ids=new Map(entries.map(([piece],i)=>[piece,i]))
 const tokens=Array.from('▁'+text.normalize('NFKC').trim().replace(/\s+/gu,'▁'))
 while(tokens.length>1){
  let best=Infinity,index=-1
  for(let i=0;i<tokens.length-1;i++){
   const id=ids.get(tokens[i]+tokens[i+1])
   if(id!=null&&id<best){best=id;index=i}
  }
  if(index<0)break
  tokens.splice(index,2,tokens[index]+tokens[index+1])
 }
 return tokens.map(x=>ids.get(x)??0)
}
const noise=()=>Math.sqrt(-2*Math.log(Math.max(1e-8,Math.random())))*Math.cos(2*Math.PI*Math.random())
export async function speaker(get,progress){
 const load=async name=>ort.InferenceSession.create(new Uint8Array(await get(name+'.onnx')),{executionProviders:['wasm'],enableCpuMemArena:false,enableMemPattern:false})
 const json=async name=>JSON.parse(new TextDecoder().decode(await get(name+'.json')))
 const cfg=await json('bundle'),vocab=await json('tokens')
 const bos=new Float32Array(await get('bos_before_voice.npy'),128,1024)
 const main=await load('flow_lm_main_int4'),flow=await load('flow_lm_flow_int8')
 const encoder=await load('mimi_encoder_int8'),textModel=await load('text_conditioner'),decoder=await load('mimi_decoder_int8')
 return async (pcm,text,seconds)=>{
  const ids=bpe(text,vocab)
  if(ids.length>50)throw Error('Split this line into shorter phrases. The pronunciation is over 50 speech tokens.')
  const lm=cfg.flow_lm_state_manifest,mimi=cfg.mimi_state_manifest
  const state=initialize(lm),ds=initialize(mimi)
  async function step(sequence,text_embeddings){
   const out=await main.run({sequence,text_embeddings,...state})
   advance(lm,state,out)
   return out
  }
  const voice=(await encoder.run({audio:tensor(pcm,[1,1,pcm.length])})).latents
  const prefix=new Float32Array(1024+voice.data.length)
  prefix.set(bos);prefix.set(voice.data,1024)
  const {embeddings}=await textModel.run({token_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length])})
  await step(empty(32),tensor(prefix,[1,prefix.length/1024,1024]))
  await step(empty(32),embeddings)
  let seq=tensor(new Float32Array(32).fill(NaN),[1,1,32])
  const chunks=[],steps=4
  const temperature=ids.length<=3?.55:.74
  const times=Array.from({length:steps+1},(_,i)=>tensor(Float32Array.of(i/steps),[1,1]))
  const maxFrames=Math.min(192,Math.max(50,Math.ceil(seconds*22+30)))
  let stop=Infinity
  for(let n=0;n<maxFrames;n++){
   const {conditioning:c,eos_logit}=await step(seq,empty(1024))
   if(eos_logit.data[0]>-4&&n>2)stop=Math.min(stop,n+3)
   if(n>=stop)break
   const x=Float32Array.from({length:32},()=>noise()*temperature)
   for(let i=0;i<steps;i++){
    const {flow_dir}=await flow.run({c,s:times[i],t:times[i+1],x:tensor(x,[1,32])})
    for(let j=0;j<32;j++)x[j]+=flow_dir.data[j]/steps
   }
   seq=tensor(x,[1,1,32])
   const out=await decoder.run({latent:seq,...ds})
   advance(mimi,ds,out);chunks.push(out.audio_frame.data)
   if(n%4===0)progress(n,seconds)
  }
  if(!Number.isFinite(stop)||stop>maxFrames)throw Error('Generation ran long. Try a shorter sentence.')
  const result=new Float32Array(chunks.reduce((a,x)=>a+x.length,0))
  let offset=0
  for(const x of chunks){result.set(x,offset);offset+=x.length}
  return result
 }
}
