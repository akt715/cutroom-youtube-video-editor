// Editable phonetic spelling for a Hindi voice model.
const common=new Map(`aaj आज aj आज kal कल hum हम ham हम hai है hain हैं main मैं mein में mai मैं me में nahi नहीं nahin नहीं kyon क्यों kyun क्यों kyu क्यों ki कि ke के ka का ko को kya क्या kab कब kaise कैसे kaisa कैसा kaun कौन tum तुम ye ये yeh ये vo वो wo वो woh वो aap आप ap आप ab अब abhi अभी sab सब phir फिर se से aur और par पर pe पे is इस iss इस us उस to तो ho हो hoon हूँ hu हूँ kar कर karna करना karenge करेंगे karte करते karta करता karti करती kiya किया baat बात bat बात baatein बातें video वीडियो videos वीडियोज़ badle बदलें badlein बदलें banaen बनाएं banaye बनाएं banayen बनाएं jivan जीवन jeevan जीवन life लाइफ़ kya क्या duniya दुनिया bahut बहुत bohot बहुत bhi भी raha रहा rahi रही rahe रहे rha रहा ek एक do दो teen तीन char चार chaar चार paanch पाँच chhe छह saat सात aath आठ nau नौ das दस log लोग logon लोगों mera मेरा meri मेरी mere मेरे meraa मेरा mujhe मुझे hume हमें hame हमें hamari हमारी hamara हमारा hamare हमारे humare हमारे apne अपने apni अपनी aapko आपको aapki आपकी aapka आपका liye लिए chahiye चाहिए lekin लेकिन hua हुआ tha था the थे thi थी tha था sirf सिर्फ़ kuch कुछ kaam काम time टाइम saath साथ sath साथ gussa गुस्सा gya गया gaya गया aisa ऐसा lagta लगता hota होता hoti होती hote होते jata जाता jati जाती jaata जाता aata आता aati आती zindagi ज़िंदगी sach सच jab जब tab तब agar अगर ya या na ना kahan कहाँ yahan यहाँ zyada ज़्यादा jyada ज़्यादा paise पैसे achha अच्छा accha अच्छा sahi सही galat ग़लत english इंग्लिश hindi हिंदी hinglish हिंग्लिश avinash अविनाश hyderabad हैदराबाद india इंडिया bharat भारत youtube यूट्यूब channel चैनल ai एआई data डेटा social सोशल media मीडिया problem प्रॉब्लम important इम्पॉर्टेंट people पीपल real रियल actually एक्चुअली hello हेलो hi ही thank थैंक you यू thanks थैंक्स welcome वेलकम today टुडे friends फ्रेंड्स family फैमिली job जॉब career करियर like लाइक comment कमेंट share शेयर subscribe सब्सक्राइब podcast पॉडकास्ट phone फ़ोन mobile मोबाइल background बैकग्राउंड change चेंज first फ़र्स्ट second सेकंड last लास्ट minute मिनट minutes मिनट please प्लीज़ point पॉइंट reason रीज़न stress स्ट्रेस money मनी work वर्क pressure प्रेशर emotion इमोशन emotions इमोशंस anger एंगर explain एक्सप्लेन example एग्ज़ाम्पल right राइट wrong रॉन्ग new न्यू mindset माइंडसेट simple सिंपल start स्टार्ट end एंड about अबाउट topic टॉपिक one वन two टू three थ्री zero ज़ीरो तो तो`.split(/\s+/).reduce((a,w,i,t)=>{if(i%2)a.push([t[i-1],w]);return a},[]))
const vowels={a:['अ',''],aa:['आ','ा'],i:['इ','ि'],ee:['ई','ी'],ii:['ई','ी'],u:['उ','ु'],oo:['ऊ','ू'],e:['ए','े'],ai:['ऐ','ै'],o:['ओ','ो'],au:['औ','ौ']}
const letters={chh:'छ',ch:'च',sh:'श',kh:'ख',gh:'घ',bh:'भ',ph:'फ',th:'थ',dh:'ध',jh:'झ',ng:'ं',k:'क',q:'क',c:'क',g:'ग',j:'ज',t:'त',d:'द',n:'न',p:'प',b:'ब',m:'म',y:'य',r:'र',l:'ल',v:'व',w:'व',s:'स',h:'ह',z:'ज़',f:'फ़',x:'क्स'}
function roman(word){
 if(common.has(word))return common.get(word)
 let s='',last=false
 for(let i=0;i<word.length;){
  const token=[word.slice(i,i+3),word.slice(i,i+2),word[i]].find(k=>vowels[k]||letters[k])||word[i]
  i+=token.length
  if(vowels[token]){s+=vowels[token][last?1:0];last=false}
  else {s+=(last&&token!=='ng'?'्':'')+letters[token];last=token!=='ng'}
 }
 return s
}
// Hindi voice conditioning needs Devanagari. Route each word separately,
// keeping the original Roman text and timestamps for captions and edits.
const pairs=s=>{
 const a=s.trim().split(/\s+/u),m=new Map()
 for(let i=0;i<a.length;i+=2)m.set(a[i],a[i+1])
 return m
}
const english=pairs(`
am ऐम performance परफ़ॉर्मेंस language लैंग्वेज tomorrow टुमॉरो pronunciation प्रनन्सिएशन question क्वेश्चन college's कॉलेजेज़ feature फ़ीचर
features फ़ीचर्स tool टूल tools टूल्स automatic ऑटोमैटिक automatically ऑटोमैटिकली international इंटरनेशनल presentation प्रेज़ेंटेशन assignment असाइनमेंट
scholarship स्कॉलरशिप entrepreneur आन्त्रप्रेन्योर schedule शेड्यूल project प्रोजेक्ट certificate सर्टिफ़िकेट degree डिग्री btech बीटेक guys गाइज़
studying स्टडीयिंग economics इकॉनॉमिक्स javascript जावास्क्रिप्ट beautiful ब्यूटिफ़ुल answer आंसर enough इनफ़ school स्कूल skills स्किल्स
college कॉलेज colleges कॉलेजेज़ university यूनिवर्सिटी schools स्कूल्स graduation ग्रैजुएशन education एजुकेशन student स्टूडेंट students स्टूडेंट्स
engineering इंजीनियरिंग engineer इंजीनियर admission एडमिशन campus कैंपस class क्लास exam एग्ज़ाम exams एग्ज़ाम्स semester सेमेस्टर
hostel हॉस्टल teacher टीचर professor प्रोफ़ेसर knowledge नॉलेज course कोर्स courses कोर्सेज़ learning लर्निंग online ऑनलाइन
offline ऑफ़लाइन classroom क्लासरूम interview इंटरव्यू office ऑफ़िस business बिज़नेस manager मैनेजर technology टेक्नोलॉजी computer कंप्यूटर
science साइंस software सॉफ़्टवेयर coding कोडिंग artificial आर्टिफ़िशियल intelligence इंटेलिजेंस machine मशीन python पाइथन google गूगल
instagram इंस्टाग्राम facebook फ़ेसबुक whatsapp वॉट्सऐप chatgpt चैटजीपीटी github गिटहब iphone आईफ़ोन ipad आईपैड internet इंटरनेट
creator क्रिएटर content कॉन्टेंट create क्रिएट editing एडिटिंग editor एडिटर camera कैमरा audio ऑडियो sound साउंड
quality क्वालिटी picture पिक्चर mental मेंटल health हेल्थ anxiety एंग्ज़ायटी confidence कॉन्फ़िडेंस happiness हैपिनेस private प्राइवेट
public पब्लिक motivation मोटिवेशन personal पर्सनल success सक्सेस failure फेल्यर experience एक्सपीरियंस different डिफ़रेंट relationship रिलेशनशिप
relationships रिलेशनशिप्स development डेवलपमेंट because बिकॉज़ from फ्रॉम was वॉज़ were वर went वेंट go गो
going गो to टू do डू the द is इज़ us अस me मी main मेन
hi हाई in इन of ऑफ़ a अ i आई an ऐन we वी he ही
she शी her हर it इट on ऑन at ऐट that दैट this दिस there देयर
my माय your योर and ऐंड or ऑर if इफ़ not नॉट what वॉट why वाइ
how हाउ when वेन where वेयर who हू which विच with विद for फ़ॉर you यू
can कैन as ऐज़ said सेड want वॉन्ट are आर teen टीन log लॉग bar बार
bat बैट par पार ham हैम ai एआई it's इट्स i'm आइम don't डोंट can't कैंट
that's दैट्स
`)
const hindi=pairs(`
dost दोस्त doston दोस्तों dosto दोस्तो uss उस bolte बोलते bolna बोलना samajh समझ mil मिल
milna मिलना mila मिला mile मिले dikhta दिखता chalte चलते bata बता batao बताओ padhai पढ़ाई
zindagi ज़िंदगी raha रहा ruk रुक chale चले raho रहो theek ठीक thik ठीक sahi सही
aa आ aur और toh तो ne ने tak तक tha था bahut बहुत khush खुश
apna अपना chalo चलो achhe अच्छे humko हमको kaafi काफ़ी laga लगा karne करने kaha कहा
hoon हूँ main मैं mast मस्त dekho देखो koi कोई kuch कुछ din दिन karna करना
phir फिर yeh ये tum तुम samay समय baje बजे paise पैसे jab जब kya क्या
ja जा rahi रही jaa जा gaye गए gayi गई gai गई gyi गई jaana जाना
jana जाना jaunga जाऊँगा jaati जाती jaate जाते jaatey जाते jao जाओ aaya आया aya आया
aaye आए aayi आई aayein आएँ thi थी the थे hun हूँ mein में mai मैं
mujhe मुझे mujhey मुझे meri मेरी mere मेरे mera मेरा usne उसने isne इसने maine मैंने
mene मैंने hamne हमने humne हमने tumne तुमने aapne आपने kyunki क्योंकि kyonki क्योंकि kuchh कुछ
kabhi कभी hai है he है hi ही fir फिर baar बार bar बार raat रात
saal साल padh पढ़ padha पढ़ा padhta पढ़ता padhti पढ़ती padte पढ़ते padhte पढ़ते wala वाला
wali वाली wale वाले hoga होगा hogi होगी hoge होंगे hote होते hoti होती hota होता
hogaya होगया lagti लगती lagta लगता lage लगे lag लग kaise कैसे karte करते karo करो
karu करूँ kari करी karunga करूँगा sakte सकते sakta सकता sakti सकती sakun सकूँ chahte चाहते
chahata चाहता chahta चाहता chahti चाहती naam नाम hum हम log लोग bhi भी achcha अच्छा
achhi अच्छी achi अच्छी bahar बाहर andar अंदर ghar घर sabse सबसे dekh देख dekha देखा
bola बोला bol बोल pata पता baad बाद pehle पहले pahle पहले tab तब agar अगर
isliye इसलिए le ले lekin लेकिन diya दिया ye ये tumhe तुम्हें use उसे yaar यार
yahan यहाँ liya लिया nahin नहीं nhi नहीं nahi नहीं na ना haan हाँ ji जी
bilkul बिल्कुल matlab मतलब paas पास dil दिल kitna कितना kitni कितनी kitne कितने jaoge जाओगे
padhne पढ़ने gaya गया kiya किया hua हुआ ki की har हर saath साथ khud खुद
iss इस us उस iska इसका uska उसका jai जय chal चल bas बस kam कम
kaam काम sath साथ baat बात
`)
const firstEnglish='video videos life time english hindi hinglish hyderabad india youtube channel ai data social media problem important people real actually hello thank you thanks welcome today friends family job career like comment share subscribe podcast phone mobile background change first second last minute minutes please point reason stress money work pressure emotion emotions anger explain example right wrong new mindset simple start end about topic one two three zero'.split(' ')
for(const w of firstEnglish)if(common.has(w))english.set(w,common.get(w))
for(const [w,v] of common)if(!firstEnglish.includes(w))hindi.set(w,v)
hindi.set('ki','की')
const alphabet='ए बी सी डी ई एफ़ जी एच आई जे के एल एम एन ओ पी क्यू आर एस टी यू वी डब्ल्यू एक्स वाई ज़ेड'.split(' ')
const acronym=new Set('ai ml it usa uk ceo mba iit ias upsc bba phd ui ux api gpt aws gcp sql cse pdf hr tv bjp rbi pm emi'.split(' '))
const lettersOf=w=>[...w].map(c=>alphabet[c.charCodeAt(0)-97]).join('')
let buckets=null,loading
export function installEnglish(data){
 const table=Object.create(null)
 for(const c of 'abcdefghijklmnopqrstuvwxyz'){
  const start=data.indexOf('\n'+c),end=data.indexOf('\n'+String.fromCharCode(c.charCodeAt(0)+1),start+1)
  if(start<0)throw Error('Incomplete dictionary')
  table[c]=data.slice(start,end<0?data.length:end+1)
 }
 buckets=table
}
export function loadEnglish(){
 if(buckets)return Promise.resolve()
 return loading??=(async()=>{
  const r=await fetch(new URL('./english.bin?v=13',import.meta.url),{signal:AbortSignal.timeout?.(15000)})
  if(!r.ok)throw Error('English dictionary unavailable')
  installEnglish(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text())
 })().catch(e=>{loading=null;throw e})
}
function lookup(w){
 if(english.has(w))return english.get(w)
 if(acronym.has(w))return lettersOf(w)
 const page=buckets?.[w[0]],i=page?.indexOf('\n'+w+' ')??-1
 return i<0?'':page.slice(i+w.length+2,page.indexOf('\n',i+1))
}
const digits='शून्य एक दो तीन चार पाँच छह सात आठ नौ'.split(' ')
const token=/[a-z]+(?:['’][a-z]+)*|[\u0900-\u0963\u0970-\u097f]+|[0-9]+/giu
function context(w,l,r,raw,after){
 if(raw==='US'||raw==='IT')return 'en'
 if(w==='hi'&&!l&&!r)return 'en'
 if(w==='hi'&&(!l||['hello','say'].includes(l))&&['everyone','friends','there','guys','all','sir','how','i','my','welcome'].includes(r))return 'en'
 if(w==='main'&&['mein','me','se','ja','jaata','gaya','gayi','mein','aaya','jaunga','ki','ke','ka'].includes(after))return 'hi'
 if(w==='main')return /^(reason|point|road|gate|topic|idea|focus|issue|entrance|character|course|problem|building|office|branch|goal|campus|menu|thing|event|cause|screen)$/.test(r)||['the','a','our','my'].includes(l)?'en':'hi'
 if(w==='me')return /^(tell|let|give|with|for|to|ask|help|show|call|join|follow|trust|believe|from|of|about|you|take|teach|like|find|and)$/.test(l)?'en':'hi'
 if(w==='is'&&['this','that','he','it','she'].includes(l)===false&&['mein','me','ki','ka','ke','se','pe','par'].includes(after))return 'hi'
 if(w==='is'&&(/^(this|he|she|that|it|what|how|where|there|who|why|here|which|college|school|life|education|work|india)$/.test(l)||/^(a|the|this|that|there|it|an|your|my|our|not|very|really|good|important)$/.test(r)))return 'en'
 if(w==='the'&&/^(rahe|gaye|aaye|karte|hote|hum|jaate|padhte|chahte|sakte|mein|me|se|par|pe)$/.test(l))return 'hi'
 if(w==='the'&&r&&!/^(aur|lekin|jab|phir|tab|toh|ki|kya|bhi|jo|hum|ya|us|is)$/.test(r))return 'en'
 if(w==='us'&&/^(to|for|with|of|let|tell|join|from|follow|help|give|between)$/.test(l))return 'en'
 if(w==='do'&&(/^(you|we|they|i|it|not|this|that|the|your|my)$/.test(r)||/^(i|we|you|to|can|please|how|what)$/.test(l)))return 'en'
 if(w==='to'&&(/^(go|going|went|want|trying|love|welcome|have|has|had|able|how|need|back|like|come|used|from|listen|talk|learn|time|get)$/.test(l)||/^(the|my|your|a|an|be|do|make|learn|get|school|college|work|you|me)$/.test(r)))return 'en'
 if(w==='a'&&/^(raha|rahe|rahi|gaya|gayi|gaye|jao)$/.test(r))return 'hi'
 if(w==='use'&&/^(i|we|can|how|to|please|you|they)$/.test(l))return 'en'
 if(w==='he'&&/^(is|was|has|had|will|went|said|did|can|does|wants)$/.test(r))return 'en'
 if(w==='log'&&['in','out','into'].includes(r))return 'en'
 return hindi.has(w)?'hi':lookup(w)?'en':'hi'
}
export function spokenLine(text,choices=[]){
 const list=[...text.matchAll(token)],words=[]
 const word=i=>list[i]?.[0].toLowerCase().replaceAll('’',"'")||''
 let i=0
 const spoken=text.replace(token,raw=>{
  const index=i++,key=word(index)
  if(/^\d/.test(key))return ' '+[...key].map(n=>digits[n]).join(' ')+' '
  if(!/^[a-z]/.test(key))return raw
  const choice=choices[index]?.key===key?choices[index].mode:'auto'
  const mode=['hi','en'].includes(choice)?choice:'auto'
  const lang=mode==='auto'?context(key,word(index-1),word(index+1),raw,word(index+2)):mode
  const en=lookup(key)
  const spelling=lang==='en'?(raw==='US'||raw==='IT'?lettersOf(key):en||lettersOf(key.replaceAll("'",""))):key==='a'?'आ':key==='ki'&&/^(kaha|bola|hai|tha|laga|socha|pata)$/.test(word(index-1))?'कि':hindi.get(key)||roman(key.replaceAll("'",""))
  words.push({index,raw,key,mode,lang,spelling,unknown:lang==='en'?!en:!hindi.has(key)&&!common.has(key)})
  return spelling
 }).replace(/[^\u0900-\u097f ,.!?।-]/gu,' ').replace(/\s+/g,' ').trim()
 return {words,spoken}
}
export function speechText(value){
 const line=spokenLine(value).spoken
 // The shipped tokenizer has no punctuation tokens, including danda.
 // Leave punctuation in the visible text and strip it only for speech.
 return line.replace(/[.!?,।-]+/g,' ').replace(/\s+/g,' ').trim()
}
export function pronunciation(text){return spokenLine(text).spoken}
