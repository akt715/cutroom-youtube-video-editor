// Rebuild only incomplete model groups, from exact upstream revisions.
import {files} from './dist/dub/packs.js'
import {gzipSync,gunzipSync} from 'node:zlib'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
const sources={asr:'di12355/whisper-hinglish-swift-onnx/resolve/6118804d83d1b63f01f57654f1d9809174e7d7fe/',tts:'prasadvittaldev/pocket-tts-hindi-onnx-int4/resolve/14f12b5bb6fb4f054abdefa1a4634fe6bdddd148/'}
const root='dist/dub/packs/'
const check=(name,size,data)=>size===data.length&&createHash('sha256').update(data).digest('hex').startsWith(name.split('.')[0])
function ready(file,n,compressed){
 try{
  const bytes=fs.readFileSync(root+file)
  return check(file,n,compressed?gunzipSync(bytes,{maxOutputLength:n}):bytes)
 }catch{return false}
}
export async function fetchVerified(url,label,verify){
 console.log('Restoring '+label+' …')
 for(let i=0;i<3;i++){
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(240000)})
   if(!res.ok)throw Error('HTTP '+res.status)
   const bytes=new Uint8Array(await res.arrayBuffer())
   if(!verify(bytes))throw Error('Size or checksum mismatch')
   return bytes
  }catch(err){
   if(i===2)throw Error('Could not restore '+label+' ('+err.message+'). Check network access to Hugging Face and run npm start again.')
   await wait(750*2**i)
  }
 }
}
export function replace(file,data){
 const temp=file+'.'+process.pid+'.tmp'
 try{fs.writeFileSync(temp,data);fs.renameSync(temp,file)}
 finally{fs.rmSync(temp,{force:true})}
}
fs.mkdirSync(root,{recursive:true})
for(const [name,parts] of Object.entries(files)){
 const compressed=name.endsWith('.onnx')
 if(parts.every(([file,n])=>ready(file,n,compressed)))continue
 if(!compressed)throw Error('Missing or damaged config '+name+'. Restore it from the original checkout.')
 const data=await fetchVerified('https://huggingface.co/'+sources[name.slice(0,3)]+name.slice(4),name,bytes=>{
  let offset=0
  for(const [file,n] of parts){
   if(!check(file,n,bytes.subarray(offset,offset+n)))return false
   offset+=n
  }
  return bytes.length===offset
 })
 let offset=0
 for(const [file,n] of parts){
  replace(root+file,gzipSync(data.subarray(offset,offset+n)))
  offset+=n
 }
}
