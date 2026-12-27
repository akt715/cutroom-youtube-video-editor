const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
let els={},classes={toggle(){},add(){},remove(){}}
function elem(){return {setAttribute(){},classList:classes,clientWidth:1000,clientHeight:500,style:{},value:'0',getContext:()=>({}),remove(){},showModal(){this.open=true},close(){this.open=false},querySelector(){},replaceChildren(){}}}
const doc={querySelector:s=>els[s]??=elem(),querySelectorAll:()=>[],createElement:elem,listeners:{},addEventListener(event,fn){this.listeners[event]=fn}}
const env={console,document:doc,performance,crypto,URL,ResizeObserver:class{observe(){}},setTimeout,clearTimeout,cancelAnimationFrame(){},assert}
env.window=env;Object.assign(env,require('./dist/story.js'),require('./dist/dub/timing.js'),require('./dist/dub/pronounce.js'),require('./dist/director.js'),require('./dist/speech-track.js'),require('./dist/export-settings.js'),require('./dist/studio.js'),require('./dist/playback.js'))
env.loadEnglish=()=>Promise.resolve()
let app=fs.readFileSync('dist/app.js','utf8').replace(/^import .*$/gm,'').replace(/import.meta.url/g,'""').replace(/init\(\)\s*$/,'')
vm.runInNewContext(fs.readFileSync('dist/icons.js','utf8')+'\n'+app+`
save=()=>{}
p=sample();sel=p.clips[0].id;t=4.15;refresh()
run('ai');assert.ok(panel.innerHTML.includes('Studio'));run('studio');assert.ok(panel.innerHTML.includes('Night loft'));run('scope:one');run('scene:loft');run('stTab:light');run('look:film');assert.equal(at().c.studio.room,'loft');assert.equal(at().c.studio.rim,25);run('compare');assert.ok(compare);run('compare');assert.ok(!compare);run('allStudio');assert.equal(p.clips[3].studio.key,38);run('undo');assert.equal(p.clips[3].studio,undefined);run('studio');run('noStudio');assert.equal(at().c.studio,undefined);run('media');console.log('Passed Studio, preview compare, light looks, all clips and undo')
assert.equal(total(),32)
assert.ok($('#seq').innerHTML.includes('Bamboo grove'))
assert.ok(panel.innerHTML.includes('Import media'))
for(const [a] of tabs)run(a)
run('split');assert.equal(p.clips.length,6);assert.equal(total(),32)
run('undo');assert.equal(p.clips.length,5);run('redo');assert.equal(p.clips.length,6)
run('delete');assert.equal(round(total()),28.15);run('undo');run('undo')
run('punch');assert.equal(p.clips.length,7);assert.equal(total(),32)
run('undo');run('edit');assert.ok(panel.innerHTML.includes('Volume'))
run('duplicate');assert.equal(total(),40);run('undo');assert.equal(total(),32)
keep([[0,3],[5,11]]);assert.equal(total(),9);assert.equal(at(3).s,5)
let ss=align('This is a test. लेकिन ये काम करता है।',[[.25,2.8],[5,7.7]])
assert.equal(ss.length,2);assert.ok(ss[1].text.includes('लेकिन'))
p=fresh();refresh();assert.equal(total(),0)
p=sample();t=4.15;refresh();run('ratio');modalFn('9:16');assert.equal(C.height,1280);assert.equal(C.width,720)
run('export');assert.ok(dialog.innerHTML.includes('4K'))
modalFn('set:res:2160');assert.ok(dialog.innerHTML.includes('2160 × 3840'));assert.equal(C.width,720);assert.equal(C.height,1280)
close();resolution(2160);assert.equal(C.width,2160);assert.equal(C.height,3840)
p.ratio='16:9';resolution(2160);assert.equal(C.width,3840);assert.equal(C.height,2160)
offerLower('Encoder unavailable');assert.ok(dialog.innerHTML.includes('Switch to 1080p'));modalFn('lower');assert.equal(res,1080);assert.ok(dialog.innerHTML.includes('1920 × 1080'))
assert.equal(total(),32);close()
assert.ok(needsUpscale(p.clips[0],{videoWidth:1920,videoHeight:1080},outputSpec(p.ratio,2160)))
assert.ok(!needsUpscale(p.clips[0],{videoWidth:3840,videoHeight:2160},outputSpec(p.ratio,2160)))
assert.equal(outputSpec('1:1',2160).label,'2160p')
const fake={currentTime:2.25,seeking:false,readyState:4,ended:false,volume:1,muted:false}
const job={speed:1,begin:2,end:6}
assert.equal(videoClock(fake,job,10,10,14),10.25)
fake.readyState=1;assert.equal(videoClock(fake,job,10,10.25,14),10.25)
fake.seeking=true;fake.currentTime=5;assert.equal(videoClock(fake,job,10,10.25,14),10.25)
fake.seeking=false;fake.ended=true;assert.equal(videoClock(fake,job,10,10.25,14),14)
nativeVolume(fake,0,false);assert.equal(fake.muted,true)
nativeVolume(fake,1,false);assert.equal(fake.muted,false);assert.equal(fake.volume,1)
Object.defineProperty(fake,'volume',{set(){throw Error('hardware')},get(){return 1}})
nativeVolume(fake,.5,true);assert.equal(fake.muted,true);nativeVolume(fake,.5,false);assert.equal(fake.muted,false)
assert.equal(fileType({name:'video.MOV',type:''}),'video')
assert.equal(frameRect(720,1280,{videoWidth:720,videoHeight:1280},{zoom:1,x:.5,y:.5}).dy,1280)
console.log('Passed muted, unmuted, hardware volume, media clock, stall, seek, end, MOV, orientation')
console.log('Passed quality selection, 4K dimensions, device fallback, upscaling notices and square labeling')
console.log('Passed first render, panels, split, ripple, undo/redo, delete, punch, adjust, duplicate, alignment, empty project, portrait format')
p=sample();sel=p.clips[0].id;t=0;refresh();run('studio')
assert.ok(panel.innerHTML.includes('Natural depth'))
run('look:film');run('scene:portrait');assert.equal(at().c.studio.room,'portrait')
assert.equal(at().c.studio.key,0);assert.ok(active(at().c.studio))
run('undo');assert.equal(at().c.studio.rim,25)
p.clips[0].fit=true;p.clips[0].zoom=2.9;run('punch')
assert.equal(at().c.fit,false);assert.equal(at().c.zoom,3);assert.equal(total(),32)
run('undo');assert.equal(at().c.fit,true)
shortDialog([[.4,3.8],[4.1,7.8],[9,12]]);modalFn('cut')
assert.equal(p.ratio,'9:16');assert.ok(total()<=15);assert.ok(p.clips.every(c=>!c.fit))
run('undo');assert.equal(total(),32);assert.equal(p.ratio,'16:9')
const captions=align('First line. Second line. Another line.',[[.25,2],[4,6],[8,10]])
assert.equal(captions.length,3);assert.ok(captions.every((v,i)=>v.d>0&&(!i||v.t>=captions[i-1].t+captions[i-1].d-.001)))
review(captions);modalFn('apply');assert.equal(p.texts.filter(x=>x.cap).length,3)
console.log('Passed Natural depth, lights reset, fitted punch-in, Short, captions and undo')
p=sample();sel=p.clips[0].id;t=0;tab='media';back=[];forward=[];refresh()
run('edit');run('set:speed:1.5');assert.equal(p.clips[0].speed,1.5)
run('discardPanel');assert.equal(p.clips[0].speed,1);assert.equal(back.length,0)
run('studio');run('scene:loft');run('look:film');run('discardPanel');assert.ok(!p.clips[0].studio)
run('forgetMedia:kyoto');run('close');assert.equal(total(),32)
run('forgetMedia:kyoto');run('confirm');assert.equal(total(),24);assert.ok(!asset('kyoto'))
const saved=copy(projectRecord())
assert.ok(saved.history.extra.some(a=>a.id==='kyoto'))
p=saved;restoreHistory(p);run('undo');assert.equal(total(),32);assert.ok(asset('kyoto'))
run('redo');assert.equal(total(),24);run('undo')
run('clearTimeline');run('clear');assert.equal(total(),0);assert.equal(p.texts.length,0);assert.ok(!p.music)
assert.equal(p.assets.length,6);run('undo');assert.equal(total(),32)
console.log('Passed panel cancel, project removal, reload, Undo, Redo and clear timeline')
p=fresh();p.assets=[{id:'speech',type:'video',duration:11.49,name:'Speech'}]
p.clips=[clip(p.assets[0])];sel=p.clips[0].id;tab='ai';back=[];forward=[];t=1;refresh()
analyses.set('speech',{spans:[[.224,1.696],[3.68,6.368],[8.64,11.296]]})
const config={mode:'lively',trim:true,motion:true,highlight:true,headline:'Try this'}
const orig=state()
draft='Welcome to the show. Today we try something. Thanks for watching.'
const plan=buildConversation(config,mapSpeech(p.clips,analyses))
assert.equal(p.clips.length,3);assert.equal(round(total()),8.21)
assert.ok(plan.includes('pauses shortened'));assert.ok(p.texts.some(v=>v.intro))
assert.equal(p.texts.filter(v=>v.emphasis).length,3)
assert.ok(!p.clips[0].moves);assert.ok(p.clips[0].outSeam===p.clips[1].inSeam);assert.equal(animated(p.clips[0],0).zoom,1)
reviewEdit={original:{...orig,tab,mobile},options:config}
run('reject');assert.equal(total(),11.49);assert.equal(t,1);assert.equal(back.length,0)
const original={...state(),tab,mobile}
buildConversation(config,mapSpeech(p.clips,analyses));reviewEdit={original,options:config}
run('accept');assert.equal(back.length,1);assert.equal(round(total()),8.21)
run('undo');assert.equal(total(),11.49);assert.ok(!p.texts.length);run('redo');assert.equal(round(total()),8.21)
console.log('Passed speech edit, animated zoom, captions, headline, preview cancel and one-step Undo')

p=sample();sel=p.clips[0].id;t=0;refresh();run('studio');run('scene:uplight')
assert.ok(p.clips.every(c=>c.studio.room==='uplight'))
run('stTab:color');run('grade:Film');assert.ok(p.clips.every(c=>c.studio.contrast===11))
run('scope:one');run('grade:Cool');assert.equal(p.clips[0].studio.warmth,-11);assert.equal(p.clips[1].studio.warmth,7)
run('undo');assert.ok(p.clips.every(c=>c.studio.warmth===7))
p=fresh();p.assets=[{id:'interview',name:'Talk',type:'video',duration:480}]
p.clips=[clip(p.assets[0])];t=0;sel=p.clips[0].id
for(let i=0;i<6;i++)selectMedia('interview')
assert.equal(total(),480)
p.clips=[...Array.from({length:5},()=>clip(p.assets[0])),{...clip(p.assets[0]),end:180}]
assert.equal(total(),2580);assert.ok(checkTimeline().warning)
useSource(p.assets[0]);assert.equal(total(),480)
insertLine(p.clips[0],1.66,3.66,{id:'take',name:'Take',type:'audio',duration:2,take:true})
assert.equal(p.clips.length,3);assert.equal(total(),480);assert.equal(p.clips[1].take.src,'take')
console.log('Passed project and clip grading, background, original duration recovery and voice replacement')
p=fresh();p.assets=[{id:'speech',name:'Interview',type:'video',duration:11.49},{id:'roll',name:'Insert',type:'video',duration:4}]
p.clips=[clip(p.assets[0])];t=2;sel=p.clips[0].id
p.texts=[title('Welcome',1,2,true),title('Later',7,1,true)]
spliceAt(2,[{...clip(p.assets[1]),end:1}]);assert.equal(total(),12.49)
assert.deepEqual(p.texts.map(v=>[v.t,v.d]),[[1,1],[3,1],[8,1]])
layOver(4,p.assets[1],2)
assert.equal(total(),12.49)
assert.equal(at(5).c.broll.src,'roll');assert.ok(!at(6.1).c.broll)
removeRoll(at(5).c);assert.ok(!at(5).c.broll)
run('undo');assert.equal(at(5).c.broll.src,'roll')
console.log('Passed insert, split captions, B-roll duration, removal and undo')
p=fresh();p.assets=[{id:'speech',name:'Test',type:'video',duration:11.49}]
p.clips=[clip(p.assets[0])];sel=p.clips[0].id;t=2;tab='ai'
p.texts=[title('Welcome um friends',1,3,true),title('We go there',5,1,true),title('We go there',7,1.25,true)]
const inspect=inspectLines(p.texts)
assert.equal(inspect.suggestions.size,2)
const remove=p.texts[0],hint=inspect.suggestions.get(remove.id)
transcriptPreview([{id:remove.id,a:hint.a,b:hint.b,token:hint.token}])
assert.equal(round(total()),10.49)
assert.ok(p.texts.some(x=>x.text==='Welcome friends'))
run('reject');assert.equal(total(),11.49)
transcriptPreview([{id:remove.id,a:0,b:4}]);assert.equal(round(total()),7.49);run('accept');run('undo');assert.equal(total(),11.49)
console.log('Transcript, take detection, removal, cancel, apply and undo passed')

for(const director of Object.keys(treatments)){
 p=fresh();p.assets=[{id:'speech',type:'video',duration:11.49}];p.clips=[clip(p.assets[0])];t=1;sel=p.clips[0].id
 const unchanged={...state(),tab,mobile}
 const opts={director,mode:treatments[director].mode,trim:true,grade:true,adaptive:true,level:true,clean:true}
 const summary=buildConversation(opts,mapSpeech(p.clips,analyses)),duration=total()
 assert.ok(duration<11.49&&p.cleanVoice)
 const used=coverJumps([{id:'cutaway',name:'Place',type:'video',duration:3}],opts.mode)
 assert.equal(used.length,1);assert.equal(round(total()),round(duration))
 showReview(unchanged,opts,'',summary)
 run('reject');assert.equal(total(),11.49);assert.equal(t,1);assert.ok(!p.cleanVoice);assert.equal(p.assets.length,1)
}
console.log('Passed all four Director previews, smart overlays and cancellation')

{
const stats={spans:[[.224,1.696],[3.68,6.368],[8.64,11.296]]}
p=fresh();p.assets=[{id:'speech',type:'video',name:'Conversation',duration:11.49}];p.clips=[clip(p.assets[0])];sel=p.clips[0].id;t=0;res=2160
directorForm({guided:true});assert.ok(dialog.innerHTML.includes('Edit manually'));assert.equal(dialog.innerHTML.split('data-a="direct"').length,2);run('manualEdit');assert.ok(!dialog.open)
const saved={p,t,sel,tab,mobile};p=copy(p)
analyses.set('speech',stats);const opt={director:'intimate',mode:'calm',motion:true,trim:true,level:true,adaptive:true,guided:true}
const summary=buildConversation(opt,mapSpeech(p.clips,analyses))
showReview(saved,opt,'Test',summary)
assert.ok($('#reviewBar').innerHTML.includes('acceptExport'))
run('acceptExport');assert.ok(!reviewEdit);assert.ok(dialog.innerHTML.includes('3840 × 2160'))
close();run('undo');assert.equal(total(),11.49);console.log('Passed guided preview, manual exit, apply and export, undo')
}
{
const stats={spans:[[.224,1.696],[3.68,6.368],[8.64,11.296]]}
p=fresh();p.assets=[{id:'speech',name:'A',duration:11.49,type:'video'}];p.clips=[clip(p.assets[0])];sel=p.clips[0].id;t=0
p.texts=[title('Kya ye sahi hai?',.22,1.48,true),title('Lekin ek baat',3.68,2.69,true)]
analyses.set('speech',stats)
const cfg={trim:true,level:true,adaptive:true,motion:true,director:'intimate',mode:'calm',words:true}
const old=copy(p)
const note=buildConversation(cfg,mapSpeech(p.clips,analyses))
const dur=total()
assert.ok(note.includes('pauses held for emphasis'))
p=copy(old)
buildConversation({...cfg,words:false},mapSpeech(p.clips,analyses))
assert.ok(dur>total()&&dur<=11.49)
p=copy(old)
sel=p.clips[0].id
p.silent=true
const audit=timelineFlags(mapSpeech(p.clips,analyses))
assert.ok(audit.some(f=>f.kind==='Muted'))
assert.ok(audit.some(f=>f.kind==='Media'))
p.silent=false;run('studio');run('scene:dim')
assert.ok(panel.innerHTML.includes('Room darkness'))
assert.equal(p.clips[0].studio.room,'dim')
run('undo')
assert.equal(p.clips[0].studio,undefined)
console.log('Passed story timing, review flags and dim room undo',note)
}

{
p=fresh();p.assets=[{id:'speech',name:'Conversation',type:'video',duration:11.49}];p.clips=[clip(p.assets[0])];sel=p.clips[0].id;t=1.1;back=[];forward=[];refresh()
function touchEdit(action,id){
 const b={isConnected:true,dataset:{a:action},setPointerCapture(){},getBoundingClientRect(){return {left:0,right:100,top:0,bottom:50}}}
 const e={pointerType:'touch',pointerId:id,button:0,isPrimary:true,target:{closest:()=>b},clientX:45,clientY:27,preventDefault(){},detail:1}
 document.listeners.pointerdown(e)
 document.listeners.pointerup(e)
 document.listeners.click(e)
}
touchEdit('split',1)
assert.equal(p.clips.length,2);assert.equal(back.length,1)
seek(3.74);touchEdit('split',2);assert.equal(p.clips.length,3)
select(p.clips[1].id);touchEdit('delete',3)
assert.equal(back.length,3);assert.equal(round(total()),8.85);assert.equal(t,1.1);assert.equal(p.clips.length,2)
run('undo');assert.equal(p.clips.length,3)
p.texts=[title('one',0,1,true),title('lost',1.1,2.64,true),title('after',4,1,true)]
run('range');setRegion(3.74,1.1);touchEdit('cutRegion',4)
assert.equal(round(total()),8.85);assert.equal(t,1.1);assert.equal(p.texts.length,2);assert.equal(round(p.texts[1].t),1.36)
run('undo');assert.equal(p.clips.length,3);assert.equal(p.texts.length,3)
run('range');setRegion(.25,5.6);run('exitRegion');assert.equal(total(),11.49)
run('range');setRegion(0,total());run('cutRegion');assert.equal(total(),0);assert.equal(p.assets.length,1);run('undo')
p.clips=[clip(p.assets[0])];p.clips[0].speed=1.5
seek(1);run('markIn');seek(2);run('markOut');run('delete')
assert.equal(p.clips[0].end,1.5);assert.equal(p.clips[1].begin,3);assert.equal(round(total()),6.66)
p.clips=[clip(p.assets[0])];p.texts=[];sel=p.clips[0].id;t=0
run('range');setRegion(1.1,3.74);run('cutRegion')
console.log('Single touch plus synthetic click, split, delete, range, cancel, speed, captions and undo passed')
}

{
p=fresh();p.assets=[{id:'talk',name:'Talk',type:'video',duration:66}];p.clips=[clip(p.assets[0])];t=0;sel=p.clips[0].id
p.texts=[[0,"Kabhi socha hai, stress kyun hota hai?"],[5,"Kyunki stress ghar tak aa jata hai."],[11,"Socho ek aadmi train se aata hai."],[17,"Phir usne phone nikala."],[20,"Ab doosri taraf dekho."],[30,"Use dard mehsoos hua."],[43,"Stress ghar tak tha."],[55,"Isliye yaad rakho, ghar pe phone side mein rakho."]].map(([t,s])=>title(s,t,3,true))
const plan=storyPlan(beats(),total())
assert.equal(plan[0].role,'Question')
assert.equal(plan[1].role,'Answer')
assert.equal(plan[2].role,'Example')
assert.equal(plan[5].role,'Quiet moment')
assert.equal(plan[6].role,'Callback')
assert.equal(plan.at(-1).role,'Takeaway')
const options={director:'cinema',words:true,chapters:storyIndex(plan)}
const source={...state(),tab,mobile}
showReview(source,options,'Test','Test');run('mapStory')
assert.ok(dialog.innerHTML.includes('Callback'))
run('chapter:1');assert.equal(t,4.65);assert.equal(dialog.open,false)
run('reject');assert.equal(total(),66)
console.log('Story links, contextual cues, clickable story map and cancel passed')
}
$('#dubPlayer').pause=()=>{}
$('#typedLine').value='Main college mein tha'
editVoice({c:p.clips[0],offset:0,a:0,b:2,text:'Main college mein tha',words:[]})
assert.equal($('#pronounce').value,'मैं कॉलेज में था')
assert.match($('#langWords').innerHTML,/college/)
run('langWord:0');run('setLang:en')
assert.equal($('#pronounce').value,'मेन कॉलेज में था')
assert.equal($('#typedLine').value,'Main college mein tha')
run('setLang:auto')
assert.equal($('#pronounce').value,'मैं कॉलेज में था')
$('#typedLine').value='college';$('#typedLine').oninput()
assert.equal($('#pronounce').value,'कॉलेज')
assert.equal(button('useVoice').hidden,true)
close()
console.log('Passed per-word controls, transcript preservation and stale audio invalidation')
`,env)

const {mapSpeech}=require('./dist/speech-track.js')
const {localVAD}=require('./dist/voice.js')
const voice=new Map([['v',{spans:[[.224,1.696],[3.68,6.368],[8.64,11.296]]}]])
const part=(begin,end,speed=1,src='v')=>({src,begin,end,speed})
const one=mapSpeech([part(0,11.49)],voice)
assert.equal(one.gaps.length,2)
assert.equal(one.gaps.reduce((n,[a,b])=>n+b-a,0).toFixed(2),'3.58')
const split=mapSpeech([part(0,4),part(4,11.49)],voice)
assert.deepEqual(split.spans,one.spans)
const fast=mapSpeech([part(1,10,2)],voice)
assert.equal(fast.spans[0][0],0);assert.equal(fast.spans.at(-1)[1],4.5)
assert.equal(fast.gaps.length,2)
const cutaway=mapSpeech([part(0,2),part(0,6,1,'photo'),part(3.5,6.5)],voice)
assert.equal(cutaway.gaps.length,0)
assert.deepEqual(cutaway.protectedRanges,[[2,8]])
assert.deepEqual(localVAD(new Float32Array(16000)),[])
console.log('Passed pause timing, split and speed mapping, cutaway protection and silence')

const {applyReference}=require("./dist/studio.js")
const n=256*256,base=new Uint8ClampedArray(n*4).fill(120)
for(let offset=-20;offset<=20;offset+=4){
 const p=new Float32Array(n),rgb=base.slice()
 for(let y=44;y<198;y++)for(let x=77+offset;x<=179+offset;x++){
  const i=256*y+x
  p[i]=x===77+offset?.19:.99
  for(let c=0;c<3;c++)rgb[4*i+c]=190
 }
 const i=100*256+77+offset
 p[i-1]=.6
 assert.equal(applyReference(p,rgb,base),true)
 assert.ok(p[i]>.9&&p[i-1]<.2)
 const unrelated=base.map((a,i)=>i%8<4?15:225),copy=p.slice()
 assert.equal(applyReference(p,rgb,unrelated),false)
 assert.deepEqual(p,copy)
}
console.log('11 moving edges recovered, background spill reduced and unrelated reference skipped')
const {alignVoice}=require('./dist/dub/timing.js')
function fakeLine(rate,a,b){
 return Float32Array.from({length:rate*2},(_,i)=>{
  const t=i/rate
  return (t<a||t>b?.31:.0007)*Math.sin(2*Math.PI*145*t)
 })
}
const ref=fakeLine(48000,.81,1.11)
const aligned=alignVoice(ref,fakeLine(24000,.89,1.07))
assert.equal(aligned.audio.length,ref.length)
assert.equal(aligned.anchored,true)
assert.ok(Math.abs(aligned.delta)<.2)
assert.ok(aligned.ambience)
assert.throws(()=>alignVoice(new Float32Array(48000),fakeLine(24000,.8,1.1)))
console.log('Passed emphasis, matching phrase break, room sound, level and silence protection')
