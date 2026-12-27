const palettes={
 bold:['#10111a','#ffd44c','#ffffff'],
 paper:['#eee9de','#98401e','#181c21'],
 night:['#131b23','#87dfca','#fffaf0']
}
export function composeCover(g,photo,text,side,look,shift=0){
 const [bg,accent,ink]=palettes[look],left=side==='left',w=1280,h=720
 const headline=text.replace(/\s+/g,' ').trim()
 g.save()
 g.fillStyle=bg;g.fillRect(0,0,w,h)
 const aspect=photo.width/photo.height
 const width=aspect<.9?Math.max(458,h*aspect):headline?Math.max(806,h*aspect):Math.max(w,h*aspect)
 const height=width/aspect
 const preferred=(left?930:350)-width/2+shift
 const x=!headline?(w-width)/2:left?Math.max(w-width,Math.min(480,preferred)):Math.min(0,Math.max(w-width-480,preferred))
 g.drawImage(photo,x,Math.min(0,(h-height)*.34),width,height)
 if(!headline){g.restore();return}
 const edge=g.createLinearGradient(left?0:w,0,left?w:0,0)
 edge.addColorStop(0,bg);edge.addColorStop(.34,bg);edge.addColorStop(aspect<.9?.58:.48,bg+'eb');edge.addColorStop(.69,bg+'00')
 g.fillStyle=edge;g.fillRect(0,0,w,h)
 const words=(look==='bold'?headline.toUpperCase():headline).split(' ')
 let lines=[],size=116
 for(;size>=36;size-=2){
  g.font='900 '+size+'px -apple-system,BlinkMacSystemFont,"Arial Black",Arial,sans-serif'
  lines=[];let line=''
  for(const word of words){
   const next=line?line+' '+word:word
   if(line&&g.measureText(next).width>580){lines.push(line);line=word}
   else line=next
  }
  if(line)lines.push(line)
  if(lines.length*size*1.1<510&&lines.every(l=>g.measureText(l).width<=595))break
 }
 const lh=size*1.09,top=(h-lines.length*lh)*.5+17,start=left?66:w-66-585
 g.fillStyle=accent;g.fillRect(start,top-34,88,9)
 g.textBaseline='middle';g.textAlign='left'
 for(let i=0;i<lines.length;i++){
  g.fillStyle=i===lines.length-1?accent:ink
  g.fillText(lines[i],start,top+lh*(i+.5),580)
 }
 g.restore()
}
