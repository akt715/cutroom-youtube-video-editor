import * as ort from '../ml/ort.wasm.min.mjs'
import {files} from './packs.js'
import {speaker} from './speaker.js?v=13'
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
if(typeof location!=='undefined')ort.env.wasm.wasmPaths=new URL('../ml/',import.meta.url).href
let listen,speak,loaded=0
const say=(label,percent)=>postMessage({label,percent})
async function get(name){
 const parts=files[name]
 if(!parts)throw Error('Missing model file '+name)
 const data=new Uint8Array(parts.reduce((n,[,len])=>n+len,0))
 let at=0
 for(const [filename,size] of parts){
  const url=new URL('packs/'+filename,import.meta.url)
  const unpack=name.endsWith('.onnx')
  if(unpack&&typeof DecompressionStream==='undefined')throw Error('Update this browser to load compressed speech models.')
  let bytes
  for(let attempt=0;attempt<2;attempt++){
   try{
    const request=await fetch(url,{cache:attempt?'reload':'force-cache',signal:AbortSignal.timeout?.(90000)})
    if(!request.ok)throw Error('Model not available.')
    const source=unpack?new Response(request.body.pipeThrough(new DecompressionStream('gzip'))):request
    bytes=new Uint8Array(await source.arrayBuffer())
    if(bytes.length!==size)throw Error('Wrong model size.')
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    const prefix=Array.from(hash.subarray(0,9),v=>v.toString(16).padStart(2,'0')).join('')
    if(!filename.startsWith(prefix+'.'))throw Error('Invalid model data.')
    break
   }catch{
    if(attempt)throw Error('Speech data could not be verified. Check your connection, then retry. For a local clone run npm start.')
    say('Retrying the model download…',0)
   }
  }
  data.set(bytes,at);at+=size;loaded+=size
  say('Unpacking on-device model · '+Math.ceil(loaded/1048576)+' MB',0)
 }
 return data.buffer
}
async function setup(){
 const {env,pipeline}=await import('./transformers.mjs')
 ort.env.wasm.wasmPaths=typeof location==='undefined'?undefined:new URL('../ml/',import.meta.url).href
 env.allowRemoteModels=false;env.allowLocalModels=true
 env.useBrowserCache=false;env.useFS=false;env.useFSCache=false;env.useCustomCache=true
 env.localModelPath='/'
 env.customCache={
  async match(url){
   const path=String(url).replace(/^\//,'')
   if(!files[path])return new Response('',{status:404})
   return new Response(await get(path))
  },async put(){}
 }
 return pipeline('automatic-speech-recognition','asr',{device:'wasm',dtype:{encoder_model:'fp32',decoder_model_merged:'q8'}})
}
globalThis.onmessage=async({data})=>{
 try{
  if(data.job==='asr'){
   listen??=await setup()
   say('Writing Hinglish words',.2)
   const out=await listen(data.pcm,{language:'en',task:'transcribe',return_timestamps:'word',max_new_tokens:Math.min(244,Math.ceil(data.pcm.length/16000*9+18))})
   postMessage({result:out})
  }else{
   speak??=await speaker(name=>get('tts/'+name),(n,s)=>say('Generating your line · '+(n*.08).toFixed(1)+' s',Math.min(.93,.23+n*.08/s*.64)))
   say('Matching your reference voice',.15)
   const audio=await speak(data.pcm,data.text,data.duration)
   postMessage({result:audio},[audio.buffer])
  }
 }catch(e){postMessage({error:e?.message||'This device could not run the speech model.'})}
}
