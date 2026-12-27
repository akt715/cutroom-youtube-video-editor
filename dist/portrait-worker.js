import {boot} from './studio.js?v=9'
let engine
self.onmessage=async({data:{rgba,id}})=>{
 try{
  engine??=boot()
  const predict=await engine
  const mask=await predict(rgba)
  self.postMessage({id,mask},[mask.buffer])
 }catch{self.postMessage({id,error:true})}
}
