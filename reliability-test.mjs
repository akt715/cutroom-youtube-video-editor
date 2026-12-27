import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {timelineRate,outputSpec,protectMix,checkSize,fileTarget} from './dist/export-settings.js'
import {projectDetail} from './dist/studio.js'
const c=(src,end=10)=>({src,begin:0,end,speed:1})
const read=fps=>({fps})
for(const [input,expected] of [[23.976,24],[25,25],[29.97,30],[48,24],[50,25],[59.94,30],[119.88,30],[undefined,24]]){
 assert.equal(timelineRate([c(input)],read),expected)
}
assert.equal(timelineRate([c(25,2),c(30,100),c(25,8)],read),30)
assert.equal(outputSpec('16:9',2160,480,30).fps,30)
assert.throws(()=>outputSpec('16:9',1080,1,0))
const audio=(n=48000)=>{
 const a=[new Float32Array(n).fill(.25),new Float32Array(n).fill(-.125)]
 return {sampleRate:48000,getChannelData:i=>a[i]}
}
const state={},a=audio(),b=audio()
b.getChannelData(0)[0]=2
protectMix(a,b,state);protectMix(b,null,state)
assert.equal(a.getChannelData(0)[0],.25)
assert.ok(a.getChannelData(0).at(-1)<.12)
assert.ok(Math.abs(b.getChannelData(0)[0]-.89)<1e-5)
assert.equal(b.getChannelData(0)[1],-2*b.getChannelData(1)[1])
assert.ok(b.getChannelData(0).at(-1)>.249)
const bad=audio(4);bad.getChannelData(0)[3]=NaN
assert.throws(()=>protectMix(bad,null,{}))
const spec=outputSpec('16:9',1080,480,25)
let drift=0
const track=offset=>({getDisplayWidth:()=>1920,getDisplayHeight:()=>1080,computeDuration:()=>480+offset,getFirstTimestamp:()=>offset})
const lib={Input:class{getPrimaryVideoTrack(){return track(0)}getPrimaryAudioTrack(){return track(drift)}dispose(){}},BlobSource:class{},StreamTarget:class{constructor(stream){this.stream=stream}}}
await checkSize(lib,null,spec,480,true)
drift=.5
await assert.rejects(checkSize(lib,null,spec,480,true),/out of sync/)
const dst=fileTarget(lib,spec,480),w=dst.target.stream.getWriter()
for(const [position,bytes] of [[0,[1,2,3]],[3,[4,5]],[1,[8,9]]])await w.write({position,data:new Uint8Array(bytes)})
await w.close()
assert.deepEqual([...new Uint8Array(await dst.finish('video/mp4').arrayBuffer())],[1,8,9,4,5])
const colors=new Uint8ClampedArray(256*256*4),alpha=new Float32Array(256*256)
const data=alpha.slice(),i=100*256+100
for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++)data[i+y*256+x]=1
projectDetail({alpha,colors},colors,data,false)
assert.ok(data[i]>.87,'stale mask erased a solid region')
console.log('Passed frame rates, audio peaks across buffers, sync checks, file writes and motion protection')
const example=JSON.parse(readFileSync('demo.json'))
const rpc=(method,id,params)=>JSON.stringify({jsonrpc:'2.0',method,id,params})
const call=(id,args)=>rpc('tools/call',id,{name:'cutroom_review',arguments:args})
const requests=[rpc('initialize',1,{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),rpc('notifications/initialized'),rpc('tools/list',2),call(3,example),call(4,{lines:[{start:3,end:1,text:'invalid'}]}),call(5,{...example,path:'private'}),rpc('tools/call',6,{name:'remove',arguments:{}}),call(7,example)]
const output=spawnSync(process.execPath,['agent.mjs'],{input:requests.join('\n')+'\n',encoding:'utf8',timeout:5000})
assert.equal(output.status,0,output.stderr)
const responses=output.stdout.trim().split('\n').map(JSON.parse)
assert.equal(responses.length,7)
assert.equal(responses[1].result.tools[0].name,'cutroom_review')
assert.ok(responses[2].result.content[0].text.includes('Answer'))
assert.ok(responses[3].result.isError&&responses[4].result.isError)
assert.equal(responses[5].error.code,-32602)
assert.deepEqual(responses[6].result,responses[2].result)
console.log('Passed MCP initialization, listing, transcript review, invalid arguments, unknown tool and recovery')

import {installEnglish,spokenLine,speechText,pronunciation} from './dist/dub/pronounce.js'
import {gunzipSync} from 'node:zlib'
import {files} from './dist/dub/packs.js'
import {bpe} from './dist/dub/speaker.js'
const lexicon=gunzipSync(readFileSync('dist/dub/english.bin')).toString()
assert.ok(lexicon.split('\n').length>120000)
installEnglish(lexicon)
const vocab=JSON.parse(readFileSync('dist/dub/packs/'+files['tts/tokens.json'][0][0]))
for(const [line,want] of [
 ['college','कॉलेज'],['College','कॉलेज'],['COLLEGE','कॉलेज'],
 ['Main college mein tha','मैं कॉलेज में था'],['हम college गए।','हम कॉलेज गए।'],
 ['I went to college','आई वेंट टू कॉलेज'],['The main gate','द मेन गेट'],
 ['College ki fees kitni hai','कॉलेज की फ़ीज़ कितनी है'],
 ['is college mein','इस कॉलेज में'],['This is my college','दिस इज़ माय कॉलेज'],
 ['Main aur mere dost college jaate the','मैं और मेरे दोस्त कॉलेज जाते थे'],
 ['computer science','कंप्यूटर साइंस'],['Aaj main school ja raha tha','आज मैं स्कूल जा रहा था'],
 ['bicycle','बाइसिकल'],['training','ट्रेनिंग'],['tell me','टेल मी']
]){
 assert.equal(pronunciation(line),want,line)
 assert.ok(!bpe(speechText(want),vocab).includes(0),'Unsupported voice token '+line)
}
assert.equal(spokenLine('main main',[{key:'main',mode:'hi'},{key:'main',mode:'en'}]).spoken,'मैं मेन')
assert.equal(speechText('college'),'कॉलेज')
assert.equal(speechText('कॉलेज।'),'कॉलेज')
assert.equal(spokenLine('college').words[0].lang,'en')
console.log('Passed Hinglish routing, English lexicon, word overrides and voice token compatibility')
