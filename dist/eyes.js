// Small, user-calibrated adjustment. Both eye patches have to agree about
// displacement, otherwise leave the frame alone. All positions are local.
const clamp=x=>Math.max(0,Math.min(1,x))
function region(ctx,p,d){
 const w=ctx.canvas.width,h=ctx.canvas.height
 const x=Math.floor(p.x-d*.58),y=Math.floor(p.y-d*.43),size=Math.ceil(d*1.16),height=Math.ceil(d*.86)
 if(x<0||y<0||x+size>w||y+height>h)return null
 const data=ctx.getImageData(x,y,size,height).data
 return (a,b)=>{
  const k=4*(Math.round(p.x-x+a)+Math.round(p.y-y+b)*size)
  return (data[k]+2*data[k+1]+data[k+2])>>2
 }
}
function pattern(read,d,x,y,out){
 let avg=0,k=0
 for(let j=-3;j<=3;j++)for(let i=-5;i<=5;i++){
  const v=read(x+i*d*.036,y+j*d*.037)
  avg+=v;out[k++]=v
 }
 avg/=k
 let energy=0
 for(let i=0;i<k;i++){out[i]-=avg;energy+=out[i]*out[i]}
 return Math.sqrt(energy/k)
}
export function calibrate(ctx,points,rect){
 const ordered=points.slice().sort((a,b)=>a.x-b.x),d=ordered[1].x-ordered[0].x
 if(d<25||Math.abs(ordered[0].y-ordered[1].y)>d*.32)throw Error('Tap the centers of two visible eyes in a closer shot.')
 return ordered.map(p=>{
  const read=region(ctx,p,d),patch=[]
  if(!read||pattern(read,d,0,0,patch)<8)throw Error('Use a clearer frame with both eyes open.')
  return {u:(p.x-rect.x)/rect.dx,v:(p.y-rect.y)/rect.dy,patch:patch.map(Math.round)}
 })
}
function shift(ctx,x,y,d,h,v,weight){
 const rx=Math.ceil(d*.158),ry=Math.ceil(d*.094)
 const left=Math.round(x)-rx,top=Math.round(y)-ry,w=2*rx+1
 const frame=ctx.getImageData(left,top,w,2*ry+1),src=frame.data.slice()
 for(let j=1;j<2*ry;j++)for(let i=1;i<2*rx;i++){
  const r=((i-rx)/rx)**2+((j-ry)/ry)**2
  if(r>=1)continue
  const amt=(1-r)**2*d*.024*weight
  const a=i-h*amt,b=j-v*amt,ax=Math.floor(a),by=Math.floor(b),fx=a-ax,fy=b-by
  const k=4*(by*w+ax)
  for(let c=0;c<3;c++){
   const z=k+c
   frame.data[(j*w+i)*4+c]=(src[z]*(1-fx)+src[z+4]*fx)*(1-fy)+(src[z+w*4]*(1-fx)+src[z+w*4+4]*fx)*fy
  }
 }
 ctx.putImageData(frame,left,top)
}
export function gazeFrame(ctx,fx,rect){
 if(!fx||!rect)return false
 const eyes=fx.eyes.map(p=>({x:rect.x+p.u*rect.dx,y:rect.y+p.v*rect.dy,patch:p.patch}))
 const d=eyes[1].x-eyes[0].x
 if(d<18)return false
 const reads=eyes.map(p=>region(ctx,p,d))
 if(!reads.every(Boolean))return false
 const out=new Float32Array(77),scores=eyes.map(p=>Math.sqrt(p.patch.reduce((s,v)=>s+v*v,0)))
 function similarity(k,x,y){
  const std=pattern(reads[k],d,x,y,out)
  if(std<5)return 0
  let dot=0
  for(let j=0;j<77;j++)dot+=out[j]*eyes[k].patch[j]
  return dot/(std*Math.sqrt(77)*scores[k])
 }
 let best=0,bx=0,by=0
 function test(x,y){
  const left=similarity(0,x,y)
  if(left<.48)return
  const right=similarity(1,x,y)
  const score=.65*Math.min(left,right)+.175*(left+right)-.095*Math.hypot(x,y)/d
  if(score>best){best=score;bx=x;by=y}
 }
 const step=Math.max(1,Math.round(d*.038))
 for(let j=-5;j<=5;j++)for(let i=-8;i<=8;i++)test(step*i,step*j)
 if(best<.43)return false
 const x=bx,y=by
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)test(x+Math.round(step*i/2),y+Math.round(step*j/2))
 const certainty=clamp((best-.57)/.27)
 const distance=Math.hypot(bx,by)/d
 const weight=certainty*certainty*(3-2*certainty)*clamp((.35-distance)/.12)
 if(!weight)return false
 for(const p of eyes)shift(ctx,p.x+bx,p.y+by,d,fx.x,fx.y,weight)
 return true
}
