import * as ort from './ml/ort.wasm.min.mjs'
ort.env.wasm.numThreads=1
if(typeof location!=='undefined')ort.env.wasm.wasmPaths=new URL('./ml/',import.meta.url).href
let session
async function create(){
 const r=await fetch(new URL('./ml/matte.onnx',import.meta.url))
 if(!r.ok)throw Error('Cannot load portrait weights')
 return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()),{executionProviders:['wasm']})
}
export async function infer({rgba,w,h}){
 const model=await (session??=create())
 const n=w*h,x=new Float32Array(3*n)
 for(let i=0;i<n;i++){
  x[i]=rgba[i*4]/127.5-1;x[n+i]=rgba[i*4+1]/127.5-1;x[2*n+i]=rgba[i*4+2]/127.5-1
 }
 const input=new ort.Tensor('float32',x,[1,3,h,w])
 try{
  const {output}=await model.run({input})
  try{return output.data.slice()}finally{output.dispose()}
 }finally{input.dispose()}
}
if(typeof WorkerGlobalScope!=='undefined')self.onmessage=async({data})=>{
 try{const mask=await infer(data);postMessage({mask},[mask.buffer])}catch{postMessage({error:true})}
}
