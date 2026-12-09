/* ======================================================================
   ITW VOICE + CUTSCENES
   - per-character TTS voices (pitch/rate/gender, Hebrew when the device has a he-IL voice)
   - viseme lip-sync: the mouth of whoever is speaking follows the letters being spoken
   - formant "babble" fallback so there is always voice + matching mouth, even with no TTS voices
   - a scripted animated cutscene (set, actors, gestures, camera) for EVERY mission
   ====================================================================== */
(()=>{
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)};

/* ============================ VOICES ============================ */
const VO={voices:[],tok:0,busy:false,cur:null};
const loadVoices=()=>{try{VO.voices=speechSynthesis.getVoices()||[]}catch(e){VO.voices=[]}};
if('speechSynthesis'in window){loadVoices();try{speechSynthesis.addEventListener('voiceschanged',loadVoices)}catch(e){}}
const hasHe=()=>VO.voices.some(v=>/^he/i.test(v.lang));
const FEM=/female|woman|zira|samantha|susan|hazel|aria|jenny|karen|moira|tessa|victoria|fiona|joanna|ivy|kendra|kimberly|salli|amy|emma|libby|sonia|natasha|catherine|allison|ava|serena|heera|nicole|olivia|ruth|stephanie|raveena|vicki|kate|ellen|carmit/i;
const MAL=/\bmale\b|david|mark|james|george|daniel|alex\b|fred|ryan|guy|brian|matthew|joey|justin|kevin|arthur|oliver|rishi|thomas|diego|asaf|liam|eric|aaron|bruce|jorge|\btom\b/i;
function pickVoice(prof,lang,key){
  const L=lang.slice(0,2).toLowerCase(),vs=VO.voices.filter(v=>v.lang&&v.lang.toLowerCase().startsWith(L));if(!vs.length)return null;
  const want=prof.g==='f'?FEM:MAL,other=prof.g==='f'?MAL:FEM;
  let c=vs.filter(v=>want.test(v.name)&&!other.test(v.name));if(!c.length)c=vs.filter(v=>!other.test(v.name));if(!c.length)c=vs;
  return c[hash(key)%c.length];
}
/* ---- visemes: [mouth open, mouth width] per character ---- */
const VZ={a:[1,1],e:[.7,1.3],i:[.45,1.4],o:[.9,.65],u:[.6,.5],y:[.45,1.2],m:[0,1],b:[0,1],p:[0,1],f:[.2,1.1],v:[.2,1.1],l:[.4,1],t:[.3,1.1],d:[.3,1.1],n:[.3,1.1],s:[.2,1.3],z:[.2,1.3],c:[.3,1.1],j:[.35,.7],r:[.4,.65],w:[.4,.55],k:[.5,.9],g:[.5,.9],h:[.5,1],q:[.5,.8],x:[.3,1],
 'א':[.7,1],'ע':[.7,1],'ה':[.5,1],'ו':[.8,.6],'י':[.4,1.3],'ב':[0,1],'מ':[0,1],'פ':[0,1],'ם':[0,1],'ף':[0,1],'ש':[.2,1.3],'ס':[.2,1.3],'ז':[.2,1.3],'צ':[.2,1.3],'ר':[.4,.7]};
const isV=c=>'aeiouyאעהוי'.includes(c);
const LIP={on:false,actor:null,chars:[],vis:[],cum:[],total:1,t0:0,dur:1000,an:null};
function lipStart(actor,text,rate){
  const ch=[...String(text).toLowerCase()];LIP.chars=ch;LIP.vis=ch.map(c=>VZ[c]||(/\s/.test(c)?[.12,1]:/[.,;:!?—\-"]/.test(c)?[0,1]:/[\u0590-\u05ff]/.test(c)?[.35,1]:[.3,1]));
  let acc=0;LIP.cum=ch.map(c=>(acc+=isV(c)?1.5:/\s/.test(c)?1.1:/[.,;:!?]/.test(c)?2.2:.8));LIP.total=acc||1;
  LIP.dur=clamp(ch.length*66/(rate||1),500,16000);LIP.t0=performance.now();LIP.an=null;LIP.actor=actor;LIP.on=true;MOUTH.actor=actor;
}
const lipEnd=()=>{LIP.on=false;LIP.actor=null;MOUTH.actor=null};
function lipNow(){
  const n=performance.now(),len=LIP.chars.length;let idx;
  if(LIP.an)idx=LIP.an.i+(n-LIP.an.t)/LIP.an.mpc;
  else{const target=clamp((n-LIP.t0)/LIP.dur,0,1)*LIP.total;let lo=0;while(lo<len&&LIP.cum[lo]<target)lo++;idx=lo}
  if(idx>=len-1){const s=Math.sin(n*.03);return[.25+.2*s,1+.1*s]}      // keep flapping if audio outlasts the estimate
  const i=Math.floor(idx),f=idx-i,a=LIP.vis[i]||[.2,1],b=LIP.vis[i+1]||a,w=.82+.18*Math.sin(n*.045);
  return[lerp(a[0],b[0],f)*w,lerp(a[1],b[1],f)];
}
window.mouthTick=function(g){
  const m=g&&g.u&&g.u.mouth;if(!m)return;let o=.07,w=1,z=.24;
  if(LIP.on&&LIP.actor===g){const[op,wd]=lipNow();o=.07+op*1.0;w=.85+(wd-1)*.6+op*.15;z=.24+op*.35}
  m.scale.y+=(o-m.scale.y)*.55;m.scale.x+=(w-m.scale.x)*.5;m.scale.z+=(z-m.scale.z)*.5;
};
/* ---- fallback voice: formant babble driven by the same text ---- */
const FMT={a:[800,1200],e:[500,1900],i:[300,2300],o:[500,900],u:[320,800],y:[350,2000]};
function babble(prof,total){
  const c=AU.ctx;if(!c||!AU.master)return;const f0=(prof.g==='f'?205:108)*clamp(prof.pitch,.5,1.6),t0=c.currentTime+.03,per=total/1000/Math.max(1,LIP.chars.length);
  LIP.chars.slice(0,420).forEach((ch,i)=>{const t=t0+i*per;
    if(FMT[ch]){const o=c.createOscillator(),g=c.createGain(),f1=c.createBiquadFilter(),f2=c.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(f0*(1+.08*Math.sin(i*.7)),t);
      f1.type=f2.type='bandpass';f1.frequency.value=FMT[ch][0];f2.frequency.value=FMT[ch][1];f1.Q.value=5;f2.Q.value=7;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09*SET.vol,t+per*.25);g.gain.linearRampToValueAtTime(0,t+per*1.05);
      o.connect(f1);o.connect(f2);f1.connect(g);f2.connect(g);g.connect(AU.master);o.start(t);o.stop(t+per*1.1)}
    else if('sfzchx'.includes(ch))noise(per*.8,.05*SET.vol,5500,'highpass',t-c.currentTime)});
}
/* ---- say(): speaks one line, drives the lips, resolves when finished ---- */
function say(text,o={}){
  return new Promise(res=>{
    const prof=o.prof||profFor(o.actor)||{g:'m',pitch:1,rate:1},key=o.key||prof.n||'x';
    let spoken=String(text),lang='en-US';if(o.he&&hasHe()&&prof.he!==0){spoken=o.he;lang='he-IL'}
    if(o.interrupt!==false)stop();
    const tok=++VO.tok;let done=false,started=false,w1,w2;VO.busy=true;
    const fin=()=>{if(done)return;done=true;clearTimeout(w1);clearTimeout(w2);if(VO.tok===tok){lipEnd();VO.busy=false;VO.cur=null}res()};
    lipStart(o.actor||null,spoken,prof.rate);VO.cur={fin};
    const fallback=()=>{if(done)return;try{babble(prof,LIP.dur)}catch(e){}clearTimeout(w2);w2=setTimeout(fin,LIP.dur+150)};
    if('speechSynthesis'in window&&VO.voices.length){
      try{
        const u=new SpeechSynthesisUtterance(spoken);u.lang=lang;u.pitch=clamp(prof.pitch,.1,2);u.rate=clamp(prof.rate,.6,1.8);u.volume=clamp(SET.vol*1.15,0,1);
        const v=pickVoice(prof,lang,key);if(v){u.voice=v;u.lang=v.lang}
        u.onstart=()=>{started=true;LIP.t0=performance.now()};u.onend=u.onerror=fin;
        let last=null;u.onboundary=e=>{if(e.name&&e.name!=='word')return;const n=performance.now();let mpc=LIP.an?LIP.an.mpc:LIP.dur/Math.max(1,LIP.chars.length);
          if(last&&e.charIndex>last.i)mpc=clamp(lerp(mpc,(n-last.t)/(e.charIndex-last.i),.5),30,150);last={i:e.charIndex,t:n};LIP.an={i:e.charIndex,t:n,mpc}};
        speechSynthesis.speak(u);
        w1=setTimeout(()=>{if(!started&&!done){try{speechSynthesis.cancel()}catch(e){}fallback()}},1700);
        w2=setTimeout(fin,LIP.dur*1.8+4000);
      }catch(e){fallback()}
    }else fallback();
  });
}
function stop(){try{if('speechSynthesis'in window)speechSynthesis.cancel()}catch(e){}if(VO.cur){const f=VO.cur.fin;VO.cur=null;f()}}

/* ============================ CAST + PROFILES ============================ */
const FNAMES=/^(rina|dr\.|savta|rivka|noa|maya|shira|tamar|hila|yael|mom)/i;
const CAST={
 tom:{n:'Tom',shirt:0xd33333,hair:0x111111,hs:0,voice:{g:'m',pitch:.92,rate:1.04}},
 lester:{n:'Lester',shirt:0x3a4a3a,hair:0x2a1a10,hs:9,bs:1,voice:{g:'m',pitch:1.2,rate:1.12}},
 david:{n:'David',shirt:0x2a9d8f,hair:0x222222,hs:0,bs:2,voice:{g:'m',pitch:.8,rate:.92}},
 amir:{n:'Amir',shirt:0xe76f51,hair:0x111111,hs:1,bs:3,voice:{g:'m',pitch:.72,rate:.96}},
 avi:{n:'Avi',shirt:0xf5c400,hair:0x553311,hs:7,voice:{g:'m',pitch:1.25,rate:1.3}},
 kms:{n:'KMS Soldier',shirt:0x2a5bd7,hair:0x111111,hs:1,band:0x2a5bd7,gun:1,voice:{g:'m',pitch:.65,rate:1}},
 kms2:{n:'KMS Enforcer',shirt:0x1d3f99,hair:0x2a1a10,hs:3,band:0x2a5bd7,gun:1,voice:{g:'m',pitch:.85,rate:1.1}},
 ssq:{n:'SSQ Soldier',shirt:0x7a1a1a,hair:0x111111,hs:1,band:0xb02020,gun:1,voice:{g:'m',pitch:.7,rate:1.05}},
 boss:{n:'SSQ Boss',shirt:0x1a1a1f,hair:0x111111,hs:2,bs:2,band:0xb02020,gun:1,voice:{g:'m',pitch:.5,rate:.84}},
 herzl:{n:'Herzl Soldier',shirt:0x2b9348,hair:0x2a1a10,hs:1,band:0x2b9348,voice:{g:'m',pitch:.75,rate:1}},
 cop:{n:'Officer',shirt:0x1d3b6e,hair:0x161210,hs:1,hat:1,voice:{g:'m',pitch:.85,rate:1.08}},
 mech:{n:'Mechanic',shirt:0x555555,hair:0x2a1a10,hs:8,bs:2,voice:{g:'m',pitch:.9,rate:1.05}},
 sci:{n:'Scientist',shirt:0xf2f2f2,hair:0x5a3a1e,hs:5,voice:{g:'f',pitch:1.3,rate:1.1}},
 dealer:{n:'Dealer',shirt:0x151515,hair:0x111111,hs:9,shades:1,voice:{g:'m',pitch:.7,rate:.95}},
 neigh:{n:'Neighbor',shirt:0xb8b0a0,hair:0x9a9a9a,hs:2,voice:{g:'m',pitch:1.05,rate:.95}},
 vendor:{n:'Market Guy',shirt:0x9c6b2f,hair:0x111111,hs:0,bs:2,voice:{g:'m',pitch:.95,rate:1.12}},
 dock:{n:'Dockworker',shirt:0xff8c1a,hair:0x2a1a10,hs:1,bs:1,voice:{g:'m',pitch:.78,rate:1}},
 racer:{n:'Street Racer',shirt:0x111111,hair:0x2a5bd7,hs:7,voice:{g:'m',pitch:1.1,rate:1.15}},
 dj:{n:'DJ Noa',shirt:0xff3da8,hair:0xff4fa8,hs:6,voice:{g:'f',pitch:1.25,rate:1.1}},
 tower:{n:'Tower',off:1,voice:{g:'f',pitch:1.05,rate:1.15}}
};
function profFor(g){
  if(!g)return null;if(g.vp)return g.vp;
  let p;
  if(g===P)p={...CAST.tom.voice,n:'Tom'};
  else if(typeof JERRY!=='undefined'&&JERRY.jerry===g)p={g:'m',pitch:.62,rate:.88,n:'Jerry'};
  else if(typeof JERRY!=='undefined'&&JERRY.ssq&&JERRY.ssq.includes(g))p={g:'m',pitch:.55,rate:1,n:'ssq'+JERRY.ssq.indexOf(g)};
  else if(typeof JERRY!=='undefined'&&JERRY.hostages&&JERRY.hostages.includes(g))p={g:'f',pitch:1.3,rate:1.1,n:'host'+JERRY.hostages.indexOf(g)};
  else if(typeof JERRY!=='undefined'&&JERRY.buddies&&JERRY.buddies.includes(g))p={g:'m',pitch:.9,rate:1.1,n:'bud'+JERRY.buddies.indexOf(g)};
  else{const n=npcs.find(x=>x.g===g),name=n?n.name:'x';const f=FNAMES.test(name)||/grandmother|scientist/.test(n?n.role:'');const h=hash(name);
    p={g:f?'f':'m',pitch:f?1.15+(h%4)*.06:.72+(h%7)*.07,rate:.95+(h%5)*.05,n:name};
    if(/savta|grandmother/i.test(name+(n?n.role:'')))p={g:'f',pitch:1.35,rate:.82,n:name};
    if(n&&(n.cop||/cop|swat|officer/i.test(n.role)))p={g:'m',pitch:.82,rate:1.08,n:name};
    if(n&&n.gang!==undefined)p={g:'m',pitch:.62+(h%3)*.08,rate:1,n:name};
    if(/avi/i.test(name))p={...CAST.avi.voice,n:name};if(/david/i.test(name))p={...CAST.david.voice,n:name};if(/amir/i.test(name))p={...CAST.amir.voice,n:name};}
  return g.vp=p;
}
/* ---- speakLine: used by NPC chat, banter, quips, prologue. Parses "NAME (Hebrew): "he" — "en"" ---- */
const cleanT=t=>String(t).replace(/\s+/g,' ').replace(/[“”"]/g,'').trim().slice(0,360);
function actorByName(w){const u=String(w).toUpperCase();
  if(u==='TOM')return P;if(typeof JERRY!=='undefined'){if(u==='JERRY')return JERRY.jerry;if(u==='SSQ')return JERRY.ssq[0];if(u==='HOSTAGE')return JERRY.hostages[0];if(u==='BUDDY')return JERRY.buddies[0]}
  const n=npcs.find(x=>x.name.toUpperCase().startsWith(u.split(' ')[0]));return n?n.g:null}
function parseLine(t){
  const re=/(?:^|\s)([A-Z][A-Z' .]{1,22}?)(\s*\(Hebrew\))?:\s+/g;let m;const idx=[];while((m=re.exec(t)))idx.push({who:m[1].trim(),he:!!m[2],s:m.index+m[0].length,e0:m.index});
  if(!idx.length)return[{text:cleanT(t)}];
  return idx.map((x,i)=>{const body=t.slice(x.s,i+1<idx.length?idx[i+1].e0:t.length).trim(),q=[...body.matchAll(/[“"]([^”"]+)[”"]/g)].map(a=>a[1]);let text,he;
    if(x.he&&q.length>=2){he=q[0];text=q[1]}else text=q.length?q.join(' '):body;return{who:x.who,text:cleanT(text),he,actor:actorByName(x.who)}});
}
window.speakLine=function(text,interrupt=false,actor=null){
  if(!text)return;const segs=parseLine(String(text)).filter(s=>s.text);if(!segs.length)return;if(!interrupt&&VO.busy)return;
  (async()=>{for(let i=0;i<segs.length;i++){const s=segs[i];await say(s.text,{actor:s.actor||actor,he:s.he,key:s.who,interrupt:i===0&&interrupt})}})();
};

/* ============================ CUTSCENE SCRIPTS: every mission ============================ */
// line = [speaker, english, hebrew|'', gesture, listenerGesture]
const S_=(ttl,loc,set,c,l)=>({ttl,loc,set,c,l});
const SCRIPTS=[
 S_('Bank Leumi','Rehovot · Town Square','bank',['tom','lester'],[
  ['lester','Tom! Two years since your old man got vaporized, and you still dress like a waiter.','','wave'],
  ['tom','Two years since Dad got vaporized by that stolen plane. Time to get rich or die trying. Preferably rich.','','cross'],
  ['lester','Bank Leumi, town square. Weak vault, lazy guards. Buy a gun at Ammu-Nation, walk in, take the cash.','','point'],
  ['tom','Rob it, then lose the cops. Do not die, it is bad for business.','','talk'],
  ['lester','That is the spirit. Easy money, like stealing oranges from Moshe.','','laugh'],
  ['tom','Millions, baby. Miami is going to love me.','','talk']]),
 S_('KMS Turf','West Rehovot','gangB',['tom','kms','kms2'],[
  ['kms','Get the fuck out of here, you maniac! This is KMS turf.','תעוף מפה, יא מניאק! זה הטריטוריה של KMS.','aim'],
  ['tom','Relax, boys. I am just here to rob you blind.','','cross'],
  ['kms2','You are alone, kid. There are five of us.','אתה לבד, ילד. אנחנו חמישה.','point'],
  ['tom','Five of you. One of me. Somebody is about to have a very bad day.','','talk'],
  ['kms','Kill him!','תהרגו אותו!','aim']]),
 S_('Stolen Plane','Ben Gurion Airport','airport',['tom','tower'],[
  ['tower','Ben Gurion tower to unidentified vehicle on the runway, you are not cleared for anything.','','talk'],
  ['tom','Steal a plane. I have seen movies. This is basically a tutorial.','','talk'],
  ['tower','Sir, that is a Cessna, not a taxi! Leave the runway immediately!','','talk'],
  ['tom','Same thing, with wings. Tel Aviv, here I come.','','point']]),
 S_('Meet David','Jerusalem · Old City','souk',['tom','david'],[
  ['david','Welcome, make yourself at home.','ברוך הבא, תרגיש בבית.','wave'],
  ['tom','I am here to make millions, not friends. But sure.','','cross'],
  ['david','Everything is a good price, brother. Do not wreck my neighborhood, okay?','הכל במחיר טוב, אחי. אל תהרוס לי את השכונה, בסדר?','shrug'],
  ['tom','Wreck it? I just got here. Give me an hour.','','talk'],
  ['david','You crazy kid. Come, eat something.','יא משוגע. בוא, תאכל משהו.','laugh']]),
 S_("Amir's Cafe",'Jerusalem','cafe',['tom','amir'],[
  ['amir','Eat here, drink here, do not wreck my neighborhood.','אוכל אצלי, שתה אצלי, אל תהרוס לי את השכונה.','cross'],
  ['tom','Is there a bat under that counter? I heard there is a bat.','','talk'],
  ['amir','Watch your head, there are crazies here.','תשמור על הראש, יש פה משוגעים.','point'],
  ['tom','Funny, I was about to say the same thing.','','talk'],
  ['amir','Hey sweetheart, this is not America.','יא חמוד, פה זה לא אמריקה.','shrug'],
  ['tom','Trust me, I am working on leaving.','','talk']]),
 S_('Taxi Hijack','Holon','street',['tom','avi'],[
  ['avi','You stole my taxi? You son of a bitch!','אתה גנב את המונית שלי? יא בן זונה!','point'],
  ['tom','Relax, Avi. I am just borrowing it. One lap around Holon.','','talk'],
  ['avi','Yalla, burn some gas, but do not scratch it!','יאללה, תשרוף גז, אבל אל תשרוט!','laugh'],
  ['tom','No promises. Hit the checkpoint, drop the cab, gone.','','point']]),
 S_('KMS Payback','West Rehovot','gangB',['tom','kms','kms2'],[
  ['kms','We will kill you, you dog!','אנחנו נהרוג אותך, יא כלב!','aim'],
  ['tom','KMS stands for Keep Missing, Suckers. Last time you missed me by a mile.','','cross'],
  ['kms2','This time we brought more guys.','הפעם הבאנו יותר אנשים.','point'],
  ['tom','Then I brought more bullets. Let us paint those blue bandanas red.','','talk']]),
 S_('Herzl Barbecue','Herzl Families Turf','bbq',['tom','herzl'],[
  ['herzl','Who invited you, you zero?','מי הזמין אותך, יא אפס?','point'],
  ['tom','Nobody. I smelled the kebab from three streets away.','','talk'],
  ['herzl','This is a private party. Get lost.','זה מסיבה פרטית, תעוף.','cross'],
  ['tom','Then I am the entertainment. Bring a gun, not a salad. Dad\'s rule.','','point']]),
 S_('Port Drop','Ashdod Port','port',['tom','dock'],[
  ['dock','That container does not exist. You saw nothing.','המכולה הזאת לא קיימת. לא ראית כלום.','cross'],
  ['tom','What is inside?','','talk'],
  ['dock','Oranges. Probably.','תפוזים. כנראה.','shrug'],
  ['tom','If it smells like oranges and explodes, I am not opening it.','','talk']]),
 S_('Mall Pickup','Rishon LeZion','mall',['tom','lester'],[
  ['lester','Rishon mall, food court, locker nineteen. There is a bag. Do not look inside.','','phone'],
  ['tom','Is it a bomb?','','phone'],
  ['lester','It is not a bomb. Probably. Just carry it like a baby.','','phone'],
  ['tom','If this bag ticks, I am putting it in someone else\'s trunk.','','phone']]),
 S_('Street Race','Holon','race',['tom','racer'],[
  ['racer','So you are the new kid from Rehovot. Cute little car.','','laugh'],
  ['tom','First to the finish line in Holon takes everything.','','point'],
  ['racer','No rules, no brakes, no fucking insurance. Yalla!','','point'],
  ['tom','If I die, tell Mom I was at synagogue.','','talk']]),
 S_('Market Shakedown','Ramla','souk',['tom','vendor'],[
  ['vendor','I have no money, you piece of scum!','אין לי כסף, יא חתיכת חלאה!','point'],
  ['tom','Protection money, my friend. Smile and say shalom.','','cross'],
  ['vendor','Shalom? Shalom to you, you thief.','שלום? שלום לך, יא גנב.','shrug'],
  ['tom','Shalom, motherfucker. That will be two thousand.','','point']]),
 S_('Airport Recon','Lod','airport',['tom','tower'],[
  ['tom','Lod airport recon. Count the planes. Do not steal one. Yet.','','talk'],
  ['tower','Attention, unauthorized person near hangar four. Please enjoy the view from the other side of the fence.','','talk'],
  ['tom','One, two, three planes. Okay, mission accomplished. I am basically a pilot.','','point']]),
 S_('HOA Heist',"Modi'in",'suburb',['tom','neigh'],[
  ['neigh','Give back the lawnmower, you maniac!','תחזיר את המכסחת, יא מניאק!','point'],
  ['tom','Relax, grandpa. Nobody needs a lawnmower that loud.','','cross'],
  ['neigh','I am calling the homeowners association!','אני אתקשר לוועד הבית!','shrug'],
  ['tom','Suburbia is a fucking prison. I am doing you a favor.','','talk']]),
 S_('Wine Cellar','Yavne','cellar',['tom','lester'],[
  ['lester','Yavne cellar. Fourteen crates of very illegal wine. Deliver it to the buyer.','','point'],
  ['tom','How illegal?','','talk'],
  ['lester','Taxes not paid since nineteen ninety-eight. Try not to drink the evidence.','','laugh'],
  ['tom','Wine, women, and a warrant. The holy trinity.','','talk']]),
 S_('Chop Shop','Gedera','garage',['tom','mech'],[
  ['mech','This car is stolen, right? I love it.','האוטו הזה גנוב, נכון? אוהב את זה.','laugh'],
  ['tom','Strip the plates, file off the VIN, wipe the blood.','','point'],
  ['mech','What blood? I saw no blood.','איזה דם? לא ראיתי שום דם.','shrug'],
  ['tom','Another car, another felony. Consistency is key.','','talk']]),
 S_('Science Fair','Ness Ziona','lab',['tom','sci'],[
  ['sci','That is not a toy, you ignoramus!','זה לא צעצוע, יא בור!','point'],
  ['tom','Relax, doc. I am just admiring your shiny thing.','','talk'],
  ['sci','That is a prototype worth four million shekels. Put it down.','זה אב טיפוס של ארבעה מיליון שקל. תניח את זה.','cross'],
  ['tom','Science is expensive. Now it is free.','','point']]),
 S_('Souvenir Run','Bethlehem','souk',['tom','vendor'],[
  ['vendor','Magnets, my friend! Best price in the Middle East!','','wave'],
  ['tom','A magnet for Mom, a grenade for Dad. Wait, Dad is dead. Just the magnet.','','talk'],
  ['vendor','Ten shekels, three for twenty!','','laugh'],
  ['tom','Best gift shop in the Middle East. Ten out of ten.','','talk']]),
 S_('Hill Climb','Mevaseret Zion','race',['tom','avi'],[
  ['avi','Mevaseret hill, achi. Switchbacks, cliffs, and one sleepy goat.','','phone'],
  ['tom','Goat?','','phone'],
  ['avi','Do not hit the goat. The goat has a lawyer.','','phone'],
  ['tom','Downshift, pray, repeat. The Israeli driving test.','','phone']]),
 S_('Old City Getaway','Jerusalem','souk',['tom','cop'],[
  ['cop','Stop, you maniac!','תעצור, יא מניאק!','point'],
  ['tom','No thanks, officer.','','wave'],
  ['cop','I have nine officers behind you!','יש לי תשעה שוטרים מאחוריך!','point'],
  ['tom','Nine? Barely a warm-up. See you in the souk.','','talk']]),
 S_('Penthouse Party','Tel Aviv-Yafo','rooftop',['tom','dj'],[
  ['dj','Tel Aviv, make some noise! Champagne is free and the safe is not!','','wave'],
  ['tom','Penthouse, champagne, and a safe full of other people\'s money. Classy.','','talk'],
  ['dj','Whoa, who invited the guy in the red shirt?','','point'],
  ['tom','Nobody. Keep the music loud.','','talk']]),
 S_('Azrieli Rooftop','Tel Aviv-Yafo','rooftop',['tom','dealer'],[
  ['dealer','Show me the money first, sweetheart.','תראה לי את הכסף קודם, יא חמוד.','cross'],
  ['tom','Do not look down, do not get pushed. Got it.','','talk'],
  ['dealer','You look nervous. The height?','אתה נראה לחוץ. הגובה?','shrug'],
  ['tom','No. The company.','','talk']]),
 S_('Plane Job','Ben Gurion Airport','airport',['tom','lester'],[
  ['lester','Round two. A Cessna, an empty runway, and a guard named Moti who sleeps like a baby.','','point'],
  ['tom','This time I actually fly it. Or I die. Fifty fifty.','','talk'],
  ['lester','Bring a car to the airstrip. Fly low, crash gently.','','shrug'],
  ['tom','I am basically an airline now. Tom Air. First class only.','','talk']]),
 S_('SSQ Revenge','South Tel Aviv','gangR',['tom','boss','ssq'],[
  ['boss','Your father was a dog, just like you.','אבא שלך היה כלב, בדיוק כמוך.','cross'],
  ['tom','Say that again. I dare you.','','point'],
  ['boss','He died like a coward, kid.','הוא מת כמו פחדן, ילד.','point'],
  ['tom','For Dad, you red-bandana bastards. This is not over.','','talk'],
  ['ssq','Kill him!','תהרגו אותו!','aim']]),
 S_('Final Score','Rehovot · Town Square','bank',['tom','lester'],[
  ['lester','Last job, Tom. Bank Leumi again. This time we take everything.','','point'],
  ['tom','Last job. Then I am gone. No more oranges, no more planes, no more fucking Israel.','','cross'],
  ['lester','Miami is waiting. The ticket is already in my pocket.','','wave'],
  ['tom','Dad, if you can hear me... one more score, and I do it for you.','','talk']])
];
window.ITW=window.ITW||{};ITW.say=say;ITW.stopVoice=stop;ITW.CAST=CAST;ITW.SCRIPTS=SCRIPTS;ITW.profFor=profFor;ITW.VO=VO;ITW.LIP=LIP;

/* ============================ STAGE: themed sets in the sky ============================ */
const STAGE=new V(6000,300,6000);
const ST={g:null,sets:{},cur:null,actors:{},lights:[]};
const cvTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);return t};
const THEME={ // sky top, sky bottom, ground, skyline colour, fog/background, hemi, sun, key light colour
 bank:{a:'#4aa3e8',b:'#cfeaff',gr:0xb0a898,sk:'#8d99a8',hemi:1,sun:1,key:0xfff0d0},
 gangB:{a:'#16224a',b:'#4a5f9c',gr:0x55555c,sk:'#0d1226',hemi:.55,sun:.35,key:0x6a8cff,night:1},
 gangR:{a:'#2a0d12',b:'#7a2a2a',gr:0x4a4244,sk:'#150608',hemi:.5,sun:.3,key:0xff5a3a,night:1},
 bbq:{a:'#ff9a4a',b:'#ffe2a8',gr:0x7a9a4a,sk:'#5a4a3a',hemi:.85,sun:.8,key:0xffc070},
 airport:{a:'#3f8fd8',b:'#d8efff',gr:0x4a4a50,sk:'#9aa6b4',hemi:.8,sun:.8,key:0xffffff},
 souk:{a:'#5fb0f0',b:'#f6e6c4',gr:0xcdbd92,sk:'#b7a47a',hemi:.95,sun:.95,key:0xffe2b0},
 cafe:{a:'#e8b070',b:'#ffe9c8',gr:0x8a6a48,sk:'#a58660',hemi:.9,sun:.6,key:0xffc880},
 street:{a:'#4aa3e8',b:'#d7ecff',gr:0x3b3b3f,sk:'#8d99a8',hemi:1,sun:1,key:0xfff0d0},
 port:{a:'#6a9ac8',b:'#e0eaf0',gr:0x6a6e72,sk:'#7a8a98',hemi:.95,sun:.9,key:0xffffff},
 mall:{a:'#4aa3e8',b:'#d7ecff',gr:0xb8b4aa,sk:'#9aa6b4',hemi:.85,sun:.8,key:0xffffff},
 race:{a:'#ff7a3a',b:'#ffd89a',gr:0x2f2f33,sk:'#4a3a3a',hemi:.8,sun:.8,key:0xffa860},
 suburb:{a:'#58b0f0',b:'#dff2ff',gr:0x6fae5a,sk:'#7a9a7a',hemi:1,sun:1,key:0xfff0d0},
 cellar:{a:'#120d08',b:'#2a2018',gr:0x4a3f36,sk:'#120d08',hemi:.4,sun:.1,key:0xffb050,night:1,dark:1},
 garage:{a:'#2a2d33',b:'#4a4d55',gr:0x55575c,sk:'#2a2d33',hemi:.6,sun:.1,key:0xffe0a0,dark:1},
 lab:{a:'#9fb4c8',b:'#cfdbe6',gr:0xaab4bc,sk:'#8898a8',hemi:.7,sun:.3,key:0xbfe8ff,dark:1},
 rooftop:{a:'#05081a',b:'#1b2f5f',gr:0x2c2f38,sk:'#070b18',hemi:.45,sun:.25,key:0xff7ad8,night:1}
};
function backdrop(th){
  return cvTex(1024,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,th.a);gr.addColorStop(.75,th.b);g.fillStyle=gr;g.fillRect(0,0,w,h);
    if(th.night)for(let i=0;i<90;i++){g.fillStyle='rgba(255,255,255,'+rnd(.2,.9)+')';g.fillRect(rnd(0,w),rnd(0,h*.55),1.5,1.5)}
    g.fillStyle=th.sk;let x=0;while(x<w){const bw=rnd(24,70),bh=rnd(30,120);g.fillRect(x,h-bh-18,bw,bh+18);
      if(th.night||th.dark){g.fillStyle='#ffd88a';for(let k=0;k<bh/14;k++)if(Math.random()<.5)g.fillRect(x+rnd(3,bw-8),h-bh-10+k*14,5,6);g.fillStyle=th.sk}x+=bw+rnd(0,10)}
    g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,h-18,w,18)});
}
function buildSet(key){
  if(ST.sets[key])return ST.sets[key];
  const th=THEME[key]||THEME.street,G=new THREE.Group();G.visible=false;ST.g.add(G);
  const B=(w,h,d,c,x,y,z,p=G,sh=true)=>add(new THREE.BoxGeometry(w,h,d),c,x,y,z,p,sh);
  const Cy=(r,h,c,x,y,z,seg=12,p=G)=>add(new THREE.CylinderGeometry(r,r,h,seg),c,x,y,z,p);
  const bd=new THREE.Mesh(new THREE.CylinderGeometry(58,58,70,32,1,true),new THREE.MeshBasicMaterial({map:backdrop(th),side:THREE.BackSide,fog:false}));bd.position.y=26;G.add(bd);
  const fl=new THREE.Mesh(new THREE.CircleGeometry(60,40),new THREE.MeshLambertMaterial({color:th.gr}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;G.add(fl);
  const k=new THREE.PointLight(th.key,th.dark?2.6:.6,40);k.position.set(-4,6,7);G.add(k);const r=new THREE.PointLight(0x8fb0ff,th.night?1.6:.5,40);r.position.set(8,5,-6);G.add(r);
  const lab=(t,x,y,z,sc,col,bg)=>{const s=label(t,0,0,0,sc,col,bg);G.add(s);s.position.set(x,y,z)};
  const car=(col,x,z,ry)=>{const c=new THREE.Group();B(2.2,.8,4.4,col,0,.8,0,c);B(1.9,.7,2.2,col,0,1.5,-.2,c);B(1.95,.5,1.9,0x9fd3ee,0,1.55,-.2,c,false);
    for(const[a,b]of[[-1.15,1.4],[1.15,1.4],[-1.15,-1.4],[1.15,-1.4]]){const w=Cy(.45,.3,0x111111,a,.45,b,14,c);w.rotation.z=Math.PI/2}c.position.set(x,0,z);c.rotation.y=ry;G.add(c);return c};
  const wall=(w,h,x,z,col,ry=0)=>{const m=B(w,h,.7,col,x,h/2,z);m.rotation.y=ry;return m};
  const containers=()=>{const cs=[0xcc3322,0x2a5bd7,0xe8a020,0x2b9348,0x888888];for(let i=0;i<9;i++){const x=-22+(i%3)*8+rnd(-.3,.3),z=-14-((i/3)|0)*3;B(6.2,2.6,2.6,cs[i%5],x,1.3,z);if(i%2)B(6.2,2.6,2.6,cs[(i+2)%5],x,3.9,z)}
    B(1.5,26,1.5,0xcc3322,16,13,-12);B(26,1.5,1.5,0xcc3322,5,26,-12)};
  const barrels=(n,x0,z0,col=0x8a3a22)=>{for(let i=0;i<n;i++)Cy(.5,1.1,col,x0+(i%4)*1.1,.55,z0-((i/4)|0)*1.1,10)};
  const house=(x,z,col)=>{B(8,4,6,col,x,2,z);const rf=add(new THREE.ConeGeometry(6.6,2.4,4),0xa84a2a,x,5.2,z,G);rf.rotation.y=Math.PI/4;B(1.3,2.2,.1,0x553311,x,1.1,z+3.05)};
  switch(key){
   case'bank':case'street':case'mall':{const bw=key==='mall'?0xf3efe6:0xd9d4c5;B(18,9,6,bw,0,4.5,-13);B(18.4,.6,6.4,0x0b4f8a,0,9.2,-13);
      for(const x of[-6,-2,2,6])B(.7,8,.7,0xf2efe6,x,4,-9.7);B(2.2,3.6,.2,0x2a2a2a,0,1.8,-9.9);B(4,2,.1,0x9fd3ee,-6.5,3.4,-9.95);B(4,2,.1,0x9fd3ee,6.5,3.4,-9.95);
      lab(key==='mall'?'RISHON MALL · קניון':key==='street'?'HOLON · חולון':'🏦 Bank Leumi · בנק לאומי',0,10.2,-9.6,9,'#fff','#0b4f8a');
      if(key==='bank'){B(5,2.4,2.4,0xeeeeee,9,1.2,-5);B(5.04,.5,2.44,0x0b4f8a,9,1.6,-5)}
      if(key==='street'){car(0xf5c400,7,-4,-.5);B(.8,.3,.4,0xffffff,7,2.1,-4.2)}
      if(key==='mall'){for(const x of[-9,9])B(2.5,.5,1,0x6b4a2b,x,.5,-4);Cy(.6,1.4,0x2f7d32,-11,.7,-5,8)}break}
   case'gangB':case'gangR':{const c=key==='gangB'?0x2a5bd7:0xb02020,tg=cvTex(512,160,(g,w,h)=>{g.fillStyle='#4a4a4f';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){g.fillStyle='rgba(0,0,0,'+rnd(.05,.2)+')';g.fillRect(rnd(0,w),rnd(0,h),rnd(2,12),1)}
        g.font='900 110px Impact,Arial Black';g.textAlign='center';g.fillStyle='#'+c.toString(16).padStart(6,'0');g.strokeStyle='#000';g.lineWidth=8;const t=key==='gangB'?'KMS':'SSQ';g.strokeText(t,w/2,h*.78);g.fillText(t,w/2,h*.78)});
      const wl=B(22,6,.8,new THREE.MeshLambertMaterial({map:tg}),0,3,-10);wl.rotation.y=0;wall(.8*5,5,-14,-6,0x3a3a40,.5);wall(.8*5,5,14,-6,0x3a3a40,-.5);barrels(6,-7,-6,c);
      const f=new THREE.PointLight(0xff7a2a,2,18);f.position.set(8,1.4,-5);G.add(f);Cy(.6,1,0x222222,8,.5,-5,10);add(new THREE.SphereGeometry(.5,8,6),0xff8a2a,8,1.3,-5,G,false);car(0x151515,10,-2,1.2);break}
   case'airport':{const r=B(70,.05,16,0x2a2a2e,0,.04,-6,G,false);for(let i=-3;i<=3;i++)B(3,.06,.35,0xffffff,i*8,.08,-6,G,false);
      const pl=new THREE.Group();const fu=add(new THREE.CylinderGeometry(1.2,1.2,15,14),0xf2f2f2,0,2.6,0,pl);fu.rotation.z=Math.PI/2;const ns=add(new THREE.SphereGeometry(1.2,12,8),0xf2f2f2,7.5,2.6,0,pl);ns.scale.set(1.1,1,1);
      B(2.8,.2,18,0xf2f2f2,.5,2.2,0,pl);B(1.6,3.2,.2,0xf2f2f2,-7,4.2,0,pl);B(2.2,.15,6,0xf2f2f2,-7,3,0,pl);B(.3,.5,.1,0x2a5bd7,7.2,2.9,1.1,pl);B(15,.25,.12,0x2a5bd7,0,2.6,1.2,pl);pl.position.set(3,0,-10);pl.rotation.y=.35;G.add(pl);
      B(5,14,5,0xcfd6dc,-24,7,-18);B(7,2.6,7,0x2a3a4a,-24,15,-18);for(let i=-3;i<=3;i++)add(new THREE.SphereGeometry(.18,6,4),0xffcc33,i*8,.2,-13.5,G,false);break}
   case'souk':case'cafe':{const st=0xd8c9a0;B(.8,9,22,st,-13,4.5,-3);B(.8,9,22,st,13,4.5,-3);B(26,9,.8,st,0,4.5,-13);
      for(const[x,c]of[[-11,0xc0392b],[-5,0xffffff],[5,0xc0392b],[11,0xffffff]]){const a=B(4,.2,3,c,x,3.4,-9);a.rotation.x=.35;B(4,2.2,1.6,0x6b4a2b,x,1.1,-11.4)}
      Cy(2.2,12,st,-7,6,-10,10);B(4,.4,2,0x6b4a2b,6,.6,-3);for(const x of[-9,9])for(let i=0;i<3;i++)add(new THREE.SphereGeometry(.28,8,6),0xffd070,x,3+i*.9,-8+i*1.2,G,false);
      if(key==='cafe'){B(9,1.3,1.6,0x6b4a2b,0,.65,-10);for(const x of[-6,-2.5,2.5,6]){Cy(.9,.12,0x8a6a48,x,1,-3,12);Cy(.08,1,0x333333,x,.5,-3,6)}}break}
   case'bbq':{for(const x of[-8,0,8]){B(2.2,1,1.2,0x222222,x,.9,-7);Cy(.12,.9,0x444444,x-.9,.45,-7,6);add(new THREE.SphereGeometry(.3,8,6),0xff6a1a,x,1.5,-7,G,false)}
      B(8,.3,2,0x8a5a2b,-1,1,-3);for(let i=-2;i<=2;i++)add(new THREE.SphereGeometry(.14,6,4),0xfff0b0,i*5,5.5,-9,G,false);house(-18,-14,0xe8dcc0);house(18,-14,0xe0d4b8);break}
   case'port':containers();for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.18,6,4),0xffcc33,-9+i*6,6.2,-6,G,false);break;
   case'race':{B(80,.05,14,0x2a2a2e,0,.04,-4,G,false);for(let i=-4;i<=4;i++)B(3,.06,.3,0xffd84a,i*8,.08,-4,G,false);car(0xc0392b,6,-8,1.5);car(0x1d3b6e,-6,-1,-1.6);for(let i=-3;i<=3;i++)Cy(.2,2.4,0xff6a1a,i*9,1.2,-11.5,6);break}
   case'suburb':house(-10,-14,0xf2e8d0);house(10,-14,0xe6efe9);B(40,.05,10,0x6fae5a,0,.03,-3,G,false);B(2,.7,1.3,0xc0392b,5,.55,-3);Cy(.05,1.1,0x333333,5.6,1.1,-3.3,5);for(const x of[-18,18])Cy(.25,2,0x5a3b22,x,1,-8,6),add(new THREE.SphereGeometry(1.9,8,6),0x2f7d32,x,3.2,-8,G);break;
   case'cellar':{for(let i=0;i<7;i++){const x=-15+i*5;B(.8,6,.8,0x6a5a4a,x,3,-10);const a=add(new THREE.CylinderGeometry(2.4,2.4,.8,12,1,false,0,Math.PI),0x6a5a4a,x+2.5,6,-10,G);a.rotation.x=Math.PI/2;a.rotation.z=Math.PI/2}
      for(let i=0;i<8;i++){const b=Cy(1,1.7,0x6b3a1e,-12+i*3.4,1,-8,14);b.rotation.z=Math.PI/2}B(10,.2,4,0x2a1a10,0,.9,-3);for(const x of[-5,5]){add(new THREE.SphereGeometry(.2,8,6),0xffc060,x,4,-4,G,false);const l=new THREE.PointLight(0xffb050,1.6,16);l.position.set(x,4,-4);G.add(l)}break}
   case'garage':{B(40,.3,.8,0x666870,0,5,-12);B(.8,10,16,0x666870,-16,5,-5);B(.8,10,16,0x666870,16,5,-5);car(0x2a5bd7,0,-6,.3).position.y=1.6;B(3,1.6,.6,0x777777,-4,.8,-6);B(3,1.6,.6,0x777777,4,.8,-6);B(3,1.2,1.6,0xc0392b,12,.6,-8);
      for(const x of[-8,0,8]){add(new THREE.SphereGeometry(.3,8,6),0xffe0a0,x,6,-4,G,false)}break}
   case'lab':{for(const x of[-9,0,9]){B(5,1,2.4,0xeeeeee,x,.5,-8);Cy(.3,1,0xbfe8ff,x-1,1.5,-8,10)}const o=add(new THREE.SphereGeometry(1,16,12),new THREE.MeshBasicMaterial({color:0x6fe8ff}),0,2.2,-8,G,false);const ol=new THREE.PointLight(0x6fe8ff,2.4,20);ol.position.set(0,2.4,-8);G.add(ol);
      B(.3,2.4,.3,0xcccccc,0,1,-8);lab('NESS ZIONA SCIENCE FAIR',0,8,-12,10,'#fff','#1b4f8a');B(36,9,.8,0xdfe8ee,0,4.5,-13);break}
   case'rooftop':{B(40,.4,26,0x3a3d48,0,-.2,-4);for(let i=-8;i<=8;i++)B(.1,1.2,.1,0x9fd3ee,i*2.4,.6,-16,G,false);B(40,1.2,.1,0x9fd3ee,0,.6,-16.1,G,false);
      for(let i=-6;i<=6;i++)add(new THREE.SphereGeometry(.14,6,4),[0xff7ad8,0x7ad8ff,0xffd84a][i&1?1:i&2?0:2],i*2.8,4+Math.sin(i)*.4,-9,G,false);B(8,1.2,2,0x222230,8,.6,-7);B(1.2,.2,.8,0x888899,8,1.3,-7);B(3,1.6,2,0xb8a060,-10,.8,-9)}
  }
  return ST.sets[key]={g:G,th,key};
}

/* ============================ ACTORS ============================ */
function makeActor(id){
  const c=CAST[id];if(!c||c.off)return null;const g=human(c.shirt,c.hair,id==='dj'?0x222230:id==='sci'?0x2b3a55:0x2b3a55);g.rotation.order='YXZ';
  setHair(g,c.hs||0,c.hair);setBeard(g,c.bs||0,c.hair);const u=g.u;
  if(c.band){add(new THREE.BoxGeometry(.48,.1,.48),c.band,0,.3,0,u.hd);add(new THREE.BoxGeometry(.26,.12,.26),c.band,-.5,.02,0,u.L.sh)}
  if(c.hat){add(new THREE.BoxGeometry(.52,.12,.52),0x14254a,0,.06,0,u.hr);add(new THREE.BoxGeometry(.5,.03,.2),0x0d1a33,0,0,.32,u.hr)}
  if(c.shades)add(new THREE.BoxGeometry(.4,.09,.03),0x050505,0,.3,.235,u.hd);
  if(c.gun){const gm=gunMesh(3);u.R.el.add(gm);g.gun=gm}
  g.visible=true;g.cid=id;return g;
}
function gesture(g,name,t,w){
  if(w<.01)return;const u=g.u,R=u.R,L=u.L,mix=(o,k,v)=>{o.rotation[k]=lerp(o.rotation[k],v,w)};
  const s=Math.sin(t*5.5),s2=Math.sin(t*3.1+1);
  switch(name){
   case'talk':mix(R.sh,'x',-.55+s*.35);mix(R.el,'x',-1.1+s2*.4);mix(R.sh,'z',-.25);mix(L.sh,'x',-.2+s2*.15);mix(u.hd,'x',.04+s*.05);break;
   case'point':mix(R.sh,'x',-1.45);mix(R.el,'x',-.1);mix(R.sh,'z',-.1);mix(u.hd,'x',.06);break;
   case'shrug':mix(L.sh,'z',.55);mix(R.sh,'z',-.55);mix(L.sh,'x',-.4);mix(R.sh,'x',-.4);mix(L.el,'x',-1.3);mix(R.el,'x',-1.3);mix(u.hd,'z',.12);break;
   case'cross':mix(L.sh,'x',-.9);mix(L.sh,'z',.7);mix(L.el,'x',-1.6);mix(R.sh,'x',-.9);mix(R.sh,'z',-.7);mix(R.el,'x',-1.6);mix(u.hd,'x',.04);break;
   case'hands':mix(L.sh,'x',-2.9);mix(R.sh,'x',-2.9);mix(L.sh,'z',.3);mix(R.sh,'z',-.3);mix(L.el,'x',-.3);mix(R.el,'x',-.3);break;
   case'laugh':mix(u.ut,'x',-.15+Math.sin(t*14)*.08);mix(u.hd,'x',-.3);mix(R.sh,'x',-.6);mix(R.el,'x',-1.2);break;
   case'aim':if(g.gun){mix(R.sh,'x',-1.5);mix(R.el,'x',0);mix(L.sh,'x',-1.4);mix(L.sh,'z',.5);mix(L.el,'x',-.5)}else{mix(R.sh,'x',-.55+s*.35);mix(R.el,'x',-1.1)}break;
   case'phone':mix(R.sh,'x',-2.55);mix(R.el,'x',-2.4);mix(R.sh,'z',-.35);mix(u.hd,'z',.12);break;
   case'wave':mix(R.sh,'x',-2.9);mix(R.sh,'z',-.3+Math.sin(t*8)*.4);mix(R.el,'x',-.3);break;
   case'nod':mix(u.hd,'x',.12*Math.sin(t*6));break;
  }
}
/* ============================ CUTSCENE ENGINE ============================ */
const CUT={active:false,pending:null,tok:0,t:0,sc:null,spk:null,lis:null,shot:'est',shotT:0,gest:{},skipRes:null,ui:null,first:true,replay:false,seen:0};
const cwait=s=>new Promise(r=>{const e=performance.now()+s*1000;const iv=setInterval(()=>{if(!CUT.active||performance.now()>=e||CUT.skip){clearInterval(iv);r()}},40)});
const MARK=[[-2.5,0],[2.5,.6],[3.2,-2]];
function cutUI(){
  if(CUT.ui)return CUT.ui;const st=document.createElement('style');
  st.textContent='#cut{position:fixed;inset:0;z-index:10001;display:none;color:#fff;font-family:system-ui,sans-serif;pointer-events:none;text-shadow:0 2px 6px #000}#cut .cb{position:absolute;left:0;right:0;height:9vh;background:#050608}#cut .cb.t{top:0}#cut .cb.b{bottom:0}'+
  '#cut .ct{position:absolute;left:6vw;top:14vh;opacity:0;transition:opacity .6s}#cut .ct.on{opacity:1}#cut .ct small{display:block;font-size:11px;letter-spacing:4px;color:#f0c474;font-weight:800}#cut .ct b{display:block;font-size:clamp(26px,6vw,58px);font-weight:900;line-height:1.05;margin:6px 0}#cut .ct span{font-size:clamp(12px,2.2vw,17px);letter-spacing:3px;opacity:.85;text-transform:uppercase}'+
  '#cut .cs{position:absolute;left:50%;bottom:calc(9vh + 14px);transform:translateX(-50%);width:min(780px,92vw);text-align:center;opacity:0;transition:opacity .2s}#cut .cs.on{opacity:1}#cut .cn{font-size:12px;font-weight:900;letter-spacing:3px;margin-bottom:4px}#cut .ch{direction:rtl;font-style:italic;font-size:clamp(13px,2.6vw,17px);opacity:.85;margin-bottom:3px}#cut .ce{display:inline-block;background:#070b16d9;border:1px solid #ffffff26;border-radius:10px;padding:9px 16px;font-size:clamp(14px,3.1vw,21px);line-height:1.42}'+
  '#cut .ck{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:2.6vh;font-size:10px;letter-spacing:2px;opacity:.6}#cut button{pointer-events:auto;position:absolute;right:max(14px,env(safe-area-inset-right));top:calc(9vh + 10px);background:#000a;color:#fff;border:1px solid #fff6;border-radius:999px;padding:7px 16px;font:700 12px system-ui;letter-spacing:2px;cursor:pointer}';
  document.head.appendChild(st);const d=document.createElement('div');d.id='cut';
  d.innerHTML='<div class="cb t"></div><div class="cb b"></div><div class="ct"><small></small><b></b><span></span></div><div class="cs"><div class="cn"></div><div class="ch"></div><div class="ce"></div></div><div class="ck">CLICK · SPACE — NEXT LINE &nbsp;·&nbsp; ESC — SKIP</div><button id="cutSkip" type="button">SKIP ⏭</button>';
  document.body.appendChild(d);return CUT.ui=d;
}
function spkColor(id){const c=CAST[id];return c?'#'+(((c.band||c.shirt)&0xffffff)|0x303030).toString(16).padStart(6,'0'):'#fff'}
function cutBegin(idx,replay){
  const m=M[idx];if(CUT.active||!m)return;const sc=SCRIPTS[idx]||S_(m.t.split('—')[0].trim(),'Israel','street',['tom'],[['tom',m.quip||m.t,'','talk']]);
  CUT.active=true;CUT.replay=!!replay;CUT.sc=sc;CUT.t=0;CUT.shot='est';CUT.shotT=0;CUT.skip=false;CUT.gest={};CUT.first=true;const tok=++CUT.tok;
  MC.active=true;introOn=true;for(const k in keys)keys[k]=false;if(phoneOpen)closePhone();document.body.classList.add('cine');
  if(!ST.g){ST.g=new THREE.Group();ST.g.position.copy(STAGE);S.add(ST.g)}
  for(const k in ST.sets)ST.sets[k].g.visible=false;const set=ST.cur=buildSet(sc.set);set.g.visible=true;
  ST.actors={};sc.c.forEach((id,i)=>{const g=makeActor(id);if(!g)return;const mk=MARK[i]||[0,2],side=i===0?-1:1;g.position.set(mk[0]+side*1.5+rnd(-.3,.3),0,mk[1]+7.5);g.rotation.y=Math.PI;g.mark=new V(mk[0],0,mk[1]);g.walkIn=true;set.g.add(g);ST.actors[id]=g;g.position.y=0});
  const ui=cutUI();ui.style.display='block';const t=ui.querySelector('.ct');t.querySelector('small').textContent='STORY MISSION · '+String(idx+1).padStart(2,'0');t.querySelector('b').textContent=sc.ttl;t.querySelector('span').textContent=sc.loc;t.classList.add('on');
  ui.querySelector('.cs').classList.remove('on');tone(196,1.2,'sine',.1);tone(294,1.4,'sine',.07,0,.12);
  (async()=>{
    await Promise.race([cwait(3.1),new Promise(r=>{CUT.skipRes=r})]);t.classList.remove('on');
    for(let i=0;i<sc.l.length;i++){if(tok!==CUT.tok)return;CUT.skip=false;await playLine(sc.l[i],i,tok);if(tok!==CUT.tok)return;await cwait(.25)}
    if(tok===CUT.tok)cutEnd();
  })();
}
async function playLine([who,en,he,act],i,tok){
  const ui=CUT.ui,names=Object.keys(ST.actors),spk=ST.actors[who]||null;CUT.spk=who;CUT.lis=names.find(n=>n!==who)||names[0];
  CUT.gest={};CUT.gest[who]=act||'talk';CUT.shot=['two','close','ots','close','low','two','ots'][i%7];CUT.shotT=0;CUT.shotSide=(i%2)?1:-1;
  const c=CAST[who],lis=ST.actors[CUT.lis];if(lis&&who!=='tom'&&!CUT.gest[CUT.lis])CUT.gest[CUT.lis]=i%3===1?'cross':'nod';
  const cs=ui.querySelector('.cs');cs.querySelector('.cn').textContent=(c?c.n:who).toUpperCase()+(c&&c.off?'  📻':'');cs.querySelector('.cn').style.color=spkColor(who);
  cs.querySelector('.ch').textContent=he||'';cs.querySelector('.ce').textContent=en;cs.classList.add('on');
  const p=say(en,{actor:spk,he,key:who,prof:c&&c.voice?{...c.voice,n:c.n}:null});
  await Promise.race([p,new Promise(r=>{CUT.skipRes=r})]);
  if(tok===CUT.tok&&CUT.skipRes)CUT.skipRes=null;stop();cs.classList.remove('on');
}
function cutNext(){if(!CUT.active||CUT.t<.5)return;CUT.skip=true;stop();if(CUT.skipRes){const r=CUT.skipRes;CUT.skipRes=null;r()}}
function cutEnd(){
  if(!CUT.active)return;CUT.active=false;CUT.tok++;MC.active=false;introOn=false;stop();
  if(CUT.ui)CUT.ui.style.display='none';if(ST.cur)ST.cur.g.visible=false;S.fog.near=105;S.fog.far=560;cam.fov=65;cam.updateProjectionMatrix();
  if(started&&!paused)document.body.classList.remove('cine');P.visible=!inCar;camYaw=0;CUT.pending=null;
  if(!CUT.replay)toast('🎯 '+(M[mi]?M[mi].t.split('—').slice(1).join('—').trim().slice(0,70):''));
}
/* camera + actor choreography, called each frame from camTick via missionCamTick */
window.missionCamTick=function(dt){
  if(!CUT.active)return;CUT.t+=dt;CUT.shotT+=dt;const set=ST.cur,th=set.th;
  S.background.set(th.b);S.fog.color.set(th.b);S.fog.near=60;S.fog.far=240;hemi.intensity=th.hemi*.62;sun.intensity=th.sun*.6;IF.copy(STAGE);
  const A=ST.actors,names=Object.keys(A);
  for(const id of names){const g=A[id],u=g.u;let spd=0;
    if(g.walkIn){const d=g.mark.clone().sub(g.position);d.y=0;if(d.length()<.15)g.walkIn=false;else{d.normalize();g.position.addScaledVector(d,3.4*dt);g.rotation.y=Math.atan2(d.x,d.z);spd=3.2}}
    else{const o=A[id===CUT.spk?CUT.lis:CUT.spk];if(o){const d=o.position.clone().sub(g.position);g.rotation.y+=angd(g.rotation.y,Math.atan2(d.x,d.z))*Math.min(1,dt*6)}}
    walk(g,spd,dt,false);
    const want=g.walkIn?null:CUT.gest[id]||'',w0=u.gw||0,tw=want?1:0;u.gw=w0+(tw-w0)*Math.min(1,dt*7);if(want)u.gn=want;
    if(u.gw>.01&&u.gn){if(u.gn==='aim'&&g.gun)aimPose(g,true,0);gesture(g,u.gn,CUT.t+g.id,u.gw)}
    if(id==='tom'&&!want&&!g.walkIn){}}
  const sp=A[CUT.spk]||A[names[0]],li=A[CUT.lis]||A[names[1]]||sp,tp=new V(),lk=new V(),k=clamp(CUT.shotT/5,0,1);
  const mid=sp.position.clone().add(li.position).multiplyScalar(.5),dir=li.position.clone().sub(sp.position).setY(0);if(dir.lengthSq()<.01)dir.set(1,0,0);dir.normalize();
  const perp=new V(-dir.z,0,dir.x),side=CUT.shotSide||1,hd=a=>new V(a.position.x,1.72,a.position.z);
  if(CUT.shot==='est'||!CUT.spk){const a=-.9+CUT.t*.32;tp.set(Math.cos(a)*14,lerp(5,2.6,Math.min(1,CUT.t/3)),Math.sin(a)*14+4);lk.set(0,1.5,0)}
  else if(CUT.shot==='two'){tp.copy(mid).addScaledVector(perp,side*(6.2+k*.8)).addScaledVector(dir,-1.2*side);tp.y=1.8;lk.copy(mid);lk.y=1.5}
  else if(CUT.shot==='close'){tp.copy(sp.position).addScaledVector(dir,(2.5-k*.6)).addScaledVector(perp,.8*side);tp.y=1.78;lk.copy(hd(sp))}
  else if(CUT.shot==='ots'){tp.copy(li.position).addScaledVector(dir,-1.5).addScaledVector(perp,.65*side);tp.y=1.9;lk.copy(hd(sp))}
  else{tp.copy(sp.position).addScaledVector(dir,3.2).addScaledVector(perp,1.3*side);tp.y=.75;lk.copy(hd(sp));lk.y=2}
  tp.add(STAGE);lk.add(STAGE);
  if(CUT.first){cam.position.copy(tp);CUT.first=false}else cam.position.lerp(tp,1-Math.exp(-dt*(CUT.shot==='est'?9:4.5)));
  if(!CUT.look)CUT.look=lk.clone();CUT.look.lerp(lk,1-Math.exp(-dt*7));cam.lookAt(CUT.look);cam.fov=CUT.shot==='close'?40:50;cam.updateProjectionMatrix();
};
window.missionCineStart=function(m){CUT.pending={idx:mi,t:0}};
window.missionCineSkip=function(){if(CUT.active)cutNext()};
window.__cutEnd=cutEnd;
/* input during cutscenes: click/tap/space = next line, Esc or Skip button = skip all */
const cutInput=e=>{
  if(e&&e.target&&e.target.closest&&e.target.closest('#cutSkip')){cutEnd();return}
  if(e&&e.type==='keydown'&&(e.code==='Escape'||e.code==='Backspace')){cutEnd();return}
  cutNext();
};
const _intro=window.introKey;
let lastKeyT=0;
window.introKey=function(e){
  const n=performance.now();if(n-lastKeyT<350)return;lastKeyT=n;
  if(CUT.active){cutInput(e);return}
  if(IT<0&&!JERRY.active&&!window.__gateDone){window.__gateDone=true;auInit();try{if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}}catch(x){}jerryStart();return}
  _intro();
};
window.__ITW_START_SCREEN_ACTIVE=()=>introOn||(!started&&$('start').style.display!=='none');
window.__ITW_HANDLE_START_INPUT=e=>{
  if(CUT.active){const n=performance.now();if(n-lastKeyT<250)return;lastKeyT=n;cutInput(e);return}
  if(introOn){introKey(e)}else if(!started&&$('start').style.display!=='none')$('start').onclick()};
$('igateBtn').addEventListener('click',()=>introKey());$('startBtn').addEventListener('click',()=>{if(!started)$('start').onclick()});
/* invulnerable while a cutscene plays; hush other subtitles */
for(const f of['hitP','busted']){const o=window[f];window[f]=function(){if(CUT.active)return;return o.apply(this,arguments)}}
const _sub=window.sub;window.sub=function(t,ms){if(CUT.active)return;_sub(t,ms)};
/* mission quip is spoken in the speaker's voice when a mission completes */
const _complete=window.complete;window.complete=function(){const m=M[mi];_complete.apply(this,arguments);if(m&&m.quip)speakLine(m.quip,true,P)};
/* start the queued cutscene once any previous line has finished */
const _s2=window.sysTick2;
window.sysTick2=function(dt){_s2(dt);
  if(CUT.pending&&!CUT.active&&started&&!paused){CUT.pending.t+=dt;if(CUT.pending.t>(VO.busy?7:.9)||(!VO.busy&&CUT.pending.t>.9)){const i=CUT.pending.idx;CUT.pending=null;cutBegin(i,false)}}};
ITW.playCutscene=i=>{if(!started||CUT.active)return false;if(paused)togglePause(false);cutBegin(i,true);return true};
ITW.CUT=CUT;ITW.ST=ST;
})();
