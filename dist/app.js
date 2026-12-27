import {transactProject,revision} from './storage.js'
import {tagLines,planStory} from './story.js?v=12'
import {energy,alignVoice,resample,windows,groupWords} from './dub/timing.js?v=10'
import {speechText,spokenLine,loadEnglish} from './dub/pronounce.js?v=13'
import {calibrate,gazeFrame} from './eyes.js?v=10'
import {treatments,voiceProfile,matchLevel,inspectLines,reviewNotes,cleanSpeech} from './director.js?v=8'
import {modulation,analyzeTrack,mapSpeech,speechDetector,mixSink} from './speech-track.js?v=7'
import {frameRect,nativeVolume,videoClock,fileType,trackInfo,measuredDuration} from './playback.js?v=12'
import {timelineRate,protectMix,outputSpec,needsUpscale,codecs,fileTarget,checkSize} from './export-settings.js?v=12'
import {Studio,StudioError,rooms,looks,defaults,active,lightLook} from './studio.js?v=12'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const I=n=>n?`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]||IC.Check}</svg>`:''
const B=(a,i,l='',cls='',tip='')=>`<button data-a="${a}" class="${cls}" ${tip?'title="'+tip+'" aria-label="'+tip+'"':''}>${I(i)}${l}</button>`
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const id=()=>crypto.randomUUID(),cl=(v,l,h)=>Math.max(l,Math.min(v,h)),sum=a=>a.reduce((x,y)=>x+y,0),copy=o=>JSON.parse(JSON.stringify(o)),round=n=>Math.round(n*100)/100,pad=n=>String(n).padStart(2,'0')
function humanDuration(seconds){
 const s=Math.max(0,Math.round(seconds))
 return Math.floor(s/60)+' min '+pad(s%60)+' s'
}
// Older projects can contain multiple consecutive passes over the same
// recording. An ordinary split or pause removal never rewinds source time.
function passes(){
 const runs=[]
 for(const c of p.clips){
  const last=runs.at(-1)
  if(!last||last.src!==c.src||c.begin<last.end-.025){
   runs.push({src:c.src,first:c,clips:[],length:0})
  }
  const r=runs.at(-1)
  r.end=c.end;r.clips.push(c);r.length+=len(c)
 }
 return runs
}
function sourceChoices(){
 const seen=new Set(),videos=[]
 for(const c of p.clips){
  const a=asset(c.src)
  if(a?.type!=='video'||seen.has(a.id))continue
  seen.add(a.id);videos.push(a)
 }
 return videos
}
function useSource(a){
 const sample=p.clips.find(c=>c.src===a.id)
 const c=clip(a)
 if(sample)for(const key of ['fit','x','y','zoom','vol','studio'])if(sample[key]!=null)c[key]=copy(sample[key])
 p.clips=[c];p.texts=[];p.music=null;t=0;sel=c.id
}
function checkTimeline(){
 const videos=sourceChoices(),runs=passes(),seconds=total()
 const repeats=videos.filter(a=>runs.filter(r=>r.src===a.id).length>1||
  videos.some(b=>a!==b&&a.name===b.name&&a.bytes&&a.bytes===b.bytes&&Math.abs(a.duration-b.duration)<.1))
 const over=videos.some(a=>p.clips.some(c=>c.src===a.id&&(c.end>a.duration+.05||c.begin<0)))
 return {videos,runs,seconds,repeats,over,warning:over||repeats.length>0}
}
function selectMedia(key){
 const m=asset(key)
 if(!m)return
 const current=p.clips.find(c=>c.src===key)
 if(!current&&m.type==='video'&&p.clips.some(c=>c.broll?.src===key)){
  const q=p.clips.find(c=>c.broll?.src===key);pause();seek(start(q),true);select(q.id);return toast('Selected B-roll. Use Insert here for another copy.')
 }
 if(current&&m.type==='video'){
  pause();seek(start(current),true);select(current.id)
  return toast('Selected on timeline. Use Duplicate to add another copy.')
 }
 commit(()=>{
  if(m.type==='audio'){p.music=track(m);sel=p.music.id;tab='audio';t=0;p.mute=false}
  else{const n=clip(m);t=total();p.clips.push(n);sel=n.id}
  mobile=false
 })
 toast('Added to timeline')
}
// Reject invalid, overlapping or out-of-range edit intervals before slicing.
// The total duration may only decrease by the exact time removed.
function verifyRanges(ranges,duration){
 let cursor=0,sum=0
 for(const [a,b] of ranges){
  if(!Number.isFinite(a+b)||a<cursor-1e-6||a<0||b<a||b>duration+1e-6)throw Error('The proposed cuts overlap or exceed the video. Your original is unchanged.')
  sum+=b-a;cursor=b
 }
 if(!sum||sum>duration+.001)throw Error('Invalid edit length. Your original is unchanged.')
 return sum
}
function validateConversation(limit,removed){
 const duration=total()
 if(!Number.isFinite(duration)||duration<=0||duration>limit+.001||Math.abs(duration-(limit-removed))>.045||
  p.clips.some(c=>!(c.speed>0&&c.begin>=0&&c.end>c.begin&&(asset(c.src).type==='image'||c.end<=asset(c.src).duration+.05))))
  throw Error('The edit length did not match the video. Your original is unchanged. Choose the original recording in Conversation edit.')
}
function clock(s,full=false){let n=Math.floor(s*100+.0001);return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+(full?'.'+pad(n%100):'')}
const tabs=[['media','Images','Media'],['text','Type','Text'],['audio','Music2','Audio'],['caps','Captions','Captions'],['ai','Sparkles','AI tools']]
$('header').innerHTML=`<div class="brand"><img src="mark.svg" alt="">Cutroom</div><em></em>${B('projects','','<span id="name">Untitled video</span>'+I('ChevronDown'))}<div id="saved"></div><div class="spacer"></div>${B('undo','Undo2','<span>Undo</span>','','Undo')}${B('redo','Redo2','<span>Redo</span>','','Redo')}<em></em>${B('export','Upload','Export','primary')}`
$('nav').innerHTML=tabs.map(r=>B(...r)).join('')+'<div class="spacer"></div>'+B('help','CircleHelp','Help')
$('#transport').innerHTML=`<div>${B('ratio','RectangleHorizontal','16:9','outline')}</div><div>${B('prev','SkipBack','','','Previous cut')}${B('play','Play','','','Play or pause (Space)')}${B('next','SkipForward','','','Next cut')}</div><div>${B('monitor','Volume2','','','Mute preview')}${B('big','Maximize','','','Large preview (F)')}</div>`
$('#tools').innerHTML=`<div class="tools">${B('split','Scissors','<span>Split</span>','','Split at playhead (S)')}${B('range','','Range','rangeBtn','Select a range to remove')}${B('duplicate','CopyPlus','','','Duplicate selection (⌘D)')}${B('delete','Trash2','<span>Remove</span>','removeLabel','Remove selection')}<em></em>${B('edit','SlidersHorizontal','<span>Adjust</span>','','Edit selection')}${B('ai','Sparkles','<span>AI tools</span>','purple','AI editing tools')}</div><output></output><div class="tools">${B('fit','ScanLine','','','Fit timeline')}<em></em>${B('minus','Minus','','','Zoom out')}<input type="range" min="0" max="100" value="0" id="zoom" aria-label="Timeline zoom">${B('plus','Plus','','','Zoom in')}</div>
<div id="rangeBar" hidden>${B('exitRegion','X','','','Cancel range')}<span id="rangeHint" role="status"></span><label>From<input id="markIn" aria-label="Start in seconds" type="number" inputmode="decimal" min="0" step=".01"></label><label>To<input id="markOut" aria-label="End in seconds" type="number" inputmode="decimal" min="0" step=".01"></label><small>sec</small>${B('hearRegion','Play','','','Preview range')}${B('cutRegion','Trash2','Delete range','cutBtn')}</div>`
$('#empty').className='stack';$('#empty').innerHTML='<h2>Start with a clip</h2><p>Drop a video or photo here</p>'+B('import','Plus','Import media','primary')
const C=$('#player'),g=C.getContext('2d'),seq=$('#seq'),scroll=$('#scroll'),dialog=$('dialog'),panel=$('aside'),button=a=>$('[data-a="'+a+'"]'),wait=ms=>new Promise(r=>setTimeout(r,ms))
let p,t=0,sel,tab='media',mobile=false,list=false,back=[],forward=[],timer,db,modalFn,locked=false,draft='',scale,playing=false,base=0,stopAt,raf,last,ctx,muted=false,master,res=1080,boxes=[],rendering=false
const pool=new Map(),analyses=new Map()
const len=c=>(c.end-c.begin)/c.speed,total=()=>sum(p.clips.map(len)),start=c=>sum(p.clips.slice(0,p.clips.indexOf(c)).map(len)),asset=k=>p.assets.find(a=>a.id===k),selected=()=>[...p.clips,...p.texts,p.music].find(c=>c&&c.id===sel),kind=c=>!c?'':c.text!=null?'text':c===p.music?'music':'video',musicLen=(m=p.music)=>m?Math.max(0,Math.min(m.end-m.begin,total()-m.t)):0
function at(x=t){let a=0;for(const c of p.clips){if(x<a+len(c)-1e-7||c===p.clips.at(-1))return {c,a,s:cl(c.begin+(x-a)*c.speed,c.begin,c.end-.005)};a+=len(c)}return {}}
function clip(a){return {id:id(),src:a.id,begin:0,end:a.duration,vol:1,speed:1,zoom:1,x:.5,y:.5,fit:false}}
const slice=(c,a,b)=>({...c,id:id(),begin:c.begin+a*c.speed,end:c.begin+b*c.speed})
const track=a=>({id:id(),src:a.id,t:0,begin:0,end:a.duration,vol:.5,fade:1})
const title=(text,t,d,cap=false)=>({id:id(),text,t,d,cap,bg:cap,size:cap?5:9,x:.5,y:cap?.82:.5,color:'#ffffff'})
function fresh(name='Untitled video'){return {id:id(),name,ratio:'16:9',assets:[],clips:[],texts:[],music:null}}
function sample(){
 let q=fresh('Kyoto Diaries')
 q.assets=[['kyoto','Kyoto sunset',8],['gates','Torii gates',6],['grove','Bamboo grove',7],['tea','Matcha tea',5],['alley','Lantern alley',6],['lanterns','Paper Lanterns',32]].map(([id,name,duration],i)=>({id,name,duration,demo:true,type:i===5?'audio':'video',thumb:'media/'+id+'.jpg'}))
 q.clips=q.assets.slice(0,5).map(clip);q.texts=[title('Kyoto Diaries',0,3.2),title('Arashiyama',14,3)]
 q.music=track(q.assets[5]);q.pos=4.15;return q
}
function toast(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').classList.add('show');timer=setTimeout(()=>$('#toast').classList.remove('show'),3700)}
function show(name,html,fn,lock=false){
 locked=lock;modalFn=fn
 dialog.innerHTML=`<div class="bar"><h2>${E(name)}</h2>${lock?'':B('close',fn?'':'X',fn&&!html.includes('>Cancel</button>')?'Cancel':'Close','dismiss')}</div><div class="stack">${html}</div>`
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function close(){endVoiceSession();const sample=dialog.querySelector('#voiceSample');if(sample?.src){sample.pause();URL.revokeObjectURL(sample.src)}stopCapture();disposePickup();pause();const e=dialog.querySelector('video');if(e){e.pause();URL.revokeObjectURL(e.src)}dialog.close();dialog.replaceChildren();locked=false;modalFn=null}
dialog.oncancel=e=>{e.preventDefault();if(!locked)close();else if(dialog.querySelector('[data-a=cancel]'))modalFn?.('cancel')}
const info=(name,msg)=>show(name,'<p>'+E(msg)+'</p>'+B('close','','Got it','primary'))
function progress(name,cancel){show(name,'<p id="status">Preparing…</p><progress max="1"></progress>'+(cancel?B('cancel','','Cancel','outline'):''),a=>{if(a==='cancel')cancel?.()},true)}
function update(v,l){if($('#status')){$('#status').textContent=l;$('progress').value=cl(v,0,1)}}
function query(store,method,...args){return new Promise((ok,no)=>{const tx=db.transaction(store,method.startsWith('get')?'readonly':'readwrite'),req=tx.objectStore(store)[method](...args);tx.oncomplete=()=>ok(req.result);tx.onerror=tx.onabort=()=>no(Error('Storage unavailable'))})}
let warnedProject,saveCount=0,storedAssets=new Set()
// Reclaim a removed local copy only after the last Undo/Redo reference
// expires. Project copies can share the same source, so check both stores
// in one transaction before discarding anything.
function collectUnused(ids){
 if(!ids.length||!db)return
 const tx=db.transaction(['projects','files'],'readwrite')
 const req=tx.objectStore('projects').getAll()
 req.onsuccess=()=>{
  const used=new Set(req.result.flatMap(q=>retained(q).map(a=>a.id)))
  for(const key of ids)if(!used.has(key))tx.objectStore('files').delete(key)
 }
}
function sweep(){
 const refs=[...back,...forward,...(panelStart?[panelStart.value,...panelStart.back,...panelStart.forward]:[])]
 const wanted=new Set([...p.assets,...refs.flatMap(v=>v.p.assets)].filter(a=>!a.demo).map(a=>a.id))
 const expired=[...storedAssets].filter(id=>!wanted.has(id))
 storedAssets=wanted
 for(const id of expired){release(pool.get(id));pool.delete(id);analyses.delete(id)}
 collectUnused(expired)
}
let session,saveFailure='',saving=false
function savedStatus(problem=''){
 saveFailure=problem
 const label=$('#saved')
 label.innerHTML=problem?B('projects','TriangleAlert','Unsaved','warn','Open save recovery'):I('CircleCheck')+'<span>Saved locally</span>'
}
async function save(retry=false){
 if(reviewEdit||!session)return false
 const n=++saveCount,owner=session
 saving=true
 $('#saved').textContent='Saving…'
 try{
  const record=projectRecord(),files=new Map()
  for(const a of p.assets)if(a.temporary){
   const file=pool.get(a.id)?.file
   if(!retry||!file)throw Error('Media is only in memory')
   files.set(a.id,file)
  }
  if(files.size)record.assets=record.assets.map(a=>({...a,temporary:false}))
  await transactProject(db,owner,record,files)
  if(owner!==session)return false
  for(const a of p.assets)if(files.has(a.id))delete a.temporary
  if(n!==saveCount)return false
  savedStatus();warnedProject=null
  try{localStorage.setItem('cr.project',p.id)}catch{}
  if(!reviewEdit)try{sweep()}catch{} // cleanup cannot invalidate a committed save
  return true
 }catch(err){
  if(n!==saveCount||session!==owner)return false
  const reason=err.name==='ConflictError'?err.message:
    'Could not save this project. Free up device storage or allow site storage, then retry.'
  savedStatus(reason)
  if(warnedProject!==p.id){warnedProject=p.id;toast('Unsaved changes. Open Projects for recovery before leaving.')}
  return false
 }finally{if(n===saveCount)saving=false}
}
function recoverProject(){
 show('Unsaved changes','<p>'+E(saveFailure)+'</p><p>Keep this window open. A recovery copy saves the current edit and media under a new name. It starts with an empty undo history.</p>'+
  B('retry','','Retry save','primary')+B('recover','','Save recovery copy','outline')+
  B('exportNow','','Export current video','outline')+B('discard','','Leave without saving','outline warn'),async action=>{
   if(action==='exportNow'){close();return exportDialog()}
   if(action==='discard')return show('Discard unsaved edits?','<p>Any changes since the last successful save will be lost.</p>'+B('confirm','','Discard unsaved edits','outline warn'),async choice=>{
    if(choice!=='confirm')return
    let previous
    try{previous=await query('projects','get',p.id)}catch{return info('Storage unavailable','Keep this project open or export it before leaving.')}
    close();load(previous||fresh())
   })
   if(action==='retry'){
    progress('Retrying save')
    if(await save(true)){close();return toast('Saved locally')}
    return recoverProject()
   }
   if(action!=='recover')return
   progress('Saving recovery copy')
   try{
    const q={...copy(p),name:p.name+' recovered',id:id(),pos:t,updated:Date.now()}
    const files=new Map()
    for(const a of q.assets)if(!a.demo){
     const file=pool.get(a.id)?.file
     if(!file)throw Error('Wait for all media to load before saving a copy.')
     files.set(a.id,file);delete a.temporary
    }
    await transactProject(db,{id:q.id,revision:null},q,files)
    close();await load(q);toast('Recovery copy saved')
   }catch{info('Copy unavailable','Check available storage and wait for all media to load. Your edit is still open.')}
  })
}
window.addEventListener?.('beforeunload',event=>{
 if(saveFailure||saving||rendering||recording){event.preventDefault();event.returnValue=''}
})
async function init(){
 progress('Opening local projects')
 let q
 try{
  db=await new Promise((ok,no)=>{
   const r=indexedDB.open('cutroom2',1)
   const timeout=setTimeout(()=>no(Error('Storage timed out')),12000)
   r.onupgradeneeded=()=>{r.result.createObjectStore('projects',{keyPath:'id'});r.result.createObjectStore('files')}
   r.onsuccess=()=>{clearTimeout(timeout);ok(r.result)}
   r.onerror=()=>{clearTimeout(timeout);no(r.error)}
   r.onblocked=()=>toast('Close other Cutroom windows to open local storage.')
  })
  db.onversionchange=()=>{db.close();toast('Storage changed. Reopen Cutroom after exporting your edit.')}
  q=await query('projects','get',localStorage.getItem('cr.project')||'none')
 }catch{}
 close();load(q||fresh())
}
const state=()=>({p:copy(p),t,sel})
function push(v=state()){back.push(v);if(back.length>10)back.shift();forward=[]}
function commit(fn){pause();push();fn();refresh()}
// Persist a small undo history. Files stay in the files store, and thumbnail
// metadata is shared across snapshots instead of duplicating it per edit.
let reviewEdit=null,panelStart=null
const retained=q=>[...q.assets,...(q.history?.extra||[])]
function projectRecord(){
 const refs=new Map(p.assets.map(a=>[a.id,a]))
 const compact=stack=>stack.slice(-10).filter(v=>!v.p.assets.some(a=>a.temporary)).map(v=>{
  const assets=v.p.assets.map(a=>{if(!refs.has(a.id))refs.set(a.id,a);return a.id})
  return {...v,p:{...v.p,assets}}
 })
 const undo=compact(back),redo=compact(forward)
 const extra=[...refs.values()].filter(a=>!asset(a.id))
 return {...p,pos:t,updated:Date.now(),history:{undo,redo,extra}}
}
function restoreHistory(q){
 const refs=new Map(retained(q).map(a=>[a.id,a]))
 const expand=items=>(items||[]).filter(v=>v.p.id===q.id&&v.p.assets.every(id=>refs.has(id))).map(v=>({...v,p:{...v.p,assets:v.p.assets.map(id=>refs.get(id))}}))
 back=expand(q.history?.undo);forward=expand(q.history?.redo);delete q.history
}
function revisit(){
 panelStart=null;tab='media';mobile=false
 refresh()
 for(const a of p.assets)if(db&&!pool.has(a.id))attach(a).then(()=>{
  if(asset(a.id)&&!playing&&!rendering){seek(t);waves()}
 }).catch(()=>toast('Could not reopen '+a.name))
}
function undo(redo){
 const src=redo?forward:back
 if(!src.length)return
 pause();(redo?back:forward).push(state());({p,t,sel}=src.pop());revisit()
 toast(redo?'Edit redone':'Edit undone')
}
function finishPanel(cancel){
 const snapshot=panelStart
 panelStart=null
 if(cancel&&snapshot){pause();({p,t,sel}=snapshot.value);back=snapshot.back;forward=snapshot.forward;revisit();toast('Changes cancelled')}
 else{mobile=false;tab='media';compare=false;showPanel();draw();save()}
}
function removeClips(test){
 const end=total(),ranges=[]
 let x=0,begin=0,first
 for(const c of p.clips){
  if(test(c)){
   if(x>begin)ranges.push([begin,x])
   first??=x;begin=x+len(c)
  }
  x+=len(c)
 }
 if(first==null)return
 if(end>begin)ranges.push([begin,end])
 if(ranges.length){
  const music=p.music
  p.music=null;keep(ranges);p.music=music
 }else{p.clips=[];p.texts=[];p.music=null}
 t=Math.min(first,total());sel=at().c?.id
}
function removeAsset(a){
 if(!a)return
 pause()
 const uses=p.clips.filter(c=>c.src===a.id).length
 const overlays=p.clips.filter(c=>c.broll?.src===a.id).length
 const scenes=p.clips.filter(c=>c.studio?.room==='photo:'+a.id).length
 const details=[overlays&&'its B-roll',uses&&uses+' timeline clip'+(uses===1?'':'s'),scenes&&scenes+' background'+(scenes===1?'':'s'),p.music?.src===a.id&&'the soundtrack'].filter(Boolean)
 show('Remove from project?',`<p>Remove “${E(a.name)}” from Media${details.length?' and remove '+details.join(' and '):''}? Your original file stays on your device. Undo can restore this edit.</p>${B('confirm','Trash2','Remove from project','outline warn')}`,action=>{
  if(action!=='confirm')return
  close();commit(()=>{
   removeClips(c=>c.src===a.id)
   for(const c of p.clips)if(c.broll?.src===a.id)delete c.broll
   for(const c of p.clips)if(c.studio?.room==='photo:'+a.id)c.studio={...c.studio,room:'original'}
   if(p.music?.src===a.id)p.music=null
   if(p.roomRefs)delete p.roomRefs[a.id]
   if(p.transcripts)delete p.transcripts[a.id]
   p.assets=p.assets.filter(m=>m.id!==a.id)
   mobile=false;tab='media'
  });toast('Removed from project · Undo available')
 })
}
function clearTimeline(){
 if(!total())return
 pause()
 show('Clear timeline?',`<p>Remove all clips, titles, captions and audio from this timeline? Your files stay in Media.</p>${B('clear','Trash2','Clear timeline','outline warn')}`,action=>{
  if(action!=='clear')return
  close();commit(()=>{removeClips(()=>true);tab='media';mobile=false});toast('Timeline cleared · Undo available')
 })
}
async function load(q){
 session={id:q.id,revision:revision(q.updated!=null?q:null)}
 saveCount++;saving=false;saveFailure=''
 frameChoice=0;res=1080
 invalidate();exportStudio.reset()
 pause();for(const o of pool.values())release(o)
 muted=false;previousAudio=null;previousClip=null;visible=null;overlayKey=null
 pool.clear();analyses.clear();panelStart=null;storedAssets=new Set(retained(q).filter(a=>!a.demo).map(a=>a.id));restoreHistory(q);tab='media';mobile=false;draft='';p=q;t=q.pos||0;last=null;sel=at().c?.id;$('#zoom').value=0;refresh(q.updated==null)
 if(q.updated!=null){
  savedStatus()
  try{localStorage.setItem('cr.project',p.id)}catch{}
 }
 if(asset(at().c?.src)?.thumb&&asset(at().c.src).type!=='video'){const img=new Image(),c=at().c;img.onload=()=>{if(p.id===q.id&&!playing&&!rendering&&at().c===c&&!pool.get(c.src)?.ready)crop(g,img,c)};img.src=asset(c.src).thumb}
 // Keep the current shot first and bound simultaneous loads on tablets.
 const first=at().c,priority=new Set([first?.src,first?.take?.src,first?.broll?.src,q.music?.src])
 const queue=[...q.assets].sort((a,b)=>Number(priority.has(b.id))-Number(priority.has(a.id)))
 const current=session
 const loadNext=async()=>{
  while(current===session&&queue.length){
   const a=queue.shift()
   if(pool.has(a.id))continue
   try{await attach(a)}catch{
    if(current!==session)return
    toast('Could not read '+a.name)
   }
  }
 }
 await Promise.all([loadNext(),loadNext(),loadNext()])
 if(p.id===q.id&&!playing&&!rendering){invalidate();seek(t);waves()}
}
function release(item){
 if(!item)return
 const el=item.el
 item.cancelLoad?.();el.onload=el.onloadeddata=el.onloadedmetadata=el.ondurationchange=el.onseeked=el.onerror=null
 el.pause?.();el.remove();el.removeAttribute('src');el.load?.()
 URL.revokeObjectURL(item.url)
}
async function attach(a,file,signal){
 const q=p,owner=session
 file||=a.demo?await (await fetch('media/'+a.id+(a.type==='audio'?'.mp3':'.mp4'))).blob():await query('files','get',a.id)
 if(!file||q.id!==p.id||owner!==session)throw Error('Missing file')
 if(pool.get(a.id)?.ready)return
 release(pool.get(a.id))
 const img=a.type==='image',video=a.type==='video',el=document.createElement(img?'img':a.type),url=URL.createObjectURL(file),e={file,el,url}
 pool.set(a.id,e)
 if(!img){
  el.preload='auto'
  el.playsInline=true;el.setAttribute('playsinline','');el.setAttribute('webkit-playsinline','')
  el.muted=!!a.demo&&video
  el.disablePictureInPicture=true
  $(video?'#videoLayer':'#pool').append(el)
 }
 let gotThumb=!!a.thumb,packetDuration,checkingDuration=false
 function readyFrame(){
  if(q.id!==p.id||pool.get(a.id)!==e)return
  if(!gotThumb&&a.type!=='audio'&&(img||el.readyState>=2)){
   try{
    const pic=document.createElement('canvas');pic.width=320;pic.height=180
    crop(pic.getContext('2d'),el,clip(a));a.thumb=pic.toDataURL('image/jpeg',.73);gotThumb=true
    if(asset(a.id)&&!playing&&!rendering){if(tab==='media')showPanel();timeline();save()}
   }catch{}
  }
  if(e.ready&&(at().c?.src===a.id||at().c?.broll?.src===a.id)&&!rendering)draw()
 }
 await new Promise((ok,no)=>{
  let settled=false
  function finish(error){
   if(settled)return
   settled=true;e.cancelLoad=null;clearTimeout(timeout);signal?.removeEventListener('abort',abort)
   if(error)no(error);else ok()
  }
  const timeout=setTimeout(()=>finish(Error('Loading timed out')),30000)
  const abort=e.cancelLoad=()=>finish(Error('Cancelled'))
  if(signal?.aborted)return abort()
  signal?.addEventListener('abort',abort,{once:true})
  function metadata(){
   if(settled)return
   if(!img){
    if(video&&!el.videoWidth)return
    if(!(el.duration>0)||!Number.isFinite(el.duration)){
     // WebM and fragmented camera files may have no container duration.
     if(!checkingDuration&&el.readyState>=1){
      checkingDuration=true
      measuredDuration(file,Infinity,!video).then(d=>{
       if(!Number.isFinite(d)||d<=0)return finish(Error('No usable recording duration.'))
       packetDuration=d;finish()
      }).catch(finish)
     }
     return
    }
   }
   finish()
  }
  if(img)el.onload=metadata
  else{
   // On iPad, decoded pixels may only arrive after the first Play gesture.
   el.onloadedmetadata=el.ondurationchange=metadata
   el.onloadeddata=()=>{metadata();readyFrame()}
   el.onseeked=()=>{if(p.id===q.id&&!rendering&&(at().c?.src===a.id||at().c?.broll?.src===a.id))draw()}
  }
  el.onerror=()=>{
   if(!settled)return finish(Error('Unsupported format'))
   if(q.id===p.id&&pool.get(a.id)===e){
    e.ready=false
    if(at().c?.src===a.id){pause();toast('Video could not decode. Try an H.264 MP4 with AAC audio.')}
   }
  }
  el.src=url
  if(!img)el.load()
 })
 if(p.id!==q.id||pool.get(a.id)!==e)throw Error('Project changed')
 if(!img&&!a.demo){
  const reported=el.duration
  const actual=packetDuration??await measuredDuration(file,reported,!video).catch(()=>reported)
  if(!Number.isFinite(actual)||actual<=0)throw Error('Invalid clip duration')
  if(signal?.aborted||pool.get(a.id)!==e)throw Error('Cancelled')
  a.duration=actual
  if(video){
   a.bytes=file.size
   const saved=asset(a.id)
   if(saved)saved.duration=actual
   for(const c of p.clips)if(c.src===a.id&&c.begin<actual&&c.end>actual)c.end=actual
  }
 }
 if(a.take&&a.duration<=90)e.buffer=await new OfflineAudioContext(1,1,48000).decodeAudioData(await file.arrayBuffer())
 if(signal?.aborted||pool.get(a.id)!==e||el.error)throw Error('Media unavailable')
 e.ready=true;readyFrame()
 if(!a.thumb&&video)a.thumb='mark.svg'
 if(video&&!a.demo){
  if(el.audioTracks?.length)a.audio=true
  trackInfo(file).then(info=>{
   if(q.id!==p.id||pool.get(a.id)!==e)return
   if(!info.audio&&el.audioTracks?.length)return
   const changed=Object.keys(info).some(k=>a[k]!==info[k])
   Object.assign(a,info)
   if(asset(a.id)){if(q===p&&asset(a.id)===a&&changed)save();if(at().c?.src===a.id){audioStatus();if(tab==='audio'&&!playing)showPanel()}}
  }).catch(()=>{})
 }
 if(!a.take&&a.type==='audio'&&file.size<48*1024*1024&&a.duration<1800)mono(e).then(samples=>{
  const peaks=e.peaks=new Float32Array(1800)
  for(let i=0;i<samples.length;i+=4){let j=Math.floor(i*1800/samples.length);peaks[j]=Math.max(peaks[j],Math.abs(samples[i]))}
  waves()
 }).catch(()=>{})
 if(p.id===q.id&&at().c?.src===a.id&&!playing&&!rendering)seek(t)
}
async function importFiles(files){
 if(!files.length)return
 pause()
 const prior=p.assets.filter(a=>a.type==='video'&&!a.demo)
 const unique=files.filter((f,i)=>fileType(f)!=='video'||files.findIndex(v=>v.name===f.name&&v.size===f.size&&v.lastModified===f.lastModified)===i)
 const found=unique.find(f=>fileType(f)==='video'&&prior.some(a=>{
  const source=pool.get(a.id)?.file
  return source&&source.size===f.size&&source.name===f.name&&source.lastModified===f.lastModified
 }))
 if(found){
  const a=prior.find(a=>{const src=pool.get(a.id)?.file;return src&&src.size===found.size&&src.name===found.name&&src.lastModified===found.lastModified})
  return show('Already in Media',`<p>“${E(found.name)}” is already in this project. Importing again adds more footage to the timeline.</p>${B('use','','Use existing video','primary')}${B('again','','Import again','outline')}`,action=>{
   close()
   if(action==='again')return readFiles(unique)
   selectMedia(a.id)
   const rest=unique.filter(f=>f!==found)
   if(rest.length)importFiles(rest)
  })
 }
 files=unique
 if(p.assets.some(a=>a.demo)&&p.assets.every(a=>a.demo)){
  show('Start your own video?','<p>Keep the sample in Projects and start a clean edit, or add your files to this timeline.</p>'+B('new','FilePlus2','Start new project','primary')+B('append','Plus','Add to current project','outline'),a=>{close();if(a==='new')load(fresh(files[0].name.replace(/\.[^.]+$/,'')));readFiles(files)});return
 }
 readFiles(files)
}
async function readFiles(files){
 const controller=new AbortController(),signal=controller.signal
 progress('Importing media',()=>{controller.abort();update(0,'Cancelling…')})
 const firstImport=!p.clips.length
 const good=[]
 for(const f of files){
  const type=fileType(f)
  if(!['image','audio','video'].includes(type))continue
  const a={id:id(),type,duration:5,name:f.name.replace(/\.[^.]+$/,'')}
  update(good.length/files.length,'Reading '+f.name)
  try{await attach(a,f,signal);try{await query('files','put',f,a.id)}catch{a.temporary=true}good.push(a)}catch{release(pool.get(a.id));pool.delete(a.id)}
  if(signal.aborted){
   for(const item of good){
    release(pool.get(item.id));pool.delete(item.id)
    if(!item.temporary)await query('files','delete',item.id).catch(()=>{})
   }
   close();return toast('Import cancelled')
  }
 }
 close()
 if(!good.length)return info('Couldn’t open file','Try an H.264 MP4, JPEG, MP3 or M4A file that plays on your device.')
 commit(()=>{
 if(!p.clips.length){
  muted=false;p.silent=false
  const first=good.find(a=>a.type!=='audio')
  const el=pool.get(first?.id)?.el
  if(el&&el.videoWidth<el.videoHeight&&p.ratio==='16:9')p.ratio='9:16'
 }
 p.assets.push(...good)
 let first;for(const a of good){
  if(a.type==='audio'){if(!p.music)p.music=track(a)}
  else{
   const c=clip(a),el=pool.get(a.id).el
   if(a.type==='video'&&((p.ratio==='16:9'&&el.videoHeight>el.videoWidth)||(p.ratio==='9:16'&&el.videoWidth>el.videoHeight)))c.fit=true
   first??=c;p.clips.push(c)
  }
 }if(first){sel=first.id;t=start(first)}tab='media';mobile=false})
 if(firstImport&&!good.some(a=>a.temporary)&&good.length===files.length&&good.some(a=>a.type==='video')){
  const source=pool.get(p.clips[0].src)?.el
  res=source?.videoWidth&&Math.min(source.videoWidth,source.videoHeight)>=2160&&window.VideoEncoder&&window.AudioEncoder&&window.VideoDecoder?2160:1080
  return directorForm({guided:true})
 }
 toast(good.some(a=>a.temporary)?'Storage full. Export before leaving.':good.length<files.length?'Some files could not be read.':'Media added')
}
// Split only the affected material. Following titles and captions stay
// aligned with their speech. A cue straddling the insert resumes afterwards.
function spliceAt(point,added){
 const before=total(),duration=sum(added.map(len))
 if(!(duration>0&&Number.isFinite(duration)&&point>=0&&point<=before))throw Error('Invalid insertion point.')
 let offset=0,done=false
 const clips=[]
 for(const c of p.clips){
  const d=len(c),cut=point-offset
  if(!done&&cut<=d+1e-7){
   if(cut>1e-7)clips.push(slice(c,0,Math.min(d,cut)))
   clips.push(...added)
   if(cut<d-1e-7)clips.push(slice(c,Math.max(0,cut),d))
   done=true
  }else clips.push(c)
  offset+=d
 }
 if(!done)clips.push(...added)
 if(Math.abs(sum(clips.map(len))-before-duration)>.001)throw Error('Could not verify the new length.')
 p.clips=clips
 p.texts=p.texts.flatMap(v=>{
  if(v.t>=point)return [{...v,t:v.t+duration}]
  if(v.t+v.d<=point)return [v]
  return [{...v,d:point-v.t},{...v,id:id(),t:point+duration,d:v.t+v.d-point}]
 })
 if(p.music?.t>=point&&p.music.t>0)p.music.t+=duration
 t=point;sel=added[0].id;mobile=false;tab='media'
}
function layOver(point,media,duration){
 const limit=Math.min(total(),point+duration),clips=[],group=id()
 if(!(point>=0&&limit>point+.04&&(media.type==='image'||media.duration>=limit-point-1e-6)))throw Error('Choose a shorter overlay inside your video.')
 let offset=0,first
 for(const c of p.clips){
  const d=len(c),a=Math.max(0,point-offset),b=Math.min(d,limit-offset)
  if(b-a<1e-7)clips.push(c)
  else{
   if(a>1e-7)clips.push(slice(c,0,a))
   const q=slice(c,a,b)
   q.broll={src:media.id,group,begin:q.begin,offset:offset+a-point,speed:q.speed}
   first??=q;clips.push(q)
   if(b<d-1e-7)clips.push(slice(c,b,d))
  }
  offset+=d
 }
 p.clips=clips;t=point;sel=first.id;mobile=false;tab='media'
}
function removeRoll(c){
 const group=c?.broll?.group
 if(group)commit(()=>{for(const q of p.clips)if(q.broll?.group===group)delete q.broll;tab='media';mobile=false})
}
let rolling=null
function showRoll(c,s){
 const b=c?.broll,item=pool.get(b?.src)
 if(rolling&&rolling!==item)rolling.el.pause?.()
 rolling=b?item:null
 if(!b)return false
 if(!item?.ready){g.fillStyle='#171820';g.fillRect(0,0,C.width,C.height);return true}
 const el=item.el
 if(el.tagName==='VIDEO'){
  const target=cl(b.offset+(s-b.begin)/b.speed,0,asset(b.src).duration-.01)
  const base=pool.get(c.src)?.el,stall=base?.tagName==='VIDEO'&&(base.seeking||base.readyState<2)
  if(stall&&playing)el.pause()
  else positionMedia(item,target,c.speed/b.speed,0,'B-roll',!el.seeking&&Math.abs(el.currentTime-target)>(playing?.18:.02))
  if(el.readyState<2)return true
 }
 crop(g,el,{zoom:1,x:.5,y:.5});titles(t);overlayKey=null
 return true
}
function insertDialog(overlay=false){
 pause()
 const point=t
 const here=at().c
 const choices=p.assets.filter(a=>!a.take&&a.type!=='audio'&&!a.demo)
 show(overlay?'Add B-roll':'Insert here','<strong>'+clock(point,true)+'</strong>'+
 (overlay?'<p>Show a cutaway while the original sound continues. This replaces any B-roll in the selected interval.</p><label>Length in seconds<input id="rollD" type="number" step=".1" min=".1" value="'+Math.min(5,round(total()-point))+'"></label>':'<p>Insert a clip at the playhead. Later footage and captions move together. A voice recording adds a held frame.</p>')+
 B('choose','Upload',overlay?'Choose video or photo':'Choose video, photo or audio','primary')+
 (choices.length?'<details><summary>Use project media</summary>'+choices.map(a=>B('use:'+a.id,'',E(a.name),'option',a.name)).join('')+'</details>':'')+
 (!overlay?B('roll','Image','Overlay B-roll instead','outline')+B('camera','Video','Record video here','outline')+B('mic','AudioLines','Record voice here','outline'):'')+
 (here?.broll?B('removeRoll','Trash2','Remove this B-roll','outline'):'')+
 '<input type="file" id="pickInsert" hidden accept="video/*,image/*,.mp4,.mov'+(overlay?'':',audio/*,.wav,.m4a')+'"><small id="insertHint">Photos insert for five seconds. B-roll is capped at the remaining footage.</small>',action=>{
  if(action==='roll'){close();return insertDialog(true)}
  if(action==='removeRoll'){close();return removeRoll(here)}
  if(action==='camera'||action==='mic'){close();return captureHere(action==='camera',point)}
  if(action==='choose')return $('#pickInsert').click()
  if(action.startsWith('use:'))accept(null,asset(action.slice(4)))
 })
 function accept(file,existing){
  const seconds=overlay?Number($('#rollD').value):0
  if(overlay&&(!(seconds>=.1)||total()-point<.1))return $('#insertHint').textContent='Move inside the video and choose at least 0.1 seconds.'
  close();insertMedia(point,file,existing,seconds)
 }
 $('#pickInsert').onchange=e=>{if(e.target.files[0])accept(e.target.files[0])}
}
async function insertMedia(point,file,existing,seconds=0){
 const controller=new AbortController(),signal=controller.signal,added=[]
 progress('Preparing insert',()=>controller.abort())
 async function loadNew(file,type,name,take=false){
  if(take&&file.size>32000000)throw Error('Use a voice recording under 32 MB.')
  const a={id:id(),type,duration:5,name,take}
  added.push(a);await attach(a,file,signal)
  try{await query('files','put',file,a.id)}catch{a.temporary=true}
  return a
 }
 try{
  const type=existing?.type||fileType(file)
  if(!['video','image','audio'].includes(type)||seconds&&type==='audio')throw Error('Choose a video or photo for a cutaway.')
  let a=existing||await loadNew(file,type,file.name||'Recording',type==='audio')
  const d=Math.min(seconds,total()-point,type==='image'?Infinity:a.duration)
  if(seconds&&d<.08)throw Error('Choose a longer clip or move the playhead earlier.')
  if((seconds&&p.clips.some(c=>c.src===a.id))||(!seconds&&p.clips.some(c=>c.broll?.src===a.id))){
   // A cutaway and its underlying video need independent playback clocks.
   a=await loadNew(pool.get(a.id).file,type,a.name+' · B-roll')
  }
  let piece=clip(a)
  if(type==='audio'){
   if(a.duration>90)throw Error('Choose up to 90 seconds for a voice insert. Use Audio for longer tracks.')
   if(!total())throw Error('Import the main video before inserting voice.')
   const still=await new Promise(ok=>snapFrame(ok))
   if(!still)throw Error('Wait until your frame is visible, then try again.')
   const image=await loadNew(still,'image','Voice still')
   piece={...clip(image),end:a.duration,take:{src:a.id,begin:0,speed:1}}
  }
  if(signal.aborted)throw Error('Cancelled')
  close();commit(()=>{
   p.assets.push(...added)
   if(seconds)layOver(point,a,d)
   else spliceAt(point,[piece])
  })
  toast(added.some(a=>a.temporary)?'Storage full · export before leaving':(seconds?'B-roll added · narration kept':'Inserted at '+clock(point,true))+' · Undo available')
 }catch(err){
  for(const a of added)if(!asset(a.id)){release(pool.get(a.id));pool.delete(a.id);collectUnused([a.id])}
  close();if(!signal.aborted)info('Insert unavailable',err.message)
 }
}
function snapFrame(ok){
 const {c,s}=at(),item=pool.get(c?.broll?.src||c?.src)
 if(!item?.ready||item.el.seeking||item.el.readyState<2)return ok(null)
 const work=document.createElement('canvas')
 work.width=C.width;work.height=C.height
 const ctx=work.getContext('2d'),view=crop(ctx,item.el,c.broll?{x:.5,y:.5,zoom:1}:animated(c,s))
 const finish=()=>work.toBlob(ok,'image/jpeg',.98)
 if(!c.broll&&active(c.studio))new Studio().apply(ctx,studioFor(c),c.id,s,imageFor,false,view).then(finish,()=>ok(null))
 else finish()
}
let captureSession
function stopCapture(){
 const session=captureSession;captureSession=null
 if(!session)return
 clearTimeout(session.timer)
 if(session.rec?.state==='recording')session.rec.stop()
 session.stream?.getTracks().forEach(k=>k.stop())
}
async function captureHere(camera,point){
 const session=captureSession={}
 show(camera?'Record video':'Record voice','<p id="recordHint">Allow access to '+(camera?'your camera and microphone':'your microphone')+'.</p><video playsinline muted autoplay '+(camera?'':'hidden')+' id="capturePreview"></video>'+B('begin','Video','Start recording','primary')+B('stop','Check','Stop and review','outline')+B('insertTake','Plus','Insert at '+clock(point,true),'primary')+B('retry','','Record again','outline'),action=>{
  try{
   if(action==='retry'){close();return captureHere(camera,point)}
   if(action==='begin'){
    const mime=camera?'video/mp4':'audio/mp4'
    const chunks=[],rec=session.rec=new MediaRecorder(session.stream,MediaRecorder.isTypeSupported?.(mime)?{mimeType:mime}:{})
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    rec.onstop=()=>{
     clearTimeout(session.timer)
     session.stream.getTracks().forEach(k=>k.stop())
     if(captureSession!==session)return
     if(!chunks.length){close();return info('Empty take','No recording was captured. Try another take.')}
     const type=rec.mimeType||chunks[0].type,ext=type.includes('webm')?'.webm':type.includes('ogg')?'.ogg':camera?'.mp4':'.m4a'
     session.file=new File(chunks,'Take-'+Date.now()+ext,{type})
     preview.srcObject=null;preview.autoplay=false;preview.controls=true;preview.muted=false;preview.hidden=false;preview.src=URL.createObjectURL(session.file)
     button('stop').hidden=true;button('insertTake').hidden=false;button('retry').hidden=false
     $('#recordHint').textContent='Play your recording before inserting it.'
    }
    rec.onerror=()=>{if(captureSession===session){close();info('Recording interrupted','Your timeline has not changed.')}}
    rec.start(1000);button('begin').hidden=true;button('stop').hidden=false
    $('#recordHint').textContent='Recording… Stop when you finish the take.'
    session.timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},camera?300000:45000)
   }
   if(action==='stop'&&session.rec?.state==='recording')session.rec.stop()
   if(action==='insertTake'&&session.file){close();insertMedia(point,session.file)}
  }catch(err){close();info('Recording unavailable',err.message)}
 })
 const preview=$('#capturePreview')
 button('begin').disabled=true
 for(const a of ['stop','retry','insertTake'])button(a).hidden=true
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error()
  const stream=await navigator.mediaDevices.getUserMedia({video:camera?{facingMode:'user',width:{ideal:1920},height:{ideal:1080}}:false,audio:true})
  if(captureSession!==session){stream.getTracks().forEach(k=>k.stop());return}
  session.stream=stream;preview.srcObject=stream;button('begin').disabled=false
  $('#recordHint').textContent=camera?'Camera ready · up to 5 minutes.':'Microphone ready · up to 45 seconds.'
 }catch{if(captureSession===session){close();info('Recording unavailable','Check microphone and camera access. You can also use Insert here and choose a recording from your device.')}}
}

async function mono(e){
 const b=await new OfflineAudioContext(1,1,16000).decodeAudioData(await e.file.arrayBuffer())
 const data=new Float32Array(b.length)
 for(let n=0;n<b.numberOfChannels;n++){const ch=b.getChannelData(n);for(let i=0;i<data.length;i++)data[i]+=ch[i]/b.numberOfChannels}
 return data
}
function waves(){
 $$('canvas[data-wave]').forEach(c=>{
  const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return
  const peaks=pool.get(c.dataset.wave)?.peaks,m=c.closest('.sound')?p.music:null
  c.width=w*2;c.height=h*2;const x=c.getContext('2d');x.scale(2,2);x.fillStyle=m?'#38b7a6':'#239b8d'
  for(let i=0;i<w;i+=3){const z=m?(m.begin+musicLen()*i/w)/asset(m.src).duration:i/w,k=Math.floor(z*1800),amp=Math.max(1,Math.pow(Math.max(peaks?.[k]||0,peaks?.[k+1]||0),.67)*h*(m?1:.75));x.fillRect(i,(h-amp)/2,1.8,amp)}
 })
}
// Keep temporal detail across straight splits of the same shot. Seek and
// crop discontinuities must not drag an old face mask into a new shot.
function shotKey(c){
 return [c.src,c.x,c.y,c.zoom,c.fit,p.ratio,c.gaze?c.id:''].join('/')
}
function studioFor(c){
 const ref=p.roomRefs?.[c.src]
 return c.studio&&ref?{...c.studio,plate:ref}:c.studio
}
function roomDialog(c){
 pause()
 if(!c||c.broll||asset(c.src)?.type!=='video')return toast('Choose the original camera shot.')
 show('Calibrate room','<p>With the camera fixed, record about five seconds of the empty room. Keep the same zoom and lights as your main recording.</p><small>Choose that recording or a photo from the same position. Cutroom keeps a small reference image locally for every cut from this camera file. It skips the reference when the view changes.</small><input type="file" id="roomFile" hidden accept="image/*,video/*">'+B('loadRoom','Upload','Choose empty room','primary')+(p.roomRefs?.[c.src]?B('forgetPlate','','Remove calibration','outline'):''),action=>{
  if(action==='loadRoom')return $('#roomFile').click()
  if(action==='forgetPlate'){close();commit(()=>delete p.roomRefs[c.src])}
 })
 $('#roomFile').onchange=e=>{const file=e.target.files?.[0];if(file){close();captureReference(c,file)}}
}
async function captureReference(c,file){
 let input,imageUrl,stop=false
 const verify=()=>{if(stop)throw Error('Cancelled')}
 progress('Reading empty room',()=>{stop=true;update(0,'Cancelling…')})
 try{
  const main=pool.get(c.src)?.el
  if(!main?.videoWidth)throw Error('Wait for your main video to load.')
  const aspect=main.videoWidth/main.videoHeight
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true})
  canvas.width=Math.round(960*Math.min(1,aspect));canvas.height=Math.round(canvas.width/aspect)
  const w=canvas.width,h=canvas.height,frames=[]
  const sample=el=>{
   verify()
   const ar=(el.displayWidth||el.naturalWidth)/(el.displayHeight||el.naturalHeight)
   if(!ar||Math.abs(Math.log(ar/aspect))>.04)throw Error('Choose a reference with the same orientation and aspect ratio.')
   if(typeof el.draw==='function')el.draw(g,0,0,w,h)
   else g.drawImage(el,0,0,w,h)
   frames.push(g.getImageData(0,0,w,h))
  }
  if(fileType(file)==='image'){
   const img=new Image()
   imageUrl=URL.createObjectURL(file)
   await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('Cannot read this picture. Try a JPEG.'));img.src=imageUrl})
   sample(img)
  }else{
   const lib=await import('./mux.js')
   input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
   const track=await input.getPrimaryVideoTrack()
   if(!track||!await track.canDecode())throw Error('Choose an MP4 with readable video or a photo.')
   const origin=await track.getFirstTimestamp(),length=Math.min(5,await track.computeDuration()-origin)
   if(length<.25)throw Error('Choose a longer shot of the empty room.')
   const sink=new lib.VideoSampleSink(track)
   for await(const v of sink.samplesAtTimestamps([.08,.28,.5,.72,.92].map(f=>origin+f*length))){
    try{if(v)sample(v);update(frames.length/6,'Checking camera movement…')}finally{v?.close()}
   }
  }
  verify()
  if(!frames.length)throw Error('No reference frames could be read.')
  const result=frames[0],pixels=result.data
  if(frames.length>1){
   let unstable=0
   const values=new Uint8Array(frames.length)
   for(let k=0;k<pixels.length;k++){
    for(let j=0;j<frames.length;j++)values[j]=frames[j].data[k]
    values.sort()
    if(values.at(-1)-values[0]>34)unstable++
    pixels[k]=values[values.length>>1]
   }
   if(unstable>pixels.length*.1)throw Error('Too much movement. Use a still camera and keep the room empty.')
   g.putImageData(result,0,0)
  }
  update(.88,'Checking for people…')
  const mask=await new Studio().matte(canvas,'calibration',0)
  verify()
  if(mask.filter(v=>v>.74).length>mask.length*.065)throw Error('A person may be in the reference. Choose an empty room.')
  const url=canvas.toDataURL('image/jpeg',.94)
  close()
  show('Use this empty room?','<img class="refPicture" alt="Room reference" src="'+url+'"><small>Check that the room is empty and the camera position matches. The reference is never inserted into your timeline.</small>'+B('keepPlate','Check','Use for this recording','primary'),a=>{
   if(a!=='keepPlate')return
   close();commit(()=>{
    p.roomRefs??={};p.roomRefs[c.src]=url
    for(const q of p.clips)if(q.src===c.src&&(!q.studio?.room||q.studio.room==='original'))q.studio={...defaults,...q.studio,room:'dim',depth:5,match:65,trim:6}
   });toast('Room calibrated · Undo available')
  })
 }catch(err){close();if(!stop)info('Room calibration',err.message)}
 finally{input?.dispose();if(imageUrl)URL.revokeObjectURL(imageUrl)}
}

function crop(g,el,c){
 const {width:w,height:h}=g.canvas,rect=frameRect(w,h,el,c)
 if(!rect)return
 const {x,y,dx,dy}=rect
 g.fillStyle='#161720';g.fillRect(0,0,w,h)
 if(typeof el.draw==='function')el.draw(g,x,y,dx,dy)
 else g.drawImage(el,x,y,dx,dy)
 return {source:el,rect,relativeZoom:c.relativeZoom||1}
}
function animated(c,sourceTime){
 if(!c?.moves?.length)return c
 const move=c.moves.find(([start,d])=>sourceTime>=start&&sourceTime<start+d)
 if(!move)return c
 const [from,duration,boost]=move,x=(sourceTime-from)/duration
 const eased=u=>{u=cl(u,0,1);return u*u*(3-2*u)}
 const amp=move[3]==='cut'?eased((1-x)/.35):move[3]==='hold'?eased(x/.34)*eased((1-x)/.30):eased(x/.28)*eased((1-x)/.28)
 const zoom=Math.min(3,c.zoom*(1+amp*Math.min(.055,boost)))
 return {...c,zoom,relativeZoom:zoom/c.zoom}
}
function titles(time){
 boxes=[]
 const w=C.width,h=C.height
 if(!p.hide)for(const v of p.texts)if(time>=v.t&&time<v.t+v.d){
  const fs=Math.round(Math.min(w,h*1.18)*v.size/100),lh=fs*1.17
  g.save()
  const fx=v.intro||v.emphasis
  if(fx){
   const k=cl((time-v.t)/Math.min(.2,v.d*.3),0,1),rise=(1-k)**3
   g.globalAlpha=(1-rise*(v.intro?.18:1))*cl((v.t+v.d-time)/Math.min(.14,v.d*.25),0,1)
   if(v.intro)g.translate(0,rise*fs*.12)
  }
  g.font='700 '+fs+'px -apple-system,BlinkMacSystemFont,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle'
  const lines=[]
  for(const str of v.text.split('\n')){
   let line=''
   for(const part of str.split(/\s+/)){let cand=(line+' '+part).trim();if(line&&g.measureText(cand).width>w*.87){lines.push(line);line=part}else line=cand}
   lines.push(line)
  }
  const bw=Math.min(w*.88,Math.max(...lines.map(l=>g.measureText(l).width)))+fs*.55,bh=lines.length*lh+fs*.3
  const x=cl(v.x*w,bw/2,w-bw/2),y=cl(v.y*h,bh/2,h-bh/2)
  if(v.bg){g.fillStyle='#11121add';g.beginPath();g.roundRect(x-bw/2,y-bh/2,bw,bh,fs*.18);g.fill()}else{g.shadowColor='#000b';g.shadowBlur=fs*.16;g.shadowOffsetY=fs*.04}
  if(v.intro){
   const accent='#efe5c9'
   g.fillStyle=accent
   const bar=cl((time-v.t)/.38,0,1)*Math.min(bw-fs*.36,fs*1.6)
   g.fillRect(x-bw/2+fs*.18,y+bh/2-fs*.08,bar,Math.max(2,fs*.06))
  }
  g.fillStyle=v.color;lines.forEach((line,i)=>g.fillText(line,x,y+lh*(i-(lines.length-1)/2),w*.88));g.restore()
  boxes.push({x,y,bw,bh,v})
 }
}
const previewStudio=new Studio(),exportStudio=new Studio()
let previewCost=0,previewWork,previewBusy=false,queued=false,epoch=0,studioTab='room',compare=false,studioError='',lastPreview=0
const imageFor=id=>pool.get(id)?.ready?pool.get(id).el:null
const hasStudio=()=>p.cleanVoice||p.clips.some(c=>active(c.studio)||c.broll||c.gaze)
function studioNote(msg){
 const n=$('#studioNote')
 if(n)n.textContent=msg
}
function invalidate(){epoch++;queued=false;compare=false;studioError='';previewStudio.reset()}
function draw(){
 if(rendering)return
 const {c}=at(),e=pool.get(c?.src)
 if(!e?.ready)return
 if(showRoll(c,at().s))return
 const direct=e.el.tagName==='VIDEO'&&!recording
 const look=animated(c,at().s)
 if(direct)videoSurface(look,e.el)
 if(!active(c.studio)&&!c.gaze||compare||studioError){
  epoch++;queued=false
  if(direct){overlay(t);return}
  if(e.el.tagName==='IMG'||e.el.readyState>=2){crop(g,e.el,c);titles(t)}
  return
 }
 if(e.el.tagName!=='IMG'&&e.el.readyState<2)return
 if(previewBusy){queued=true;return}
 if(playing&&performance.now()-lastPreview<(!c.studio||c.studio.room==='original'?32:55))return
 lastPreview=performance.now()
 const snap=epoch,time=t,options=c.studio
 previewBusy=true
 previewWork??=document.createElement('canvas')
 const scale=playing?(previewCost>90?.375:.5):1
 const began=performance.now()
 if(previewWork.width!==C.width*scale||previewWork.height!==C.height*scale){previewWork.width=C.width*scale;previewWork.height=C.height*scale}
 const work=previewWork.getContext('2d')
 const view=crop(work,e.el,look)
 if(c.gaze)gazeFrame(work,c.gaze,view?.rect)
 const key=shotKey(c)
 const stamp=e.el.tagName==='IMG'?0:e.el.currentTime
 previewStudio.apply(work,studioFor(c),key,stamp,imageFor,playing,view).then(area=>{
  if(playing)previewCost=previewCost*.78+(performance.now()-began)*.22
  if(snap!==epoch||rendering||at().c!==c||(!playing&&time!==t)||options!==c.studio)return
  g.drawImage(previewWork,0,0,C.width,C.height);overlayKey=null;titles(time)
  studioNote(studioTab==='color'?'Color is applied before titles and captions.':area<.005?'No person found. Try a closer shot of the presenter.':previewStudio.plateState==='matched'?'Room reference matched.':previewStudio.plateState==='skipped'?'View changed. Using automatic edges.':'Pause for a sharper preview. Check hair and shoulders.')
 }).catch(e=>{
  if(snap!==epoch||rendering)return
  studioError=e.message;pause();crop(g,pool.get(c.src).el,c);titles(t)
  studioNote(e.message);toast('Studio unavailable · Showing original')
 }).finally(()=>{previewBusy=false;if(queued){queued=false;draw()}})
}
async function paint(c,source,time){
 if(c.broll){crop(g,source,{zoom:1,x:.5,y:.5});titles(time);return}
 const view=crop(g,source,animated(c,c.moves?c.begin+(time-start(c))*c.speed:0))
 if(c.gaze)gazeFrame(g,c.gaze,view?.rect)
 if(active(c.studio))await exportStudio.apply(g,studioFor(c),shotKey(c),asset(c.src).type==='image'?0:c.begin+Math.max(0,time-start(c))*c.speed,imageFor,false,view)
 titles(time)
}
// Use the same attached inline video element for its whole lifetime.
// Never detach it, or pipe its audio through a Web Audio graph on preview.
let visible=null,geometry='',overlayKey='',previousClip=null,token=0,frameStamp=0
let recording=false,previousAudio=null,lastTick=0,stuckSince=0
function videoSurface(c,el){
 const showing=el?.tagName==='VIDEO'&&!rendering&&!recording
 if(visible!==el||!showing){
  if(visible&&visible!==el)visible.classList.remove('visible')
  if(visible&&!showing)visible.classList.remove('visible')
  visible=showing?el:null;geometry=''
  if(visible)visible.classList.add('visible')
 }
 if(!visible)return
 const key=[c.id,c.x,c.y,c.zoom,c.fit,C.width,C.height,el.videoWidth,el.videoHeight].join()
 if(key===geometry)return
 const r=frameRect(C.width,C.height,el,c)
 if(!r)return
 geometry=key
 Object.assign(el.style,{left:r.x*100/C.width+'%',top:r.y*100/C.height+'%',width:r.dx*100/C.width+'%',height:r.dy*100/C.height+'%'})
}
function overlay(time,force=false){
 const key=p.hide?'hidden':p.texts.filter(v=>time>=v.t&&time<v.t+v.d).map(v=>v.id).join('-')
 if(playing&&!force&&overlayKey===key&&!p.texts.some(v=>(v.intro||v.emphasis)&&time>=v.t&&time<v.t+v.d))return
 g.clearRect(0,0,C.width,C.height);titles(time);overlayKey=key
}
function audioStatus(){
 const {c}=at(),a=asset(c?.src),m=button('monitor')
 const label=muted?'Unmute preview':'Mute preview'
 m.title=label;m.setAttribute('aria-label',label);m.setAttribute('aria-pressed',String(muted))
 m.innerHTML=I(muted?'VolumeX':'Volume2');m.classList.toggle('muted',muted)
 const state=$('#soundState')
 const video=a?.type==='video'&&!a.demo
 let reason=muted?'Preview muted':video&&p.silent?'Clip audio muted':video&&!c.vol?'Clip volume at zero':video&&!c.take&&a.audio===false?'No audio track':''
 state.hidden=!reason;state.textContent=reason;state.disabled=reason==='No audio track'
 state.title=state.disabled?'This video contains no audio track.':'Tap to restore sound'
}
function size(){
 const r=C.width/C.height,b=$('#screen'),w=Math.min(b.clientWidth,r*b.clientHeight)
 const surface=$('#surface')
 surface.style.width=w+'px';surface.style.height=w/r+'px'
}
function resolution(n=720){
 const {width,height}=outputSpec(p.ratio,n)
 if(C.width!==width||C.height!==height){C.width=width;C.height=height}
 geometry='';overlayKey=null;size()
}
function pause(){
 stopLine();playing=false;stopAt=null;cancelAnimationFrame(raf);token++
 for(const item of pool.values()){item.starting=null;item.el.pause?.()}
 button('play').innerHTML=I('Play')
}
function startMedia(item,role){
 const el=item.el
 if(!playing||!el.paused||item.starting)return
 const turn=token
 const failed=err=>{
  if(turn!==token||!playing||item.el!==el||err.name==='AbortError')return
  pause()
  if(recording){interruptRecording?.();toast('Export interrupted by the media player.');return}
  toast(err.name==='NotAllowedError'?'Tap Play to resume '+role+' with sound.':'Could not play '+role+'. Try an H.264 MP4 with AAC audio.')
 }
 try{
  const result=el.play()
  if(result){item.starting=result;result.catch(failed).finally(()=>{if(item.starting===result)item.starting=null})}
 }catch(e){failed(e)}
}
let pickup=null,currentLine=null,lineCtx=null,playingLine=null
function stopLine(){
 if(playingLine){try{playingLine.node.stop()}catch{}playingLine=null}
}
function syncLine(c,s,changed,waiting=false){
 const take=c?.take,entry=pool.get(take?.src)
 if(currentLine&&currentLine!==entry)currentLine.el.pause()
 currentLine=entry
 if(!take||!entry?.ready||!playing||waiting||p.silent||muted&&!recording){
  stopLine();entry?.el.pause();return
 }
 const pos=(s-take.begin)/take.speed,rate=c.speed/take.speed
 if(!recording&&lineCtx&&entry.buffer){
  if(playingLine&&!changed&&playingLine.c===c&&Math.abs((lineCtx.currentTime-playingLine.when)*rate+playingLine.pos-pos)<.10)return
  stopLine()
  const node=lineCtx.createBufferSource(),gain=lineCtx.createGain()
  node.buffer=entry.buffer;node.playbackRate.value=rate;gain.gain.value=c.vol
  node.connect(gain);gain.connect(lineCtx.destination)
  node.start(0,Math.max(0,pos),Math.max(.001,(c.end-s)/take.speed))
  playingLine={node,c,when:lineCtx.currentTime,pos}
 }else positionMedia(entry,pos,rate,c.vol,'replacement line',changed||Math.abs(entry.el.currentTime-pos)>.16)
}
function disposePickup(){
 const session=pickup;pickup=null
 if(!session)return
 if(session.rec?.state==='recording')session.rec.stop()
 session.stream?.getTracks().forEach(t=>t.stop())
 if(session.url)URL.revokeObjectURL(session.url)
}
function insertLine(c,left,right,asset){
 const n=p.clips.indexOf(c),parts=[]
 if(left>.00001)parts.push(slice(c,0,left))
 const line=slice(c,left,right)
 line.take={src:asset.id,begin:line.begin,speed:c.speed}
 line.vol=c.vol||1
 delete line.inSeam;delete line.outSeam
 parts.push(line)
 if(len(c)-right>.00001)parts.push(slice(c,right,len(c)))
 p.assets.push(asset);p.clips.splice(n,1,...parts);sel=line.id;t=start(line);tab='ai';mobile=false
}
// Transcript coordinates live in their recording's clock. Splits, speed,
// reordered clips and replacement takes are projected at display time.
function voiceRows(){
 const rows=[]
 let offset=0
 for(const c of p.clips){
  if(c.take){
   if(c.take.words)rows.push({c,offset,a:offset,b:offset+len(c),text:c.take.words,words:[]})
  }else{
   for(const row of p.transcripts?.[c.src]||[]){
    const words=row.words.filter(w=>(w.a+w.b)/2>=c.begin&&(w.a+w.b)/2<c.end)
    if(!words.length)continue
    const local=s=>offset+(cl(s,c.begin,c.end)-c.begin)/c.speed
    const a=local(words[0].a),b=local(words.at(-1).b)
    if(b-a>.03)rows.push({c,offset,a,b,text:words.map(w=>w.text).join(' '),words:words.map(w=>({...w,a:local(w.a),b:local(w.b)}))})
   }
  }
  offset+=len(c)
 }
 return rows
}
function voiceWorker(){
 const worker=new Worker(new URL('./dub/worker.js?v=13',import.meta.url),{type:'module'})
 let pending,stopped=false
 function fail(message){
  stopped=true
  worker.terminate()
  if(pending){clearTimeout(pending.timer);pending.reject(Error(message));pending=null}
 }
 return {
  run(data,note){return new Promise((resolve,reject)=>{
   if(stopped||pending)return reject(Error('Restart the voice tool and retry this section.'))
   pending={reject}
   const watch=()=>{
    clearTimeout(pending.timer)
    pending.timer=setTimeout(()=>fail('Voice processing stopped responding. Retry a shorter section.'),180000)
   }
   worker.onmessage=({data:d})=>{
    if(!pending)return
    if(d.label){watch();return note(d.label,d.percent)}
    clearTimeout(pending.timer);pending=null
    if(d.error)reject(Error(d.error))
    else resolve(d.result)
   }
   worker.onerror=e=>fail(e.message||'Cannot start speech processing. Close other apps and retry.')
   worker.onmessageerror=()=>fail('Could not read the voice result. Retry the selected line.')
   watch()
   try{worker.postMessage(data,[data.pcm.buffer])}catch(err){fail(err.message)}
  })},
  stop(){fail('Cancelled')}
 }
}
function speechRanges(all){
 const ranges=[]
 if(all){
  for(const c of p.clips){
   const m=asset(c.src)
   if(c.take||m?.type!=='video'||m.demo)continue
   ranges.push({src:c.src,a:c.begin,b:c.end})
  }
 }else{
  const {c,s}=at(),m=asset(c?.src)
  if(m?.type==='video'&&!m.demo){
   const a=Math.max(c.begin,Math.min(s-4,c.end-16))
   ranges.push({src:c.src,a,b:Math.min(c.end,a+16)})
  }
 }
 ranges.sort((a,b)=>a.src.localeCompare(b.src)||a.a-b.a)
 const merged=[]
 for(const r of ranges){
  const v=merged.at(-1)
  if(v&&r.src===v.src&&r.a<=v.b+.02)v.b=Math.max(v.b,r.b)
  else merged.push({...r})
 }
 return merged
}
async function writeSpeech(all,forEdit=false){
 pause()
 const ranges=speechRanges(all)
 if(!ranges.length)return info('Select an imported video','Choose a section with speech from an imported video.')
 const pending=new Map(),D=sum(ranges.map(r=>r.b-r.a))
 let worker,stopped=false,processed=0,skipped=0
 progress('Writing Hinglish',()=>{stopped=true;worker?.stop();update(0,'Stopping…')})
 try{
  const {extract}=await import('./retake.js?v=8')
  worker=voiceWorker()
  const check=()=>{if(stopped)throw Error('Cancelled')}
  for(const {src,a,b} of ranges){
   const file=pool.get(src)?.file
   if(!file)throw Error('Wait for the video to finish loading.')
   let start=a
   while(start<b-.08){
    check();update(processed/D,'Reading '+clock(start)+' · '+asset(src).name)
    const end=Math.min(start+18,b)
    let buffer
    try{buffer=await extract(file,start,end)}
    catch(err){if(!all)throw err;skipped++;processed+=b-start;break}
    check()
    const pcm=resample(buffer.getChannelData(0),48000,16000)
    const size=windows(pcm)[0]?.[1]||pcm.length
    const duration=size/16000
    if(!size)break
    const segment=pcm.slice(0,size)
    if(segment.some(x=>Math.abs(x)>.002)&&duration>.18){
     const out=await worker.run({job:'asr',pcm:segment},(label,f)=>update((processed+f*duration)/D,label+' · '+clock(processed)+' / '+clock(D)))
     check()
     const rows=groupWords(out,start,duration)
     if(rows.length){
      if(!pending.has(src))pending.set(src,[])
      pending.get(src).push({a:start,b:start+duration,rows})
     }
    }
    processed+=duration;start+=duration
   }
  }
  check();close()
  if(!pending.size)return info('No transcript',skipped?'The soundtrack could not be decoded. Try MP4 with AAC audio.':'Choose a section with clearer speech. Your edit is unchanged.')
  const merge=()=>{
   for(const [src,blocks] of pending){
    p.transcripts??={}
    const list=[]
    for(const old of p.transcripts[src]||[]){
     const words=old.words.filter(w=>!blocks.some(r=>(w.a+w.b)/2>=r.a&&(w.a+w.b)/2<r.b))
     if(words.length)list.push({...old,a:words[0].a,b:words.at(-1).b,words})
    }
    p.transcripts[src]=list.concat(blocks.flatMap(x=>x.rows)).sort((a,b)=>a.a-b.a)
   }
  }
  if(forEdit)return {merge,skipped}
  commit(merge)
  hinglish(skipped?'Some soundtracks could not be read. Review the available lines.':'')
 }catch(err){
  close()
  if(!stopped)info('Transcription unavailable',err.message)
 }finally{worker?.stop()}
}
function hinglish(message=''){
 pause()
 if(!total())return toast('Import a video with spoken audio first.')
 const rows=voiceRows()
 const activeIndex=rows.findIndex(r=>r.b>t)
 const nearby=activeIndex<0?rows.length-1:activeIndex
 const body=rows.map((v,i)=>B('dub:'+i,'','<small>'+clock(v.a,true)+'</small><span>'+E(v.text)+'</span>','dubRow'+(i===nearby?' active':''))).join('')
 show('Hinglish voice edit','<small>Transcribe Hindi and English in Roman letters. Audio stays on this device. First use loads about 115 MB for transcription and 68 MB for voice generation.</small>'+
 (message?'<p class="timelineWarning">'+E(message)+'</p>':'')+
 (body?'<p>Tap a line to edit the sound. Check the words and timing before replacing speech.</p><div class="dubList">'+body+'</div>':'')+
 B('near','AudioLines','Transcribe near '+clock(t,true),'primary')+B('entire','Captions','Transcribe entire timeline','outline')+
 '<small>Near the playhead scans up to 16 seconds of this clip. Long videos take time. Keep Cutroom open. Transcribing does not change your audio or add text to the picture.</small>'+
 (body?B('toCaps','Captions','Review as captions','soft')+B('agentText','Download','Save timed text for agent (.json)','outline')+'<small>Includes transcript and timing only. Share it only with a trusted agent.</small>':'')+
 B('manualDub','','Type a line at the playhead','outline'),action=>{
  const [a,key]=action.split(':')
  if(a==='near'||a==='entire'){close();return writeSpeech(a==='entire')}
  if(a==='agentText'){
   const lines=rows.filter(r=>r.text.trim()&&r.b>r.a).map(({a,b,text})=>({start:a,end:b,text}))
   return download(new Blob([JSON.stringify({lines},null,2)],{type:'application/json'}),filename('cutroom.json'))
  }
  if(a==='toCaps'){close();return review(rows.map(v=>title(v.text,v.a,v.b-v.a,true)))}
  if(a==='dub'){close();return editVoice(rows[key])}
  if(a==='manualDub'){
   const {c,a:offset}=at()
   if(!c||asset(c.src).type!=='video'||asset(c.src).demo)return toast('Select your imported recording first.')
   const from=cl(t,offset,Math.max(offset,offset+len(c)-.4))
   const cap=p.texts.find(v=>v.cap&&v.t<=from&&v.t+v.d>from)
   close();return editVoice({c,offset,a:cap?Math.max(offset,cap.t):from,b:Math.min(offset+len(c),cap?cap.t+cap.d:from+3),text:cap?.text||'',words:[]})
  }
 })
 if(body){
  const list=dialog.querySelector('.dubList'),active=list.querySelector('.active')
  if(active)list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-45)
 }
}
let dubSession=null
function endVoiceSession(){
 const session=dubSession
 if(!session)return
 dubSession=null;session.engine?.stop()
 if(session.url)URL.revokeObjectURL(session.url)
 session.player?.pause()
}
function editVoice(row){
 const {c,offset}=row,media=asset(c.src),s=dubSession={row,choices:[],selected:0,loading:true}
 const marker=(key,label,value)=>'<label>'+label+'<input type="number" id="'+key+'" value="'+value.toFixed(3)+'" step=".01"></label>'
 const words=row.words.map((w,i)=>B('mark:'+i,'',E(w.text),'word')).join('')
 show('Rewrite speech','<small>'+E(media.name)+' · '+clock(row.a,true)+' – '+clock(row.b,true)+'</small>'+
 (words?'<div class="wordRack">'+words+'</div><small>Tap one word, then the last word of a phrase. Tap Full line to reset.</small>'+B('allWords','','Full line','outline'):'')+
 '<div class="row">'+marker('dubA','Start (s)',row.a)+marker('dubB','End (s)',row.b)+'</div>'+
 B('oldLine','Play','Listen to original','outline')+
 '<label>New words · Hinglish<textarea id="typedLine" rows="2" maxlength="220" placeholder="Aaj hum baat karenge…">'+E(row.text)+'</textarea></label>'+
 '<div id="languages"><small>Tap a word to change how it sounds.</small><div id="langWords"></div><div id="langChoice"></div></div>'+
 '<small id="lexiconStatus" role="status">Loading English pronunciations…</small>'+
 '<details id="pronounceBox"><summary>Fine-tune pronunciation</summary><small>Adjust the spoken spelling in Devanagari. Your captions stay unchanged. Changing words or language resets this spelling.</small><textarea aria-label="Spoken spelling" id="pronounce" rows="2" maxlength="600"></textarea>'+B('resetPronounce','','Reset spelling','outline')+'</details>'+
 '<label class="choice"><input type="checkbox" id="delivery" checked>Match emphasis and keep quiet room sound where possible</label>'+
 '<label class="choice"><input type="checkbox" id="ownVoice">This is my voice or I have permission to use it.</label>'+
 '<small>Uses nearby audio from this recording. Choose a single speaker. The picture stays unchanged. Music or room sound embedded in the replaced line may drop out.</small>'+
 '<small id="dubStatus" role="status"></small><audio id="dubPlayer" controls hidden></audio>'+
 B('makeVoice','AudioLines','Generate preview','primary')+B('useVoice','Check','Apply replacement','primary')+
 B('backDub','','Back to transcript','outline'),async action=>{
  if(dubSession!==s)return
  const [a,i]=action.split(':')
  try{
   if(a==='backDub'){close();return hinglish()}
   if(a==='langWord'){s.selected=+i;languageView(false);return}
   if(a==='setLang'){
    const w=s.plan.words.find(w=>w.index===s.selected)
    if(!w||!['en','hi','auto'].includes(i)||w.mode===i)return
    s.choices[w.index]={key:w.key,mode:i}
    invalidateDub(true);return
   }
   if(a==='resetPronounce'){invalidateDub(true);return}
   if(a==='allWords'||a==='mark'){
    const idx=Number(i)
    if(a==='allWords'){s.left=0;s.right=row.words.length-1;s.anchor=null}
    else if(s.anchor==null){s.anchor=s.left=s.right=idx}
    else{s.left=Math.min(idx,s.anchor);s.right=Math.max(idx,s.anchor);s.anchor=null}
    $('#dubA').value=row.words[s.left].a.toFixed(3)
    $('#dubB').value=row.words[s.right].b.toFixed(3)
    $('#typedLine').value=row.words.slice(s.left,s.right+1).map(w=>w.text).join(' ')
    dialog.querySelectorAll('.word').forEach((el,n)=>el.classList.toggle('on',n>=s.left&&n<=s.right))
    s.choices=[];s.selected=0;invalidateDub(true);return
   }
   if(s.busy)return
   const from=+$('#dubA').value,to=+$('#dubB').value
   const l=cl(from-offset,0,len(c)),r=cl(to-offset,0,len(c)),duration=r-l
   if(!Number.isFinite(duration)||from<offset-.001||to>offset+len(c)+.001||duration<.1||duration>12)throw Error('Select 0.1–12 seconds within this clip ('+offset.toFixed(2)+' to '+(offset+len(c)).toFixed(2)+' s).')
   if(a==='oldLine'){
    s.player.pause()
    if(playing){pause();return}
    seek(offset+l);return play(offset+r)
   }
   pause()
   if(!$('#ownVoice').checked)throw Error('Confirm that you have permission to use this voice.')
   if(s.loading)return status('Loading the pronunciation dictionary…')
   const words=$('#typedLine').value.trim(),spoken=speechText($('#pronounce').value)
   if(!words||!/[अ-ह]/u.test(spoken))throw Error('Type the replacement line and check its pronunciation.')
   if(a==='makeVoice'){
    invalidateDub(false)
    const turn=s.turn
    s.busy=true;button('makeVoice').disabled=true
    try{
     const file=pool.get(c.src)?.file
     if(!file)throw Error('Wait for the recording to load.')
     const {extract,prepareLine}=await import('./retake.js?v=8')
     const begin=c.begin+l*c.speed,end=c.begin+r*c.speed
     const refStart=Math.max(0,Math.min(media.duration-6,begin-(6-(end-begin))/2))
     const refEnd=Math.min(media.duration,refStart+6)
     const ref=await extract(file,refStart,refEnd)
     if(s!==dubSession||turn!==s.turn)return
     const pcm=resample(ref.getChannelData(0),48000,24000)
     const info=energy(pcm,24000)
     if(info.to-info.from<24000)throw Error('Choose a longer voice reference with at least one second of speech.')
     const gain=Math.min(.92/info.peak,10**((-19-info.level)/20))
     for(let j=0;j<pcm.length;j++)pcm[j]*=gain
     const src=await extract(file,begin,end)
     if(s!==dubSession||turn!==s.turn)return
     const original=resample(src.getChannelData(0),48000*c.speed,48000)
     energy(original,48000)
     s.engine=voiceWorker()
     const generated=await s.engine.run({job:'tts',text:spoken,duration,pcm},msg=>{if(s===dubSession&&turn===s.turn)status(msg+'…')})
     if(s!==dubSession||turn!==s.turn)return
     const fitted=alignVoice(original,generated,$('#delivery').checked)
     const clipAudio=fitted.audio.subarray(0,Math.floor(duration*48000))
     const blob=prepareLine({length:clipAudio.length,numberOfChannels:1,sampleRate:48000,getChannelData:()=>clipAudio},duration,true)
     s.blob=blob;s.url=URL.createObjectURL(blob)
     s.player.src=s.url;s.player.hidden=false
     status('Preview · '+duration.toFixed(2)+' s · speech level difference '+fitted.delta.toFixed(1)+' dB.'+(fitted.anchored?' Phrase break aligned.':'')+(fitted.ambience?' Room tone retained.':'')+' Check the pronunciation and delivery.')
     button('useVoice').hidden=false
     button('makeVoice').textContent='Try another take'
     s.player.play().catch(()=>{})
    }finally{
     s.engine?.stop();s.engine=null;s.busy=false
     if(s===dubSession)button('makeVoice').disabled=false
    }
   }
   if(a==='useVoice'&&s.blob){
    const blob=s.blob
    close();return saveVoice(row,l,r,words,blob)
   }
  }catch(err){if(s===dubSession)status(err.message)}
 })
 s.player=$('#dubPlayer');s.player.onplay=()=>pause()
 s.turn=0
 function status(text){$('#dubStatus').textContent=text}
 function languageView(convert){
  const plan=s.plan=spokenLine($('#typedLine').value,s.choices)
  if(convert)$('#pronounce').value=plan.spoken
  const active=plan.words.find(w=>w.index===s.selected)||plan.words[0]
  $('#languages').hidden=!active
  if(!active)return
  s.selected=active.index
  const rack=$('#langWords'),scroll=rack.scrollLeft
  rack.innerHTML=plan.words.map(w=>B('langWord:'+w.index,'','<span>'+E(w.raw)+'</span><small>'+(w.unknown?'Check':w.lang==='en'?'English':'Hindi')+'</small>',(w===active?'on ':'')+(w.unknown?'check':''))).join('')
  rack.scrollLeft=scroll
  $('#langChoice').innerHTML='<div class="seg">'+[['auto','Auto'],['en','English'],['hi','Hindi']].map(([key,label])=>B('setLang:'+key,'',label,active.mode===key?'on':'')).join('')+'</div>'+
   '<div class="reading">'+E(active.raw)+' · <b lang="hi">'+E(active.spelling)+'</b></div>'+
   (active.unknown?'<small>'+(active.lang==='en'?'Spelling out the letters.':'Estimated from the spelling.')+' Use Fine-tune for names or unfamiliar words.</small>':'')
 }
 function invalidateDub(convert){
  s.turn++;s.engine?.stop();s.player.pause()
  if(s.url)URL.revokeObjectURL(s.url)
  s.url=s.blob=null;s.player.hidden=true;button('useVoice').hidden=true
  button('makeVoice').textContent='Generate preview'
  if(convert)languageView(true)
  status('Timing stays fixed. For the closest pace, use a similar number of syllables.')
 }
 $('#typedLine').oninput=()=>{
  const plan=spokenLine($('#typedLine').value)
  const prev=s.plan.words
  s.choices=s.choices.map((v,i)=>v?.key===plan.words.find(w=>w.index===i)?.key?v:null)
  const changed=plan.words.find((w,j)=>w.key!==prev[j]?.key)
  if(changed)s.selected=changed.index
  invalidateDub(true)
 }
 for(const key of ['#pronounce','#dubA','#dubB','#delivery','#ownVoice'])$(key).oninput=()=>invalidateDub(false)
 invalidateDub(true)
 button('makeVoice').disabled=true
 $('#pronounce').disabled=true
 const ready=ok=>{
  if(s!==dubSession)return
  s.loading=false
  $('#lexiconStatus').hidden=ok
  $('#lexiconStatus').textContent=ok?'':'Extended English dictionary unavailable. Check the spoken spelling or reopen after reconnecting.'
  button('makeVoice').disabled=false;$('#pronounce').disabled=false
  languageView(true)
 }
 loadEnglish().then(()=>ready(true),()=>ready(false))
}
async function saveVoice(row,left,right,words,blob){
 const {c,offset}=row,duration=right-left,expected=total(),old=state()
 const track={id:id(),type:'audio',name:'Rewritten speech',duration,take:true}
 progress('Saving voice edit')
 try{
  await attach(track,blob)
  if(!p.clips.includes(c)||Math.abs(track.duration-duration)>.002)throw Error('The edit changed or the length could not be verified.')
  try{await query('files','put',blob,track.id)}catch{track.temporary=true}
  close()
  insertLine(c,left,right,track)
  const changed=selected()
  changed.take.words=words
  changed.vol=c.vol
  if(Math.abs(total()-expected)>.0001)throw Error('Duration changed unexpectedly. Nothing was applied.')
  const cue=p.texts.find(v=>v.cap&&Math.abs(v.t-row.a)<.04&&Math.abs(v.t+v.d-row.b)<.04&&v.text.trim()===row.text.trim())
  if(cue){
   const begin=offset+left,end=offset+right
   cue.text=[...row.words.filter(w=>w.b<=begin+.001).map(w=>w.text),words,...row.words.filter(w=>w.a>=end-.001).map(w=>w.text)].join(' ')
  }
  push(old);refresh()
  toast(track.temporary?'Storage full · export before leaving':'Speech replaced · Undo available')
 }catch(err){
  ;({p,t,sel}=old)
  release(pool.get(track.id));pool.delete(track.id);collectUnused([track.id]);close();refresh()
  info('Could not save voice',err.message)
 }
}

function lineDialog(){
 pause()
 const {c,a}=at()
 if(!c||asset(c.src).type!=='video'||asset(c.src).demo)return toast('Move the playhead to your imported video.')
 const caption=p.texts.find(v=>v.cap&&v.t<=t&&v.t+v.d>t)
 const begin=caption?Math.max(a,caption.t):Math.max(a,Math.min(t,a+len(c)-.5))
 const end=Math.min(a+len(c),caption?caption.t+caption.d:begin+3)
 const s=pickup={};const status=msg=>{if(pickup===s)$('#lineMsg').textContent=msg}
 const field=(key,label,val)=>`<label>${label}<input type="number" id="${key}" step=".01" value="${round(val)}"></label>`
 function bounds(){
  const l=Math.max(0,+$('#fromLine').value-a),r=Math.min(len(c),+$('#toLine').value-a)
  if(!Number.isFinite(l+r)||r-l<.08||r-l>45)throw Error('Choose 0.08 to 45 seconds inside this clip.')
  return [l,r]
 }
 function clear(){
  if(s.url)URL.revokeObjectURL(s.url)
  s.url=null;s.file=null;$('#hearLine').pause();$('#hearLine').hidden=true;button('applyLine').disabled=true
 }
 async function prepare(blob,existing=false){
  if(pickup!==s)return
  const turn=++s.turn
  try{
   clear();const [l,r]=bounds()
   status('Preparing audio on this device…')
   const {extract,prepareLine}=await import('./retake.js?v=8')
   let decoded
   if(existing){
    const from=+$('#reuseStart').value,to=+$('#reuseEnd').value
    if(!Number.isFinite(from+to)||from<0||to-from<.05||to-from>45||to>asset(c.src).duration+.01)throw Error('Enter a valid range of up to 45 seconds in the original file.')
    decoded=await extract(pool.get(c.src).file,from,to)
   }else{
    if(blob.size>32000000)throw Error('Choose a short voice take under 32 MB.')
    decoded=await new OfflineAudioContext(1,1,48000).decodeAudioData(await blob.arrayBuffer())
   }
   if(s!==pickup||turn!==s.turn)return
   s.file=prepareLine(decoded,r-l);s.url=URL.createObjectURL(s.file)
   const player=$('#hearLine');player.src=s.url;player.hidden=false
   button('applyLine').disabled=false;status('Listen to the new line before replacing '+round(r-l)+' seconds.')
  }catch(err){status(err.message||'Choose a WAV or M4A recording.')}
 }
 async function recordLine(){
  if(s.rec?.state==='recording'){s.rec.stop();return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return status('Use Choose take to import a recording from Voice Memos.')
  pause();clear();button('recordLine').disabled=true
  try{
   s.stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(pickup!==s){s.stream.getTracks().forEach(track=>track.stop());return}
   const blobs=[],rec=s.rec=new MediaRecorder(s.stream)
   rec.ondataavailable=e=>{if(e.data.size)blobs.push(e.data)}
   rec.onstop=()=>{
    s.stream.getTracks().forEach(track=>track.stop());clearTimeout(s.timer)
    if(pickup!==s)return
    button('recordLine').textContent='Record again';button('pickLine').disabled=false;button('reuseLine').disabled=false
    prepare(new Blob(blobs,{type:rec.mimeType}))
   }
   rec.start();button('recordLine').textContent='Stop recording'
   button('pickLine').disabled=true;button('reuseLine').disabled=true
   status('Recording… Speak the replacement, then tap Stop recording.')
   s.timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},48000)
  }catch{ s.stream?.getTracks().forEach(track=>track.stop());status('Microphone unavailable. Choose a take from Voice Memos instead.') }
  finally{if(pickup===s)button('recordLine').disabled=false}
 }
 s.turn=0
 show('Replace a line',`${B('toDub','AudioLines','Type a new line in Hinglish','soft')}<p>Keep the picture and replace only the selected audio. Use your own voice. Lip movements stay the same.</p>
 <small>Timeline seconds · clip runs from ${round(a)} to ${round(a+len(c))}</small>
 <div class="row">${field('fromLine','Start (s)',begin)}${field('toLine','End (s)',end)}</div>
 ${B('playLine','Play','Listen to original','outline')}
 <div class="row lineButtons">${B('recordLine','','Record line','soft')}${B('pickLine','Upload','Choose take','outline')}</div>
 <input id="lineFile" type="file" hidden accept="audio/*,.m4a,.wav,.mp3">
 <details><summary>Reuse speech from this video</summary><small>Original file time in seconds</small><div class="row">${field('reuseStart','From',c.begin+(begin-a)*c.speed)}${field('reuseEnd','To',c.begin+(end-a)*c.speed)}</div>${B('reuseLine','','Use this audio','wide soft')}</details>
 <small id="lineMsg" role="status">A shorter take leaves silence at the end. Select a range inside one clip.</small>
 <audio hidden id="hearLine" controls></audio>
 ${B('applyLine','Check','Replace audio','primary')}${c.take?B('restoreLine','','Restore original voice','outline'):''}`,async action=>{
  try{
   if(action==='toDub'){close();return hinglish()}
   if(action==='recordLine')return recordLine()
   if(s.rec?.state==='recording')return status('Stop recording first.')
   const [l,r]=bounds()
   if(action==='playLine'){pause();$('#hearLine').pause();seek(a+l);return play(a+r)}
   pause()
   if(action==='pickLine')return $('#lineFile').click()
   if(action==='reuseLine')return prepare(null,true)
   if(action==='restoreLine'){close();commit(()=>{delete c.take;mobile=false});return}
   if(action!=='applyLine'||!s.file||s.busy)return
   s.busy=true
   const file=s.file,track={id:id(),type:'audio',name:'Voice correction',duration:r-l,take:true}
   close();progress('Saving voice correction')
   try{
    await attach(track,file)
    try{await query('files','put',file,track.id)}catch{track.temporary=true}
    close();commit(()=>insertLine(c,l,r,track))
    toast(track.temporary?'Storage full · export before leaving':'Line replaced · Undo available')
   }catch{release(pool.get(track.id));pool.delete(track.id);close();toast('Could not load this recording. Your edit is unchanged.')}
  }catch(err){status(err.message)}
 })
 button('applyLine').disabled=true
 for(const k of ['#fromLine','#toLine','#reuseStart','#reuseEnd'])$(k).oninput=()=>{s.turn++;clear();status('Range changed. Choose or record the replacement again.')}
 $('#lineFile').onchange=e=>{const f=e.target.files[0];if(f)prepare(f);e.target.value=''}
}
function levelFor(item,vol){
 if(recording&&item.gain){
  if(item.level!==vol){item.level=vol;item.gain.gain.setTargetAtTime(vol,ctx.currentTime,.008)}
 }else nativeVolume(item.el,vol,muted&&!recording)
}
function positionMedia(item,pos,speed,vol,role,seekNow){
 if(!item?.ready||item.el.tagName==='IMG')return
 const el=item.el
 if(seekNow&&Math.abs(el.currentTime-pos)>.004){
  try{el.currentTime=Math.max(0,pos)}catch{}
 }
 if(el.playbackRate!==speed)el.playbackRate=speed
 if(el.preservesPitch!==false)el.preservesPitch=false
 levelFor(item,vol)
 startMedia(item,role)
}
function syncMusic(force=false,waiting=false){
 const m=p.music
 if(previousAudio&&previousAudio.src!==m?.src)pool.get(previousAudio.src)?.el.pause()
 if(!m){previousAudio=null;return}
 const item=pool.get(m.src),dt=t-m.t,d=musicLen()
 if(!item?.ready)return
 if(p.mute||dt<0||dt>=d||waiting){
  if(!item.el.paused)item.el.pause()
  previousAudio=null;return
 }
 const pos=m.begin+dt,el=item.el
 const drift=!el.seeking&&Math.abs(el.currentTime-pos)>.28
 const fade=m.fade?cl((d-dt)/Math.min(d,m.fade),0,1):1
 positionMedia(item,pos,1,m.vol*fade,'the soundtrack',force||previousAudio!==m||drift)
 previousAudio=m
}
function sync(force=false){
 const {c,s}=at(),item=pool.get(c?.src),el=item?.el
 const changed=previousClip!==c
 // A split alone is continuous. Re-seeking the same decoder here drops
 // frames on Safari. Real cuts and user scrubs still reposition it.
 const seamless=changed&&playing&&c&&previousClip?.src===c.src&&
  Math.abs(previousClip.end-c.begin)<.00001&&Math.abs(el?.currentTime-s)<.12&&!el?.ended
 if(rolling&&rolling!==pool.get(c?.broll?.src)){rolling.el.pause?.();rolling=null}
 if(last!==c?.src){
  const old=pool.get(last)
  if(old){old.starting=null;old.el.pause?.()}
  last=c?.src
 }
 previousClip=c
 if(changed||force){videoSurface(c,el);overlayKey=null;audioStatus();stuckSince=0;if(changed&&!recording&&!rendering)g.clearRect?.(0,0,C.width,C.height)}
 if(c)positionMedia(item,s,c.speed,c.take||p.silent||asset(c.src)?.demo?0:c.vol,'the video',force||changed&&!seamless)
 syncLine(c,s,force||changed,el?.seeking||el?.readyState<2)
 syncMusic(force,playing&&el?.tagName==='VIDEO'&&(el.seeking||el.readyState<2))
 draw();timeUI()
}
function seek(x,follow=false){
 t=cl(x,0,total());base=performance.now()-1000*t;sync(true)
 if(follow)scrollToTime()
}
function scrollToTime(){if(t*scale<scroll.scrollLeft||t*scale>scroll.scrollLeft+scroll.clientWidth-18)scroll.scrollLeft=t*scale-scroll.clientWidth*.25}
function previewReady(c){
 return !!c&&[c.src,c.take?.src,c.broll?.src].filter(Boolean).every(key=>pool.get(key)?.ready)
}
function play(end,done){
 if(playing){pause();epoch++;draw();return}
 if(!total())return toast('Add a clip first')
 if(t>=total()-.01)t=0
 if(!previewReady(at().c))return toast('Wait for the clip and any replacement audio or cutaway to load. Check Media if a file is unavailable.')
 if(!recording&&p.clips.some(c=>c.take))try{
  lineCtx??=new AudioContext();lineCtx.resume().catch(()=>{})
 }catch{}
 const turn=++token
 playing=true;stopAt=end??total();base=performance.now()-t*1000
 lastTick=0;stuckSince=0
 button('play').innerHTML=I('Pause')
 // This call must remain synchronous with the tap, including on iPad.
 sync(true)
 let retried=false
 function frame(now){
  if(!playing||turn!==token)return
  const {c,a}=at(),el=pool.get(c.src)?.el
  const before=t
  if(el?.tagName==='VIDEO'){
   t=videoClock(el,c,a,t,stopAt)
   if(t>before){stuckSince=0;retried=false}
   else if(!stuckSince)stuckSince=now
   else if(!retried&&!recording&&now-stuckSince>1400&&!el.error){
    retried=true;stuckSince=now
    try{el.currentTime=at().s}catch{}
    startMedia(pool.get(c.src),'the video')
   }else if(now-stuckSince>4500){
    pause();draw()
    if(recording)interruptRecording?.()
    return toast('Playback stalled. Tap Play to resume, or try a smaller H.264 video.')
   }
  }else t=Math.min(stopAt,a+len(c),Math.max(t,(now-base)/1000))
  if(t>=stopAt-1e-7){t=stopAt;pause();timeUI();done?.();return}
  if(t>=a+len(c)-1e-7){
   t=a+len(c);base=now-1000*t
   if(!previewReady(at().c)){pause();if(recording)interruptRecording?.();return toast('The next clip is unavailable. Check Media and reimport it.')}
   sync();scrollToTime()
  }else{
   if(recording||now-lastTick>=33){
    const waiting=el?.tagName==='VIDEO'&&(el.seeking||el.readyState<2||now-(stuckSince||now)>250)
    if(c.take)syncLine(c,at().s,false,waiting)
    syncMusic(false,waiting);draw();timeUI();scrollToTime();lastTick=now
   }
  }
  if(playing&&turn===token)raf=requestAnimationFrame(frame)
 }
 if(playing)raf=requestAnimationFrame(frame)
}
let shownStudioClip
function timeUI(){
 if(reviewEdit){$('#reviewSeek').value=t;$('#reviewTime').textContent=clock(t)+' / '+clock(total())}
 if(shownStudioClip!==at().c?.id){shownStudioClip=at().c?.id;compare=false;studioError='';if(tab==='studio')showPanel()}
 $('output').innerHTML=clock(t,true)+'<i>/</i><span>'+clock(total(),true)+'</span>'
 if($('#needle'))$('#needle').style.left=t*scale+'px'
 const {c,a}=at();button('split').disabled=!c||t-a<.08||a+len(c)-t<.08
}
function timeline(){
 const D=total()||30,w=Math.max(120,scroll.clientWidth-38)*2**($('#zoom').value/17);scale=w/D;seq.style.width=w+'px'
 let step=[.1,.2,.5,1,2,3,4,5,6,8,10,15,20,30,60,90,120,180,300,600,1200,3600].find(n=>n*scale>=112)||7200,ruler=''
 for(let j=0;j*step<D;j++){
  const x=j*step
  if(x*scale<w-15)ruler+=`<span style="left:${x*scale}px">${x<60?round(x)+'s':clock(x)}</span>`
  for(let i=1;i<5;i++)if(x+i*step/5<D)ruler+=`<i style="left:${(x+i*step/5)*scale}px"></i>`
 }
 const block=(c,x,d,cls,body)=>`<div title="${E(c.text??asset(c.src).name)}" class="clip ${cls} ${sel===c.id?'sel':''} ${d*scale<32?'tiny':''}" data-id="${c.id}" style="left:${x*scale}px;width:${Math.max(3,d*scale-3)}px">${body}<i class="handle" data-side="l"></i><i class="handle" data-side="r"></i></div>`
 let a=0
 const video=p.clips.map(c=>{
  const n=cl(Math.round(len(c)*scale/Math.max(65,seq.clientHeight*.48)),1,130),pic=E(asset(c.broll?.src||c.src).thumb)
  const r=block(c,a,len(c),c.broll?'film roll':c.take?'film corrected':'film','<div class="frames">'+`<i style="background-image:url('${pic}')"></i>`.repeat(n)+'</div>');a+=len(c);return r
 }).join('')
 const text=p.texts.filter(v=>v.t<total()).map(v=>block(v,v.t,Math.min(v.d,D-v.t),'textclip',I(v.cap?'Captions':'Type')+'<span class="ellipsis">'+E(v.text)+'</span>')).join('')
 const m=p.music,sound=musicLen()?block(m,m.t,musicLen(),'sound',`<div class="musiclabel">${I('Music2')}<span class="ellipsis">${E(asset(m.src).name)}</span></div><canvas data-wave="${m.src}"></canvas>`):''
 const lane=(content,l,off)=>`<div class="lane ${off?'off':''}">${content||'<small data-empty="'+l+'">+ Add '+l+'</small>'}</div>`
 seq.innerHTML='<div id="ruler">'+ruler+'</div>'+lane(text,'text',p.hide)+lane(video,'video')+lane(sound,'audio',p.mute)+'<div id="rangeFill" hidden><i data-mark="a"></i><i data-mark="b"></i></div><div id="needle"></div>'
 $('#heads').innerHTML='<div></div>'+B('hide',p.hide?'EyeOff':'Type','','','Toggle titles and captions')+B('silent',p.silent?'VolumeX':'Video','','','Toggle clip audio')+B('mute',p.mute?'VolumeX':'Music2','','','Toggle music')
 timeUI();paintRegion();waves()
}
function refresh(persist=true){
 if(region)leaveRegion()
 invalidate()
 t=cl(t,0,total());if(!selected())sel=at().c?.id
 if(tab==='edit'&&kind(selected())!=='video')tab='media'
 $('#name').textContent=p.name;document.title=p.name+' · Cutroom'
 button('undo').disabled=!back.length;button('redo').disabled=!forward.length
 button('ratio').innerHTML=I(p.ratio==='16:9'?'RectangleHorizontal':p.ratio==='9:16'?'RectangleVertical':'Square')+p.ratio+I('ChevronDown')
 $('#surface').hidden=!total();C.hidden=!total();$('#empty').hidden=!!total();resolution()
 showPanel();timeline();seek(t,true);if(persist)save()
}
const range=(k,l,v,min,max,step=.01)=>`<label><div class="bar">${l}<small id="val-${k}">${round(v)}</small></div><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`
const number=(k,l,v)=>`<label>${l}<input type="number" min="0" step=".05" value="${round(v)}" data-k="${k}"></label>`
const seg=(k,values,v)=>'<div class="seg">'+values.map(([value,l])=>B('set:'+k+':'+value,'',l,v===value?'on':'')).join('')+'</div>'
let wholeVideo=true
const neutral={exposure:0,contrast:0,shadows:0,highlights:0,warmth:0,tint:0,saturation:0}
const colorLooks={Neutral:{},Portrait:{exposure:4,contrast:6,shadows:7,highlights:-14,warmth:5,saturation:3},Film:{exposure:-2,contrast:11,shadows:10,highlights:-21,warmth:7,saturation:-13},Cool:{contrast:7,highlights:-12,warmth:-11,tint:2,saturation:-6}}
function autoColor(c){
 const el=pool.get(c.src)?.el
 if(!el||el.tagName==='VIDEO'&&el.readyState<2)return toast('Wait for the current frame to load.')
 const probe=document.createElement('canvas');probe.width=96;probe.height=54
 const ctx=probe.getContext('2d');ctx.drawImage(el,0,0,96,54)
 const rgb=ctx.getImageData(0,0,96,54).data
 editStudio(c,{...neutral,...colorStats(rgb)})
}
function colorStats(rgb){
 const light=[];let r=0,g=0,b=0,n=0
 for(let i=0;i<rgb.length;i+=4){
  const R=rgb[i],G=rgb[i+1],B=rgb[i+2],Y=.213*R+.715*G+.072*B
  light.push(Y)
  if(Y>115&&Y<238&&Math.max(R,G,B)-Math.min(R,G,B)<31){r+=R;g+=G;b+=B;n++}
 }
 light.sort((a,b)=>a-b)
 const pct=q=>light[Math.floor(q*light.length)]
 const value=(x,m)=>Math.round(cl(x,-m,m))
 return {exposure:value((120-pct(.57))*.38,25),contrast:value((195-pct(.95)+pct(.05))*.18,12),highlights:value((228-pct(.97))*.48,17),shadows:value((32-pct(.08))*.45,14),warmth:n>40?value((b-r)/n,13):0,tint:n>40?value((g-(r+b)/2)/n,10):0}
}
function studioTargets(c){
 return wholeVideo&&asset(c.src).type==='video'?p.clips.filter(q=>asset(q.src).type==='video'):[c]
}
function studioPanel(c){
 if(!c)return '<p>Add a talking-head clip to start.</p>'+B('import','Plus','Import media','primary')
 const f={...defaults,...c.studio}
 const choice=(a,l,on)=>B(a,'',l,on?'on':'')
 const tabs='<div class="seg studio-tabs">'+choice('stTab:room','Background',studioTab==='room')+choice('stTab:light','3 lights',studioTab==='light')+choice('stTab:color','Color',studioTab==='color')+'</div>'
 const slider=(k,name,min=0,max=100)=>range('st-'+k,name,f[k],min,max,1)
 const images=p.assets.filter(a=>a.type==='image'&&a.id!==c.src)
 const tile=(key,name,src)=>B('scene:'+key,'','<img alt="" src="'+E(src)+'"><span class="ellipsis">'+E(name)+'</span>'+(f.room===key?I('CircleCheck'):''),'scene'+(f.room===key?' chosen':''))
 const change=active(f)
 const scope=asset(c.src).type==='video'?'<div class="seg studioScope">'+choice('scope:all','Entire video',wholeVideo)+choice('scope:one','This clip',!wholeVideo)+'</div>':''
 let body=scope+tabs+'<div class="bar stclip"><strong class="ellipsis">'+E(asset(c.src).name)+'</strong>'+(change?B('compare','',compare?'Show edit':'Before',compare?'on':'outline'):'')+'</div>'
 if(studioTab==='room'){
  body+='<div class="seg">'+choice('scene:original','Original',f.room==='original')+choice('scene:blur','Blur room',f.room==='blur')+'</div>'
  body+=B('scene:dim','Camera','Dim my room',f.room==='dim'?'on':'soft')+'<small>Keep your real space with soft focus and light from below.</small>'
  if(f.room==='dim')body+=slider('dimming','Room darkness')+slider('uplight','Light from below')+slider('match','Light and depth')
  if(asset(c.src)?.type==='video')body+=B('calRoom','Images',p.roomRefs?.[c.src]?'Manage room calibration':'Calibrate empty room','outline')
  body+=B('scene:uplight','', '<span>Dark uplight</span>'+ (f.room==='uplight'?I('CircleCheck'):''),'uplight')
  if(f.room==='uplight')body+=slider('uplight','Light from below')+slider('match','Light and depth')+'<small>Blends a soft wall shadow with warm light on your shoulders. Pause to check edges. Detailed outlines may slow export.</small>'
  body+=B('scene:portrait','Camera','Natural depth',f.room==='portrait'?'on':'soft')+'<small>Keep your real room and lighting. Soften the background and darken the edges.</small>'
  body+='<div class="scenes">'+Object.entries(rooms).map(([key,name])=>tile(key,name,'studio/'+key+'.webp')).join('')+images.map(a=>tile('photo:'+a.id,a.name,a.thumb)).join('')+'</div>'
  body+=B('backgroundPhoto','Upload','Use my photo','outline')
  if(!['original','uplight'].includes(f.room))body+=slider('depth','Background blur',['blur','portrait'].includes(f.room)?2:0,16)
  if(!['original','portrait','blur','uplight','dim'].includes(f.room))body+=slider('match','Match room light')
  if(!['original','blur','portrait'].includes(f.room))body+=slider('distance','Distance from wall')+'<small>Higher values spread and soften the wall shadow. Edge light uses nearby room colors.</small>'
  if(f.room!=='original')body+=slider('trim','Clean up outline',0,75)
 }else if(studioTab==='color'){
  body+=B('autoColor','Sparkles','Auto correct','soft')+'<small>Use this frame to set exposure and white balance.</small>'
  body+='<div class="colorPresets">'+Object.keys(colorLooks).map(name=>B('grade:'+name,'',name,'outline')).join('')+'</div>'
  for(const [key,label] of Object.entries({exposure:'Exposure',contrast:'Contrast',shadows:'Shadows',highlights:'Highlights',warmth:'Temperature',tint:'Tint',saturation:'Saturation'}))body+=slider(key,label,-100,100)
 }else{
  body+='<div class="lightLooks">'+Object.entries(looks).map(([v,[name]])=>choice('look:'+v,name,f.tone===v)).join('')+'</div>'
  body+='<label>Key light position</label><div class="seg">'+choice('side:left','Left',f.side==='left')+choice('side:right','Right',f.side==='right')+'</div>'
  body+=slider('key','Key · main light')+slider('fill','Fill · shadow side')+slider('rim','Rim · edge light')
  body+='<small>Try Soft with a bright room. Match the key light to the brighter side of your face.</small>'
 }
 if(change&&studioTab!=='color')body+=slider('edge','Edge softness')
 body+='<small id="studioNote" role="status">'+E(studioError||(compare?'Original preview only. The edit will export.':change?'Preparing preview…':'For talking-head clips. Choose a room or try the three lights.'))+'</small>'
 if(change&&p.clips.filter(q=>asset(q.src).type==='video').length>1)body+=B('allStudio','CopyPlus','Copy setup to all clips','soft')
 if(change)body+=B('noStudio','','Reset Studio','outline')
 return body
}
function editStudio(c,values,background){
 if(!c)return
 const view=panel.querySelector('.body')?.scrollTop||0
 pause();push();compare=false;studioError='';epoch++
 if(background)p.assets.push(background)
 for(const target of studioTargets(c)){
  target.studio=values?{...defaults,...target.studio,...values}:undefined
  if(!active(target.studio)&&!values?.side)target.studio=undefined
 }
 showPanel()
 const body=panel.querySelector('.body');if(body)body.scrollTop=view
 button('undo').disabled=false;button('redo').disabled=true;draw();save()
}
async function importRoom(f){
 const c=at().c,q=p
 if(!f||!c)return
 pause()
 const a={id:id(),type:'image',duration:5,name:f.name.replace(/\.[^.]+$/,'')}
 const controller=new AbortController()
 progress('Adding background',()=>controller.abort())
 try{
  await attach(a,f,controller.signal)
  try{await query('files','put',f,a.id)}catch{a.temporary=true}
  if(controller.signal.aborted){
   if(!a.temporary)await query('files','delete',a.id).catch(()=>{})
   throw Error('Cancelled')
  }
  if(q.id!==p.id)return
  close();editStudio(c,{room:'photo:'+a.id,depth:2},a)
  if(a.temporary)toast('Storage full. Export before leaving.')
 }catch{close();release(pool.get(a.id));pool.delete(a.id);toast(controller.signal.aborted?'Cancelled':'Choose a readable JPG, PNG or WebP photo.')}
}
function showPanel(){
 let c=selected(),k=kind(c),h=tabs.find(r=>r[0]===tab)?.[2]||'Adjust clip',body='',tools=''
 if(tab==='studio'){
  h='Studio';body=studioPanel(at().c);tools=B('ai','ChevronLeft','','','Back to AI tools')
 }else if(tab==='media'){
  tools=B('grid','LayoutGrid','',list?'':'on','Grid view')+B('list','List','',list?'on':'','List view')
  body=(total()?B('insertHere','Plus','Insert here','primary wide'):'')+B('import','Upload','Import media','wide soft import')+`<div class="assets ${list?'list':''}">${p.assets.filter(a=>!a.take).map(a=>'<div class="mediaItem">'+B('add:'+a.id,'',`<span class="thumb">${a.type==='audio'?`<canvas data-wave="${a.id}"></canvas>`:`<img alt="" src="${E(a.thumb)}">`}${a.type!=='image'?`<span class="duration">${clock(Math.round(a.duration))}</span>`:''}</span><span class="filename">${I(({video:'Video',audio:'Music2',image:'Image'})[a.type])}<span class="ellipsis">${E(a.name)}</span></span>`,'tile')+B('forgetMedia:'+a.id,'Trash2','','bin','Remove '+a.name+' from project')+'</div>').join('')}</div>`
  if(total())body+=B('clearTimeline','Trash2','Clear timeline','outline clearLine')
  if(!p.assets.length)body+='<p>Import video, audio or photos. Your files stay on this device.</p>'
 }else if(tab==='text'){
  body=B('title','Plus','Add text','soft import')
  if(k==='text'){
   h=c.cap?'Edit caption':'Edit text'
   body+=`<label>Text<textarea data-k="text">${E(c.text)}</textarea></label><div class="row">${number('t','Start (s)',c.t)}${number('d','Length (s)',c.d)}</div>${range('size','Size',c.size,2.5,16,.5)}${seg('y',[[.18,'Top'],[.5,'Center'],[.82,'Bottom']],c.y)}${seg('color',[['#ffffff','White'],['#ffe045','Yellow'],['#8cf5df','Mint']],c.color)}${B('bg','','Background',c.bg?'on':'outline')}<small>Drag the text in the preview to position it.</small>${B('delete','Trash2','Delete text','outline warn')}`
  }else body+='<p>Add a title at the playhead, then drag it on the preview.</p>'+textList(p.texts)
 }else if(tab==='audio'){
  const m=p.music
  body=B('voiceClean','AudioLines',p.cleanVoice?'Studio voice · On':'Studio voice','outline')+B('importAudio','Plus','Import audio','soft import')+(m?`<strong class="ellipsis">${E(asset(m.src).name)}</strong>${range('vol','Music volume',m.vol,0,1)}${range('fade','Fade out (s)',m.fade,0,5,.1)}${range('t','Start (s)',m.t,0,Math.max(.01,total()-.1),.05)}${range('begin','Skip intro (s)',m.begin,0,m.end-.05,.05)}${B('remove','Trash2','Remove soundtrack','outline')}`:'<p>Mix one music or voice track with the sound in your clips.</p>')
  body+=p.assets.filter(a=>a.type==='audio'&&!a.take&&a.id!==m?.src).map(a=>B('add:'+a.id,'Music2',E(a.name),'option')).join('')
  if(at().c&&asset(at().c.src)?.type==='video'){
   const clip=at().c,a=asset(clip.src)
   body='<strong class="ellipsis">'+E(a.name)+'</strong><small>'+(a.audio===false?'No audio track in this file':a.demo?'Sample video · separate soundtrack':(a.codec?E(a.codec)+' · ':'')+'Clip volume '+Math.round(clip.vol*100)+'%')+'</small>'+
    (a.audio!==false&&!a.demo?((muted||p.silent||!clip.vol)?B('restoreAudio','Volume2','Restore sound','soft'):'')+B('clipAudio','Volume2','Adjust clip volume','outline')+B('line','AudioLines','Replace a line','soft'):'')+body
  }
 }else if(tab==='caps'){
  const subs=p.texts.filter(v=>v.cap)
  body=B('hinglish','AudioLines','Auto transcribe Hinglish','primary')+`<p>Paste your script in spoken order. AI estimates timing from pauses. Review the captions before exporting.</p><textarea rows="5" id="script" placeholder="Paste your script here…" aria-label="Script">${E(draft)}</textarea>${B('align','Sparkles','Time my script','primary')}${B('srt','FileUp','Import SRT or VTT','outline')}${B('caption','Plus','Add one caption','outline')}${subs.length?B('downloadSubs','Download','Download SRT','outline')+textList(subs):''}`
 }else if(tab==='ai'){
  const card=(a,n,l,d)=>B(a,'',`<i>${I(n)}</i><span><strong>${l}</strong><small>${d}</small></span>`,'card')
  body=card('director','Sparkles','AI Director','Choose a style and preview the full edit.')+card('hinglish','AudioLines','Hinglish voice edit','Transcribe, type a new line and preview it in your voice.')+card('quality','CircleCheck','YouTube quality check','Inspect sound, cuts and pacing before export.')+card('insertHere','Plus','Insert here','Add a recording, photo or video at the playhead.')+card('rollHere','Image','B-roll','Keep the narration and overlay a cutaway.')+card('conversation','Sparkles','Conversation edit','Voice-guided cuts, natural pauses and subtle reframing.')+card('transcript','Captions','Transcript & takes','Review repeated takes, fillers or cut by caption.')+card('retention','ScanLine','Retention & visuals','Find slow sections and places for B-roll.')+card('voiceClean','AudioLines','Studio voice',p.cleanVoice?'Cleanup enabled for export.':'Reduce rumble and quiet background noise.')+card('eyeContact','Eye','Eye contact · Beta','Set two points to correct small gaze offsets.')+card('matchClips','SlidersHorizontal','Match recordings','Match color and voice levels to the first video.')+card('line','AudioLines','Replace a line','Record a correction or reuse speech in your own voice.')+card('studio','Camera','Studio','Dark uplight, natural depth and three-point lighting.')+card('colors','Sparkles','Color grading','Correct exposure and white balance or choose a look.')+card('cover','Image','YouTube thumbnail','Turn this frame into a 16:9 cover with a headline.')+card('gaps','AudioLines','Tighten pauses','Find long gaps in speech and keep a natural breath.')+card('short','RectangleVertical','Find a Short','Pick a speech-rich section and make a vertical cut.')+card('frame','ScanFace','Smart framing','Center a vertical crop on a face in the current frame.')+card('caps','Captions','Time my script','Turn your script into editable, timed captions.')+card('punch','Focus','Punch in','Add a brief close-up at the playhead.')+'<small>AI runs on this device. Use footage with spoken audio for pause removal and script timing.</small>'
 }else if(k==='video'){
  const a=asset(c.src)
  body=(c.broll?B('removeRoll','Trash2','Remove B-roll only','outline'):'')+`<strong class="ellipsis">${E(a.name)}</strong>${B('removeClip','Trash2','Remove clip','outline warn')}${B('studio','Camera','Background & lights','soft')}<div class="row">${number('begin','In (s)',c.begin)}${number('end','Out (s)',c.end)}</div>${a.type!=='image'?range('vol','Volume',c.vol,0,2)+'<label>Speed</label>'+seg('speed',[[.5,'0.5×'],[1,'1×'],[1.5,'1.5×'],[2,'2×']],c.speed):''}${seg('fit',[[false,'Fill frame'],[true,'Fit inside']],c.fit)}${range('zoom','Zoom',c.zoom,1,3)}${range('x','Horizontal focus',c.x,0,1)}${range('y','Vertical focus',c.y,0,1)}<div class="row">${B('left','ChevronLeft','Earlier','outline')}${B('right','ChevronRight','Later','outline')}</div>${B('reset','','Reset adjustments','outline')}`
 }
 const adjusting=tab==='studio'||tab==='edit'
 const sessionKey=tab==='studio'?'studio':tab+'/'+sel
 if(!adjusting)panelStart=null
 else if(panelStart?.key!==sessionKey)panelStart={key:sessionKey,value:state(),back:back.slice(),forward:forward.slice()}
 const actions=adjusting?'<div class="editActions">'+B('discardPanel','','Cancel','outline')+B('donePanel','Check','Done','soft')+'</div>':''
 panel.innerHTML=`<div class="bar"><h2>${h}</h2><div class="row">${tools}${B('hidePanel','X','','mobile','Close panel')}</div></div>${actions}<div class="body ${tab==='media'?'':'stack'}">${body}</div>`
 panel.classList.toggle('open',mobile);$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.a===(tab==='studio'?'ai':tab)))
 button('duplicate').disabled=!c||k==='music';button('delete').disabled=button('edit').disabled=!c
 waves()
}
function textList(h){return h.slice().sort((a,b)=>a.t-b.t).map(v=>B('pick:'+v.id,'',`<span class="ellipsis">${E(v.text)}</span><small>${clock(v.t)}</small>`,'option')).join('')}
function select(key,open=false){
 sel=key
 if(compare){compare=false;epoch++;draw()}
 const k=kind(selected());if(open||tab==='edit'||tab==='text')tab=({video:'edit',text:'text',music:'audio'})[k]||'media'
 mobile=open;showPanel();$$('.clip').forEach(b=>b.classList.toggle('sel',b.dataset.id===key))
}
panel.oninput=e=>{
 const f=e.target,key=f.dataset.k
 if(f.id==='script'){draft=f.value;return}
 if(!key)return
 if(key.startsWith('st-')){
  const c=at().c;if(!c)return
  if(!f.dirty){pause();push();f.dirty=true}
  const field=key.slice(3),next={...defaults,...c.studio,[field]:+f.value}
  if(['key','fill','rim'].includes(field)&&next.tone==='off')next.tone='soft'
  for(const target of studioTargets(c)){
   const fx=target===c?next:{...defaults,...target.studio,[field]:+f.value}
   if(['key','fill','rim'].includes(field)&&fx.tone==='off')fx.tone='soft'
   target.studio=fx
  }
  compare=false;studioError='';epoch++
  $('#val-'+key).textContent=f.value
  draw();save();button('undo').disabled=false;button('redo').disabled=true;return
 }
 let c=tab==='audio'?p.music:selected(),v=f.value
 if(!f.dirty){pause();push();f.dirty=true}
 if(key!=='text'){
  if(v==='')return;v=+v
  if(key==='t')v=cl(v,0,total()-.05)
  if(key==='d')v=cl(v,.05,total()-c.t)
  if(key==='begin')v=cl(v,c.broll?c.begin:c.take?.begin||0,c.end-.08)
  if(key==='end')v=cl(v,c.begin+.08,c.broll?c.end:c.take?c.take.begin+asset(c.take.src).duration*c.take.speed:asset(c.src).type==='image'?600:asset(c.src).duration)
 }
 c[key]=v
 if(key==='vol')audioStatus()
 if(f.type==='range')$('#val-'+key).textContent=round(v)
 if(kind(c)==='text'){c.d=Math.min(c.d,total()-c.t);if(t<c.t||t>=c.t+c.d)seek(c.t)}
 if(kind(c)==='video'&&(key==='begin'||key==='end'))seek(start(c)+(key==='end'?len(c)-.04:0))
 timeline();draw();save();button('undo').disabled=false;button('redo').disabled=true
}
panel.onchange=e=>{if(e.target.dataset.k?.startsWith('st-')){
 const pos=panel.querySelector('.body').scrollTop
 showPanel();panel.querySelector('.body').scrollTop=pos;draw();return
 }if(e.target.dataset.k){e.target.dirty=false;if(e.target.type==='number')showPanel()}}
function move(c,i){if(i>=0&&i<p.clips.length&&p.clips[i]!==c)commit(()=>{p.clips.splice(p.clips.indexOf(c),1);p.clips.splice(i,0,c);t=start(c)})}
// All marks use timeline seconds, never source timestamps. Scrubbing in
// selection mode cannot reorder a clip or mutate the project.
let region=null
function setRegion(a,b){
 if(!region)return
 const lo=cl(Math.min(a,b),0,total()),hi=cl(Math.max(a,b),0,total())
 region.a=lo;region.b=hi;region.active=true
 paintRegion()
}
function paintRegion(){
 const bar=$('#rangeBar')
 bar.hidden=!region
 $('#tools').classList.toggle('choosing',!!region)
 seq.classList.toggle('choosing',!!region)
 const fill=$('#rangeFill')
 if(!region){if(fill)fill.hidden=true;return}
 const {a,b,active}=region
 const ok=active&&b-a>=.04-1e-7
 if(fill){
  fill.hidden=!active
  fill.style.left=a*scale+'px';fill.style.width=Math.max(1,(b-a)*scale)+'px'
 }
 for(const [key,v] of [['markIn',a],['markOut',b]]){
  const field=$('#'+key)
  if(document.activeElement!==field)field.value=v.toFixed(3).replace(/0$/,'')
 }
 $('#rangeHint').textContent=ok?clock(b-a,true)+' selected':active?'Tap the other end':'Drag or tap twice'
 button('cutRegion').disabled=button('hearRegion').disabled=!ok
}
function enterRegion(){
 if(!total())return toast('Add a video first.')
 pause();mobile=false;panelStart=null;tab='media';showPanel()
 region={a:t,b:t,active:false}
 paintRegion()
}
function leaveRegion(){region=null;paintRegion()}
function eraseRegion(){
 if(!region?.active||region.b-region.a<.04-1e-7)return
 const {a,b}=region,D=total(),before=state()
 const ranges=[]
 if(a>1e-7)ranges.push([0,a])
 if(b<D-1e-7)ranges.push([b,D])
 pause();leaveRegion()
 try{
  if(ranges.length){
   // Keep a separate backing track continuous. A late start moves with
   // the edit and a track starting within the cut begins at the join.
   const m=p.music;p.music=null
   keep(ranges)
   if(m){
    m.t-=cl(m.t-a,0,b-a)
    if(m.t<total())p.music=m
   }
   if(a>1e-7&&b<D-1e-7){
    const j=at(a).c,idx=p.clips.indexOf(j),l=p.clips[idx-1]
    if(l&&j){
     delete l.outSeam;delete j.inSeam;delete l.audioLead
     l.fadeOutAt=l.end;j.fadeInAt=j.begin
    }
   }
  }else{p.clips=[];p.texts=[];p.music=null}
  if(Math.abs(total()-(D-b+a))>.00001)throw Error('Could not verify the new length.')
  t=Math.min(a,total());sel=at().c?.id
  push(before);refresh();toast(clock(b-a,true)+' removed · Undo available')
 }catch(err){({p,t,sel}=before);refresh();info('Range unchanged',err.message)}
}
function markRegion(key){
 if(!region)enterRegion()
 if(!region)return
 pause()
 if(key==='in')setRegion(t,region.active&&region.b>t?region.b:t)
 else setRegion(Math.min(region.a,t),t)
}
function regionPointer(e){
 e.preventDefault()
 const x=position(e),initial={...region}
 const {a,b,active}=initial
 const handle=e.target.dataset.mark
 const complete=b-a>=.04
 const fixed=handle==='a'?b:handle==='b'?a:active&&!complete?a:complete&&Math.min(Math.abs(a-x),Math.abs(b-x))*scale<13?(Math.abs(a-x)<Math.abs(b-x)?b:a):x
 const from=handle==='a'?a:handle==='b'?b:x
 if(!handle){setRegion(fixed,x);seek(x)}
 let last=from
 const move=v=>{
  if(!region)return
  const bounds=scroll.getBoundingClientRect()
  if(v.clientX<bounds.left+12)scroll.scrollLeft-=16
  else if(v.clientX>bounds.right-12)scroll.scrollLeft+=16
  last=position(v)
  setRegion(fixed,last);seek(last)
 }
 capture(seq,e,move,v=>{
  if(!region)return
  if(v.type==='pointercancel'){region=initial;paintRegion();return}
  if(Math.abs(v.clientX-e.clientX)>3)move(v)
  if(handle&&Math.abs(v.clientX-e.clientX)<=3)seek(from)
 })
}
for(const id of ['markIn','markOut']){
 const field=$('#'+id)
 field.onchange=()=>{
  if(!region)return
  const v=field.valueAsNumber
  if(!Number.isFinite(v)){field.value=(id==='markIn'?region.a:region.b).toFixed(3);return}
  pause()
  const n=cl(v,0,total())
  if(id==='markIn')setRegion(n,region.active?Math.max(n,region.b):n)
  else setRegion(Math.min(region.a,n),n)
  field.value=n.toFixed(3);seek(n,true)
 }
}

function split(punch=false){
 if(punch&&at().c?.zoom>=3)return toast('Already at maximum zoom')
 const {c,a}=at(),x=t-a;if(!c||x>len(c)-.08||(!punch&&x<.08))return toast('Move the playhead inside a clip')
 commit(()=>{
  const end=punch?Math.min(x+2.25,len(c)):len(c),parts=[],part=slice(c,x,end)
  if(x>.000001)parts.push(slice(c,0,x))
  if(punch){part.zoom=Math.min(3,c.zoom*1.23);part.fit=false}
  parts.push(part);if(end<len(c)-.000001)parts.push(slice(c,end,len(c)))
  p.clips.splice(p.clips.indexOf(c),1,...parts);sel=part.id;mobile=false
 })
 if(!punch)toast('Split at '+clock(t,true)+' · Right clip selected')
}
function capture(el,e,move,up){
 const id=e.pointerId;el.setPointerCapture(id)
 const finish=v=>{if(v.pointerId===id){el.onpointermove=el.onpointerup=el.onpointercancel=null;up(v)}}
 el.onpointermove=v=>{if(v.pointerId===id)move(v)};el.onpointerup=el.onpointercancel=finish
}
const position=e=>cl((e.clientX-seq.getBoundingClientRect().left)/scale,0,total())
seq.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 pause()
 if(region)return regionPointer(e)
 const el=e.target.closest('.clip'),side=e.target.dataset.side,x=position(e)
 if(!el){
  const role=e.target.dataset.empty
  if(role)return run(role==='video'?'import':role==='text'?'title':'audio')
  seek(x);capture(seq,e,v=>seek(position(v)),()=>select(at().c?.id));return
 }
 const before=sel===el.dataset.id
 select(el.dataset.id)
 const c=selected(),k=kind(c),og=copy(c),old=state(),a=k==='video'?start(c):c.t
 let changed=false,target
 capture(seq,e,v=>{
  const dx=(v.clientX-e.clientX)/scale
  if(!changed&&Math.abs(dx*scale)<5)return
  changed=true
  if(k==='video'&&!side){el.style.transform='translateX('+dx*scale+'px)';el.style.opacity=.75;target=at(position(v)).c;return}
  if(k==='video'){
   if(side==='l')c.begin=cl(og.begin+dx*c.speed,c.broll?og.begin:c.take?.begin||0,c.end-.1*c.speed)
   else c.end=cl(og.end+dx*c.speed,c.begin+.1*c.speed,c.broll?og.end:c.take?c.take.begin+asset(c.take.src).duration*c.take.speed:asset(c.src).type==='image'?600:asset(c.src).duration)
   t=a+(side==='l'?0:len(c)-.05)
  }else if(k==='text'){
   if(side==='l'){c.t=cl(og.t+dx,0,og.t+og.d-.1);c.d=og.d+og.t-c.t}
   else if(side==='r')c.d=cl(og.d+dx,.1,total()-og.t)
   else c.t=cl(og.t+dx,0,total()-og.d)
   t=c.t
  }else{
   if(side==='l'){const d=cl(dx,-Math.min(og.t,og.begin),musicLen(og)-.1);c.begin=og.begin+d;c.t=og.t+d}
   else if(side==='r')c.end=cl(og.begin+musicLen(og)+dx,og.begin+.1,asset(c.src).duration)
   else c.t=cl(og.t+dx,0,total()-.1)
   t=c.t
  }
  timeline();seek(t)
 },()=>{
  if(!changed){seek(cl(x,a,a+(k==='video'?len(c):k==='text'?c.d:musicLen())-.005));if(k!=='video'||before&&!side&&e.pointerType==='mouse')select(c.id,true);return}
  if(k==='video'&&!side){if(target!==c)move(c,p.clips.indexOf(target));else timeline()}
  else{push(old);refresh()}
 })
}
// A completed tap is the playback gesture on touch screens.
let videoTap=false
C.onclick=()=>{if(videoTap){videoTap=false;play()}}
C.onpointercancel=()=>{videoTap=false}
C.onpointerdown=e=>{
 videoTap=false
 if(reviewEdit){videoTap=true;return}
 if(!e.isPrimary||e.button!==0)return
 const r=C.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*C.width,y=(e.clientY-r.top)/r.height*C.height
 const h=boxes.find(b=>Math.abs(b.x-x)<b.bw/2&&Math.abs(b.y-y)<b.bh/2)
 if(!h||playing){videoTap=true;return}
 const c=h.v,old=state(),u=c.x,v=c.y;let changed=false
 capture(C,e,z=>{changed=true;c.x=cl(u+(z.clientX-e.clientX)/r.width,0,1);c.y=cl(v+(z.clientY-e.clientY)/r.height,0,1);draw()},()=>{if(changed){push(old);refresh()}else select(c.id,true)})
}

function keep(ranges){
 verifyRanges(ranges,total())
 let clips=[],texts=[],dest=0
 for(const [a,b] of ranges){
  let x=0
  for(const c of p.clips){
   const lo=Math.max(a,x),hi=Math.min(b,x+len(c))
   if(hi-lo>1e-7)clips.push(slice(c,lo-x,hi-x))
   x+=len(c)
  }
  for(const h of p.texts){
   const lo=Math.max(h.t,a),hi=Math.min(h.t+h.d,b)
   if(hi-lo>.01)texts.push({...h,id:id(),t:dest+lo-a,d:hi-lo})
  }
  dest+=b-a
 }
 if(clips.length){p.clips=clips;p.texts=texts;sel=clips[0].id;t=0}
 const m=p.music
 if(m&&ranges.length===1){let a=ranges[0][0];m.begin+=Math.max(0,a-m.t);m.t=Math.max(0,m.t-a);if(!musicLen())p.music=null}
 mobile=false
}
async function speech(clips=p.clips){
 const inputs=[...new Set(clips.map(c=>asset(c.src)).filter(a=>a?.type==='video'&&!a.demo))]
 const controller=new AbortController(),signal=controller.signal
 let approx=false,missing=0,quiet=0
 const failed=[]
 const detector=speechDetector(signal)
 progress('Listening for speech',()=>{controller.abort();detector.stop();update(0,'Cancelling…')})
 try{
  for(const [i,a] of inputs.entries()){
   if(signal.aborted)throw Error('Cancelled')
   if(!analyses.has(a.id)){
    const item=pool.get(a.id)
    if(!item?.ready||!item.file)throw Error('Wait for '+a.name+' to finish loading, then try again.')
    const progress=(part,label)=>update((i+part)/inputs.length,label+' · '+a.name+' · '+Math.round(part*100)+'%')
    progress(0,'Opening sound track')
    const result=await analyzeTrack(item.file,a.duration,{progress,signal,detect:detector.detect})
    if(signal.aborted)throw Error('Cancelled')
    if(result.unreadable){failed.push(a);continue}
    analyses.set(a.id,result)
   }
   const result=analyses.get(a.id)
   if(result.missing)missing++
   if(result.peak===0)quiet++
   approx ||= result.approx
  }
  const timeline=mapSpeech(clips,analyses)
  const note=failed.length?'Skipped '+failed.map(a=>a.name).join(', ')+'. The audio codec could not be decoded on this device.':
   missing===inputs.length&&missing?'No embedded audio track.':
   quiet===inputs.length&&quiet?'The audio track contains silence.':
   approx?'Using approximate sound levels. Review each cut.':''
  return {...timeline,note,failed,missing}
 }finally{detector.stop();close()}
}
function align(script,spans){
 const lines=[]
 for(const row of script.trim().split(/\n/)){
  let l=''
  for(const w of row.split(/\s+/)){
   if(l&&(l.length+w.length>32||l.split(' ').length>=6)){lines.push(l);l=''}
   l=(l+' '+w).trim()
   if(l&&/[.!?।]$/.test(w)){lines.push(l);l=''}
  }if(l)lines.push(l)
 }
 const weights=lines.map(l=>Math.sqrt(l.length*l.split(/\s+/).length)),full=sum(weights),edges=[]
 let d=0,pos=0,last=0
 const times=spans.map(([a,b])=>{let s=d;d+=b-a;edges.push(d);return {s,a,b}})
 function locate(x,end){const r=times.find(e=>e.s+e.b-e.a>x+(end?-1:1)*.00001)||times.at(-1);return cl(r.a+x-r.s,r.a,r.b)}
 return lines.map((l,i)=>{
  pos+=weights[i]
  let target=pos/full*d,best=Math.min(.45,.38*Math.min(weights[i],weights[i+1]||0)*d/full),cut=target
  for(const e of edges)if(e>last&&e<d&&Math.abs(e-target)<best&&(i===lines.length-1||e<(pos+weights[i+1])/full*d)){best=Math.abs(e-target);cut=e}
  cut=i===lines.length-1?d:cl(cut,last+(d-last)/(lines.length-i)*.05,d-(lines.length-i-1)*Math.min(.04,d/lines.length*.5))
  const a=locate(last,false),b=locate(cut,true);last=cut
  return title(l,a,Math.min(total()-a,Math.max(.04,b-a)),true)
 })
}
function review(subs){
 if(!subs.length)return info('No captions found','Check that the captions fall within your video.')
 show('Review captions',`<p>Check these ${subs.length} timings. Apply replaces existing captions and keeps other titles.</p><div style="max-height:36dvh;overflow:auto">${subs.map(v=>`<p><small>${clock(v.t,true)}</small> ${E(v.text)}</p>`).join('')}</div>${B('apply','Captions','Apply captions','primary')}`,a=>{
  if(a!=='apply')return
  close();commit(()=>{p.texts=p.texts.filter(v=>!v.cap).concat(subs);sel=subs[0].id;t=subs[0].t;tab='text';p.hide=false;mobile=false;draft=''})
 })
}
function shortDialog(spans,limit=15){
 let best=-1,a=cl(t,0,total()-limit),b=Math.min(a+limit,total())
 for(let i=0;i<spans.length;i++){
  let start=Math.max(0,spans[i][0]-.12),voiced=0
  for(let j=i;j<spans.length&&spans[j][0]<start+limit;j++){
   const [x,y]=spans[j],end=Math.min(y+.18,total(),start+limit)
   voiced+=Math.min(end,y)-x
   const score=voiced/limit+.18*voiced/(end-start)+.12*(j===spans.length-1||spans[j+1][0]-y>.45)-.18*(y>end)
   if(score>best){best=score;a=start;b=end}
  }
 }
 show('Make a Short',`<div class="seg">${[15,30,60].map(n=>B('len:'+n,'',n+' sec',limit===n?'on':'')).join('')}</div><p>${spans.length?'Based on speech density and breaks. Check that the thought is complete.':'No spoken audio found. Using the playhead and available footage.'}</p><strong>${clock(a,true)} – ${clock(b,true)}</strong><p>Trim this timeline to the range and switch to 9:16. Undo restores the full edit.</p>${B('watch','Play','Preview range','outline')}${B('cut','RectangleVertical','Make vertical cut','primary')}`,action=>{
  if(action.startsWith('len:'))return shortDialog(spans,+action.split(':')[1])
  close()
  if(action==='watch'){seek(a,true);play(b,()=>shortDialog(spans,limit))}
  if(action==='cut')commit(()=>{keep([[a,b]]);p.ratio='9:16';for(const c of p.clips)c.fit=false})
 })
}
let faceReady
async function framing(){
 const c=at().c,el=pool.get(c.src)?.el
 if(!el||el.tagName==='VIDEO'&&(el.seeking||el.readyState<2))return toast('Wait for this frame to load, then tap Smart framing again.')
 let cancelled=false
 progress('Smart framing',()=>{cancelled=true;close()});update(.3,'Looking for a face in this frame…')
 let face,err=false,person=false
 try{
  const lib=await import('./ml/face-api.esm.js')
  if(!faceReady){await lib.tf.setBackend('cpu');await lib.tf.ready();await lib.nets.tinyFaceDetector.loadFromUri(new URL('./ml',import.meta.url).href);faceReady=true}
  const canvas=document.createElement('canvas'),u=el.videoWidth||el.naturalWidth,v=el.videoHeight||el.naturalHeight
  canvas.width=Math.round(420*u/Math.max(u,v));canvas.height=Math.round(420*v/Math.max(u,v))
  canvas.getContext('2d').drawImage(el,0,0,canvas.width,canvas.height)
  const faces=await lib.detectAllFaces(canvas,new lib.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.42}))
  const box=faces.sort((a,b)=>b.box.width-a.box.width)[0]?.box
  if(box)face=(box.x+box.width/2)/canvas.width
 }catch{err=true}
 if(cancelled)return
 if(face==null){
  try{
   update(.75,'Checking the position of the presenter…')
   const det=new Studio(),image=document.createElement('canvas')
   image.width=384;image.height=384
   image.getContext('2d').drawImage(el,0,0,384,384)
   const mask=await det.matte(image,c.id,t)
   let mass=0,cx=0
   for(let i=0;i<mask.length;i++){
    const value=Math.max(0,mask[i]-.5)*(1-(i>>8)/256)**2
    mass+=value;cx+=(i%256+.5)*value
   }
   if(mass>160){face=cx/mass/256;person=true}
  }catch{err=true}
 }
 if(cancelled)return
 let x=face??c.x
 show('Vertical framing',`<p>${person?'Centered on the presenter.':face!=null?'Centered on the largest face.':err?'Model unavailable. Set focus manually.':'No clear face found. Set focus manually.'} This fixed crop applies to the current clip. The project changes to 9:16.</p><canvas id="framed" width="270" height="480" style="height:min(32dvh,280px);margin:auto;border-radius:9px"></canvas><label>Horizontal focus<input type="range" id="focus" min="0" max="1" step=".005" value="${x}"></label>${B('apply','RectangleVertical','Apply 9:16 framing','primary')}`,a=>{
  if(a==='apply'){close();commit(()=>{p.ratio='9:16';Object.assign(c,{x,y:.5,zoom:1,fit:false});sel=c.id;mobile=false})}
 })
 const preview=()=>{x=+$('#focus').value;crop($('#framed').getContext('2d'),el,{x,y:.5,zoom:1})}
 $('#focus').oninput=preview;preview()
}
// Each move is anchored in the source clip so subsequent trims, splits and
// edits to earlier clips don't move a close-up away from the spoken phrase.
const styles={
 calm:{name:'Gentle',gap:1.75,breath:.72,space:70,amount:.024,duration:9},
 balanced:{name:'Natural',gap:1.22,breath:.53,space:46,amount:.037,duration:7.5},
 lively:{name:'Brisk',gap:.96,breath:.39,space:24,amount:.055,duration:5.6}
}
// Search near the preferred breath, not near the word. Penalize noisy
// neighbours too, since the exporter blends 18 ms on each side.
function quietPoint(target,lo,hi){
 const {c,a,s}=at(target)
 const data=analyses.get(c?.src),levels=data?.envelope
 if(!levels?.length)return target
 let best=Infinity,result=target
 const center=Math.floor(s*100),radius=Math.ceil(.14*c.speed*100)
 for(let k=Math.max(2,center-radius);k<=Math.min(levels.length-3,center+radius);k++){
  const source=k*.01+(data.zeros?.[k]??80)/16000
  const x=a+(source-c.begin)/c.speed
  if(x<lo||x>hi||source<c.begin+.02||source>c.end-.02)continue
  const loud=Math.max(levels[k-2],levels[k-1],levels[k],levels[k+1],levels[k+2])
  const score=Math.max(-78,loud)+Math.abs(x-target)*71
  if(score<best){best=score;result=x}
 }
 return result
}
function pauseCuts(gaps,style=styles.balanced){
 const cuts=[]
 for(const [a,b] of gaps){
  const start=a-.17,end=b+.17,d=end-start
  if(d<style.gap||start<0||end>total()+1e-6)continue
  const rest=style.breath+Math.min(.21,.084*(d-style.gap))
  const left=quietPoint(start+rest*.53,start+.185,start+rest*.53+.14)
  const right=quietPoint(end-rest*.47,end-rest*.47-.14,end-.175)
  if(right-left>.24)cuts.push([left,right])
 }
 return cuts
}
function cutPauses(cuts,adaptive=false){
 if(!cuts.length)return
 const duration=total(),ranges=[]
 let cursor=0
 for(const [a,b] of cuts){ranges.push([cursor,a]);cursor=b}
 ranges.push([cursor,duration])
 keep(ranges)
 let point=0,idx=0,removed=0
 for(let i=0;i<p.clips.length-1&&idx<cuts.length;i++){
  const l=p.clips[i],r=p.clips[i+1]
  point+=len(l)
  const [a,b]=cuts[idx]
  if(Math.abs(point-(a-removed))>.0001)continue
  if(l.src===r.src&&r.begin-l.end>.1){
   l.outSeam=r.inSeam=id();l.seamEnd=l.end;r.seamStart=r.begin
   const cue=adaptive?modulation(analyses.get(r.src),r.begin+.28*r.speed):null
   const lead=Math.min(.062,(r.begin-l.end)/5/Math.max(l.speed,r.speed))
   l.audioLead=cue?.score>.65?lead:cue?.score<-.65?-lead:0
  }
  removed+=b-a;idx++
 }
}
function strength(time,duration){
 const values=[]
 for(let x=time;x<time+duration&&x<total();x+=.08){
  const {c,s}=at(x),frame=analyses.get(c.src)?.features?.[Math.round(s/.08)]
  if(frame)values.push(frame[0])
 }
 return values.sort((a,b)=>a-b)[Math.floor(values.length*.55)]??null
}
function lineCuts(picks){
 const duration=total(),cuts=[]
 for(const {a,b} of picks.slice().sort((x,y)=>x.a-y.a)){
  if(!(a>=0&&b<=duration+.005&&b-a>=.045))throw Error('Each range must be at least 0.05 s and inside the video.')
  const end=Math.min(duration,b)
  if(cuts.length&&a<=cuts.at(-1)[1]+.001)cuts.at(-1)[1]=Math.max(end,cuts.at(-1)[1])
  else cuts.push([a,end])
 }
 const removed=sum(cuts.map(([a,b])=>b-a))
 if(!cuts.length||duration-removed<.1)throw Error('Choose a section to remove and keep at least 0.1 seconds.')
 return {cuts,removed}
}
function transcriptPreview(picks){
 const {cuts,removed}=lineCuts(picks),before=total(),original={p,t,sel,tab,mobile}
 try{
  p=copy(p)
  // If the user accepted an estimated word range, remove that token once
  // and reunite the surviving caption instead of repeating it across the seam.
  const edits=[]
  for(const pick of picks){
   const h=p.texts.find(v=>v.id===pick.id)
   if(!h||!pick.token||pick.a<h.t-.005||pick.b>h.t+h.d+.005)continue
   const wordList=h.text.trim().split(/\s+/u)
   wordList.splice(pick.token-1,1)
   edits.push({...h,text:wordList.join(' ')})
   p.texts=p.texts.filter(v=>v!==h)
  }
  // For transcript deletions the source handles may contain the removed
  // words. Fade in place instead of borrowing samples from those handles.
  const keepParts=[]
  let previous=0
  for(const [a,b] of cuts){if(a>previous)keepParts.push([previous,a]);previous=b}
  if(previous<before)keepParts.push([previous,before])
  keep(keepParts)
  const destination=x=>x-sum(cuts.map(([a,b])=>cl(x-a,0,b-a)))
  const joints=cuts.map(([a])=>destination(a))
  let offset=0
  for(const c of p.clips){
   if(joints.some(j=>Math.abs(offset-j)<.00001)){delete c.inSeam;c.fadeInAt=c.begin}
   offset+=len(c)
   if(joints.some(j=>Math.abs(offset-j)<.00001)){delete c.outSeam;c.fadeOutAt=c.end}
  }
  for(const v of edits){
   const d=destination(v.t+v.d)-destination(v.t)
   if(v.text&&d>.01)p.texts.push({...v,t:destination(v.t),d})
  }
  validateConversation(before,removed)
  showReview(original,{transcript:true,picks},clock(before,true)+' → '+clock(total(),true),cuts.length+' removal(s) · Check words near each cut')
  seek(Math.max(0,cuts[0][0]-.85))
 }catch(err){
  if(reviewEdit)finishReview(false)
  else ({p,t,sel,tab,mobile}=original)
  throw err
 }
}
async function transcriptForm(opt={}){
 pause()
 if(!p.texts.some(h=>h.cap))return show('Transcript editing','<p>Start with timed captions. Use Auto transcribe Hinglish in Captions, import SRT or VTT, or paste your script in Captions and use Time my script. Check the timing before removing words.</p>'+B('getCaps','Captions','Open Captions','primary'),a=>{
  if(a==='getCaps'){close();tab='caps';mobile=true;showPanel()}
 })
 if(!opt.transcript){
  try{await speech()}catch(err){if(err.message!=='Cancelled')info('Transcript',err.message);return}
 }
 const {rows,suggestions}=inspectLines(p.texts,strength)
 const html=rows.map((v,i)=>{
  const hint=suggestions.get(v.id),saved=opt.picks?.find(h=>h.id===v.id)
  const a=saved?.a??hint?.a??v.t,b=saved?.b??hint?.b??v.t+v.d
  return '<article class="takeRow" data-flag="'+(hint?'yes':'no')+'"><label class="choice"><input type="checkbox" id="remove'+i+'" '+(saved?'checked':'')+'><span>'+E(v.text)+'</span></label>'+
   (hint?'<small>'+E(hint.why)+(hint.estimate?' · estimated word time':'')+'</small>':'')+
   '<div class="takeTimes">'+B('listen:'+i,'Play','','outline','Listen to range')+'<input aria-label="From seconds" type="number" step=".01" id="cutA'+i+'" value="'+a.toFixed(3)+'"><span>–</span><input aria-label="To seconds" type="number" step=".01" id="cutB'+i+'" value="'+b.toFixed(3)+'">'+B('whole:'+i,'','Line','outline')+'</div></article>'
 }).join('')
 show('Transcript & takes','<small>Check what to remove. Times are in seconds. Suggestions use matching caption text, pace and voice level. Listen before cutting. Line selects the full caption range.</small>'+
 '<div class="seg">'+B('all','','All lines','on')+B('flagged','','Suggested · '+suggestions.size)+'</div><div class="takeList">'+html+'</div><small id="cutMsg">Filler timing is estimated from the words in each caption.</small>'+B('reviewCuts','Scissors','Preview removals','primary'),action=>{
  const [a,index]=action.split(':'),v=rows[index]
  const range=i=>({a:Number($('#cutA'+i).value),b:Number($('#cutB'+i).value)})
  try{
   if(a==='all'||a==='flagged'){
    for(const el of $$('.takeRow'))el.hidden=a==='flagged'&&el.dataset.flag==='no'
    button('all').classList.toggle('on',a==='all');button('flagged').classList.toggle('on',a==='flagged');return
   }
   if(a==='whole'){
    $('#cutA'+index).value=v.t;$('#cutB'+index).value=v.t+v.d;$('#remove'+index).checked=true;return
   }
   if(a==='listen'){
    if(playing){pause();return}
    const {a:from,b:to}=range(index)
    if(from<0||to<=from||to>total()+.005)throw Error('Check your selected times.')
    seek(from);return play(Math.min(total(),to))
   }
   if(a!=='reviewCuts')return
   const picks=[]
   rows.forEach((v,i)=>{
    if(!$('#remove'+i).checked)return
    const r=range(i),hint=suggestions.get(v.id)
    const token=hint?.estimate&&Math.abs(r.a-hint.a)+Math.abs(r.b-hint.b)<.045?hint.token:null
    picks.push({...r,id:v.id,token})
   })
   lineCuts(picks);close();transcriptPreview(picks)
  }catch(err){if($('#cutMsg'))$('#cutMsg').textContent=err.message;else info('Transcript',err.message)}
 })
}
async function retention(){
 if(!total())return toast('Add a video first.')
 pause()
 try{
  const analysis=await speech(),notes=reviewNotes(analysis,p.texts,total())
  const timed=p.texts.some(v=>v.cap)
  show('Retention & visuals','<small>Editorial suggestions from speech breaks'+(timed?' and your timed captions.':' only. Add captions for topic-specific visuals.')+' These are not YouTube audience measurements.</small>'+
   (analysis.note?'<small>'+E(analysis.note)+'</small>':'')+
   (notes.length?notes.map((r,i)=>'<article class="takeRow"><strong>'+clock(r.t)+' · '+E(r.kind)+'</strong><div>'+E(r.msg)+'</div><div class="row">'+B('jump:'+i,'Play','Go to moment','outline')+(r.visual?B('overlay:'+i,'Image','Add B-roll','soft'):'')+'</div></article>').join(''):'<p>No clear pacing flags in the available speech. Add timed captions to review specific lines.</p>'),action=>{
    const [a,k]=action.split(':'),r=notes[k]
    if(!r)return
    close();seek(r.t,true);select(at().c?.id)
    if(a==='overlay')insertDialog(true)
   })
 }catch(err){if(err.message!=='Cancelled')info('Retention review',err.message)}
}
function studioVoice(){
 if(!total())return toast('Add a video first.')
 pause()
 show('Studio voice','<p>Reduce low rumble, soften quiet room noise and short echo tails, and gently compress loud syllables. Music stays separate. Heavy reverb may remain.</p><small>Cleanup is heard in the sample and frame export. Timeline playback uses your original audio.</small>'+
 '<audio controls hidden id="voiceSample"></audio>'+B('hear','Play','Hear cleaned sample','outline')+'<small id="voiceHint">Up to eight seconds from the playhead.</small>'+
 B('change','Check',p.cleanVoice?'Turn cleanup off':'Enable for export','primary'),async a=>{
  if(a==='change'){close();return commit(()=>{p.cleanVoice=!p.cleanVoice})}
  if(a!=='hear')return
  const {c,s}=at(),player=$('#voiceSample'),label=$('#voiceHint')
  try{
   if(c.take||asset(c.src).type!=='video'||c.end-s<.15)throw Error('Choose a spoken section in the original video.')
   button('hear').disabled=true;label.textContent='Preparing sample…'
   const {extract,prepareLine}=await import('./retake.js?v=8')
   const buffer=await extract(pool.get(c.src).file,s,Math.min(c.end,s+8))
   if(!player.isConnected)return
   cleanSpeech(buffer,{floor:voiceProfile(analyses.get(c.src))?.floor??-51})
   if(player.src)URL.revokeObjectURL(player.src)
   player.src=URL.createObjectURL(prepareLine(buffer,buffer.duration,true))
   player.hidden=false;label.textContent='Cleaned sample · original clip speed';player.play().catch(()=>{})
  }catch(err){label.textContent=err.message}
  finally{if(player.isConnected)button('hear').disabled=false}
 })
}
async function frameStats(a,second){
 const lib=await import('./mux.js'),file=pool.get(a.id)?.file
 if(!file)throw Error('Wait for '+a.name+' to load.')
 const input=new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(file)})
 let sample
 try{
  const track=await input.getPrimaryVideoTrack()
  const sink=new lib.VideoSampleSink(track)
  sample=await sink.getSample((await track.getFirstTimestamp())+second)
  if(!sample)throw Error('No sample from '+a.name)
  const frame=document.createElement('canvas');frame.width=96;frame.height=54
  const g=frame.getContext('2d');sample.draw(g,0,0,96,54)
  return colorStats(g.getImageData(0,0,96,54).data)
 }finally{sample?.close();input.dispose()}
}
async function matchClips(){
 const sources=sourceChoices().filter(a=>!a.demo)
 if(sources.length<2)return info('Match recordings','Import two or more separate videos first. The first recording sets the reference.')
 show('Match recordings','<p>Use the first recording as a reference for exposure, white balance and voice level. Sample one frame per recording. Keep your existing backgrounds.</p><small>Reference · '+E(sources[0].name)+'</small>'+B('match','Sparkles','Preview matching','primary'),async action=>{
  if(action!=='match')return
  close();let original,cancelled=false
  try{
   await speech()
   progress('Comparing recordings',()=>{cancelled=true;update(0,'Cancelling…')})
   const values=[]
   for(const [i,a] of sources.entries()){
    const c=p.clips.find(c=>c.src===a.id)
    update(i/sources.length,a.name)
    const color=await frameStats(a,c.begin+Math.min(.8,(c.end-c.begin)*.4))
    if(cancelled){close();return}
    values.push({color,profile:voiceProfile(analyses.get(a.id))})
   }
   close();original={p,t,sel,tab,mobile};p=copy(p)
   const ref=values[0],reference=p.clips.find(c=>c.src===sources[0].id)
   let n=0
   for(const c of p.clips){
    const idx=sources.findIndex(a=>a.id===c.src)
    if(idx<1)continue
    const {color,profile}=values[idx],fields={}
    for(const key of ['exposure','warmth','tint','contrast','highlights','shadows'])
     fields[key]=cl((reference.studio?.[key]||0)+color[key]-ref.color[key],-35,35)
    c.studio={...defaults,...c.studio,...fields}
    if(profile&&ref.profile&&!c.take&&c.vol&&reference.vol){
     c.vol=Math.min(2,matchLevel(profile,ref.profile.level+20*Math.log10(reference.vol)));n++
    }
   }
   showReview(original,{matching:true},sources.length+' recordings','Color matched · '+n+' clips with voice level changes')
   seek(start(p.clips.find(c=>c.src===sources[1].id)))
  }catch(err){if(reviewEdit)finishReview(false);else if(original)({p,t,sel,tab,mobile}=original);close();if(!cancelled&&err.message!=='Cancelled')info('Matching unavailable',err.message)}
 })
}

function gazeDialog(){
 pause()
 const {c,s}=at(),el=pool.get(c?.src)?.el
 if(!el||c.broll||el.tagName!=='VIDEO'||el.readyState<2||el.seeking)return toast('Pause on a clear video frame of your face.')
 show('Eye contact · Beta','<small>For a steady talking-head shot. Tap the center of each pupil. Use a small correction. Tracking skips uncertain frames. You can use these points across cuts from the same recording.</small><canvas id="eyeFrame"></canvas><small id="eyeNote">Tap the first eye.</small>'+
 '<label>Left / right<input type="range" min="-1" max="1" step=".05" value="0" id="eyeX"></label><label>Up / down<input type="range" min="-1" max="1" step=".05" value="-0.55" id="eyeY"></label><div class="row">'+B('again','','Reset points','outline')+B('before','','Original','outline')+'</div>'+B('adjustEyes','Check','Apply to clip','primary')+(p.clips.filter(q=>q.src===c.src).length>1?B('eyesSource','CopyPlus','Apply across this recording','soft')+(p.clips.some(q=>q.src===c.src&&q.gaze)?B('clearSource','','Remove across recording','outline'):''):'')+(c.gaze?B('clearGaze','','Remove correction','outline'):''),action=>{
  if(action==='clearSource'||action==='eyesSource'&&fx){
   close();return commit(()=>{
    for(const q of p.clips)if(q.src===c.src){
     if(action==='clearSource')delete q.gaze
     else q.gaze=copy(fx)
    }
   })
  }
  if(action==='clearGaze'){close();return commit(()=>{delete c.gaze})}
  if(action==='again'){points=[];fx=null;original=false}
  if(action==='before'){original=!original;button('before').textContent=original?'Correction':'Original'}
  if(action==='adjustEyes'&&fx){close();return commit(()=>{c.gaze=fx;mobile=false})}
  render()
 })
 const frame=$('#eyeFrame'),context=frame.getContext('2d',{willReadFrequently:true})
 frame.width=C.width;frame.height=C.height
 let points=[],fx=null,original=false
 function render(){
  const view=crop(context,el,animated(c,s))
  const message=$('#eyeNote')
  button('adjustEyes').disabled=true
  if(button('eyesSource'))button('eyesSource').disabled=true
  if(points.length===2){
   try{
    fx={eyes:calibrate(context,points,view.rect),x:+$('#eyeX').value,y:+$('#eyeY').value}
    if(!original&&!gazeFrame(context,fx,view.rect))throw Error('Tracking uncertain. Tap again on a clearer frame.')
    message.textContent=original?'Original frame':'Corrected frame · inspect before applying'
    button('adjustEyes').disabled=false
    if(button('eyesSource'))button('eyesSource').disabled=false
   }catch(err){fx=null;points=[];message.textContent=err.message}
  }else{
   message.textContent=points.length?'Tap the other eye.':'Tap the first eye.'
   for(const p of points){context.beginPath();context.arc(p.x,p.y,10,0,Math.PI*2);context.lineWidth=3;context.strokeStyle='cyan';context.stroke()}
  }
 }
 frame.onclick=e=>{
  const r=frame.getBoundingClientRect()
  if(points.length===2){points=[];fx=null}
  points.push({x:(e.clientX-r.left)/r.width*frame.width,y:(e.clientY-r.top)/r.height*frame.height})
  original=false;button('before').textContent='Original';render()
 }
 $('#eyeX').oninput=$('#eyeY').oninput=render;render()
}

function dropCutaways(items){
 for(const a of items){
  release(pool.get(a.id));pool.delete(a.id)
  if(!a.temporary)collectUnused([a.id])
 }
}
async function loadCutaways(files,items){
 if(!files?.length)return
 const controller=new AbortController()
 progress('Preparing cutaways',()=>{controller.abort();update(0,'Cancelling…')})
 try{
  for(const [i,file] of files.entries()){
   const type=fileType(file)
   if(!['image','video'].includes(type))throw Error('Choose only videos and photos as cutaways.')
   const a={id:id(),type,duration:5,name:file.name}
   items.push(a);update(i/files.length,file.name)
   await attach(a,file,controller.signal)
   try{await query('files','put',file,a.id)}catch{a.temporary=true}
   if(controller.signal.aborted)throw Error('Cancelled')
  }
 }finally{close()}
}
function coverJumps(media,mode,lines=[]){
 const seams=[],occupied=[],D=total()
 let edge=0
 for(const [i,c] of p.clips.entries()){
  const r=p.clips[i+1]
  if(c.broll||c.take||asset(c.src).type==='image')occupied.push([edge,edge+len(c)])
  edge+=len(c)
  if(!r||edge<1.1||D-edge<.85)continue
  const gap=r.begin-c.end
  if(c.src===r.src&&gap>.09&&!c.take&&!r.take)
   seams.push({t:edge,score:Math.min(3,gap)+Math.abs(c.audioLead||0)*4})
 }
 if(lines.length){
  for(const v of lines){
   if(v.example&&v.a>1.1&&v.a<D-1.5&&!v.aside)seams.push({t:v.a,score:3.5})
  }
  for(const cue of seams){
   if(lines.some(q=>q.a<cue.t+1&&q.b>cue.t-.55&&(q.answer||q.aside||q.role==='Takeaway'||q.question)))cue.protect=true
  }
 }
 const spacing=mode==='lively'?12:mode==='calm'?30:20,chosen=[]
 for(const cue of seams.sort((a,b)=>b.score-a.score)){
  if(chosen.length>=media.length)break
  if(cue.protect)continue
  if(occupied.some(([a,b])=>cue.t+2.7>a&&cue.t-.8<b)||chosen.some(x=>Math.abs(x-cue.t)<spacing))continue
  chosen.push(cue.t)
 }
 const applied=[]
 chosen.sort((a,b)=>a-b).forEach((at,i)=>{
  const a=media[i],d=Math.min(a.duration,mode==='calm'?3.25:mode==='lively'?1.85:2.65,D-at+.38)
  if(d<.5)return
  const from=at-Math.min(.55,d*.3)
  p.assets.push(a)
  layOver(from,a,d)
  applied.push(a)
 })
 return applied
}

function directorForm(opt={}){
 pause()
 if(!total())return toast('Import a video to use AI Director.')
 let files=opt.files||[]
 const {warning,seconds}=checkTimeline()
 const check=(k,label,v)=>'<label class="choice"><input type="checkbox" id="dir'+k+'" '+(v?'checked':'')+'>'+label+'</label>'
 const presets=Object.entries(treatments).map(([key,d])=>'<label><input type="radio" name="treatment" value="'+key+'" '+((opt.director||'intimate')===key?'checked':'')+'><span><strong>'+d.name+'</strong><small>'+d.hint+'</small></span></label>').join('')
 show('AI Director',(opt.guided?'<small class="journey">Imported &nbsp; / &nbsp; <b>Choose a style</b> &nbsp; / &nbsp; Review &amp; export</small>':'')+'<small>'+humanDuration(seconds)+' · On-device speech analysis</small>'+
 (p.assets.some(a=>a.temporary)?'<p class="timelineWarning">Storage unavailable. Export before closing Cutroom.</p>':'')+
 (warning?'<p class="timelineWarning">Repeated footage detected. This edits the current timeline. To start from one recording, choose Conversation edit → Original.</p>':'')+
 '<div class="treatments">'+presets+'</div>'+
 check('words','Follow the words · Story map',opt.words??(p.texts.some(t=>t.cap)||voiceRows().length>0))+
 '<small>Connects questions, answers and recurring topics. Protects quieter passages and favors examples for cutaways. With no text, it first transcribes Hinglish locally (about 115 MB on first use).</small>'+
 B('direct','Sparkles','Preview edit','primary')+(opt.guided?B('manualEdit','','Edit manually','outline'):'')+'<details class="dirOptions" '+(opt.guided?'':'open')+'><summary>Customize edit</summary><div class="dirChecks">'+check('trim','Tighten pauses',opt.trim??true)+check('motion','Reframe',opt.motion??true)+check('grade','Style color',opt.grade??false)+check('clean','Studio voice',opt.clean??false)+check('highlight','Style captions',opt.highlight??!!(draft.trim()||p.texts.some(x=>x.cap)))+check('level','Match levels',opt.level??true)+'</div>'+
 '<small>Color replaces existing grade controls. Voice cleanup runs on frame export. Caption emphasis uses timed captions or your script. Review suggested takes separately in Transcript.</small>'+
 '<input id="dirFiles" hidden type="file" multiple accept="video/*,image/*">'+B('chooseRolls','Image','Cover jump cuts with B-roll','outline')+'<small id="rollCount">'+(files.length?files.length+' selected':'Optional · Choose cutaways in story order. Only suitable cuts get an overlay.')+'</small>'+
 '<label>Opening title (optional)<input maxlength="64" id="dirTitle" value="'+E(opt.headline||'')+'"></label></details>',a=>{
  if(a==='manualEdit')return close()
  if(a==='chooseRolls')return $('#dirFiles').click()
  if(a!=='direct')return
  const director=$('input[name=treatment]:checked').value,d=treatments[director]
  const choices={director,words:$('#dirwords').checked,guided:opt.guided,files,mode:d.mode,adaptive:true,headline:$('#dirTitle').value.trim()}
  for(const k of ['trim','motion','grade','clean','level','highlight'])choices[k]=$('#dir'+k).checked
  close();startConversation(choices)
 })
 $('#dirFiles').onchange=e=>{
  files=Array.from(e.target.files).slice(0,12)
  $('#rollCount').textContent=files.length+' selected · up to 12 per pass'
 }
}
function applyTreatment(opt,stats){
 const d=treatments[opt.director],profiles=new Map()
 let adjusted=0,painted=0
 for(const c of p.clips){
  if(asset(c.src).type!=='video')continue
  if(opt.grade){
   c.studio={...defaults,...c.studio,...neutral,...colorLooks[d.look]}
   painted++
  }
  if(!opt.level||c.take||!c.vol)continue
  if(!profiles.has(c.src))profiles.set(c.src,voiceProfile(analyses.get(c.src)))
  const profile=profiles.get(c.src)
  if(profile){
   c.vol=Math.min(2,matchLevel(profile));adjusted++
  }
 }
 if(painted)stats.push(d.look+' color')
 if(adjusted)stats.push('Voice levels matched')
 if(opt.clean){p.cleanVoice=true;stats.push('Studio voice on export')}
 if(opt.director==='teach'&&opt.highlight&&!p.hide){
  p.texts=p.texts.filter(v=>!v.chapter)
  let next=8,count=0
  for(const h of p.texts.filter(v=>v.cap).sort((a,b)=>a.t-b.t)){
   if(h.t<next||h.text.length>54||!/(\?|पहले|चरण|step |part |first|second|finally)/iu.test(h.text))continue
   if(p.texts.some(v=>!v.cap&&v.t<h.t+3&&v.t+v.d>h.t))continue
   const text=h.text.match(/(?:step|part)\s+\d+/i)?.[0]
   if(!text)continue
   p.texts.push({...title(text,h.t,Math.min(2.6,total()-h.t)),chapter:true,y:.12,size:4.8,bg:true})
   count++;next=h.t+24
  }
  if(count)stats.push(count+' step labels')
 }
}
function conversationForm(options={}){
 pause()
 const {videos,seconds,repeats,over,warning}=checkTimeline()
 if(!videos.length)return toast('Import a video first')
 const {mode='balanced',trim=true,motion=true,adaptive=true,highlight=true,headline=''}=options
 const check=(id,label,on)=>`<label class="choice"><input id="${id}" type="checkbox" ${on?'checked':''}>${label}</label>`
 const multiple=warning||videos.length>1||p.clips.length>1||Math.abs(seconds-videos[0].duration)>.1
 const source=options.source??(warning&&videos.every(a=>a.name===videos[0].name&&a.bytes===videos[0].bytes)&&seconds>videos[0].duration*1.3?videos[0].id:'')
 const select=multiple?`<label>Footage to edit<select id="scope"><option value="">Current timeline · ${humanDuration(seconds)}</option>${videos.map(a=>`<option value="${a.id}" ${source===a.id?'selected':''}>Original · ${E(a.name)} · ${humanDuration(a.duration)}</option>`).join('')}</select></label>
 <small id="scopeNote"></small>`:'<strong>Video · '+humanDuration(seconds)+'</strong>'
 const alert=warning?`<p class="timelineWarning">${over?'A clip extends past its video.':'The timeline repeats footage.'} Timeline length is ${humanDuration(seconds)}. Choose an original below to start from a single copy.</p>`:''
 show('Conversation edit',`${alert}${select}
 <div class="pace">${Object.entries(styles).map(([key,v])=>`<label><input type="radio" name="pace" value="${key}" ${key===mode?'checked':''}><span>${v.name}</span></label>`).join('')}</div>
 <div class="choices">${check('tight','Shorten long pauses',trim)}${check('adaptive','Voice-guided cuts',adaptive)}${check('moves','Subtle reframing at speech breaks',motion)}${check('emphasis','Style timed captions',highlight)}</div>
 <small>Pitch, volume and vocal texture guide when the picture cuts and when the next voice enters. Captions use your timed lines or pasted script.</small>
 <label>Opening title (optional)<input type="text" id="headline" maxlength="64" placeholder="What changed my mind" value="${E(headline)}"></label>
 ${B('previewEdit','Sparkles','Preview edit','primary')}`,a=>{
  if(a!=='previewEdit')return
  const options={source:multiple?$('#scope').value:'',mode:$('input[name=pace]:checked').value,trim:$('#tight').checked,motion:$('#moves').checked,adaptive:$('#adaptive').checked,highlight:$('#emphasis').checked,headline:$('#headline').value.trim()}
  close();startConversation(options)
 })
 if(multiple){
  const el=$('#scope')
  el.onchange=()=>$('#scopeNote').textContent=el.value?'One full recording at normal speed. This preview leaves out other clips, text and music. Cancel restores the timeline.':'Use all current cuts, clips, titles and audio.'
  el.onchange()
 }
}
// Time cues are computed again after ripple edits. Use words only in the
// timed range. Never infer a speaker's emotional state or drop a sentence.
function beats(){
 const captions=p.texts.filter(t=>t.cap&&t.d>0).map(t=>({a:t.t,b:t.t+t.d,text:t.text}))
 const lines=captions.length?captions:voiceRows()
 return tagLines(lines)
}
function storyPlan(lines,duration){
 return planStory(lines,duration,time=>{
  const source=at(time)
  return source.c&&!source.c.take?modulation(analyses.get(source.c.src),source.s):null
 })
}
function storyIndex(lines){
 return lines.filter(v=>v.role).map(v=>{
  const {c,s}=at(v.a)
  const moving=c?.moves?.some(([a,d])=>s>=a-.4&&s<a+d)
  const reason=c?.broll?'Cutaway':moving?'Reframe':v.aside?'Hold shot':v.role==='Callback'?'Returns to '+v.callback.slice(0,2).join(', '):v.role==='Answer'?'Follows a question':v.change?'Topic change':''
  return {time:v.a,role:v.role,text:v.text,reason}
 })
}
function storyMap(){
 const chapters=reviewEdit?.options.chapters
 if(!chapters?.length)return
 pause()
 show('Story map','<small>Estimated from your timed words, repeated topics and changes in voice. Tap a moment to review it in the edit.</small><div class="storyList">'+chapters.map((v,i)=>B('chapter:'+i,'','<small>'+clock(v.time,true)+'</small><span><strong>'+E(v.role)+'</strong>'+(v.reason?' · '+E(v.reason):'')+'<br>'+E(v.text)+'</span>','dubRow')).join('')+'</div>'+B('close','','Back to preview','primary'),a=>{
  const item=chapters[+a.split(':')[1]]
  if(!item)return
  close();seek(Math.max(0,item.time-.35),true);sel=at().c?.id
 })
}

function storyGaps(cuts,lines,stats){
 let holds=0,safe=0
 const out=[]
 for(const [a,b] of cuts){
  if(lines.some(v=>v.words?.some(w=>w.a<b&&w.b>a&&w.b-w.a<1.6))){
   safe++;continue
  }
  const line=lines.find(v=>v.b<=a+.12&&v.b>a-1.05&&(v.question||v.quiet||v.aside||v.role==='Takeaway'))
  const next=lines.find(v=>v.a>=b-.1&&v.a<b+1.05)
  const lead=next&&(next.change||next.role==='Takeaway'||next.role==='Callback')
  if(!line&&!lead){out.push([a,b]);continue}
  holds++
  const reserve=line?.quiet||line?.aside ? .86 : line?.question ? .56 : .38
  if(b-a>reserve+.24)out.push([a+reserve*.63,b-reserve*.37])
 }
 if(holds)stats.push(holds+' pauses held for emphasis')
 if(safe)stats.push(safe+' cuts skipped near spoken words')
 return out
}

function buildConversation(opt,analysis){
 const style=opt.director==='cinema'?{...styles.balanced,gap:1.9,breath:.82,space:53,duration:10}:styles[opt.mode],stats=[],before=total()
 let cuts=opt.trim?pauseCuts(analysis.gaps,style):[]
 const story=opt.director&&opt.words
 if(story){
  const phrases=storyPlan(beats(),before)
  if(phrases.length){
   cuts=storyGaps(cuts,phrases,stats)
   stats.push(phrases.length+' lines reviewed')
  }else stats.push('No timed text available')
 }
 const removed=sum(cuts.map(([a,b])=>b-a))
 if(cuts.length){
  cutPauses(cuts,opt.adaptive)
  const leads=p.clips.filter(c=>c.outSeam&&c.audioLead>0).length,tails=p.clips.filter(c=>c.outSeam&&c.audioLead<0).length
  if(leads)stats.push(leads+' audio-first')
  if(tails)stats.push(tails+' picture-first')
  stats.push(cuts.length+' pause'+(cuts.length===1?'':'s')+' shortened')
 }
 validateConversation(before,removed)
 const {spans}=mapSpeech(p.clips,analyses)
 const lines=story?storyPlan(beats(),total()):[]
 const emphasis=lines.filter(v=>v.importance>=.8&&!v.aside&&v.score>-.7)
 if(story){
  const links=lines.filter(v=>v.answer).length,returns=lines.filter(v=>v.role==='Callback').length
  if(links)stats.push(links+' question–answer pairs')
  if(returns)stats.push(returns+' returning topics')
 }
 let n=0,next=style.space*.4,offset=0,marked=0
 // Only change composition on a real phrase boundary. Prefer persistent
 // framing over bouncing in and out on a timer. Never stack over a punch.
 for(const c of p.clips){
  if(!opt.director||opt.motion)delete c.moves
  const finish=offset+len(c)
  if(opt.motion&&!c.broll&&!c.take&&asset(c.src).type==='video'&&!c.fit&&c.zoom<=1.06&&finish>next){
   const moves=[]
   for(let i=1;i<spans.length;i++){
    const [a,b]=spans[i],pause=a-spans[i-1][1]
    if(a>=finish)break
    if(a<offset||pause<.42||a<next||b-a<1.25)continue
    const cue=opt.adaptive?modulation(analyses.get(c.src),c.begin+(a-offset)*c.speed):null
    const line=lines.find(v=>v.a<a+.68&&v.b>a-.12)
    const focus=line&&(line.importance>=.78||line.example&&opt.director==='teach')
    if(line?.aside||cue&&cue.level<-6)continue
    // Save a reframe for a stronger upcoming payoff, respecting spacing.
    if(!focus&&emphasis.some(v=>v.a>a+.6&&v.a<a+style.space*.62&&v.a<finish-2.6))continue
    if(opt.adaptive&&(!cue||cue.score<(focus ? .38-line.importance*.65 : .45)))continue
    const from=Math.max(offset,a-.2)
    let until=-1
    for(let j=i;j<spans.length&&spans[j][0]<finish;j++){
     const stop=spans[j][1],gap=(spans[j+1]?.[0]??finish)-stop
     if(stop-from>=style.duration*.72&&gap>.35){until=Math.min(finish,stop+.19);break}
    }
    if(until<0&&finish-from>=2.55&&finish-from<=style.duration*1.5)until=finish
    if(until<0||until-from>style.duration*2.4)continue
    if(lines.some(v=>v.a>=a+.5&&v.a<until&&v.aside))continue
    const boost=style.amount*(p.ratio==='9:16'?.64:1)*(line?.role==='Question'?.76:line?.role==='Takeaway'?1.12:1)
    const type=!line?.answer&&cue?.score>1.6&&from-offset<.5&&c.inSeam?'cut':'hold'
    moves.push([type==='cut'?c.begin:c.begin+(from-offset)*c.speed,(until-(type==='cut'?offset:from))*c.speed,boost,type])
    if(focus)marked++
    n++;next=until+style.space
   }
   if(moves.length)c.moves=moves
  }
  offset=finish
 }
 if(marked)stats.push(marked+' reframes at a story cue')
 if(n)stats.push(n+' gentle reframe'+(n===1?'':'s'))
 if(!opt.director||opt.headline)p.texts=p.texts.filter(v=>!v.intro)
 if(opt.highlight&&!p.texts.some(v=>v.cap)&&draft.trim()&&spans.length)p.texts.push(...align(draft,spans))
 let caps=0
 for(const v of p.texts)if(v.cap&&(!opt.director||opt.highlight)){v.emphasis=opt.highlight;if(v.emphasis)caps++}
 if(caps&&!p.hide)stats.push(caps+' captions')
 if(opt.headline&&!p.hide){
  const v=title(opt.headline,0,Math.min(total(),3.3))
  Object.assign(v,{intro:true,y:p.ratio==='9:16'?.105:.135,size:p.ratio==='9:16'?6:5.2,bg:true})
  p.texts.push(v);stats.push('Opening title')
 }
 if(opt.director)applyTreatment(opt,stats)
 if(!stats.length)stats.push(opt.source?'One original recording':'No suitable cuts or reframes')
 if(!spans.length)stats.push(analysis.note||'No speech detected')
 else if(analysis.note)stats.push(analysis.note)
 return stats.join(' · ')
}
async function startConversation(options){
 const staged=[]
 let original
 try{
  const originalSource=options.source?asset(options.source):null
  const coverage=voiceRows().filter(r=>r.words.length)
  const needsWords=options.words&&!p.texts.some(v=>v.cap)&&speechRanges(true).some(r=>{
   const spans=coverage.filter(v=>v.c.src===r.src).map(v=>[v.c.begin+(v.a-v.offset)*v.c.speed,v.c.begin+(v.b-v.offset)*v.c.speed])
   if(!spans.length)return true
   return r.b-r.a>20&&(Math.min(...spans.map(v=>v[0]))-r.a>12||r.b-Math.max(...spans.map(v=>v[1]))>12)
  })
  const scan=needsWords?await writeSpeech(true,true):null
  if(needsWords&&!scan)return
  const analysis=await speech(originalSource?[clip(originalSource)]:p.clips)
  await loadCutaways(options.files,staged)
  original={p,t,sel,tab,mobile}
  p=copy(p)
  scan?.merge()
  if(originalSource)useSource(originalSource)
  const before=total()
  let summary=buildConversation(options,analysis)
  if(scan?.skipped)summary+=' · Some speech could not be transcribed'
  if(staged.length){
   const length=total(),used=coverJumps(staged,options.mode,options.words?storyPlan(beats(),total()):[])
   if(Math.abs(total()-length)>.001)throw Error('Cutaway timing could not be verified.')
   summary+=' · '+used.length+' of '+staged.length+' cutaways used'
   if(used.some(a=>a.temporary))summary+=' · storage full, export before leaving'
   dropCutaways(staged.filter(a=>!used.includes(a)))
   options.staged=used
  }
  if(options.words)options.chapters=storyIndex(storyPlan(beats(),total()))
  const lengths=humanDuration(before)+' → '+humanDuration(total())
  showReview(original,options,lengths,summary)
 }catch(err){
  if(reviewEdit)finishReview(false)
  else{if(original)({p,t,sel,tab,mobile}=original);dropCutaways(staged)}
  if(err.message!=='Cancelled')info(options.director?'AI Director':'Conversation edit',err.message)
 }
}
function showReview(original,options,lengths,summary){
  reviewEdit={original,options}
  t=0;sel=p.clips[0].id;tab='ai';mobile=false
  const bar=$('#reviewBar')
  bar.innerHTML=`<div class="bar">${B('reject','','Cancel','outline')}<strong>${options.director?treatments[options.director].name:options.transcript?'Transcript preview':options.matching?'Match preview':'Preview · '+styles[options.mode].name}</strong>${B('accept','Check','Apply edit','primary')}</div><div class="bar"><small><b>${lengths}</b> · ${E(summary)}</small><div class="reviewActions">${options.chapters?.length?B('mapStory','','Story map','outline'):''}${B('revise','','Adjust','outline')}${options.director?B('acceptExport','','Apply &amp; export','primary'):''}</div></div>`
  $('#reviewSeek').max=total()
  $('#stage').classList.add('reviewing')
  for(const el of $$('header,nav,aside,footer'))el.inert=true
  refresh()
}
function finishReview(accept,revise=false){
 const {original,options}=reviewEdit
 pause()
 $('#stage').classList.remove('reviewing')
 for(const el of $$('header,nav,aside,footer'))el.inert=false
 $('#reviewBar').replaceChildren()
 if(accept){
  push({p:original.p,t:original.t,sel:original.sel})
  t=0;sel=p.clips[0]?.id;mobile=false
 }else{({p,t,sel,tab,mobile}=original);dropCutaways(options.staged||[])}
 reviewEdit=null;refresh()
 if(revise)return options.matching?matchClips():options.director?directorForm(options):options.transcript?transcriptForm(options):conversationForm(options)
 toast(accept?'Edit applied · Undo available':'Preview discarded')
}
$('#reviewSeek').oninput=e=>{if(reviewEdit){pause();seek(+e.target.value)}}
async function ai(action){
 pause();if(!total())return toast('Add a video first')
 if(action==='frame')return framing()
 if(action==='align'&&!draft.trim())return toast('Paste a script first')
 try{
  const {spans,gaps:proposed,note,failed}=await speech()
  const gaps=pauseCuts(proposed)
  if(note&&spans.length)toast(note)
  if(!spans.length&&failed.length&&action==='gaps')return info('Audio format unavailable',note+' Try an AAC or PCM audio track, or a shorter copy. Your original is unchanged.')
  if(action==='short'){if(note&&!spans.length)toast(note);return shortDialog(spans)}
  if(action==='align'){
   if(!spans.length)return show('No voice detected','<p>'+E(note||'No speech detected in the clips.')+' You can still spread your script across the timeline.</p>'+B('spread','','Spread evenly','primary'),()=>review(align(draft,[[0,total()]])))
   return review(align(draft,spans))
  }
  if(!spans.length)return info('No spoken audio found',(note||'No speech detected in this range.')+' Tighten pauses uses the sound recorded in your video clips. It ignores music and separate soundtracks.')
  if(!gaps.length)return info('No long gaps','No long pauses to shorten safely. Short breaths are kept.')
  show('Tighten pauses',`${note?'<small>'+E(note)+'</small>':''}<p>Keep natural breaths. Cuts land in quiet audio, with a short room-tone crossfade on export. Music stays continuous.</p><div style="max-height:35dvh;overflow:auto">${gaps.map(([a,b],i)=>`<div class="bar"><label class="row"><input type="checkbox" value="${i}" checked>${clock(a,true)} <small>−${round(b-a)}s</small></label>${B('listen:'+i,'Play','','','Listen to pause')}</div>`).join('')}</div>${B('apply','Scissors','Remove selected gaps','primary')}`,action=>{
   if(action.startsWith('listen:')){const [a,b]=gaps[+action.split(':')[1]];pause();seek(Math.max(0,a-.8));return play(Math.min(total(),b+.8))}
   const cuts=$$('dialog input:checked').map(v=>gaps[+v.value]);if(!cuts.length)return toast('Select at least one pause')
   close();commit(()=>{cutPauses(cuts);t=Math.max(0,cuts[0][0]-.6);sel=at().c.id})
   toast('Removed '+round(sum(cuts.map(([a,b])=>b-a)))+' seconds · Undo available')
  })
 }catch(e){if(e.message!=='Cancelled')info('AI tools',e.message)}
}

function download(blob,name){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000)
}
const filename=ext=>(p.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'Cutroom')+'.'+ext
async function result(blob,warning='',verified=false,flags=[],fps=0){
 const spec=outputSpec(p.ratio,res)
 if(spec.uhd&&!verified){
  try{await checkSize(await import('./mux.js'),blob,spec)}
  catch(e){return offerLower(e.message)}
 }

 const name=filename(blob.type.includes('mp4')?'mp4':'webm'),file=new File([blob],name,{type:blob.type})
 const report=verified&&fps?(flags.length?'<details class="dirOptions" open><summary>'+flags.length+' moments to review</summary><div class="dubList">'+flags.map((f,i)=>B('peek:'+i,'Play',clock(f.time,true)+' · '+E(f.msg),'outline')).join('')+'</div></details>':'<small>File length and dimensions checked. No issues flagged in the picture samples or audio mix.</small>'):''
 show(warning?'Check the audio':'Your video is ready',`${warning?'<p class="export-tip">'+E(warning)+'</p>':''}<video controls playsinline preload="metadata" style="width:100%;max-height:32dvh;background:black;border-radius:10px" src="${URL.createObjectURL(blob)}"></video><strong>${E(name)}</strong><p>${spec.label} · ${spec.pixels}${fps?' · '+fps+' fps':''} · ${(blob.size/1e6).toFixed(1)} MB · ${humanDuration(total())}</p>${report}${B('save','Download','Save video','primary')}${navigator.canShare?.({files:[file]})?B('share','Upload','Share or save to Photos','outline'):''}`,a=>{
  if(a.startsWith('peek:')){
   const video=dialog.querySelector('video')
   video.currentTime=Math.max(0,flags[+a.split(':')[1]].time-.5)
   video.play().catch(()=>{})
  }
  if(a==='save')download(blob,name)
  if(a==='share')navigator.share({files:[file]}).catch(()=>{})
 })
}
function offerLower(reason){
 show('Choose another resolution',`<p>This device couldn’t finish the ${outputSpec(p.ratio,res).label} export. You can try a smaller export without changing your edit.</p><small>${E(reason)}</small>${B('lower','','Switch to 1080p','primary')}${B('close','','Cancel','outline')}`,a=>{
  if(a==='lower'){res=1080;exportDialog()}
 })
}
async function thumbnail(){
 pause()
 const {c,s}=at(),item=pool.get(c?.broll?.src||c?.src)
 if(!item?.ready||item.el.seeking||item.el.tagName==='VIDEO'&&item.el.readyState<2)return toast('Pause on a loaded frame first.')
 let stopped=false
 progress('Preparing thumbnail',()=>{stopped=true;close()})
 try{
  const frame=document.createElement('canvas')
  frame.width=p.ratio==='9:16'?720:1280;frame.height=p.ratio==='9:16'?1280:p.ratio==='1:1'?1280:720
  const g=frame.getContext('2d'),view=crop(g,item.el,c.broll?{x:.5,y:.5,zoom:1}:animated(c,s))
  if(!c.broll&&c.gaze)gazeFrame(g,c.gaze,view?.rect)
  if(!c.broll&&active(c.studio))await new Studio().apply(g,studioFor(c),c.id,s,imageFor,false,view)
  const {composeCover}=await import('./cover.js?v=7')
  if(stopped)return
  let side='left',look='bold'
  const name=(p.texts.find(x=>!x.cap&&x.t<=t&&x.t+x.d>t)||p.texts.find(x=>!x.cap))?.text||p.name
  show('YouTube thumbnail',`<canvas id="cover" width="1280" height="720" aria-label="YouTube thumbnail preview"></canvas><label>Headline<input id="headlineText" type="text" maxlength="68" value="${E(name.slice(0,68))}"></label>
  <div class="seg">${B('left','','Text left','on')}${B('right','','Text right')}</div>
  <div class="seg">${B('bold','','Bold','on')}${B('paper','','Paper')}${B('night','','Night')}</div>
  <label>Photo position<input id="coverPosition" type="range" min="-350" max="350" value="0"></label>
  <small>1280 × 720 · JPEG · Frame at ${clock(t,true)}. Pause on another frame to use it instead.</small>
  ${B('saveCover','Download','Save thumbnail','primary')}`,a=>{
   if(a==='saveCover'){
    const canvas=$('#cover')
    return canvas.toBlob(blob=>{if(blob)download(blob,filename('jpg'));else toast('Could not save the thumbnail.')},'image/jpeg',.93)
   }
   if(['left','right'].includes(a))side=a
   if(['bold','paper','night'].includes(a))look=a
   render()
  })
  function render(){
   for(const name of ['left','right','bold','paper','night'])dialog.querySelector('[data-a="'+name+'"]').classList.toggle('on',name===side||name===look)
   const move=$('#coverPosition')
   move.disabled=!$('#headlineText').value.trim()
   composeCover($('#cover').getContext('2d'),frame,$('#headlineText').value,side,look,Number(move.value))
  }
  $('#coverPosition').oninput=$('#headlineText').oninput=render;render()
 }catch(err){if(!stopped)info('Thumbnail unavailable',err.message)}
}
async function saveFrame(){
 const {c}=at(),e=pool.get(c?.broll?.src||c?.src)
 if(!e?.ready||e.el.seeking||e.el.tagName==='VIDEO'&&e.el.readyState<2)return toast('Wait for this frame to load.')
 try{
  rendering=true;epoch++;exportStudio.reset();resolution(res);await paint(c,e.el,t)
  const blob=await new Promise(ok=>C.toBlob(ok,'image/png'))
  if(!blob)throw Error()
  download(blob,filename('png'))
 }catch(e){toast(e instanceof StudioError?e.message:'Could not save this frame. Try a smaller size.')}
 finally{rendering=false;resolution();draw()}
}
function timelineFlags(analysis){
 const flags=[]
 const add=(t,kind,msg)=>flags.push({t,kind,msg})
 const {warning}=checkTimeline()
 if(warning)add(0,'Timeline','Repeated or out-of-range footage detected. Check the duration before export.')
 const seen=new Set()
 let offset=0
 for(const c of p.clips){
  const src=asset(c.src),d=len(c)
  const ref=[c.src,c.broll?.src,c.take?.src].filter(Boolean)
  if(ref.some(key=>!pool.get(key)?.ready))add(offset,'Media','A video, replacement or overlay is unavailable.')
  if(d<.18&&!c.take)add(offset,'Short cut','Very brief shot. Check for an unintended flash.')
  if(src?.type==='video'&&!src.demo){
   const sound=analyses.get(c.src),key=c.take?.src||c.src
   if(!seen.has(key)){
    if(p.silent||!c.vol)add(offset,'Muted','The main voice is muted in this section.')
    else if(!c.take&&(src.audio===false||sound?.missing))add(offset,'No audio','This source has no readable audio track.')
    else if(!c.take&&sound?.peak<.0001)add(offset,'Silent source','No audible signal detected in this recording.')
    else if(!c.take&&sound?.peak*c.vol>1.02)add(offset,'High level','Voice peaks may clip at the current volume.')
    else if(!c.take&&(voiceProfile(sound)?.level??0)+20*Math.log10(c.vol)<-32)add(offset,'Low level','The speech may be hard to hear.')
    seen.add(key)
   }
  }
  offset+=d
 }
 if(p.music&&!p.mute&&!pool.get(p.music.src)?.ready)add(p.music.t,'Music','The soundtrack is still loading or unavailable.')
 if(analysis.note)add(0,'Analysis',analysis.note)
 const timed=p.texts.some(v=>v.cap)?p.texts:voiceRows().map(r=>title(r.text,r.a,r.b-r.a,true))
 for(const r of reviewNotes(analysis,timed,total()))if(r.kind!=='Visual')add(r.t,r.kind,r.msg)
 return flags.sort((a,b)=>a.t-b.t)
}
async function qualityCheck(){
 if(!total())return toast('Add a video first.')
 pause()
 try{
  const analysis=await speech()
  const flags=timelineFlags(analysis)
  const items=flags.map((r,i)=>B('checkAt:'+i,'','<small>'+clock(r.t,true)+'</small><span><strong>'+E(r.kind)+'</strong><br>'+E(r.msg)+'</span>','dubRow')).join('')
  show('YouTube quality check','<small>'+humanDuration(total())+' · '+p.clips.length+' clips · '+flags.length+' review points</small>'+
   (items?'<div class="dubList findings">'+items+'</div>':'<p>No obvious timeline or speech issues found.</p>')+
   '<small>Tap a finding to inspect it. Pacing suggestions use speech and text cues. They do not predict viewer retention. Frame export also samples the final picture and checks the audio mix.</small>'+
   B('openExport','Download','Export options','primary'),action=>{
    if(action==='openExport'){close();return exportDialog()}
    const f=flags[+action.split(':')[1]]
    if(f){close();seek(cl(f.t,0,total()),true);select(at().c?.id);mobile=false;showPanel()}
   })
 }catch(err){if(err.message!=='Cancelled')info('Quality check unavailable',err.message)}
}

let frameChoice=0
function exportDialog(){
 if(compare){compare=false;epoch++;draw()}
 if(!total())return toast('Add a clip first')
 pause()
 const precise=!!(window.VideoEncoder&&window.AudioEncoder&&window.VideoDecoder)
 const fps=frameChoice||timelineRate(p.clips,asset)
 const spec=outputSpec(p.ratio,res,total(),fps)
 const upscale=spec.uhd&&p.clips.some(c=>needsUpscale(c,pool.get(c.src)?.el,spec))
 const labels=[[720,'720p'],[1080,'1080p'],[2160,p.ratio==='1:1'?'2160p':'4K']]
 show('Export video',`<div class="bar"><strong class="ellipsis">${E(p.name)}</strong><small>${humanDuration(total())} · ${p.ratio}</small></div>
 ${hasStudio()?'<small>Studio processes each frame on this device. Try 1080p for faster exports. Built-in backgrounds are scaled to fit. '+(!precise?'Video export with Studio needs a browser with WebCodecs. You can still save a frame.':'')+'</small>':''}
 <label>Quality</label>${seg('res',labels,res)}
 ${precise?'<label>Frame rate</label>'+seg('fps',[[0,'Auto'],[24,'24'],[25,'25'],[30,'30']],frameChoice):''}
 <div class="bar export-size"><strong>${spec.pixels}${precise?' · '+fps+' fps':''}</strong><small>About ${spec.estimate}</small></div>
 ${upscale?'<div class="export-tip">Some clips will be enlarged. A higher export resolution can’t restore detail missing from the originals.</div>':''}
 <p>${precise?'Saves as MP4 when supported, or WebM.':'Records in real time. Busy devices may drop frames.'} Keep the tab visible and your device awake.</p>
 ${B('checkVideo','CircleCheck','YouTube quality check','outline')}${B('cover','Image','YouTube thumbnail','soft')}<div class="export-actions">${B('still','Camera','Save frame','outline')}${B('render','Download','Export video','primary')}</div>`,a=>{
  if(a.startsWith('set:fps:')){frameChoice=+a.split(':')[2];return exportDialog()}
  if(a.startsWith('set:')){res=+a.split(':')[2];return exportDialog()}
  close()
  if(a==='checkVideo')return qualityCheck()
  if(a==='cover')return thumbnail()
  if(a==='still')return saveFrame()
  const unavailable=p.clips.flatMap(c=>[c.src,c.broll?.src,c.take?.src,c.studio?.room?.startsWith('photo:')?c.studio.room.slice(6):null])
   .concat(p.mute?null:p.music?.src).find(key=>key&&!pool.get(key)?.ready)
  if(unavailable)return info('Media unavailable','Wait for '+(asset(unavailable)?.name||'the missing file')+' to load. If it cannot open, reimport or remove it before exporting.')
  precise?encode(fps):record()
 })
}
async function encode(chosen=frameChoice||timelineRate(p.clips,asset)){
 // Bounded samples of the composed picture and the actual mixed audio.
 const flags=[],lastFlag=new Map()
 let lastImage,stillSince=0,darkSince=null,silence=0,probe
 function flag(time,msg){
  if(flags.length>=16||time-(lastFlag.get(msg)??-30)<10)return
  flags.push({time:Math.max(0,time),msg});lastFlag.set(msg,time)
 }
 function inspectFrame(time){
  try{
   if(!probe){
    const canvas=document.createElement('canvas')
    canvas.width=48;canvas.height=28;probe=canvas.getContext('2d',{willReadFrequently:true})
   }
   probe.drawImage(C,0,0,48,28)
   const rgb=probe.getImageData(0,0,48,28).data
   let bright=0,diff=0
   for(let i=0;i<rgb.length;i+=4){
    if(rgb[i]+rgb[i+1]+rgb[i+2]>54)bright++
    if(lastImage)diff+=Math.abs(rgb[i]-lastImage[i])+Math.abs(rgb[i+1]-lastImage[i+1])+Math.abs(rgb[i+2]-lastImage[i+2])
   }
   if(bright<12){
    darkSince??=time
    if(time-darkSince>=.45)flag(darkSince,'Near-black frames')
   }else darkSince=null
   if(!lastImage||diff>48*28*1.35)stillSince=time
   else if(time-stillSince>=3&&bright>=12)flag(stillSince,'Nearly still picture')
   lastImage=rgb
  }catch{flag(0,'Picture sampling unavailable')}
 }
 function inspectMix(rendered,s,rate,sources){
  const left=rendered.getChannelData(0),right=rendered.getChannelData(1)
  let hot=0
  for(let i=0;i<left.length;i++){
   const level=Math.max(Math.abs(left[i]),Math.abs(right[i]))
   if(level>=.999)hot++
   if(level>.0001)silence=0
   else if(++silence===rate*3&&sources.length)flag(s+i/rate-3,'Three seconds of silence')
  }
  if(hot>16)flag(s,'Audio peaks near clipping')
 }

 let stopped=false,output,inputs=new Map(),wake
 async function stayAwake(){
  if(stopped||!rendering||document.hidden||wake&&!wake.released)return
  try{
   const next=await globalThis.navigator?.wakeLock?.request('screen')
   if(stopped||!rendering||wake&&!wake.released)await next?.release()
   else wake=next
  }catch{} // Browsers may reject low battery and background requests.
 }
 progress('Exporting video',()=>{
  if(stopped)return
  stopped=true;update(0,'Cancelling…')
  for(const input of inputs.values())input.dispose?.()
 })
 rendering=true;epoch++;exportStudio.reset()
 stayAwake();document.addEventListener('visibilitychange',stayAwake)
 try{
  const lib=await import('./mux.js')
  const spec=outputSpec(p.ratio,res,total(),chosen)
  const {fps,bitrate,audioBitrate}=spec,D=total(),rate=48000
  update(0,'Checking '+spec.pixels+' support…')
  const {mp4,vc,ac}=await codecs(lib,spec)
  if(stopped)return close()
  resolution(res)
  const file=fileTarget(lib,spec,D)
  const format=mp4?new lib.Mp4OutputFormat({fastStart:spec.uhd||D*bitrate>=8*128*1024*1024?false:undefined}):new lib.WebMOutputFormat()
  output=new lib.Output({format,target:file.target})
  const video=new lib.CanvasSource(C,{codec:vc,bitrate,keyFrameInterval:2}),audio=new lib.AudioBufferSource({codec:ac,bitrate:audioBitrate})
  output.addVideoTrack(video,{frameRate:fps});output.addAudioTrack(audio)
  const input=k=>{if(!inputs.has(k))inputs.set(k,new lib.Input({formats:lib.ALL_FORMATS,source:new lib.BlobSource(pool.get(k).file)}));return inputs.get(k)}
  const sources=[],mixes=new Map()
  let heard=false
  const decoded=new Set()
  async function add(src,offset,from,dur,speed,vol,fade=0,blendIn=0,blendOut=0,isMusic=false){
   if(!vol||dur<=0)return
   if(!mixes.has(src)){
    const track=await input(src).getPrimaryAudioTrack()
    if(!track){
     if(asset(src)?.audio||asset(src)?.type==='audio')throw Error('Cannot read the audio track. Try a video with AAC sound.')
     return
    }
    const videoTrack=asset(src)?.type==='video'?await input(src).getPrimaryVideoTrack():null
    mixes.set(src,{sink:await mixSink(lib,track,rate),zero:await (videoTrack||track).getFirstTimestamp()})
   }
   sources.push({src,offset,from,dur,speed,vol,fade,blendIn,blendOut,isMusic})
  }
  let offset=0
  // Mix across the picture cut using handles in the removed silence.
  // This preserves sync and does not move or fade the music track.
  function join(left,right){
   if(left?.take||right?.take||!left?.outSeam||left.outSeam!==right?.inSeam||left.src!==right.src||!left.vol||!right.vol)return 0
   if(left.end!==left.seamEnd||right.begin!==right.seamStart)return 0
   return Math.min(.018,len(left)/5,len(right)/5,(right.begin-left.end)/4/Math.max(left.speed,right.speed))
  }
  for(const [i,c] of p.clips.entries()){
   const a=asset(c.src)
   const head=c.fadeInAt===c.begin ? .008 : 0,tail=c.fadeOutAt===c.end ? .008 : 0
   if(!p.silent&&c.take){
    await add(c.take.src,offset,(c.begin-c.take.begin)/c.take.speed,len(c),c.speed/c.take.speed,c.vol,0,head,tail)
   }else if(!p.silent&&a.type==='video'&&!a.demo){
    const left=join(p.clips[i-1],c),right=join(c,p.clips[i+1])
    const before=left?left+cl(p.clips[i-1].audioLead||0,-len(c)/5,len(p.clips[i-1])/5):0
    const after=right?right-cl(c.audioLead||0,-len(p.clips[i+1])/5,len(c)/5):0
    await add(c.src,offset-before,c.begin-before*c.speed,len(c)+before+after,c.speed,c.vol,0,
     left*2||head||(p.clips[i-1]?.take ? .009 : 0),right*2||tail||(p.clips[i+1]?.take ? .009 : 0))
   }
   offset+=len(c)
  }
  const m=p.music
  if(m&&!p.mute)await add(m.src,m.t,m.begin,musicLen(),1,m.vol,m.fade,0,0,true)
  const memory={},profiles=new Map(),limiter={}
  let pending
  async function writeMix(next){
   if(pending){
    const {buffer,s}=pending
    protectMix(buffer,next,limiter)
    inspectMix(buffer,s,rate,sources)
    await audio.add(buffer)
   }
  }
  const audioChunk=async(s,end)=>{
   const n=Math.round(end*rate)-Math.round(s*rate)
   if(n<=0)return
   const speechBus=new OfflineAudioContext(2,n,rate)
   const bed=p.cleanVoice&&m&&!p.mute?new OfflineAudioContext(2,n,rate):null
   let floor=-51
   for(const q of sources){
    if(stopped)throw Error("Cancelled")
    const music=bed&&q.isMusic
    const mix=music?bed:speechBus
    const x=Math.max(s,q.offset),y=Math.min(end,q.offset+q.dur)
    if(x>=y)continue
    if(p.cleanVoice&&!music){
     if(!profiles.has(q.src))profiles.set(q.src,voiceProfile(analyses.get(q.src)))
     floor=profiles.get(q.src)?.floor??-51
    }
    const {sink,zero}=mixes.get(q.src)
    const lo=zero+q.from+(x-q.offset)*q.speed,hi=zero+q.from+(y-q.offset)*q.speed
    const gain=mix.createGain();gain.connect(mix.destination)
    const fade=Math.min(q.fade,q.dur),pos=q.offset+q.dur-fade
    const level=a=>{
     const time=a-q.offset,remain=q.dur-time
     const ramp=u=>Math.sin(Math.PI*.5*cl(u,0,1))
     return q.vol*(fade?cl(remain/fade,0,1):1)*(q.blendIn?ramp(time/q.blendIn):1)*(q.blendOut?ramp(remain/q.blendOut):1)
    }
    gain.gain.setValueAtTime(level(x),x-s)
    for(const [at,width] of [[q.offset,q.blendIn],[q.offset+q.dur-q.blendOut,q.blendOut]]){
     if(!width||at>=y||at+width<=x)continue
     for(let j=0;j<=8;j++){
      const point=Math.min(y,at+width*j/8)
      if(point>x)gain.gain.linearRampToValueAtTime(level(point),point-s)
      if(point>=y)break
     }
    }
    if(fade&&y>pos){
     if(x<pos)gain.gain.setValueAtTime(q.vol,pos-s)
     gain.gain.linearRampToValueAtTime(level(y),y-s)
    }
    let covered=lo,worst=0
    for await(const part of sink.buffers(Math.max(0,lo-.12),hi)){
     if(stopped)throw Error('Cancelled')
     const a=Math.max(lo,part.timestamp),b=Math.min(hi,part.timestamp+part.buffer.duration)
     if(b-a<1e-6)continue
     decoded.add(q.src)
     worst=Math.max(worst,a-covered);covered=Math.max(covered,b)
     const node=mix.createBufferSource()
     node.buffer=part.buffer;node.playbackRate.value=q.speed;node.connect(gain)
     node.start(x-s+(a-lo)/q.speed,a-part.timestamp,b-a)
    }
    if(Math.max(worst,hi-covered)/q.speed>.12)flag(x,q.isMusic?'Missing soundtrack samples':'Gap in decoded voice audio')
   }
   const rendered=await speechBus.startRendering()
   if(p.cleanVoice)cleanSpeech(rendered,{floor},memory)
   if(bed){
    const soundtrack=await bed.startRendering()
    for(let i=0;i<2;i++){
     const dst=rendered.getChannelData(i),src=soundtrack.getChannelData(i)
     for(let j=0;j<dst.length;j++)dst[j]+=src[j]
    }
   }
   if(!heard)for(let channel=0;channel<rendered.numberOfChannels;channel++){
    if(rendered.getChannelData(channel).some(v=>Math.abs(v)>.00001)){heard=true;break}
   }
   await writeMix(rendered)
   pending={buffer:rendered,s}
  }
  await output.start()
  const count=Math.ceil(D*fps-1e-7)
  let frame=0,point=0
  const started=performance.now()
  async function addFrame(c,el){
   if(stopped)throw Error('Cancelled')
   const time=frame/fps
   if(frame%fps===0){
    // Keep audio ahead of the muxer while looking across one boundary.
    if(!frame)await audioChunk(0,Math.min(D,1))
    if(time+1<D)await audioChunk(time+1,Math.min(D,time+2))
    else{await writeMix(null);pending=null}
   }
   await paint(c,el,time)
   if(stopped)throw Error("Cancelled")
   if(frame%Math.round(fps/2)===0){
    inspectFrame(time)
    if(active(c.studio)&&exportStudio.failed)flag(time,'Portrait detail unavailable · check edges')
   }
   await video.add(time,Math.min(1/fps,D-time))
   frame++
   if(frame%6===0||frame===count){
    const remaining=(performance.now()-started)/1000*(count-frame)/frame
    const eta=frame>=24&&remaining>6?' · about '+(remaining>90?Math.ceil(remaining/60)+' min':Math.ceil(remaining)+' s')+' left':''
    update(frame/count,Math.round(100*frame/count)+'% · Rendering '+(mp4?'MP4':'WebM')+' at '+fps+' fps'+eta);await wait(0)
   }
  }
  for(const c of p.clips){
   const end=Math.min(count,Math.ceil((point+len(c))*fps-1e-7))
   const visual=c.broll?.src||c.src
   if(asset(visual).type==='image'){
    while(frame<end)await addFrame(c,pool.get(visual).el)
   }else if(end>frame){
    const track=await input(visual).getPrimaryVideoTrack()
    if(!track||!(await track.canDecode()))throw Error('Unsupported video codec.')
    const sink=new lib.VideoSampleSink(track)
    const zero=await track.getFirstTimestamp()
    const b=c.broll
    const times=Array.from({length:end-frame},(_,i)=>{
     const s=c.begin+Math.max(0,((frame+i)/fps-point)*c.speed)
     return zero+(b?b.offset+(s-b.begin)/b.speed:s)
    })
    // Draw the decoded sample directly, avoiding two extra full-size 4K canvases.
    let sample,missingFrames=0
    try{
     for await(const v of sink.samplesAtTimestamps(times)){
      if(v){missingFrames=0;if(v!==sample)sample?.close();sample=v}
      else if(++missingFrames>fps/2)throw Error('Video frames missing near '+clock(frame/fps)+'. Check the source recording.')
      else if(sample)flag(frame/fps,'Missing video frame · previous frame repeated')
      if(!sample)throw Error('Cannot decode the first frame.')
      await addFrame(c,sample)
     }
    }finally{sample?.close()}
    if(frame!==end)throw Error('Incomplete clip.')
   }
   point+=len(c)
  }
  if(stopped)throw Error('Cancelled')
  if(frame!==count)throw Error('The rendered frame count does not match the timeline.')
  const lost=sources.find(q=>!decoded.has(q.src))
  if(lost)throw Error('No audio samples decoded for '+(asset(lost.src)?.name||'this track')+'. Check the source or convert its audio to AAC.')
  if(pending)await writeMix(null)
  if(stopped)throw Error('Cancelled')
  await output.finalize()
  const finished=file.finish(mp4?'video/mp4':'video/webm')
  if(!stopped){
   update(1,'Checking video size, duration and audio…')
   await checkSize(lib,finished,spec,D,sources.length>0)
  }
  if(!stopped)await result(finished,sources.length&&!heard?'The exported mix has no detectable sound. Check the clip audio and selected range.':'',true,flags,fps)
  else close()
 }catch(e){
  if(output?.state==='started')await output.cancel().catch(()=>{})
  if(stopped)return close()
  if(e instanceof StudioError)return info('Studio unavailable',e.message)
  if(res===2160)return offerLower(e.message)
  if(hasStudio())return info('Studio export failed',e.message+' Try a smaller resolution or another video format.')
  show('Try real-time export','<p>The frame renderer couldn’t process this file. Record the preview instead. Busy devices may drop frames.</p><small>'+E(e.message)+'</small>'+B('record','','Record preview','primary'),a=>{if(a==='record'){close();record()}})
 }finally{
  stopped=true;document.removeEventListener?.('visibilitychange',stayAwake)
  wake?.release().catch(()=>{})
  for(const input of inputs.values())input.dispose?.()
  rendering=false;resolution();seek(t)
 }
}
// Only fallback screen recording needs Web Audio. Use temporary players
// so attaching a MediaElementSource cannot disable future native playback.
let interruptRecording
async function setupRecording(backups){
 ctx=new AudioContext()
 master=ctx.createGain()
 const resume=ctx.resume()
 recording=true;videoSurface(null,null)
 const waiting=[]
 for(const key of new Set([...p.clips,p.music].filter(Boolean).flatMap(c=>c.take?[c.src,c.take.src]:[c.src]))){
  const a=asset(key),original=pool.get(key)
  if(a.type==='image')continue
  const el=document.createElement(a.type)
  el.playsInline=true;el.setAttribute('playsinline','');el.preload='auto'
  const item={el,url:original.url,file:original.file,ready:false}
  backups.set(key,original);pool.set(key,item);$('#pool').append(el)
  if(!a.demo||a.type!=='video'){
   item.node=ctx.createMediaElementSource(el);item.gain=ctx.createGain()
   item.node.connect(item.gain);item.gain.connect(master)
  }else el.muted=true
  waiting.push(new Promise((ok,no)=>{
   const timeout=setTimeout(()=>no(Error('Video did not load')),25000)
   el.onloadeddata=()=>{clearTimeout(timeout);item.ready=true;ok()}
   el.onerror=()=>{clearTimeout(timeout);no(Error('Unsupported recording source'))}
   el.src=item.url;el.load()
  }))
 }
 await Promise.all([resume,...waiting])
}
function restorePlayback(backups){
 recording=false
 for(const [key,original] of backups){
  const item=pool.get(key)
  item.node?.disconnect();item.gain?.disconnect();item.el.pause();item.el.remove()
  item.el.onloadeddata=item.el.onerror=null
  item.el.removeAttribute('src');item.el.load();pool.set(key,original)
 }
 previousClip=null;previousAudio=null;last=null
 ctx?.close().catch(()=>{});ctx=master=null
}
async function record(){
 if(hasStudio())return info('Studio requires frame export','Use a browser with WebCodecs support to export Studio effects, or reset Studio to record in real time.')
 if(!window.MediaRecorder||!C.captureStream)return info('Export unavailable','Use a recent Safari or Chrome browser.')
 const old=t,chunks=[],spec=outputSpec(p.ratio,res)
 const backups=new Map()
 let stream,mix,rec,cancelled=false,done=false,meter,heard=false
 const expected=(!p.silent&&p.clips.some(c=>(c.take||asset(c.src)?.audio===true)&&c.vol>0))||(!p.mute&&p.music?.vol>0&&musicLen()>0)
 const signal=new Float32Array(2048)
 function measure(){if(!heard&&meter){meter.getFloatTimeDomainData(signal);heard=signal.some(x=>Math.abs(x)>.00001)}}
 async function finish(){
  if(done)return
  done=true;interruptRecording=null;pause();stream?.getTracks().forEach(tr=>tr.stop())
  if(mix)master.disconnect(mix)
  measure();restorePlayback(backups)
  resolution();seek(old,true);close()
  if(cancelled)return
  if(!chunks.length&&spec.uhd)return offerLower("The recorder returned no frames.")
  if(!chunks.length)return info('Export failed','Try 720p or a different browser.')
  progress('Checking recording')
  const blob=new Blob(chunks,{type:rec.mimeType.includes('mp4')?'video/mp4':'video/webm'})
  try{
   await checkSize(await import('./mux.js'),blob,spec,total(),expected,.45)
  }catch(err){
   return show('Recording needs review','<p>'+E(err.message)+'</p><p>This recording may be incomplete. Check playback and audio before using it.</p>'+
    B('keep','','Save unverified recording','outline')+B('retry','','Retry export','primary'),a=>{
     if(a==='keep')download(blob,filename(blob.type.includes('mp4')?'mp4':'webm'))
     if(a==='retry'){close();exportDialog()}
    })
  }
  await result(blob,expected&&!heard?'No audio signal detected while recording. Check this file before saving.':'',true,[],0)
 }
 function stop(cancel){cancelled=cancel;if(rec?.state==='recording')rec.stop();else finish()}
 try{
  progress('Recording preview',()=>stop(true));interruptRecording=()=>stop(true)
  await setupRecording(backups)
  if(done)return
  mix=ctx.createMediaStreamDestination();master.connect(mix);meter=ctx.createAnalyser();master.connect(meter)
  resolution(res);seek(0)
  const el=pool.get(p.clips[0].src).el
  for(let i=0;i<500&&!done&&el.tagName==='VIDEO'&&(el.readyState<2||el.seeking);i++)await wait(16)
  if(done)return
  if(el.tagName==='VIDEO'&&(el.readyState<2||el.seeking))throw Error('First frame unavailable')
  stream=C.captureStream(spec.uhd?24:30);stream.addTrack(mix.stream.getAudioTracks()[0])
  const preferred=spec.uhd?'video/mp4;codecs=avc1.640033,mp4a.40.2':'video/mp4;codecs=avc1.420028,mp4a.40.2'
  for(const mimeType of [preferred,'video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']){
   if(!MediaRecorder.isTypeSupported(mimeType))continue
   try{rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:spec.bitrate,audioBitsPerSecond:spec.audioBitrate});break}catch{}
  }
  if(!rec)throw Error()
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=finish;rec.onerror=()=>{cancelled=true;finish();if(spec.uhd)offerLower('The device stopped encoding.');else info('Recording stopped','Try a smaller resolution.')};rec.start(1000)
  play(total(),()=>stop(false))
  while(playing&&!done){measure();update(t/total(),clock(t)+' of '+clock(total())+' · Keep this tab visible.');await wait(200)}
  if(!done&&rec.state==='recording')stop(true)
 }catch{if(done)return;cancelled=true;finish();if(spec.uhd)return offerLower('The recorder could not start.');info('Export unavailable','Try a different browser or resolution.')}
}
document.onvisibilitychange=()=>{if(document.hidden){if(p&&!rendering&&!reviewEdit&&!panelStart&&!saveFailure)save();if(pickup?.rec?.state==='recording')pickup.rec.stop();if(interruptRecording)interruptRecording();else if(playing)pause()}}

async function projects(){
 pause()
 if(saveFailure)return recoverProject()
 let all
 try{all=(await query('projects','getAll')).sort((a,b)=>b.updated-a.updated)}
 catch{return info('Storage unavailable','Keep this window open. Export your video before leaving.')}
 if(saveFailure)return recoverProject()
 show('Projects',`<label>Project name</label><div class="row"><input id="rename" type="text" maxlength="65" value="${E(p.name)}">${B('rename','Check','','outline','Rename project')}</div>${B('new','Plus','New project','primary')}${B('copy','CopyPlus','Duplicate project','outline')}<small>Saved in this browser on this device</small>${all.map(q=>`<div class="row"><button class="option ${p.id===q.id?'on':''}" style="flex:1;min-width:0" data-a="open:${q.id}">${I('Clapperboard')}<span class="ellipsis">${E(q.name)}</span><small>${clock(sum(q.clips.map(len)))}</small></button>${p.id!==q.id?B('forget:'+q.id,'Trash2','','','Remove project'):''}</div>`).join('')}<small>Keep your originals. Clearing browser data removes local projects. Projects do not sync between devices.</small>`,async action=>{
  let [a,k]=action.split(':'),q=all.find(v=>v.id===k)
  if(a==='rename'){const name=$('#rename').value.trim();close();if(name&&name!==p.name)commit(()=>p.name=name);return}
  if(a==='forget')return show('Delete project?',`<p>Delete “${E(q.name)}” and its unused local footage? This cannot be undone.</p>${B('yes','','Delete project','outline warn')}${B('close','','Cancel','outline')}`,async z=>{
   if(z!=='yes')return
   progress('Removing project')
   try{await transactProject(db,{id:k,revision:revision(q)},null)}
   catch{return info('Project not removed','The project changed elsewhere or storage was unavailable. Open Projects to refresh.')}
   close();projects()
  })
  if(a==='open'&&k===p.id)return close()
  progress('Saving changes')
  if(!await save()){
   if(saveFailure)return recoverProject()
   close();return toast('Still saving changes. Try again in a moment.')
  }
  if(a==='open'){
   try{q=await query('projects','get',k)}catch{q=null}
   if(!q)return info('Project unavailable','This project was removed or storage could not be read.')
  }
  close()
  if(a==='new')load(fresh())
  if(a==='open')load(q)
  if(a==='copy'){
   const clone={...copy(p),id:id(),name:p.name+' copy',pos:t,updated:Date.now()}
   try{await transactProject(db,{id:clone.id,revision:null},clone)}
   catch{return info('Could not duplicate','Check available storage. Your original is still open.')}
   load(clone)
  }
 })
 $('#rename').onkeydown=e=>{if(e.key==='Enter')button('rename').click()}
}
function zoom(v){$('#zoom').value=cl(v,0,100);timeline();scroll.scrollLeft=t*scale-scroll.clientWidth/2}
function run(action){
 if(reviewEdit){
  if(dialog.open){if(action==='close'&&!locked)return close();return modalFn?.(action)}
  if(action==='mapStory')return storyMap()
  if(action==='acceptExport'){finishReview(true);return exportDialog()}
  if(action==='reject'||action==='accept'||action==='revise')return finishReview(action==='accept',action==='revise')
  if(!['play','prev','next','monitor','restoreAudio'].includes(action))return
  if(action==='restoreAudio'){muted=false;sync();audioStatus();return}
 }
 if(dialog.open){if(action==='close'&&!locked)return close();return modalFn?.(action)}
 if(action==='range')return enterRegion()
 if(action==='markIn'||action==='markOut')return markRegion(action==='markIn'?'in':'out')
 if(region){
  if(action==='exitRegion'){pause();return leaveRegion()}
  if(action==='delete'||action==='cutRegion')return eraseRegion()
  if(action==='hearRegion'){if(playing)return pause();pause();seek(region.a,true);return play(region.b)}
  if(!['play','prev','next','plus','minus','fit','monitor','restoreAudio'].includes(action))leaveRegion()
 }
 const [a,key,value]=action.split(':'),c=selected(),k=kind(c)
 if(a==='studio'||a==='colors'){
  const adjust=tab==='edit'
  pause();wholeVideo=true;studioTab=a==='colors'?'color':'room';tab='studio';mobile=true
  if(adjust&&k==='video'&&c!==at().c)seek(start(c))
  sel=at().c?.id;showPanel();timeline();draw();return
 }
 if(tab==='studio'){
  const clip=at().c
  if(a==='scope'){wholeVideo=key==='all';showPanel();return}
  if(a==='grade')return editStudio(clip,{...neutral,...colorLooks[key]})
  if(a==='autoColor')return autoColor(clip)
  if(a==='calRoom')return roomDialog(clip)
  if(a==='scene'&&key==='dim')return editStudio(clip,{room:'dim',depth:5,match:65,dimming:63,uplight:64,trim:6,edge:35})
  if(a==='scene'&&key==='uplight')return editStudio(clip,{room:'uplight',uplight:64,match:68,trim:5,edge:35,...lightLook('off')})
  if(a==='stTab'){studioTab=key;showPanel();draw();return}
  if(a==='noStudio')return editStudio(clip,null)
  if(a==='compare'){pause();compare=!compare;showPanel();draw();return}
  if(a==='scene')return editStudio(clip,{room:action.slice(6),depth:key==='blur'?8:key==='portrait'?3:key==='den'?2:3,...(key==='portrait'?lightLook('off'):{})})
  if(a==='side')return editStudio(clip,{side:key})
  if(a==='look')return editStudio(clip,lightLook(key))
  if(a==='backgroundPhoto')return $('#backdrop').click()
  if(a==='allStudio'&&clip?.studio){
   commit(()=>{for(const q of p.clips)if(asset(q.src).type==='video')q.studio={...clip.studio}})
   return toast('Studio applied to all video clips · Undo available')
  }
  if(compare){compare=false;epoch++;draw()}
 }
 if(tabs.some(t=>t[0]===a)){mobile=!(mobile&&tab===a);tab=a;showPanel();return}
 switch(a){
  case 'donePanel':case 'discardPanel':return finishPanel(a==='discardPanel')
  case 'forgetMedia':return removeAsset(asset(key))
  case 'removeClip':return run('delete')
  case 'clearTimeline':return clearTimeline()
  case 'hidePanel':if(panelStart)return finishPanel(false);mobile=false;showPanel();break
  case 'cover':return thumbnail()
  case 'line':return lineDialog()
  case 'insertHere':case 'rollHere':if(!total())return toast('Import the main video first.');return insertDialog(a==='rollHere')
  case 'removeRoll':return removeRoll(c)
  case 'hinglish':return hinglish()
  case 'transcript':return transcriptForm()
  case 'retention':return retention()
  case 'voiceClean':return studioVoice()
  case 'matchClips':return matchClips()
  case 'eyeContact':return gazeDialog()
  case 'quality':return qualityCheck()
  case 'director':return directorForm()
  case 'conversation':return conversationForm()
  case 'projects':projects();break
  case 'import':case 'importAudio':$('#files').accept=a==='importAudio'?'audio/*,.m4a,.mp3':'video/*,audio/*,image/*,.mov,.mp4,.m4a';$('#files').click();break
  case 'grid':case 'list':list=a==='list';showPanel();break
  case 'add':return selectMedia(key)
  case 'title':case 'caption':{
   if(!total())return toast('Add a clip first')
   commit(()=>{if(t>total()-.2)t=Math.max(0,total()-3);const v=title(a==='title'?'Your title':'Your caption',t,Math.min(3,total()-t),a==='caption');p.hide=false;p.texts.push(v);sel=v.id;tab='text';mobile=true})
   const f=$('[data-k=text]');f.focus();f.select();break
  }
  case 'set':if(c)commit(()=>{c[key]=key==='color'?value:JSON.parse(value);if(k==='video')t=cl(t,start(c),start(c)+len(c)-.01)});break
  case 'bg':commit(()=>c.bg=!c.bg);break
  case 'pick':pause();seek(p.texts.find(x=>x.id===key).t,true);select(key,true);break
  case 'srt':if(total())$('#subs').click();else toast('Add a clip first');break
  case 'downloadSubs':{
   const stamp=n=>new Date(Math.round(n*1000)).toISOString().slice(11,23).replace('.',',')
   const s=p.texts.filter(h=>h.cap).sort((a,b)=>a.t-b.t).map((h,i)=>`${i+1}\n${stamp(h.t)} --> ${stamp(h.t+h.d)}\n${h.text}\n`).join('\n')
   download(new Blob([s],{type:'text/plain;charset=utf-8'}),filename('srt'));break
  }
  case 'undo':case 'redo':undo(a==='redo');break
  case 'export':exportDialog();break
  case 'play':play();break
  case 'prev':case 'next':{
   pause();const xs=p.clips.map(start);seek(a==='prev'?xs.reverse().find(x=>x<t-.08)??0:xs.find(x=>x>t+.01)??total(),true);select(at().c?.id);break
  }
  case 'monitor':muted=!muted;sync();audioStatus();if(tab==='audio')showPanel();break
  case 'restoreAudio':{
   const clip=at().c
   muted=false
   if(clip&&(p.silent||!clip.vol)){
    const resume=playing
    commit(()=>{p.silent=false;if(!clip.vol)clip.vol=1})
    if(resume)play()
   }else{sync();audioStatus();if(tab==='audio')showPanel()}
   break
  }
  case 'big':button(a).innerHTML=I($('#stage').classList.toggle('large')?'Minimize':'Maximize');size();break
  case 'ratio':pause();show('Video format',[['16:9','RectangleHorizontal','YouTube video'],['9:16','RectangleVertical','YouTube Short'],['1:1','Square','Square']].map(([v,n,l])=>B(v,n,l+'<small>'+v+'</small>','option '+(p.ratio===v?'on':''))).join('')+'<small>Use Adjust to change the focus of each clip.</small>',v=>{close();commit(()=>p.ratio=v)});break
  case 'edit':if(c)select(c.id,true);break
  case 'split':case 'punch':split(a==='punch');break
  case 'left':case 'right':move(c,p.clips.indexOf(c)+(a==='left'?-1:1));break
  case 'reset':commit(()=>Object.assign(c,{x:.5,y:.5,speed:1,zoom:1,fit:false,vol:1}));break
  case 'remove':commit(()=>{p.music=null;sel=null});break
  case 'clipAudio':if(at().c)select(at().c.id,true);break
  case 'delete':if(c){
   commit(()=>{
    if(k==='music')p.music=null
    if(k==='video')removeClips(item=>item.id===c.id)
    if(k==='text')p.texts.splice(p.texts.indexOf(c),1)
    if(k!=='video')sel=null
    mobile=false;tab='media'
   })
   toast((k==='video'?'Clip removed':'Selection removed')+' · Undo available')
  }break
  case 'duplicate':if(c&&k!=='music')commit(()=>{let z={...c,id:id()};sel=z.id;if(k==='text'){z.t=cl(c.t+c.d,0,total()-c.d);p.texts.push(z);t=z.t}else{p.clips.splice(p.clips.indexOf(c)+1,0,z);t=start(z)}});break
  case 'mute':case 'silent':case 'hide':commit(()=>p[a]=!p[a]);toast(({mute:'Music',silent:'Clip audio',hide:'Text'})[a]+(p[a]?' off':' on'));break
  case 'fit':case 'plus':case 'minus':zoom(a==='fit'?0:+$('#zoom').value+(a==='plus'?10:-10));break
  case 'align':case 'gaps':case 'frame':case 'short':ai(a);break
  case 'help':pause();show('Editing in Cutroom',`<small>Hinglish pronunciation</small><a class="sourceCode" href="Cutroom-source.zip" download>Download source code (.zip)</a><small>Includes the editor, tests and instructions to restore large AI models. Personal projects and recordings are excluded.</small><p>Tap Range and drag over the timeline or tap two points. Adjust the times in seconds, preview and choose Delete range. On a keyboard use I and O to mark the start and end, then Delete. Escape cancels.</p><p>Import a recording into a new project, choose a style, then preview and apply. Follow the words combines transcript cues and vocal changes. Review the YouTube quality check before export.</p><p>In Studio, Dim my room keeps the original setting. Calibrate empty room uses a short reference shot from the same camera position. Eye contact can apply to cuts from one recording.</p><p>Choose AI tools → Hinglish voice edit. Transcribe a section or the timeline, choose your words and generate a preview. Match the length of your sentence. The speaker, timing and level are estimates. Lip movement stays unchanged. Voice models run locally and can take time on iPad.</p><p>AI tools → AI Director creates a preview. Adjust the options, cancel, or apply and undo the entire pass. Use Media → Insert here to add footage or overlay B-roll without changing the narration.</p><p>Transcript &amp; takes uses timed captions. Check estimated word times before removing a section. Studio voice cleanup runs on frame export. Eye contact is experimental and works best in a steady close-up.</p><p>If you hear no sound, check the speaker below the video. Tap a mute notice to restore sound. The Audio tab shows whether a clip has an audio track. On iPad, use the device volume buttons for preview. Export uses your mix levels.</p><p>Choose Conversation edit in AI tools to preview speech cuts and smooth close-ups. Tap Apply edit to keep them or Cancel to discard. Undo and Redo restore up to ten recent steps when reopening a saved project.</p><p>Tap Remove to cut a selection from the timeline. Use the bin in Media to remove a file from this project. Open the project name to start a new edit or switch projects. Import adds your clips in order. Tap an existing video to select it. Use Duplicate to intentionally repeat a clip.</p><p>Drag blue ends to trim and the middle to reorder. Select a clip and tap Adjust for volume, framing or speed. Scrub the ruler and use Split to cut.</p><p>For a talking head, open AI tools and choose Studio. Studio applies edits to the entire video by default. Choose This clip to make an exception. Dark uplight adds a gentle light from below. Try Natural depth to soften your room. For a replacement, choose a scene or your own photo and match its lighting to your face. Tap Before to compare. Check the edges of hair and hands before export.</p><p>On iPad, use Safari’s Share menu to add Cutroom to the Home Screen. On Mac, choose File → Add to Dock in Safari. Projects stay in the app or browser where you created them.</p><p>Track icons mute audio or hide text in your export. The speaker next to Play mutes only the preview.</p><p>AI analyzes original clip audio, ignoring the soundtrack. Script timing needs your own words. Smart framing uses a single frame.</p><hr><p>Space plays and pauses. S splits. F enlarges the preview. Use the left and right keys to step through the timeline. ⌘Z undoes an edit.</p><small>Keep your originals. Projects are saved locally in this browser. <a href="credits.txt" target="_blank" rel="noopener">Credits</a></small>`);break
 }
}
// Commit touch actions on release, not on press. Pointer capture keeps a
// small finger movement inside the same control. Ignore its synthetic click.
let toolPress=null,handledTap=null
const toolbarAction=e=>e.target.closest('#tools button[data-a],button[data-a=removeClip]')
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 handledTap=null
 const b=toolbarAction(e)
 if(!b||b.disabled||e.pointerType==='mouse'||!['split','delete','removeClip','cutRegion'].includes(b.dataset.a))return
 toolPress={id:e.pointerId,b}
 try{b.setPointerCapture(e.pointerId)}catch{}
},true)
document.addEventListener('pointercancel',e=>{if(toolPress?.id===e.pointerId)toolPress=null},true)
document.addEventListener('pointerup',e=>{
 if(toolPress?.id!==e.pointerId)return
 const {b}=toolPress;toolPress=null
 handledTap={at:performance.now(),b}
 const r=b.getBoundingClientRect()
 if(!b.isConnected||b.disabled||e.clientX<r.left-5||e.clientX>r.right+5||e.clientY<r.top-5||e.clientY>r.bottom+5)return
 e.preventDefault()
 run(b.dataset.a)
},true)
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(!b||b.disabled)return
 if(handledTap&&performance.now()-handledTap.at<800&&(e.detail||e.pointerType)&&
    (b===handledTap.b||toolbarAction(e))){handledTap=null;return}
 run(b.dataset.a)
})

$('#zoom').oninput=e=>zoom(+e.target.value)
$('#backdrop').onchange=e=>{importRoom(e.target.files[0]);e.target.value=''}
$('#files').onchange=e=>{importFiles([...e.target.files]);e.target.value=''}
$('#subs').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 const stamp=s=>s.replace(',','.').split(':').reduce((a,b)=>a*60+Number(b),0)
 review((await f.text()).replace(/\r/g,'').trim().split(/\n\s*\n/).flatMap(s=>{
  const m=s.match(/([\d:.]+(?:,\d+)?)\s*-->\s*([\d:.]+(?:,\d+)?)[^\n]*\n([\s\S]+)/)
  if(!m)return []
  const a=stamp(m[1]),b=Math.min(total(),stamp(m[2])),line=m[3].replace(/<[^>]+>/g,'').trim()
  return b>a&&line?[title(line,a,b-a,true)]:[]
 }))
}
document.ondragover=e=>{e.preventDefault();if(!reviewEdit&&!dialog.open)document.body.classList.add('drop')}
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drop')}
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drop');if(!reviewEdit&&!dialog.open)importFiles([...e.dataTransfer.files])}
document.onkeydown=e=>{
 if(!p||dialog.open||/INPUT|TEXTAREA/.test(e.target.tagName))return
 const k=e.key.toLowerCase()
 if(reviewEdit){if(k==='escape')finishReview(false);if(k===' '){e.preventDefault();play()}return}
 if(e.metaKey||e.ctrlKey){if(k==='z'||k==='d'){e.preventDefault();run(k==='d'?'duplicate':e.shiftKey?'redo':'undo')}return}
 if(k==='escape'&&region)return run('exitRegion')
 if(k==='i'||k==='o'){e.preventDefault();return run(k==='i'?'markIn':'markOut')}
 if(e.repeat&&['delete','backspace','s'].includes(k))return
 if(k==='escape'&&panelStart)return finishPanel(true)
 if(k==='escape')return run($('#stage').classList.contains('large')?'big':'hidePanel')
 const a=({' ':'play',s:'split',f:'big',delete:'delete',backspace:'delete'})[k]
 if(a){e.preventDefault();run(a)}
 if(k==='arrowleft'||k==='arrowright'){e.preventDefault();pause();seek(t+(k==='arrowleft'?-1:1)*(e.shiftKey?1:1/24),true)}
}
new ResizeObserver(()=>{if(p){size();timeline()}}).observe($('#screen'))
init()

