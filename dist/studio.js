// Person masks run on this device, loading the existing WebAssembly runtime only
// after a background or lighting effect has been chosen.
export const rooms = {den:'Reading room',home:'Window light',study:'Olive study',library:'Walnut library',loft:'Night loft',linen:'Daylight',noir:'After hours'}
export const looks = {
 off:['Off',0,0,0],soft:['Soft',27,17,10],warm:['Warm',34,12,16],film:['Cinema',38,9,25]
}
export const defaults = {room:'original',distance:65,dimming:63,uplight:64,exposure:0,contrast:0,warmth:0,tint:0,highlights:0,shadows:0,saturation:0,depth:2,edge:38,trim:18,match:55,key:0,fill:0,rim:0,tone:'off',side:'left'}
function graded(f){return !!(f.exposure||f.contrast||f.warmth||f.tint||f.highlights||f.shadows||f.saturation)}
export function active(f){return !!f && (graded(f)||(f.room && f.room!=='original')||!!(f.key||f.fill||f.rim))}
export function lightLook(tone){
 const [,key,fill,rim]=looks[tone]
 return {tone,key,fill,rim}
}
export class StudioError extends Error{}
const N=256,L=N*N
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{x=sat(x);return x*x*(3-2*x)}
function surface(w,h,read=false){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:read})
}
let engine
export async function boot(){
 const ort=await import('./ml/ort.wasm.min.mjs')
 ort.env.wasm.numThreads=1
 if(typeof window!=='undefined'||typeof WorkerGlobalScope!=='undefined')ort.env.wasm.wasmPaths=new URL('./ml/',import.meta.url).href
 const bytes=await (await fetch(new URL('./ml/person.onnx',import.meta.url))).arrayBuffer()
 const session=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm']})
 return async data=>{
  const a=new Float32Array(3*L)
  for(let i=0;i<L;i++){a[i]=data[4*i]/255;a[i+L]=data[4*i+1]/255;a[i+2*L]=data[4*i+2]/255}
  const image=new ort.Tensor('float32',a,[1,3,N,N])
  try{
   const {person}=await session.run({image})
   try{return person.data.slice()}finally{person.dispose()}
  }finally{image.dispose()}
 }
}
// Keep neural inference off the playback thread. In environments where a
// module worker is unavailable the same local model runs in the main realm.
let worker,serial=0,workerUnavailable=false
const jobs=new Map()
function failWorker(){
 workerUnavailable=true;worker?.terminate();worker=null
 for(const job of jobs.values())job.reject()
 jobs.clear()
}
async function computeMask(rgba){
 if(typeof window!=='undefined'&&!workerUnavailable&&typeof Worker!=='undefined'){
  try{
   if(!worker){
    worker=new Worker(new URL('./portrait-worker.js?v=9',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
     if(data.error)return failWorker()
     const job=jobs.get(data.id)
     if(job){jobs.delete(data.id);job.resolve(data.mask)}
    }
    worker.onerror=failWorker
   }
   const id=++serial
   return await new Promise((resolve,reject)=>{
    const timeout=setTimeout(failWorker,20000)
    jobs.set(id,{resolve:mask=>{clearTimeout(timeout);resolve(mask)},reject:()=>{clearTimeout(timeout);reject()}})
    worker.postMessage({rgba,id})
   })
  }catch{failWorker()}
 }
 engine??=boot()
 const predict=await engine
 return predict(rgba)
}
// Learn how colour and foreground probability covary around each boundary.
// Applying the local fit to higher-resolution source pixels lets the matte
// follow a shirt edge or a lock of hair instead of a 256px grid.
function refine(studio,frame,mask,edge,trim){
 const w=frame.width,h=frame.height
 const scale=Math.min(1,(studio.plateState==='matched'?1440:1152)/Math.max(w,h)),W=Math.round(w*scale),H=Math.round(h*scale)
 if(studio.guided?.canvas.width!==W||studio.guided.canvas.height!==H)studio.guided=surface(W,H,true)
 const g=studio.guided
 g.drawImage(frame,0,0,W,H)
 const image=g.getImageData(0,0,W,H),out=image.data
 const rgb=studio.small.getImageData(0,0,N,N).data
 const coeff=studio.coeff??=new Float32Array(L*4)
 const low=studio.low??=new Float32Array(L)
 for(let i=0;i<L;i++)low[i]=mask[i*4+3]/255
 const reg=300+edge*5
 // Only solve edge neighbourhoods. Flat regions are exact zeroes or ones.
 for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
  const at=i*4,p=low[i],x0=Math.max(0,x-2),x1=Math.min(N-1,x+2),y0=Math.max(0,y-2),y1=Math.min(N-1,y+2)
  if((p===0||p===1)&&p===low[y0*N+x0]&&p===low[y0*N+x1]&&p===low[y1*N+x0]&&p===low[y1*N+x1]){
   coeff[at]=coeff[at+1]=coeff[at+2]=0;coeff[at+3]=p;continue
  }
  let r=0,b=0,v=0,rr=0,b2=0,vv=0,ra=0,ba=0,va=0,a=0,n=0
  for(let yy=y0;yy<=y1;yy++)for(let j=yy*N+x0;j<=yy*N+x1;j++){
   const k=j*4,R=rgb[k],G=rgb[k+1],B=rgb[k+2],m=low[j]
   r+=R;v+=G;b+=B;rr+=R*R;vv+=G*G;b2+=B*B
   ra+=R*m;va+=G*m;ba+=B*m;a+=m;n++
  }
  r/=n;v/=n;b/=n;a/=n
  const div=1/(reg+(rr+vv+b2)/n-r*r-v*v-b*b)
  const dr=(ra/n-r*a)*div,dg=(va/n-v*a)*div,db=(ba/n-b*a)*div
  coeff[at]=dr;coeff[at+1]=dg;coeff[at+2]=db
  coeff[at+3]=a-dr*r-dg*v-db*b
 }
 const feather=.33+edge*.0028,shift=trim*.002
 for(let y=0,k=0;y<H;y++){
  const py=Math.max(0,(y+.5)*N/H-.5),y0=Math.min(N-2,Math.floor(py)),fy=Math.min(1,py-y0)
  for(let x=0;x<W;x++,k+=4){
   const px=Math.max(0,(x+.5)*N/W-.5),x0=Math.min(N-2,Math.floor(px)),fx=Math.min(1,px-x0)
   const i=(y0*N+x0)*4,j=i+4,u=i+4*N,v=u+4
   const r=out[k],g=out[k+1],b=out[k+2]
   const a=coeff[i+3]+r*coeff[i]+g*coeff[i+1]+b*coeff[i+2]
   const d=coeff[j+3]+r*coeff[j]+g*coeff[j+1]+b*coeff[j+2]
   const e=coeff[u+3]+r*coeff[u]+g*coeff[u+1]+b*coeff[u+2]
   const f=coeff[v+3]+r*coeff[v]+g*coeff[v+1]+b*coeff[v+2]
   const alpha=(a+(d-a)*fx)*(1-fy)+(e+(f-e)*fx)*fy
   out[k+3]=255*smooth(.5+(alpha-.5-shift)/(2*feather))
  }
 }
 studio.edgeImage=image;g.putImageData(image,0,0)
 return g.canvas
}
function sceneTone(ctx){
 const probe=surface(12,8,true);probe.drawImage(ctx.canvas,0,0,12,8)
 const data=probe.getImageData(0,0,12,8).data
 let r=0,g=0,b=0
 for(let i=0;i<data.length;i+=4){r+=data[i];g+=data[i+1];b+=data[i+2]}
 return [r/96,g/96,b/96]
}
function matchRoom(ctx,selected,mask,foreground,amount){
 const [r,g,b]=selected.tone,brightness=(r+g*2+b)/4,weight=amount/100
 const {width:w,height:h}=foreground.canvas
 foreground.clearRect(0,0,w,h)
 foreground.fillStyle='rgb('+[r,g,b].map(n=>Math.round(Math.min(255,Math.max(0,n*.75+brightness*.25)))).join(',')+')'
 foreground.fillRect(0,0,w,h)
 foreground.globalCompositeOperation='destination-in'
 foreground.drawImage(mask,0,0,w,h)
 foreground.globalCompositeOperation='source-over'
 ctx.save()
 ctx.globalAlpha=weight*.105
 ctx.globalCompositeOperation='soft-light'
 ctx.drawImage(foreground.canvas,0,0,ctx.canvas.width,ctx.canvas.height)
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=weight*.018
 ctx.drawImage(foreground.canvas,0,0,ctx.canvas.width,ctx.canvas.height)
 ctx.restore()
}

// A second, tighter crop gives the model more pixels around a presenter in
// landscape footage. Only fuse where both crops have a usable field of view.
async function refineWide(studio,frame,raw){
 const w=frame.width,h=frame.height
 if(w/h<1.24)return raw
 let cx=0,area=0
 for(let i=0;i<L;i++){
  const a=Math.max(0,raw[i]-.5)*(1-(i>>8)/N)
  cx+=(i%N+.5)*a;area+=a
 }
 if(area<80)return raw
 const side=Math.min(w,h*1.03),center=cx/area/N*w
 const x=Math.max(0,Math.min(w-side,center-side/2))
 const close=studio.close??=surface(N,N,true)
 // Mirror the second pass to reduce left/right bias around the head.
 close.save();close.translate(N,0);close.scale(-1,1)
 close.drawImage(frame,x,0,side,h,0,0,N,N);close.restore()
 const detail=await computeMask(close.getImageData(0,0,N,N).data)
 let mass=0
 for(let i=0;i<L;i+=8)mass+=detail[i]
 if(mass<85)return raw
 for(let col=0;col<N;col++){
  const u=((col+.5)*w/N-x)/side
  if(u<=0||u>=1)continue
  const j=Math.max(0,Math.min(254,(1-u)*N-.5)),left=Math.floor(j)
  const blend=.84*smooth(Math.min(u,1-u)/.18)
  for(let row=0;row<N;row++){
   const i=row*N+col,k=row*N+left
   const other=detail[k]+(detail[k+1]-detail[k])*(j-left)
   raw[i]+=(other-raw[i])*blend
  }
 }
 return raw
}
// A tight punch-in or 9:16 crop can cut through the head and shoulders.
// Estimate the silhouette with the extra context outside the visible crop,
// then project the prediction back into the visible frame.
async function refineCrop(studio,frame,raw,view){
 if(!view?.rect)return raw
 const {source,rect:{x,y,dx,dy}}=view,w=frame.width,h=frame.height
 if(dx<w||dy<h||dx/w<1.16&&dy/h<1.16)return raw
 const height=Math.min(dy,h*1.35),width=Math.min(dx,Math.max(w,height*1.04))
 if(width/w<1.08&&height/h<1.08)return raw
 const x0=Math.max(x,Math.min(x+dx-width,(w-width)/2))
 const y0=Math.max(y,Math.min(y+dy-height,(h-height)/2))
 const g=studio.contextView??=surface(N,N,true)
 const coords=[(x-x0)*N/width,(y-y0)*N/height,dx*N/width,dy*N/height]
 if(typeof source.draw==='function')source.draw(g,...coords)
 else g.drawImage(source,...coords)
 const pred=await computeMask(g.getImageData(0,0,N,N).data)
 let count=0
 for(let i=0;i<L;i+=8)count+=pred[i]
 if(count<100)return raw
 for(let row=0,i=0;row<N;row++){
  const py=Math.min(N-1,Math.max(0,((row+.5)*h-y0*N)/height-.5))
  const iy=Math.min(N-2,Math.floor(py)),fy=py-iy
  for(let col=0;col<N;col++,i++){
   const px=Math.min(N-1,Math.max(0,((col+.5)*w-x0*N)/width-.5))
   const ix=Math.min(N-2,Math.floor(px)),fx=px-ix,k=iy*N+ix
   const a=pred[k]+fx*(pred[k+1]-pred[k]),b=pred[k+N]+fx*(pred[k+N+1]-pred[k+N])
   const other=a+fy*(b-a)
   const border=smooth(1-Math.min(row/45,(255-row)/26,col/15,(255-col)/15))
   const uncertainty=1-Math.abs(raw[i]*2-1)
   raw[i]+=(other-raw[i])*(.19+.68*border+.24*uncertainty*(1-border))
  }
 }
 return raw
}
// Estimate both colours either side of a boundary, then compare the current
// RGB sample to their mixing line. Only trust a colour estimate that explains
// the pixel. This protects skin and texture in low contrast areas.
function despill(studio,ctx,w,h,strength){
 const im=studio.edgeImage
 if(!im||!strength)return
 const W=im.width,H=im.height,p=im.data
 const plate=studio.plateState==='matched'?studio.plate?.fine:null
 if(studio.clean?.canvas.width!==W||studio.clean.canvas.height!==H)studio.clean=surface(W,H)
 const clean=studio.clean,paint=studio.correction?.width===W&&studio.correction.height===H?studio.correction:clean.createImageData(W,H)
 studio.correction=paint
 const q=paint.data;q.fill(0)
 const d=Math.max(2,Math.round(Math.max(W,H)/210))
 const mask=studio.refinedAlpha??=new Float32Array(W*H)
 const alpha=mask.length===W*H?mask:(studio.refinedAlpha=new Float32Array(W*H))
 for(let y=d;y<H-d;y++)for(let x=d;x<W-d;x++){
  const i=(y*W+x)*4,a=p[i+3]/255
  alpha[i/4]=a
  if(a<.015||a>.985)continue
  let fg=0,r=0,g=0,b=0,bg=0,u=0,v=0,z=0
  for(let yy=-d;yy<=d;yy+=d)for(let xx=-d;xx<=d;xx+=d){
   const k=i+(yy*W+xx)*4,f=Math.max(0,p[k+3]-225),s=Math.max(0,30-p[k+3])
   if(f){r+=f*p[k];g+=f*p[k+1];b+=f*p[k+2];fg+=f}
   if(s){u+=s*p[k];v+=s*p[k+1];z+=s*p[k+2];bg+=s}
  }
  if(!fg||!bg&&!plate)continue
  r/=fg;g/=fg;b/=fg
  if(bg){u/=bg;v/=bg;z/=bg}
  if(plate){
   const D=Math.abs(plate[i]-u)+Math.abs(plate[i+1]-v)+Math.abs(plate[i+2]-z)
   const w=bg ? .8*sat(1-D/140) : 1
   u+=(plate[i]-u)*w;v+=(plate[i+1]-v)*w;z+=(plate[i+2]-z)*w
  }
  const dr=r-u,dg=g-v,db=b-z,R=p[i]-u,G=p[i+1]-v,B=p[i+2]-z
  const contrast=dr*dr+dg*dg+db*db
  const fraction=sat((R*dr+G*dg+B*db)/(1+contrast))
  const error=(R-dr*fraction)**2+(G-dg*fraction)**2+(B-db*fraction)**2
  const trust=contrast/(contrast+950)*1250/(1250+error)
  const m=a+Math.min(plate?.93:.8,4*a*(1-a))*trust*(fraction-a)
  alpha[i/4]=m
  const inv=1/Math.max(.22,m)
  q[i]=p[i]+Math.max(-80,Math.min(80,R*(inv-1)))
  q[i+1]=p[i+1]+Math.max(-80,Math.min(80,G*(inv-1)))
  q[i+2]=p[i+2]+Math.max(-80,Math.min(80,B*(inv-1)))
  q[i+3]=255*strength*trust
 }
 for(let y=d;y<H-d;y++)for(let x=d;x<W-d;x++){
  const k=y*W+x
  p[k*4+3]=255*alpha[k]
 }
 studio.guided.putImageData(im,0,0)
 clean.putImageData(paint,0,0)
 ctx.drawImage(clean.canvas,0,0,w,h)
}
// Match the exposure of the replacement to light measured around the person.
// Dampen changes so small movements don't cause exposure pumping.
function sceneExposure(studio,layer,key,amount){
 const light=studio.sourceLight
 if(!light||!amount)return
 const [r,g,b]=studio.still.tone
 const bg=(r+2*g+b)*.25
 const delta=Math.max(-.24,Math.min(.22,(light-bg-12)/220))*amount/100
 const value=studio.exposure?.key===key?studio.exposure.value*.84+delta*.16:delta
 studio.exposure={key,value}
 const w=layer.canvas.width,h=layer.canvas.height
 layer.save()
 layer.fillStyle=value>0?'#ffeedc':'#080e19'
 layer.globalAlpha=Math.abs(value)*.63;layer.fillRect(0,0,w,h)
 layer.restore()
}

const photos=new Map()
function photo(room,lookup){
 if(room.startsWith('photo:')){
  const el=lookup(room.slice(6))
  if(!el)throw new StudioError('Your background photo is unavailable. Choose a photo again.')
  return el
 }
 if(!rooms[room])return null
 if(!photos.has(room))photos.set(room,new Promise((ok,no)=>{
  const img=new Image()
  img.onload=()=>ok(img)
  img.onerror=()=>{photos.delete(room);no(new StudioError('The backdrop could not load. Reconnect and try again.'))}
  img.src=new URL('./studio/'+room+'.webp',import.meta.url).href
 }))
 return photos.get(room)
}
// Separable, edge-clamped box filters. Alpha-weighting keeps the person's
// colours from bleeding out into the blurred room. No canvas.filter required.
function soften(ctx,r){
 const {width:w,height:h}=ctx.canvas
 const im=ctx.getImageData(0,0,w,h),a=im.data,b=new Float32Array(a.length)
 for(let i=0;i<a.length;i+=4){
  const alpha=a[i+3]/255
  a[i]*=alpha;a[i+1]*=alpha;a[i+2]*=alpha
 }
 function pass(src,dst,lines,n,step,row){
  const div=2*r+1
  for(let l=0;l<lines;l++)for(let c=0;c<4;c++){
   let p=l*row+c,s=src[p]*(r+1)
   for(let k=1;k<=r;k++)s+=src[p+step*k]
   for(let x=0;x<n;x++){
    dst[p+step*x]=s/div
    s+=src[p+step*Math.min(n-1,x+r+1)]-src[p+step*Math.max(0,x-r)]
   }
  }
 }
 for(let j=0;j<2;j++){pass(a,b,h,w,4,4*w);pass(b,a,w,h,4*w,4)}
 for(let i=0;i<a.length;i+=4){
  const scale=255/Math.max(1,a[i+3])
  a[i]*=scale;a[i+1]*=scale;a[i+2]*=scale;a[i+3]=255
 }
 ctx.putImageData(im,0,0)
}
function fill(ctx,image){
 const {width:w,height:h}=ctx.canvas,u=image.naturalWidth||image.width,v=image.naturalHeight||image.height
 const scale=Math.max(w/u,h/v)
 ctx.drawImage(image,(w-u*scale)/2,(h-v*scale)/2,u*scale,v*scale)
}
// Preserve a stable core inside the upper silhouette. Match local patches
// back to the last frame instead of averaging masks at fixed coordinates.
function protectFace(data,colors,prev){
 const stable=prev?.data,old=prev?.colors
 const raw=data.slice()
 for(let y=3;y<175;y++){
  for(let x=3;x<N-3;x++){
   const i=y*N+x,a=raw[i]
   if(a<.14||a>.98)continue
   let support=0
   for(const delta of [-3,3,-2*N,2*N,-2*N-2,2*N+2,-2*N+2,2*N-2])if(raw[i+delta]>.78)support++
   if(support>=6){data[i]=Math.max(a,.94);continue}
   if(!support)continue
   let match=0
   if(stable){
    let min=85
    for(let dy=-4;dy<=4;dy+=2)for(let dx=-8;dx<=8;dx+=2){
     if(x+dx<2||x+dx>N-3||y+dy<1)continue
     const j=i+dx+N*dy
     if(stable[j]<.8)continue
     let diff=0
     for(const u of [0,1,-1,N])for(let ch=0;ch<3;ch++)
      diff+=Math.abs(colors[(i+u)*4+ch]-old[(j+u)*4+ch])
     min=Math.min(min,diff+Math.abs(dx)+Math.abs(dy))
    }
    match=sat(1-min/85)
   }
   // Higher confidence for colours supported by neighbouring face pixels.
   let distance=124
   for(const d of [-3,3,-2*N,2*N,-2*N-2,2*N+2,-2*N+2,2*N-2]){
    if(raw[i+d]<.8)continue
    const j=i*4,k=(i+d)*4
    distance=Math.min(distance,Math.abs(colors[j]-colors[k])+Math.abs(colors[j+1]-colors[k+1])+Math.abs(colors[j+2]-colors[k+2]))
   }
   const affinity=sat(1-distance/86)
   data[i]=a+(1-a)*Math.min(.9,.57*affinity+.53*match)*sat(a*2.1)
  }
 }
}
// Neutral matte wall with a soft, warm pool of light cast upwards. Cache
// one texture per size, so the wall grain never flickers between frames.
function darkWall(studio,f,w,h){
 const key=[w/h,f.uplight].join('/')
 if(studio.wall?.key===key)return studio.wall.canvas
 const W=w>h?1280:Math.round(1280*w/h),H=Math.round(W*h/w)
 const g=surface(W,H),im=g.createImageData(W,H),q=im.data
 let seed=19319
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
  const v=y/H,u=x/W
  // Light falls off towards the top and to either side of the fixture.
  const glow=Math.exp(-((v-1.045)**2/.37+(u-.285)**2/(.105-.072*v)))*f.uplight/100
  const wash=Math.exp(-((v-1.15)**2/.49+(u-.715)**2/.054))*f.uplight/100
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  const grain=((seed>>>16)/65536-.5)*3.5
  const plaster=Math.sin(51*u+Math.sin(13*v))*Math.cos(43*v-4*u)+Math.sin(33*v+6*u)*.45
  const base=8+v*6+grain+1.4*plaster*(.14+glow)+4*Math.sin(u*3.14)
  const fall=1-.25*smooth((u-.83)*38)-.23*smooth((.13-u)*30)
  q[k]=(base+150*glow+53*wash)*fall;q[k+1]=(base+1+95*glow+49*wash)*fall;q[k+2]=(base+5+43*glow+51*wash)*fall;q[k+3]=255
 }
 g.putImageData(im,0,0);studio.wall={key,canvas:g.canvas}
 return g.canvas
}
function grade(ctx,f){
 const {width:w,height:h}=ctx.canvas
 const im=ctx.getImageData(0,0,w,h),p=im.data
 const lut=new Float32Array(768),e=2**(f.exposure/100),s=1+f.saturation/100
 const contrast=1+f.contrast/120,warm=f.warmth*.42,tint=f.tint*.27
 for(let i=0;i<256;i++){
  const u=i/255
  const corrected=i*e+(f.shadows*(1-u)**3+f.highlights*u**3)*.63
  const v=(corrected-112)*contrast+112
  const bias=.34+2.1*u*(1-u)
  lut[i]=v+(warm+tint)*bias;lut[i+256]=v-tint*bias;lut[i+512]=v+(-warm+tint)*bias
 }
 for(let k=0;k<p.length;k+=4){
  const r=lut[p[k]],g=lut[256+p[k+1]],b=lut[512+p[k+2]],gray=(.2126*r+.7152*g+.0722*b)*(1-s)
  p[k]=gray+s*r;p[k+1]=gray+s*g;p[k+2]=gray+s*b
 }
 ctx.putImageData(im,0,0)
}
// A separate worker lets the lightweight mask continue during live playback.
let portrait,chain=Promise.resolve()
function precise(input){
 const run=async()=>{
  if(typeof window==='undefined'||typeof Worker==='undefined')return (await import('./matte.js')).infer(input)
  portrait??=new Worker(new URL('./matte.js?v=9',import.meta.url),{type:'module'})
  return new Promise((resolve,reject)=>{
   const fail=()=>{clearTimeout(id);portrait?.terminate();portrait=null;reject(Error('Portrait model unavailable'))}
   const id=setTimeout(fail,30000)
   portrait.onerror=fail
   portrait.onmessage=({data})=>{if(data.error)return fail();clearTimeout(id);resolve(data.mask)}
   portrait.postMessage(input,[input.rgba.buffer])
  })
 }
 chain=chain.then(run,run)
 return chain
}
// Estimate displacements only where the two mattes disagree or are soft.
// Reuse an edge only if its local texture still matches the reference.
export function projectDetail(ref,colors,data,same){
 const orig=ref.colors,alpha=ref.alpha
 const current=same?null:data.slice()
 for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
  let a=alpha[i],confidence=1
  if(!same){
   if(Math.abs(a-data[i])<.03&&(a<.03||a>.97))continue
   if(x<2||x>N-3||y<2||y>N-3)continue
   let best=130,index=i
   function check(dx,dy){
    const j=i+dx+dy*N
    if(x+dx<2||x+dx>N-3||y+dy<2||y+dy>N-3)return
    let err=1.55*(Math.abs(dx)+Math.abs(dy))
    for(const n of [0,-2,2,-512,512]){
     const u=(i+n)*4,v=(j+n)*4
     err+=(Math.abs(colors[u]-orig[v])+Math.abs(colors[u+1]-orig[v+1])+Math.abs(colors[u+2]-orig[v+2]))*(n===0?.46:.135)
     if(err>=best)return
    }
    if(err<best){index=j;best=err}
   }
   check(0,0)
   if(best>9){
    for(let dy=-6;dy<=6;dy+=3)for(let dx=-12;dx<=12;dx+=3)check(dx,dy)
    const xx=index%N-x,yy=(index>>8)-y
    for(let dy=yy-1;dy<=yy+1;dy++)for(let dx=xx-1;dx<=xx+1;dx++)check(dx,dy)
   }
   a=alpha[index]
   confidence=smooth(1-(best-19)/90)
  }
  const weight=a>.78?(data[i]<.08?.19:.98):a<.2?.96:.86
  // A stale reference may have wall where the speaker has moved.
  // Trust a strong current interior over a weak historical edge match.
  if(!same&&a<data[i]&&data[i]>.62&&y<175&&x>=2&&x<N-2&&y>=2){
   const support=Math.min(current[i-2],current[i+2],current[i-2*N],current[i+2*N])
   const interior=smooth((support-.48)/.38)
   confidence*=1-interior*smooth((data[i]-a-.08)/.40)*.96
  }
  data[i]+=(a-data[i])*weight*confidence
 }
}
// Discard isolated specks. Keep secondary people and larger hand regions.
function clearSpecks(data){
 const seen=new Uint8Array(L),queue=new Int32Array(L)
 for(let i=0;i<L;i++){
  if(seen[i]||data[i]<.32)continue
  let n=1
  queue[0]=i;seen[i]=1
  for(let t=0;t<n;t++){
   const j=queue[t]
   for(const k of [j-N,j+N,j-1,j+1]){
    if(k<0||k>=L||seen[k]||data[k]<.32||Math.abs(j%N-k%N)>1)continue
    seen[k]=1;queue[n++]=k
   }
  }
  if(n<110)for(let t=0;t<n;t++)data[queue[t]]=0
 }
}
// Estimate which side of the presenter is lit. Use soft shading, never
// brighten an outline uniformly. Ramp changes to avoid pulsing on head turns.
function lightBalance(studio,mask,clip,time){
 const src=studio.prev?.colors
 if(!src)return 0
 let center=0,weight=0
 for(let y=18;y<154;y+=3)for(let x=4;x<N-4;x+=3){
  const k=4*(y*N+x)
  if(mask[k+3]<240)continue
  center+=x;weight++
 }
 if(weight<60)return 0
 center/=weight
 let l=0,r=0,n=0
 for(let y=18;y<154;y+=3)for(let x=4;x<68;x+=3){
  const i=(y*N+Math.floor(center)-x)*4,j=i+8*x
  if(center<x||center+x>=N||mask[i+3]<244||mask[j+3]<244)continue
  const a=(src[i]+src[i+1]*2+src[i+2])*.25,b=(src[j]+src[j+1]*2+src[j+2])*.25
  if(Math.min(a,b)<24||Math.max(a,b)>242)continue
  l+=a;r+=b;n++
 }
 let v=n>45?Math.max(-1,Math.min(1,(l-r)/n/39)):0
 const old=studio.balance
 if(old?.clip===clip&&time>old.time&&time-old.time<.4)v=old.v*.88+v*.12
 studio.balance={v,clip,time}
 return v
}
function movedSince(anchor,data){
 if(!anchor)return false
 let changed=0,size=0
 for(let i=N*6;i<N*172;i+=11){
  if(anchor.alpha[i]>.62||data[i]>.62)size++
  if(Math.abs(anchor.alpha[i]-data[i])>.74)changed++
 }
 return changed>Math.max(38,size*.13)
}

async function portraitDetail(studio,frame,clip,time,colors,data,detail){
 if(studio.failed)return
 const ref=studio.anchor
 const age=ref?.clip===clip?time-ref.time:Infinity
 if((age<0||age>.74||age>(detail?.16:.28)&&movedSince(ref,data)||detail&&age>.08&&!studio.prev?.detail)&&!studio.pending){
  const aspect=frame.width/frame.height
  // Reframe a single speaker to avoid compressing their face in landscape.
  let left=N,right=0
  for(let i=0;i<L;i+=2)if(data[i]>.7){left=Math.min(i%N,left);right=Math.max(i%N,right)}
  const square=aspect>1.35&&right>left&&(right-left)*aspect<N*1.05
  const width=square?1/aspect:1,origin=square?Math.max(0,Math.min(1-width,(left+right+2)/(2*N)-width/2)):0
  const w=square?224:aspect>1?320:Math.max(96,Math.round(10*aspect)*32),h=square?224:aspect>1?Math.max(96,Math.round(10/aspect)*32):320
  if(studio.probe?.canvas.width!==w||studio.probe.canvas.height!==h)studio.probe=surface(w,h,true)
  const probe=studio.probe
  probe.drawImage(frame,origin*frame.width,0,width*frame.width,frame.height,0,0,w,h)
  const rgba=probe.getImageData(0,0,w,h).data
  const ticket=studio.ticket
  studio.pending=precise({rgba,w,h}).then(mask=>{
   if(studio.ticket!==ticket)return
   const alpha=new Float32Array(L)
   let area=0
   for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
    const u=((x+.5)/N-origin)/width
    if(u<0||u>1){alpha[i]=data[i];continue}
    const a=Math.max(0,u*w-.5),b=Math.max(0,(y+.5)*h/N-.5)
    const l=Math.min(w-2,a|0),t=Math.min(h-2,b|0),fx=sat(a-l),fy=sat(b-t),p=t*w+l
    alpha[i]=sat((mask[p]*(1-fx)+mask[p+1]*fx)*(1-fy)+(mask[p+w]*(1-fx)+mask[p+w+1]*fx)*fy)
    if(square)alpha[i]=data[i]+(alpha[i]-data[i])*smooth(Math.min(u,1-u)*17)
    area+=alpha[i]
   }
   if(area>200&&area<L*.98)studio.anchor={colors,alpha,clip,time}
  }).catch(e=>{console.warn('Portrait detail unavailable',e);studio.failed=true}).finally(()=>{studio.pending=null})
 }
 if(detail&&studio.pending)await studio.pending
 const best=studio.anchor
 if(best?.clip===clip&&time>=best.time&&time-best.time<1.25)projectDetail(best,colors,data,time===best.time)
}
// Broad penumbra cast away from the key. Bounced amber light is strongest
// on lower surfaces facing the pool, fading inside the silhouette.
function depthLight(studio,ctx,layer,mask,f){
 const strength=f.match/100
 if(!strength)return
 const w=144,h=144,dim=w*h
 const shadow=studio.shadow??=surface(w,h,true),bounce=studio.bounce??=surface(w,h)
 const pixels=shadow.createImageData(w,h),p=pixels.data,glow=bounce.createImageData(w,h),q=glow.data
 const alpha=studio.coverage??=new Float32Array(dim)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const u=Math.floor((x+.5)*N/w),v=Math.floor((y+.5)*N/h)
  alpha[i]=mask[(u+v*N)*4+3]/255
  p[i*4+3]=255
 }
 // Summed areas for soft occlusion and edge-distance estimates.
 const table=studio.table??=new Float32Array((w+1)*(h+1)),stride=w+1
 for(let y=0;y<h;y++){
  let line=0
  for(let x=0;x<w;x++){
   line+=alpha[y*w+x]
   table[(y+1)*stride+x+1]=line+table[y*stride+x+1]
  }
 }
 function avg(x,y,r){
  const l=Math.max(0,x-r),t=Math.max(0,y-r)*stride,b=Math.min(h,y+r+1)*stride,k=Math.min(w,x+r+1)
  if(k<=l||b<=t)return 0
  return (table[b+k]-table[t+k]-table[b+l]+table[t+l])*stride/((k-l)*(b-t))
 }
 const depth=sat(f.distance/100)
 const isWall=f.room==='uplight'||f.room==='dim'
 const room=studio.radiance??=surface(w,h,true)
 room.drawImage(layer.canvas,0,0,w,h)
 const light=room.getImageData(0,0,w,h).data
 const bias=f.key?(f.side==='right'?-1:1):studio.direction
 const dir=Number.isFinite(bias)?bias:0
 const spread=Math.round(8+depth*17),fall=Math.round(5+depth*11)
 const shift=Math.round((4+depth*17)*dir),lift=Math.round(2+depth*6)
 const idx=(x,y)=>4*(Math.min(h-1,Math.max(0,y))*w+Math.max(0,Math.min(w-1,x)))
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const k=i*4,v=y/h,u=x/w
  const shade=avg(x-shift,y-lift,spread)*.6+avg(x-Math.round(shift*.8),y-lift,fall)*.4
  p[k+3]=shade*(145-83*depth)*strength*(isWall?1:.47)
  // Read the background outwards from the silhouette normal. Weight by
  // incident light and distance inside the foreground to avoid a bright halo.
  const nx=avg(x-3,y,4)-avg(x+3,y,4),ny=avg(x,y-3,4)-avg(x,y+3,4)
  const norm=Math.sqrt(nx*nx+ny*ny),scale=8/Math.max(.25,norm)
  const index=idx(x+Math.round(nx*scale),y+Math.round(ny*scale))
  const exterior=sat(1-avg(x,y,6))
  const gain=alpha[i]*exterior*sat(norm*2.4)*(.38+.62*v)
  const amount=gain*strength*(isWall?1.9:.72)
  const base=strength*(isWall?30:6)
  const reflected=amount*(light[index]+light[index+1]+light[index+2])/3
  const opacity=Math.min(95,reflected+base)
  const side=1+dir*(u-.5)*.5
  q[k]=(light[index]*amount*175+base*12)/opacity*side
  q[k+1]=(light[index+1]*amount*175+base*6)/opacity*side
  q[k+2]=light[index+2]*amount*175/opacity*side
  q[k+3]=opacity
 }
 shadow.putImageData(pixels,0,0);bounce.putImageData(glow,0,0)
 layer.drawImage(shadow.canvas,0,0,layer.canvas.width,layer.canvas.height)
 return bounce.canvas

}

// A clean view of the room is stored once per source in project coordinates.
// Align it with the same pan and zoom as the input, including Director moves.
async function usePlate(studio,frame,view,url,colors,data){
 studio.plateState=''
 if(!url||!view?.rect)return
 try{
  if(studio.plate?.url!==url){
   const image=new Image()
   await new Promise((ok,no)=>{image.onload=ok;image.onerror=no;image.src=url})
   studio.plate={url,image}
  }
  const ctx=studio.plateCtx??=surface(N,N,true)
  const {x,y,dx,dy}=view.rect
  ctx.fillStyle='#161720';ctx.fillRect(0,0,N,N)
  ctx.drawImage(studio.plate.image,x*N/frame.width,y*N/frame.height,dx*N/frame.width,dy*N/frame.height)
  const bg=ctx.getImageData(0,0,N,N).data
  studio.plateState=applyReference(data,colors,bg)?'matched':'skipped'
  if(studio.plateState==='matched'){
   const W=frame.width,H=frame.height,mag=Math.min(1,1440/Math.max(W,H)),pw=Math.round(W*mag),ph=Math.round(H*mag)
   const key=[pw,ph,x,y,dx,dy,W,H].join('/')
   if(studio.plate.key!==key){
    const large=surface(pw,ph,true)
    large.fillStyle='#161720';large.fillRect(0,0,pw,ph)
    large.drawImage(studio.plate.image,x*pw/W,y*ph/H,dx*pw/W,dy*ph/H)
    studio.plate.fine=large.getImageData(0,0,pw,ph).data
    studio.plate.key=key
   }
  }
 }catch{studio.plateState='skipped'}
}
export function applyReference(data,colors,bg){
 // Estimate a small auto-exposure shift from clear background pixels.
 let r=0,g=0,b=0,n=0
 for(let i=0;i<L;i+=5)if(data[i]<.055){
  const k=i*4
  r+=colors[k]-bg[k];g+=colors[k+1]-bg[k+1];b+=colors[k+2]-bg[k+2];n++
 }
 if(n<250)return false
 r/=n;g/=n;b/=n
 if(Math.max(Math.abs(r),Math.abs(g),Math.abs(b))>32)return false
 const distance=i=>{
  const k=i*4
  return (Math.abs(colors[k]-bg[k]-r)+Math.abs(colors[k+1]-bg[k+1]-g)+Math.abs(colors[k+2]-bg[k+2]-b))/3
 }
 let consistent=0
 for(let i=0;i<L;i+=5)if(data[i]<.055&&distance(i)<18)consistent++
 if(consistent<n*.73)return false
 const copy=data.slice()
 for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){
  const i=y*N+x,a=copy[i]
  if(a>.975)continue
  const d=distance(i)
  const core=Math.max(copy[i-2],copy[i+2],copy[i+2*N],copy[i-2*N])
  if(d<17&&a<.85)data[i]*=1-.86*smooth((17-d)/12)*smooth((.85-a)/.31)
  else if(core>.6&&d>22){
   const score=smooth((d-22)/30)*smooth((core-.6)/.34)
   data[i]+=(1-a)*score*(a>.12?.91:.55)
  }
 }
 return true
}

export class Studio {
 reset(){this.balance=null;this.ticket={};this.anchor=null;this.failed=false;this.prev=null;this.still=null;this.lastDetail=null;this.exposure=null;this.sourceLight=0}
 async matte(frame,clip,time,detail=false,view,preciseEdges=false){
  if(this.prev&&(clip!==this.prev.clip||time<this.prev.time||time-this.prev.time>.28)){
   this.prev=null;this.anchor=null;this.lastDetail=null;this.ticket={}
   this.balance=null;this.exposure=null
   if(this.pending&&detail)await this.pending
  }
  const prev=this.prev
  if(prev&&prev.clip===clip && time===prev.time && prev.preciseEdges===preciseEdges && (!detail||prev.detail))return prev.data
  const input=this.small??=surface(N,N,true)
  input.drawImage(frame,0,0,N,N)
  const colors=input.getImageData(0,0,N,N).data
  const data=await computeMask(colors)
  let moving=false
  if(prev&&prev.clip===clip&&this.lastDetail&&Math.abs(time-this.lastDetail.time)>.075){
   let changed=0
   for(let i=0;i<L;i+=13){
    const k=i*4,ref=this.lastDetail.colors
    if(data[i]>.2&&Math.abs(colors[k]-ref[k])+Math.abs(colors[k+1]-ref[k+1])+Math.abs(colors[k+2]-ref[k+2])>94)changed++
   }
   moving=changed>105
  }
  const update=moving||!this.lastDetail||this.lastDetail.clip!==clip||detail&&!prev?.detail||Math.abs(time-this.lastDetail.time)>(detail?.20:.38)
  if(update){
   if(frame.width>=frame.height*1.24)await refineWide(this,frame,data)
   else if(!view?.source?.currentTime||detail)await refineCrop(this,frame,data,view)
   this.lastDetail={clip,time,colors,data:data.slice()}
  }else{
   const ref=this.lastDetail
   for(let i=0;i<L;i++){
    const j=i*4
    const err=Math.abs(colors[j]-ref.colors[j])+Math.abs(colors[j+1]-ref.colors[j+1])+Math.abs(colors[j+2]-ref.colors[j+2])
    data[i]+=(ref.data[i]-data[i])*.86*sat(1-err/55)
   }
  }
  let total=0,count=0
  for(let i=0;i<L;i+=7){
   if(data[i]>.15)continue
   const k=4*i
   total+=.25*colors[k]+.55*colors[k+1]+.2*colors[k+2];count++
  }
  this.sourceLight=count>24?total/count:0
  if(prev&&prev.clip===clip && time>prev.time && time-prev.time<.24){
   for(let i=0;i<L;i++){
    const d=prev.data[i]-data[i]
    const j=4*i,old=prev.colors
    const motion=(Math.abs(colors[j]-old[j])+Math.abs(colors[j+1]-old[j+1])+Math.abs(colors[j+2]-old[j+2]))/100
    const still=sat(1-motion*1.6)
    data[i]+=d*(.72*still*still+.09*sat(1-Math.abs(d)*1.5))
   }
  }
  protectFace(data,colors,prev?.clip===clip&&time>prev.time&&time-prev.time<.22?prev:null)
  if(preciseEdges){await portraitDetail(this,frame,clip,time,colors,data,detail);clearSpecks(data)}
  this.prev={clip,time,data,colors,detail,preciseEdges}
  return data
 }
 async apply(ctx,fx,clip,time,lookup,live=false,view){
  if(!active(fx))return
  const f={...defaults,...fx},frame=ctx.canvas,w=frame.width,h=frame.height
  try{
   if(f.room==='original'&&!f.key&&!f.fill&&!f.rim){grade(ctx,f);return 1}
   const dim=f.room==='dim',dark=f.room==='uplight'
   const [data,room]=await Promise.all([this.matte(frame,clip,time,!live,view,dim||dark||!!rooms[f.room]||f.room.startsWith("photo:")),dark?darkWall(this,f,w,h):photo(f.room,lookup)])
   const plateData=f.plate?data.slice():data
   if(f.plate&&this.prev)await usePlate(this,frame,view,f.plate,this.prev.colors,plateData)
   else this.plateState=''
   const mask=this.mask??=surface(N,N),light=this.light??=surface(N,N)
   const pixels=mask.createImageData(N,N),m=pixels.data
   const softness=.335+f.edge*.00125
   let area=0,cx=0,cy=0
   for(let i=0;i<L;i++){
    const p=smooth(.5+(plateData[i]-.5-f.trim*.0009)/(2*softness))
    m[4*i+3]=255*p;area+=p;cx+=p*(i%N);cy+=p*(i>>8)
   }
   mask.putImageData(pixels,0,0)
   this.direction=lightBalance(this,m,clip,time)
   if(f.key||f.fill||f.rim){
    // Screen light is weighted by the person matte. The back light follows
    // the upper silhouette on the side opposite the key.
    const glow=light.createImageData(N,N),q=glow.data
    const dir=f.side==='left'?1:-1,center=area?cx/area:128,top=area?Math.max(52,cy/area-52):100
    const radius=Math.max(48,Math.min(136,Math.sqrt(area)*.64))
    const warm=f.tone==='warm',film=f.tone==='film'
    for(let i=0;i<L;i++){
     const a=m[4*i+3]/255;if(!a)continue
     const x=i%N,y=i>>8,dx=dir*(x-center)/radius,dy=(y-top)/120
     const key=f.key*.94*Math.exp(-1.3*(dx+.49)**2-1.1*dy*dy)
     const fill=f.fill*.84*Math.exp(-.99*(dx-.58)**2-.86*dy*dy)
     const edge=(step)=>m[4*(Math.max(0,y-step)*N+Math.max(0,Math.min(255,x+dir*step)))+3]/255
     const rim=f.rim*.48*Math.max(0,a-(edge(1)+edge(2)+edge(3)+edge(4)+edge(5)+edge(6)+edge(7)+edge(8))/8)*sat(.82+dx*.52-dy*.25)
     q[4*i]=key+fill*.78+rim*(film?.26:1)
     q[4*i+1]=key*(warm?.76:.92)+fill*.93+rim*(warm?.59:.85)
     q[4*i+2]=key*(warm?.51:film?.7:.88)+fill+rim*(warm?.26:1)
     q[4*i+3]=255*a*a
    }
    light.putImageData(glow,0,0)
   }
   let layer,reflected
   if(room||dim||f.room==='blur'||f.room==='portrait'){
    const portrait=f.room==='portrait',blur=dim||portrait||f.room==='blur',amount=dark?0:blur?Math.max(2,f.depth):f.depth
    const edgeMask=refine(this,frame,m,f.edge,f.trim)
    const scale=Math.min(1,(dark?1280:amount?Math.max(520,1320-amount*57):1920)/Math.max(w,h))
    const bw=Math.round(w*scale),bh=Math.round(h*scale)
    if(!this.bg||this.bg.canvas.width!==bw||this.bg.canvas.height!==bh)this.bg=surface(bw,bh,true)
    layer=this.bg
    if(room&&this.still?.img===room&&this.still.depth===amount&&this.still.width===bw&&this.still.height===bh){
     const zoom=view?.relativeZoom||1
     layer.drawImage(this.still.canvas,(1-zoom)*bw/2,(1-zoom)*bh/2,bw*zoom,bh*zoom)
    }else{
     fill(layer,room||frame)
     if(blur){
      layer.globalCompositeOperation='destination-out';layer.drawImage(edgeMask,0,0,bw,bh);layer.globalCompositeOperation='source-over'
     }
     if(amount)soften(layer,Math.max(1,Math.round(amount*Math.max(bw,bh)/800)))
     if(dim){
      // Preserve the room's geometry and soften practical lights.
      const wall=darkWall(this,f,w,h)
      layer.save()
      layer.globalAlpha=.38+f.dimming*.0053
      layer.drawImage(wall,0,0,bw,bh)
      layer.restore()
      despill(this,ctx,w,h,.64)
      reflected=depthLight(this,ctx,layer,m,f)
     }
     if(portrait){
      // Keep the original camera perspective and cast shadows. Lower the
      // room exposure very gently, with a wider falloff near the margins.
      const grad=layer.createRadialGradient(bw*.5,bh*.42,bh*.07,bw*.5,bh*.42,Math.max(bw,bh)*.69)
      grad.addColorStop(0,'rgba(20,18,18,.04)');grad.addColorStop(1,'rgba(5,12,20,.27)')
      layer.fillStyle=grad;layer.fillRect(0,0,bw,bh)
     }
     if(room){
      const cached=surface(bw,bh);cached.drawImage(layer.canvas,0,0)
      this.still={tone:sceneTone(cached),img:room,depth:amount,width:bw,height:bh,canvas:cached.canvas}
      const zoom=view?.relativeZoom||1
      if(zoom!==1)layer.drawImage(cached.canvas,(1-zoom)*bw/2,(1-zoom)*bh/2,bw*zoom,bh*zoom)
     }else this.still=null
    }
    if(room){
     if(!dark)sceneExposure(this,layer,clip+'/'+f.room,f.match)
     // Slight shared colour from the environment without flattening blacks.
     const spill=layer.createRadialGradient(bw*.5,bh*.42,bh*.1,bw*.5,bh*.42,Math.max(bw,bh)*.76)
     spill.addColorStop(0,'rgba(10,12,18,0)');spill.addColorStop(1,'rgba(10,12,18,.13)')
     layer.fillStyle=spill;layer.fillRect(0,0,bw,bh)
     despill(this,ctx,w,h,.82)
     reflected=depthLight(this,ctx,layer,m,f)
    }
    layer.globalCompositeOperation='destination-out';layer.drawImage(edgeMask,0,0,bw,bh);layer.globalCompositeOperation='source-over'
    if(reflected){
     layer.globalCompositeOperation='destination-over'
     layer.drawImage(reflected,0,0,bw,bh)
     layer.globalCompositeOperation='source-over'
    }
    ctx.save()
    if(portrait)ctx.globalAlpha=.97
    ctx.drawImage(layer.canvas,0,0,w,h);ctx.restore()
    if(room&&!dark&&f.match)matchRoom(ctx,this.still,edgeMask,this.tint??=surface(320,320),f.match)
   }
   if(f.key||f.fill||f.rim){
    ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(light.canvas,0,0,w,h);ctx.restore()
   }
   if(graded(f))grade(ctx,f)
   return area/L
  }catch(e){
   engine=null;this.reset()
   if(e instanceof StudioError)throw e
   console.error(e);throw new StudioError('Could not run Studio on this device. Reload and try again, or reset Studio on this clip.')
  }
 }
}
