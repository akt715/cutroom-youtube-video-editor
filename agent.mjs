// Local, read-only editorial assistant. No access to files or browser projects.
import {createInterface} from 'node:readline'
import {tagLines,planStory} from './dist/story.js'
const tool={
 name:'cutroom_review',
 description:'Review timed dialogue for questions, answers, emphasis, dense lines and potential pauses. Estimates only. Use seconds. Never automatically remove speech or pauses.',
 annotations:{readOnlyHint:true,openWorldHint:false,destructiveHint:false},
 inputSchema:{type:'object',additionalProperties:false,required:['lines'],properties:{
  lines:{type:'array',minItems:1,maxItems:3000,items:{type:'object',required:['start','end','text'],additionalProperties:false,properties:{
   start:{type:'number',minimum:0},end:{type:'number',exclusiveMinimum:0},text:{type:'string',minLength:1,maxLength:2000}
  }}}
 }}
}
function review(input){
 if(!Array.isArray(input?.lines)||Object.keys(input).length!==1||!input.lines.length||input.lines.length>3000)
  throw Error('Supply 1–3000 timed lines.')
 let last=-1,duration=0
 const lines=input.lines.map((line,i)=>{
  const {start:a,end:b,text}=line||{}
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||a<last||b<=a||typeof text!=='string'||!text.trim()||text.length>2000||Object.keys(line).length!==3)
   throw Error('Check start, end and text on line '+(i+1)+'. Use chronological order and seconds.')
  last=a;duration=Math.max(duration,b)
  return {a,b,text}
 })
 const beats=planStory(tagLines(lines),duration)
 const suggestions=[]
 let covered=0
 for(const {a,b,text,role,aside} of beats){
  if(a-covered>1.6)suggestions.push({start:covered,end:a,review:'Check this transcript gap against audio before trimming.'})
  covered=Math.max(b,covered)
  const count=text.trim().split(/\s+/u).length
  if(count>=6&&count/(b-a)>4.3)suggestions.push({start:a,end:b,review:'Fast delivery. Check caption readability.'})
  if(role)suggestions.push({start:a,end:b,role,review:aside?'Hold the shot and preserve the breath.':role==='Question'?'Leave room for the answer.':role==='Example'?'Consider a relevant cutaway.':role==='Takeaway'?'Keep the closing emphasis.':'Review the transition here.'})
 }
 return {lines:lines.length,throughSeconds:duration,suggestions:suggestions.slice(0,160),omitted:Math.max(0,suggestions.length-160)}
}
if(process.argv.includes('--review')){
 try{
  let json=''
  for await(const chunk of process.stdin.setEncoding('utf8')){
   json+=chunk
   if(json.length>8000000)throw Error('Input too large.')
  }
  console.log(JSON.stringify(review(JSON.parse(json)),null,2))
 }catch(e){console.error(e instanceof SyntaxError?'Invalid transcript JSON.':e.message);process.exitCode=1}
}else{
 const supported=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
 let phase=0
 const send=data=>console.log(JSON.stringify({jsonrpc:'2.0',...data}))
 for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  let msg
  try{msg=JSON.parse(line)}catch{send({id:null,error:{code:-32700,message:'Parse error'}});continue}
  if(msg?.jsonrpc!=='2.0'||typeof msg.method!=='string'){send({id:null,error:{code:-32600,message:'Invalid request'}});continue}
  const {id,method,params}=msg
  if(id===undefined){if(phase===1&&method==='notifications/initialized')phase=2;continue}
  const ok=result=>send({id,result}),fail=(code,message)=>send({id,error:{code,message}})
  if(method==='ping'){ok({});continue}
  if(method==='initialize'&&!phase){
   if(typeof params?.protocolVersion!=='string'){fail(-32602,'Missing protocol version');continue}
   phase=1;ok({protocolVersion:supported.includes(params.protocolVersion)?params.protocolVersion:supported[0],capabilities:{tools:{}},serverInfo:{name:'cutroom',version:'13.0.0'}});continue
  }
  if(phase!==2){fail(-32002,'Initialize first');continue}
  if(method==='tools/list'){ok({tools:[tool]});continue}
  if(method!=='tools/call'){fail(-32601,'Unknown method');continue}
  if(params?.name!==tool.name){fail(-32602,'Unknown tool');continue}
  try{ok({content:[{type:'text',text:JSON.stringify(review(params.arguments))}]})}
  catch(e){ok({isError:true,content:[{type:'text',text:e.message}]})}
 }
}
