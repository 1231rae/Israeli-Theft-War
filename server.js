const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const PORT=Number(process.env.PORT||3000),ROOT=__dirname,DATA=path.join(ROOT,'data'),USERS=path.join(DATA,'accounts.json');
const sessions=new Map(),players=new Map(),tries=new Map();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
function json(res,status,obj,headers={}){res.writeHead(status,{'content-type':'application/json; charset=utf-8',...headers});res.end(JSON.stringify(obj))}
async function body(req,limit=200000){let s='';for await(const c of req){s+=c;if(s.length>limit)throw Error('request too large')}return JSON.parse(s||'{}')}
function users(){try{return JSON.parse(fs.readFileSync(USERS,'utf8'))}catch{return{}}}
function saveUsers(v){fs.mkdirSync(DATA,{recursive:true});fs.writeFileSync(USERS,JSON.stringify(v,null,2))}
function account(req){const m=(req.headers.cookie||'').match(/(?:^|; )itw_session=([^;]+)/);return m?sessions.get(m[1]):null}
function sessionCookie(req,token){const secure=req.headers['x-forwarded-proto']==='https:'?'; Secure':'';return`itw_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`}
const server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost');
 try{
  if(req.method==='GET'&&u.pathname==='/api/account/me'){const a=account(req);return json(res,200,{signedIn:!!a,username:a?.username||null})}
  if(req.method==='POST'&&['/api/account/register','/api/account/login'].includes(u.pathname)){const ip=req.socket.remoteAddress||'local',n=tries.get(ip)||0;if(n>20)return json(res,429,{error:'Too many attempts. Try again later.'});let d;try{d=await body(req,4096)}catch{return json(res,400,{error:'Invalid request'})}const username=String(d.username||'').trim(),password=String(d.password||'');if(!/^[A-Za-z0-9_]{3,20}$/.test(username)||password.length<8||password.length>200)return json(res,400,{error:'Use a 3–20 character username (letters, numbers, underscore) and password of at least 8 characters.'});const db=users(),key=username.toLowerCase();if(u.pathname.endsWith('register')){if(db[key])return json(res,409,{error:'That username is already taken.'});const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(password,salt,64).toString('hex');db[key]={username,salt,hash};saveUsers(db)}else{const x=db[key];const hash=x?crypto.scryptSync(password,x.salt,64).toString('hex'):crypto.randomBytes(64).toString('hex');if(!x||!crypto.timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(x.hash,'hex'))){tries.set(ip,n+1);return json(res,401,{error:'Username or password is incorrect.'})}}tries.delete(ip);const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{username,uid:key});return json(res,200,{ok:true,username},{'set-cookie':sessionCookie(req,token)})}
  if(req.method==='POST'&&u.pathname==='/api/account/logout'){const m=(req.headers.cookie||'').match(/(?:^|; )itw_session=([^;]+)/);if(m)sessions.delete(m[1]);return json(res,200,{ok:true},{'set-cookie':sessionCookie(req,'')+'; Max-Age=0'})}
  if(u.pathname.startsWith('/api/account/'))return json(res,404,{error:'Not found'});
  if(req.method==='GET'&&u.pathname==='/api/load'){const a=account(req);if(!a)return json(res,401,{error:'Sign in first'});try{return json(res,200,JSON.parse(fs.readFileSync(path.join(DATA,'saves',a.uid+'.json'),'utf8')))}catch{return json(res,404,{})}}
  if(req.method==='POST'&&u.pathname==='/api/save'){const a=account(req);if(!a)return json(res,401,{error:'Sign in first'});const d=await body(req);fs.mkdirSync(path.join(DATA,'saves'),{recursive:true});fs.writeFileSync(path.join(DATA,'saves',a.uid+'.json'),JSON.stringify(d,null,2));return json(res,200,{ok:true})}
  if(req.method==='POST'&&u.pathname==='/api/npc-chat'){
   const apiKey=process.env.GEMINI_KEY||process.env.GEMINI_API_KEY;
   if(!apiKey)return json(res,503,{error:'Gemini is not configured on this service'});
   const d=await body(req,12000),message=String(d.message||'').trim().slice(0,1000);
   if(!message)return json(res,400,{error:'Enter a message for the character'});
   const ip=req.socket.remoteAddress||'local',now=Date.now(),rate=tries.get('chat:'+ip)||{time:now,count:0};
   if(now-rate.time>60000){rate.time=now;rate.count=0}if(rate.count>=15)return json(res,429,{error:'Please wait a moment before sending another message'});rate.count++;tries.set('chat:'+ip,rate);
   const history=Array.isArray(d.history)?d.history.slice(-8).map(x=>({role:x.role==='model'?'model':'user',parts:[{text:String(x.text||'').slice(0,700)}]})).filter(x=>x.parts[0].text):[];
   const contents=[...history,{role:'user',parts:[{text:message}]}];
   const system='You are '+String(d.name||'a local').slice(0,60)+', '+String(d.role||'a local resident').slice(0,120)+', in a fictional, age-appropriate open-world game set in Rehovot, Israel. '+String(d.bio||'').slice(0,600)+' Keep replies natural, specific to the player’s words, and to one or two short sentences. Reply in the same language as the player. Keep content suitable for teens: no sexual content, graphic violence, or instructions for real-world wrongdoing. Current story objective: '+String(d.mission||'free roam').slice(0,400);
   const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';let rr,j;
   try{rr=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(apiKey),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{maxOutputTokens:180,temperature:.75}})});j=await rr.json().catch(()=>({}))}catch{return json(res,502,{error:'Could not reach Gemini'});}
   if(!rr.ok){console.error('Gemini request failed with status',rr.status);return json(res,502,{error:'Gemini could not answer this message'});}
   const reply=j.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim();if(!reply)return json(res,502,{error:'Gemini returned an empty reply'});
   return json(res,200,{reply});
  }
  let file=path.resolve(ROOT,u.pathname==='/'?'index.html':'.'+decodeURIComponent(u.pathname));if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html'))return json(res,403,{error:'Forbidden'});fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end('Not found')}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(data)})
 }catch(e){json(res,400,{error:'Request failed'})}
});
const wss=new WebSocketServer({noServer:true});server.on('upgrade',(req,sock,head)=>{if(req.url!=='/ws'||!account(req))return sock.destroy();wss.handleUpgrade(req,sock,head,ws=>wss.emit('connection',ws,req))});
wss.on('connection',(ws,req)=>{const a=account(req);let id=crypto.randomUUID();players.set(id,{id,username:a.username,x:0,z:0,yaw:0});ws.on('message',raw=>{try{const m=JSON.parse(raw);if(m.type==='join'&&typeof m.id==='string'){players.delete(id);id=m.id}if(m.type==='pos')players.set(id,{id,username:a.username,x:Number(m.x)||0,z:Number(m.z)||0,yaw:Number(m.yaw)||0})}catch{}});ws.on('close',()=>players.delete(id))});
setInterval(()=>{const data=JSON.stringify({type:'players',players:[...players.values()]});for(const c of wss.clients)if(c.readyState===1)c.send(data)},150);
server.listen(PORT,()=>console.log(`Israeli Theft Wars server listening on http://localhost:${PORT}`));
