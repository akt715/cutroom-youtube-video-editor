export function tagLines(lines){
 return lines.map(line=>{
  const s=line.text.toLowerCase().trim()
  const question=/[?？]|\b(why|what if|how come|kaise|kyu+n|kyon|kya|socha hai|kabhi socha)\b|क्यों|कैसे|क्या/u.test(s)
  const turn=/\b(but|however|instead|the point|truth is|lekin|magar|asal mein|sach ye|par baat|phir bhi|actually|finally|important|sabse)\b|लेकिन|असल में|सच ये|सबसे/u.test(s)
  const example=/\b(for example|imagine|suppose|socho|maan lo|example|pehla|doosra|step|first|second|finally)\b|मान लो|सोचो|मिसाल/u.test(s)
  const quiet=/\b(afraid|alone|lost|grief|regret|dukh|akela|dard|udaas|dar lagta)\b|दुख|अकेला|दर्द|डर लगता/u.test(s)
  return {...line,question,turn,example,quiet}
 }).sort((a,b)=>a.a-b.a)
}
// Link related ideas across the edit. Weight recurring words less when
// they appear everywhere and combine text cues with phrase-level prosody.
export function planStory(lines,duration,voiceAt=()=>null){
 const common=new Set('the of to do you he she we on for is his him her my your their that and not was were those then this have has been are they from will want what why when there with can how some just because about like into would could very more one other but which even also कि है हैं और में नहीं लिए मैं एक यह kya kyu kyun kaise hai hain ho nahi nhi toh mein main kisi hota hoti ham hum aap aur mujhe apne kar karte tha aisa aisi ye jo wo woh kab kyon aaj bhi mera humko apko liye lekin phir apni lagta yeh isko kuch hoga usko kitna karna raha ya isliye aapko tum jab baat matlab agar karo ki ke ka ab'.split(' '))
 const frequency=new Map(),last=new Map()
 const words=lines.map(line=>{
  const set=new Set((line.text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]).filter(w=>w.length>2&&!common.has(w)))
  for(const token of set)frequency.set(token,(frequency.get(token)||0)+1)
  return set
 })
 const vector=(from,to)=>{
  const map=new Map()
  for(let i=Math.max(0,from);i<Math.min(to,lines.length);i++)for(const w of words[i])
   map.set(w,(map.get(w)||0)+1+Math.log((1+lines.length)/(1+frequency.get(w))))
  return map
 }
 const overlap=(a,b)=>{
  let xy=0,aa=0,bb=0
  for(const [w,v] of a){xy+=v*(b.get(w)||0);aa+=v*v}
  for(const v of b.values())bb+=v*v
  return xy/Math.sqrt(Math.max(.0001,aa*bb))
 }
 let question=null,lastTopic=-30
 return lines.map((line,i)=>{
  const text=line.text.toLowerCase(),prev=lines[i-1]
  const cue=voiceAt(line.a)
  const callback=[...words[i]].filter(w=>last.has(w)&&line.a-last.get(w)>24&&frequency.get(w)<=Math.max(3,lines.length*.25))
  for(const w of words[i])last.set(w,line.a)
  const answer=question&&!line.question&&line.a-question.b<14&&line.a>=question.b-.25&&
    (overlap(vector(i,i+1),vector(question.i,question.i+1))>.08||/^(because|so |the reason|well|yes|no |haan|nahi|kyunki|kyonki|iska|uski|dekho|wajah|दरअसल|क्योंकि)/iu.test(text)||line.a-question.b>.38)
  if(line.question)question={...line,i}
  else if(answer||question&&line.a-question.b>=14)question=null
  const end=line.a>duration*.68&&/\b(so remember|in short|the point is|ultimately|bottom line|finally|yaad rakho|yaad rakhiye|isliye|aakhir|matlab ye|bas itna)\b|इसलिए|याद रख/iu.test(text)
  const change=i>=2&&i+1<lines.length&&line.a-lastTopic>16&&line.a-prev.b>.65&&
    overlap(vector(i-3,i),vector(i,i+3))<.065&&
    (line.turn||cue?.score>.75||/^(next |now |ab |chaliye |dusri |ab hum |दूसर|अब )/iu.test(text))
  if(change)lastTopic=line.a
  const aside=line.quiet||(cue&&cue.level<-5&&cue.pitch<-1.2)
  const role=end?'Takeaway':line.question?'Question':answer?'Answer':aside?'Quiet moment':line.example?'Example':callback.length?'Callback':change?'New topic':line.turn?'Contrast':i===0?'Opening':''
  const importance=({Takeaway:1.3,Question:.85,Answer:1,Callback:1.12,'New topic':.78,Contrast:.94,Example:.6})[role]||0
  return {...line,role,callback,aside,importance,change,answer:!!answer,score:cue?.score||0}
 })
}
