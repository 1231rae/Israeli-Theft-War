/* ======================================================================
   iMitzPhone — phone system + 10 compatible apps, pins, purple GPS routing
   Kav · Tzomet · Shuk · LevPay · Yalla Ride · Carmel FM · Boker News · NightOwl · SnapTel · JobBoard
   Pins: PURPLE = GPS destination + route line · YELLOW = missions · BLUE = people
   ====================================================================== */
(()=>{
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const PUR='#b44dff',YEL='#ffd400',BLU='#2f8bff';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hhmm=()=>clk||'12:00',hourNow=()=>{const m=/^(\d+):(\d+)/.exec(clk||'12:00');return m?+m[1]+ +m[2]/60:12};
const fmtD=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km';
const PH={app:null,view:null,arg:null,idx:0,pose:'',pw:0,unread:{kav:0,news:0},wall:0};
const WALLS2=['linear-gradient(160deg,#ff3da8,#7a3dff)','linear-gradient(160deg,#1e9bff,#0b2a5a)','linear-gradient(160deg,#ff9a3d,#d12f2f)','linear-gradient(160deg,#2bb04a,#0c3b1c)'];

/* ============================ LEVPAY: transaction log ============================ */
const TX={last:money,log:[{d:150,l:'Opening balance',t:'18:00'}],ctx:''};
const _pay=window.pay;window.pay=function(n){TX.hint=TX.ctx||'Purchase';const ok=_pay(n);TX.ctx='';return ok};
for(const[f,l]of[['busted','Police fine'],['respawn','Hospital bill']]){const o=window[f];window[f]=function(){TX.hint=l;return o.apply(this,arguments)}}
const _cmp=window.complete;window.complete=function(){TX.hint='Mission reward';return _cmp.apply(this,arguments)};
function txTick(){if(money!==TX.last){const d=money-TX.last;TX.last=money;TX.log.unshift({d,l:TX.hint||(d>0?'Cash found':'Cash spent'),t:hhmm()});TX.hint='';if(TX.log.length>40)TX.log.pop();if(PH.app==='pay')render()}}

/* ============================ ROUTER: A* on a street grid ============================ */
const RT={C:8,ready:false};
function rtInit(){
  if(RT.ready)return;const C=RT.C;RT.x0=WX0;RT.z0=WZ0;RT.W=Math.ceil(WW/C);RT.H=Math.ceil(WH/C);const N=RT.W*RT.H;
  RT.blk=new Uint8Array(N);RT.road=new Uint8Array(N);RT.g=new Float32Array(N);RT.par=new Int32Array(N);RT.stamp=new Uint32Array(N);RT.sid=0;
  const cities=Object.entries(CT).filter(([k,c])=>c.hx&&k!=='Rehovot'&&k!=='m1');
  for(let j=0;j<RT.H;j++)for(let i=0;i<RT.W;i++){const x=RT.x0+(i+.5)*C,z=RT.z0+(j+.5)*C,n=j*RT.W+i;
    if(!land(x,z)){RT.blk[n]=1;continue}
    let r=0;if(Math.abs(x)<=170&&Math.abs(z)<=170){const a=((x%40)+40)%40,b=((z%40)+40)%40;if(a<5||a>35||b<5||b>35)r=1}
    if(!r)for(const[,c]of cities){if(Math.abs(x-c.x)<c.hx&&Math.abs(z-c.z)<c.hz){const nx=(c.hx-8)/20,nz=(c.hz-8)/20,a=(((x-(c.x-nx*20))%40)+40)%40,b=(((z-(c.z-nz*20))%40)+40)%40;if(a<4.5||a>35.5||b<4.5||b>35.5)r=1;break}}
    if(!r)for(const s of SEGS){const t=clamp((x-s.x0)*s.ux+(z-s.z0)*s.uz,0,s.L),dx=x-s.x0-s.ux*t,dz=z-s.z0-s.uz*t;if(dx*dx+dz*dz<36){r=1;break}}
    RT.road[n]=r}
  for(const c of colliders){const i0=Math.floor((c.x-c.w-1-RT.x0)/C),i1=Math.floor((c.x+c.w+1-RT.x0)/C),j0=Math.floor((c.z-c.d-1-RT.z0)/C),j1=Math.floor((c.z+c.d+1-RT.z0)/C);
    for(let j=Math.max(0,j0);j<=Math.min(RT.H-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(RT.W-1,i1);i++){const cx=RT.x0+(i+.5)*C,cz=RT.z0+(j+.5)*C;if(Math.abs(cx-c.x)<c.w+1.4&&Math.abs(cz-c.z)<c.d+1.4)RT.blk[j*RT.W+i]=1}}
  RT.ready=true;
}
function rtCell(x,z){return[clamp(Math.floor((x-RT.x0)/RT.C),0,RT.W-1),clamp(Math.floor((z-RT.z0)/RT.C),0,RT.H-1)]}
function rtFree(i,j){const W=RT.W;if(!RT.blk[j*W+i])return j*W+i;for(let r=1;r<=10;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=RT.H)continue;if(!RT.blk[b*W+a])return b*W+a}return -1}
function findRoute(sx,sz,gx,gz){
  rtInit();const W=RT.W,[si,sj]=rtCell(sx,sz),[gi,gj]=rtCell(gx,gz),s=rtFree(si,sj),g=rtFree(gi,gj);if(s<0||g<0)return null;
  const sid=++RT.sid,G=RT.g,par=RT.par,st=RT.stamp,heap=[],F=new Map(),push=(n,f)=>{heap.push(n);F.set(n,f);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(F.get(heap[p])<=f)break;heap[k]=heap[p];k=p}heap[k]=n};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let k=0;const f=F.get(last);for(;;){let c=k*2+1;if(c>=heap.length)break;if(c+1<heap.length&&F.get(heap[c+1])<F.get(heap[c]))c++;if(F.get(heap[c])>=f)break;heap[k]=heap[c];k=c}heap[k]=last}return top};
  const gi2=g%W,gj2=(g/W)|0,hf=(n)=>{const dx=Math.abs(n%W-gi2),dz=Math.abs(((n/W)|0)-gj2);return Math.max(dx,dz)+.414*Math.min(dx,dz)};
  st[s]=sid;G[s]=0;par[s]=-1;push(s,hf(s));let it=0,found=false;const closed=new Set();
  while(heap.length&&it++<260000){const n=pop();if(closed.has(n))continue;closed.add(n);if(n===g){found=true;break}
    const ni=n%W,nj=(n/W)|0;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const a=ni+di,b=nj+dj;if(a<0||b<0||a>=W||b>=RT.H)continue;const m=b*W+a;if(RT.blk[m])continue;
      if(di&&dj&&(RT.blk[nj*W+a]||RT.blk[b*W+ni]))continue;
      const c=G[n]+(di&&dj?1.414:1)*(RT.road[m]?1:1.7);if(st[m]!==sid||c<G[m]){st[m]=sid;G[m]=c;par[m]=n;push(m,c+hf(m))}}}
  if(!found)return null;
  const cells=[];for(let n=g;n>=0;n=par[n])cells.push(n);cells.reverse();
  let pts=cells.map(n=>({x:RT.x0+((n%W)+.5)*RT.C,z:RT.z0+(((n/W)|0)+.5)*RT.C}));
  pts[0]={x:sx,z:sz};pts.push({x:gx,z:gz});
  const out=[pts[0]];for(let k=1;k<pts.length-1;k++){const a=out[out.length-1],b=pts[k],c=pts[k+1];if(Math.abs((b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x))>1)out.push(b)}out.push(pts[pts.length-1]);
  let len=0;for(let k=1;k<out.length;k++)len+=Math.hypot(out[k].x-out[k-1].x,out[k].z-out[k-1].z);
  return{pts:out,len};
}

/* ============================ PINS + GPS ============================ */
const PINS=[];let pinId=0,PINMODE='gps';
const GPS={route:null,dest:null,label:'',cd:0,pi:0,rem:0};
const setMode=m=>{PINMODE=m;barRefresh();if(PH.app==='map')render()};
function setGPS(x,z,label){WP=new V(x,0,z);GPS.label=label||'Dropped pin';GPS.route=null;GPS.dest=null;GPS.cd=0;toast('🟣 GPS set · '+GPS.label);tone(1100,.05,'sine',.07);gpsUpdate(0,true);refreshMaps()}
function clearGPS(){WP=null;GPS.route=null;GPS.dest=null;GPS.label='';toast('GPS cleared');refreshMaps()}
function addPin(type,x,z,label){PINS.push({id:++pinId,type,x,z,label});if(PINS.length>16)PINS.shift();toast((type==='mission'?'🟡 Mission pin: ':'🔵 Person pin: ')+label);tone(1300,.05,'triangle',.07);refreshMaps()}
const KEYPPL=['moshe','rina','avi','yossi','rivka','david','amir'];
function targets(){ // everything you can tap on a map: yellow mission, blue people, saved pins
  const o=[],m=M[mi];if(m){const q=mpos(m);o.push({x:q.x,z:q.z,type:'mission',label:'Mission '+(mi+1)})}
  for(const id of KEYPPL){const n=NP[id];if(n&&!n.dead)o.push({x:n.g.position.x,z:n.g.position.z,type:'person',label:n.name})}
  for(const p of PINS)o.push(p);return o}
function mapClick(x,z,tolM){
  let best=null,bd=tolM;for(const t of targets()){const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t}}
  if(best){setGPS(best.x,best.z,best.label);return}
  if(PINMODE==='gps')setGPS(x,z,'Dropped pin');else addPin(PINMODE,x,z,(PINMODE==='mission'?'Mission spot ':'Person ')+(pinId+1));
}
function gpsUpdate(dt,force){
  if(!WP){GPS.route=null;return}GPS.cd-=dt;const p=ppos();
  const moved=GPS.dest?Math.hypot(WP.x-GPS.dest.x,WP.z-GPS.dest.z)>25:true;
  let off=0;if(GPS.route&&GPS.route.pts.length){off=1e9;const pts=GPS.route.pts;for(let k=Math.max(0,GPS.pi-2);k<Math.min(pts.length,GPS.pi+40);k++)off=Math.min(off,Math.hypot(pts[k].x-p.x,pts[k].z-p.z))}
  if(force||!GPS.route||moved||(off>45&&GPS.cd<=0)){if(!force&&GPS.cd>0&&!moved)return;GPS.cd=1.2;GPS.dest={x:WP.x,z:WP.z};const r=findRoute(p.x,p.z,WP.x,WP.z);GPS.route=r||{pts:[{x:p.x,z:p.z},{x:WP.x,z:WP.z}],len:Math.hypot(WP.x-p.x,WP.z-p.z)};GPS.pi=0}
  const pts=GPS.route.pts;let bi=GPS.pi,bd=1e9;for(let k=GPS.pi;k<Math.min(pts.length,GPS.pi+25);k++){const d=Math.hypot(pts[k].x-p.x,pts[k].z-p.z);if(d<bd){bd=d;bi=k}}GPS.pi=bi;
  let rem=Math.hypot(pts[bi].x-p.x,pts[bi].z-p.z);for(let k=bi+1;k<pts.length;k++)rem+=Math.hypot(pts[k].x-pts[k-1].x,pts[k].z-pts[k-1].z);GPS.rem=rem;
}
/* ---- map drawing: purple route, yellow missions, blue people ---- */
function pinDot(ctx,u,v,col,r,label,big){ctx.fillStyle=col;ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(u,v,r,0,7);ctx.fill();ctx.stroke();
  if(label&&big){ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.strokeText(label,u,v-r-4);ctx.fillStyle='#fff';ctx.fillText(label,u,v-r-4)}}
function drawRoute(ctx,Q,w=4.5){if(!GPS.route||!WP)return;const pts=GPS.route.pts;ctx.save();ctx.lineJoin=ctx.lineCap='round';
  for(const[col,lw]of[['#fff',w+3],[PUR,w]]){ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();let st=false;for(let k=Math.max(0,GPS.pi-1);k<pts.length;k++){const[u,v]=Q(pts[k].x,pts[k].z);if(!st){ctx.moveTo(u,v);st=true}else ctx.lineTo(u,v)}ctx.stroke()}ctx.restore()}
function drawOverlays(ctx,Q,W,H,big){
  drawRoute(ctx,Q,big?4:3);const pp=ppos();
  for(const n of npcs){if(n.cop||n.gang!==undefined||n.car||n.guard||n.dead||KEYPPL.includes(n.id))continue;if(!n.g.visible)continue;if(Math.hypot(n.g.position.x-pp.x,n.g.position.z-pp.z)>150)continue;const[u,v]=Q(n.g.position.x,n.g.position.z);ctx.fillStyle=BLU;ctx.globalAlpha=.75;ctx.beginPath();ctx.arc(u,v,big?2.5:2.2,0,7);ctx.fill();ctx.globalAlpha=1}
  const m=M[mi],mq=m?mpos(m):null;
  for(const id of KEYPPL){const n=NP[id];if(!n||n.dead||(m&&m.n===id))continue;const[u,v]=Q(n.g.position.x,n.g.position.z);if(u<-20||v<-20||u>W+20||v>H+20)continue;pinDot(ctx,u,v,BLU,big?6:4.5,n.name,big)}
  for(const p of PINS){const[u,v]=Q(p.x,p.z);pinDot(ctx,u,v,p.type==='mission'?YEL:BLU,big?7:5,p.label,big)}
  if(mq){let[u,v]=Q(mq.x,mq.z);u=clamp(u,9,W-9);v=clamp(v,9,H-9);pinDot(ctx,u,v,YEL,big?8:6.5,m.n?NP[m.n].name:'Mission '+(mi+1),big)}
  if(WP){let[u,v]=Q(WP.x,WP.z);u=clamp(u,9,W-9);v=clamp(v,9,H-9);pinDot(ctx,u,v,PUR,big?8:6.5,GPS.label,big)}
}
window.mapExtra2=function(ctx,Q,W,H){
  GANGS.forEach(G=>{const[u,v]=Q(G.p.x,G.p.z),r=Math.abs(Q(G.p.x+18,G.p.z)[0]-u);ctx.fillStyle='#'+G.c.toString(16).padStart(6,'0')+'55';ctx.beginPath();ctx.arc(u,v,Math.max(4,r),0,7);ctx.fill()});
  drawOverlays(ctx,Q,W,H,W>400);
};
const worldFromEvent=(cv,e,view)=>{const r=cv.getBoundingClientRect(),u=(e.clientX-r.left)/r.width*cv.width,v=(e.clientY-r.top)/r.height*cv.height;return view(u,v)};
function refreshMaps(){if($('pmap')&&paused)drawPauseMap();if(PH.app==='map')tzDraw()}
/* ---- big map (M / tap minimap) as a real UI: cursor is freed so you can click anywhere ---- */
const bar=document.createElement('div');bar.id='mapBar';document.body.appendChild(bar);
function barHTML(){return `<b>MAP</b> <button data-m="gps" class="${PINMODE==='gps'?'on':''}" style="--c:${PUR}">🟣 GPS route</button><button data-m="mission" class="${PINMODE==='mission'?'on':''}" style="--c:${YEL}">🟡 Mission pin</button><button data-m="person" class="${PINMODE==='person'?'on':''}" style="--c:${BLU}">🔵 Person pin</button><button data-m="clear">✖ Clear GPS</button><button data-m="close" class="x">Close</button><small>Click anywhere to drop a pin · click a pin to navigate · right-click clears GPS</small>`}
function barRefresh(){bar.innerHTML=barHTML()}
bar.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;const m=b.dataset.m;if(m==='clear')clearGPS();else if(m==='close')closeMapUI();else setMode(m);barRefresh()});
function openMapUI(){if(uiOpen||paused||chat||typing||!started||introOn||phoneOpen)return;uiOpen='map';for(const k in keys)keys[k]=false;mouseL=mouseR=false;closeWheel(false);document.exitPointerLock&&document.exitPointerLock();bigMap=true;$('mm').className='p big';barRefresh();bar.style.display='flex'}
function closeMapUI(){if(uiOpen!=='map')return;uiOpen=null;bigMap=false;$('mm').className='p';bar.style.display='none';if(imode==='kb')try{R.domElement.requestPointerLock()}catch(e){}}
const _closeUI=window.closeUI;window.closeUI=function(){if(uiOpen==='map'){closeMapUI();return}_closeUI()};
window.addEventListener('keydown',e=>{if(e.code!=='KeyM'||e.repeat||(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName)))return;if(uiOpen==='map'){e.stopImmediatePropagation();e.preventDefault();closeMapUI()}else if(started&&!introOn&&!paused&&!chat&&!typing&&!uiOpen&&!phoneOpen){e.stopImmediatePropagation();e.preventDefault();openMapUI()}},true);
window.addEventListener('pointerdown',e=>{if(e.target.id!=='mm')return;e.stopImmediatePropagation();e.preventDefault();
  if(!bigMap){if(started&&!introOn)openMapUI();return}
  if(e.button===2){clearGPS();return}
  const cv=$('mm'),s=cv.width/WW,[x,z]=worldFromEvent(cv,e,(u,v)=>[WX0+u/s,WZ0+v/s]);mapClick(x,z,16/s)},true);
/* ---- pause-menu map gets the same pin tools ---- */
const _dpm=window.drawPauseMap;
window.drawPauseMap=function(){_dpm();const cv=$('pmap');if(!cv)return;if(!cv.dataset.pin){cv.dataset.pin=1;cv.style.cursor='crosshair';
  const tb=document.createElement('div');tb.id='pmapBar';tb.innerHTML=barHTML();cv.parentNode.insertBefore(tb,cv);
  tb.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b||b.dataset.m==='close')return;if(b.dataset.m==='clear')clearGPS();else setMode(b.dataset.m);tb.innerHTML=barHTML()});
  cv.addEventListener('pointerdown',e=>{e.preventDefault();if(e.button===2){clearGPS();return}const s=cv.width/WW,[x,z]=worldFromEvent(cv,e,(u,v)=>[WX0+u/s,WZ0+v/s]);mapClick(x,z,14/s)})}};

/* ============================ 3D: purple route ribbon + beams ============================ */
const chev=(()=>{const t=cvT?cvT(64,128,g=>{g.clearRect(0,0,64,128);g.fillStyle='rgba(180,77,255,.35)';g.fillRect(0,0,64,128);g.fillStyle='#e6c2ff';g.beginPath();g.moveTo(8,112);g.lineTo(32,78);g.lineTo(56,112);g.lineTo(56,96);g.lineTo(32,62);g.lineTo(8,96);g.fill()}):null;if(t){t.wrapS=t.wrapT=THREE.RepeatWrapping}return t})();
const NR=140,ribGeo=new THREE.BufferGeometry();
ribGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NR*6),3));ribGeo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(NR*4),2));
{const idx=[];for(let i=0;i<NR-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}ribGeo.setIndex(idx)}
const ribbon=new THREE.Mesh(ribGeo,new THREE.MeshBasicMaterial({map:chev,color:0xffffff,transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
ribbon.frustumCulled=false;ribbon.visible=false;ribbon.renderOrder=3;S.add(ribbon);
const beamMat=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.32,side:2,depthWrite:false});
const gpsBeam=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,46,16,1,true),beamMat(0xb44dff));gpsBeam.visible=false;S.add(gpsBeam);
const pinBeams=[];
function ribbonTick(dt){
  if(!WP||!GPS.route||introOn){ribbon.visible=false;gpsBeam.visible=false}
  else{
    const pts=GPS.route.pts,p=ppos(),out=[];let acc=0,prev={x:p.x,z:p.z};out.push(prev);
    for(let k=GPS.pi;k<pts.length&&acc<300&&out.length<NR;k++){let a=prev,b=pts[k],d=Math.hypot(b.x-a.x,b.z-a.z);while(d>2.6&&out.length<NR&&acc<300){const t=2.6/d;a={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};out.push(a);acc+=2.6;d=Math.hypot(b.x-a.x,b.z-a.z)}prev=a;if(d<=2.6&&k===pts.length-1){out.push(b)}}
    const pos=ribGeo.attributes.position,uv=ribGeo.attributes.uv;let cum=0;
    for(let i=0;i<out.length;i++){const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)];let dx=b.x-a.x,dz=b.z-a.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const nx=-dz*.9,nz=dx*.9;
      if(i)cum+=Math.hypot(out[i].x-out[i-1].x,out[i].z-out[i-1].z);const o=out[i];
      pos.setXYZ(i*2,o.x+nx,.42,o.z+nz);pos.setXYZ(i*2+1,o.x-nx,.42,o.z-nz);uv.setXY(i*2,0,cum/6);uv.setXY(i*2+1,1,cum/6)}
    pos.needsUpdate=uv.needsUpdate=true;ribGeo.setDrawRange(0,Math.max(0,(out.length-1)*6));ribbon.visible=out.length>1;
    if(chev)chev.offset.y=-(T*.9%1);
    gpsBeam.visible=true;gpsBeam.position.set(WP.x,23,WP.z);gpsBeam.scale.x=gpsBeam.scale.z=1+Math.sin(T*4)*.08;
  }
  while(pinBeams.length<PINS.length){const m=new THREE.Mesh(new THREE.CylinderGeometry(.9,.9,34,12,1,true),beamMat(0xffd400));S.add(m);pinBeams.push(m)}
  pinBeams.forEach((m,i)=>{const p=PINS[i];m.visible=!!p&&!introOn;if(p){m.position.set(p.x,17,p.z);m.material.color.setHex(p.type==='mission'?0xffd400:0x2f8bff)}});
}
const _sys=window.sysTick2;
/* ============================ PHONE HOLDING POSES ============================ */
const phoneMesh=new THREE.Group();
{const body=new THREE.Mesh(new THREE.BoxGeometry(.15,.28,.025),new THREE.MeshLambertMaterial({color:0x111114}));
 const scr=new THREE.Mesh(new THREE.BoxGeometry(.13,.25,.006),new THREE.MeshBasicMaterial({color:0x7a3dff}));scr.position.z=.016;
 const lens=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.01,10),new THREE.MeshBasicMaterial({color:0x222}));lens.rotation.x=Math.PI/2;lens.position.set(-.04,.1,-.016);
 phoneMesh.add(body,scr,lens);phoneMesh.userData.scr=scr;phoneMesh.position.set(0,-.34,.1);phoneMesh.rotation.set(-.35,0,0);phoneMesh.visible=false;P.u.R.el.add(phoneMesh)}
function poseTick(dt){
  const want=(phoneOpen||PH.calling||SNAP.live)&&!inCar?(PH.calling?'ear':SNAP.live?(SNAP.selfie?'selfie':'shoot'):'look'):'';
  if(want)PH.pose=want;const tw=want?1:0;PH.pw+=(tw-PH.pw)*Math.min(1,dt*9);phoneMesh.visible=PH.pw>.05;if(P.u.gun)P.u.gun.visible=P.u.gun.visible&&PH.pw<.3;
  if(PH.pw<.02||P.u.rag>0||P.u.stand>0)return;const u=P.u,w=PH.pw,mix=(o,k,v)=>{o.rotation[k]=lerp(o.rotation[k],v,w)};
  if(PH.pose==='ear'){mix(u.R.sh,'x',-2.55);mix(u.R.el,'x',-2.4);mix(u.R.sh,'z',-.35);mix(u.hd,'z',.12);phoneMesh.rotation.set(-.2,.2,0)}
  else if(PH.pose==='shoot'||PH.pose==='selfie'){mix(u.R.sh,'x',-1.45);mix(u.R.el,'x',-.5);mix(u.L.sh,'x',-1.35);mix(u.L.el,'x',-.7);mix(u.L.sh,'z',.35);phoneMesh.rotation.set(PH.pose==='selfie'?.1:-1.5,PH.pose==='selfie'?Math.PI:0,0)}
  else{mix(u.R.sh,'x',-1.0);mix(u.R.el,'x',-1.55);mix(u.R.sh,'z',-.12);mix(u.hd,'x',.28);mix(u.L.sh,'x',-.15);phoneMesh.rotation.set(-.35,0,0)}
  const c=WALLS2[PH.wall].match(/#[0-9a-f]{6}/i);if(c)phoneMesh.userData.scr.material.color.set(c[0]);
}

/* ============================ iMitzPhone SHELL ============================ */
const svg=b=>`<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="15" fill="#121826"/>${b}</svg>`;
const ICON={
 kav:svg('<circle cx="32" cy="32" r="22" fill="#22d35a"/><path fill="#fff" d="M23.500 20.500c1.200-1.200 3.200-.9 4.100.7l2.200 4c.5 1 .3 2.100-.6 2.800l-1.800 1.400c1.500 3.100 3.800 5.400 6.900 7l1.500-1.900c.7-.9 1.900-1.100 2.800-.6l4 2.100c1.700.9 1.700 3 .5 4.200-3.200 3.100-7.900 2.700-12.600-.4-4.800-3.200-8.400-7.700-9.300-12-.3-1.500.1-2.800 1.300-3.900z"/>'),
 map:svg('<path d="M32 8c-9 0-16 6.500-16 15 0 11 16 31 16 31s16-20 16-31c0-8.500-7-15-16-15z" fill="#2f7bff"/><path d="M24 18l16 12M40 18L24 30" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><circle cx="32" cy="24" r="3" fill="#2f7bff"/>'),
 shuk:svg('<path d="M9 20h46l-4 14H13z" fill="#ff8a1f"/><path d="M17 20l-3 14M26 20l-1.500 14M35 20l1.500 14M44 20l3 14" stroke="#fff" stroke-width="3.500"/><path d="M13 34a4.800 4.800 0 0 0 9.600 0 4.800 4.800 0 0 0 9.600 0 4.800 4.800 0 0 0 9.600 0 4.800 4.800 0 0 0 9.600 0" fill="#ff8a1f"/><rect x="14" y="44" width="36" height="9" rx="2" fill="#7a4310"/><path d="M40 38l8 3-3 8-8-3z" fill="#fff"/><circle cx="43.500" cy="41.500" r="1.400" fill="#ff8a1f"/>'),
 pay:svg('<rect x="10" y="20" width="44" height="30" rx="7" fill="#1fd1c1"/><path d="M10 28h44" stroke="#0b8f84" stroke-width="3"/><rect x="38" y="31" width="16" height="10" rx="5" fill="#0b8f84"/><circle cx="42" cy="36" r="2.400" fill="#fff"/><circle cx="32" cy="18" r="9" fill="#ffd400"/><circle cx="32" cy="18" r="14" fill="#ffd400" opacity=".22"/><text x="32" y="22" font-size="11" font-weight="900" text-anchor="middle" fill="#8a5a00">₪</text>'),
 ride:svg('<path d="M14 38l5-11c1-2 3-3 5-3h16c2 0 4 1 5 3l5 11z" fill="#ffd400"/><rect x="11" y="36" width="42" height="11" rx="4" fill="#ffd400"/><path d="M22 28h9v8h-12zM33 28h9l4 8H33z" fill="#27324a"/><circle cx="21" cy="47" r="5" fill="#111"/><circle cx="43" cy="47" r="5" fill="#111"/><path d="M3 33h6M1 40h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
 fm:svg('<path d="M32 22l-9 30h4l5-17 5 17h4z" fill="#a05bff"/><path d="M26 44h12M28 37h8" stroke="#a05bff" stroke-width="2.500"/><circle cx="32" cy="19" r="3.200" fill="#d9b8ff"/><path d="M24 14a11 11 0 0 0 0 10M40 14a11 11 0 0 1 0 10M18 10a19 19 0 0 0 0 18M46 10a19 19 0 0 1 0 18" stroke="#c89bff" stroke-width="2.400" fill="none" stroke-linecap="round"/>'),
 news:svg('<path d="M10 40a22 22 0 0 1 44 0z" fill="#ff3b30"/><path d="M32 12v6M16 18l4 4M48 18l-4 4M9 30h6M49 30h6" stroke="#ff6a5f" stroke-width="3" stroke-linecap="round"/><rect x="13" y="38" width="38" height="16" rx="2" fill="#f4f1e8"/><path d="M17 43h14M17 47h14M35 43h12M35 47h12M17 51h30" stroke="#444" stroke-width="2"/>'),
 owl:svg('<circle cx="32" cy="32" r="23" fill="#1c2c66"/><circle cx="41" cy="26" r="17" fill="#121826"/><circle cx="25" cy="33" r="7.500" fill="#cfd6e4"/><circle cx="40" cy="33" r="7.500" fill="#cfd6e4"/><circle cx="25" cy="33" r="3.400" fill="#101522"/><circle cx="40" cy="33" r="3.400" fill="#101522"/><path d="M29.500 38l3-4 3 4z" fill="#9aa7bd"/>'),
 snap:svg('<circle cx="32" cy="32" r="22" fill="#ff4fa8"/><circle cx="32" cy="32" r="15" fill="#2a1030"/><circle cx="32" cy="32" r="12" fill="#5a2a6a"/><path d="M23 38v-6h3v6zM27 38v-10h3.500v10zM32 38v-8h3v8zM36 38v-12h3.500v12zM40 38v-5h2v5z" fill="#ffd0ea"/><circle cx="26" cy="26" r="2.500" fill="#fff" opacity=".8"/><rect x="40" y="12" width="9" height="5" rx="2" fill="#ff4fa8"/>'),
 jobs:svg('<rect x="15" y="12" width="34" height="43" rx="4" fill="#0b0b0e" stroke="#555" stroke-width="2"/><rect x="25" y="8" width="14" height="9" rx="3" fill="#888"/><path d="M32 22l2.800 5.800 6.400.9-4.600 4.500 1.100 6.300-5.700-3-5.700 3 1.100-6.300-4.600-4.500 6.400-.9z" fill="#ffc83d"/><path d="M21 46h22" stroke="#555" stroke-width="2.500"/>')};
const APPS=[['kav','Kav','Calls, contacts, and messages'],['map','Tzomet','Map, locations, and route markers'],['shuk','Shuk','Browse shops and in-game listings'],['pay','LevPay','Check your in-game cash and transactions'],['ride','Yalla Ride','Request a ride around the city'],['fm','Carmel FM','Listen to local stations and game music'],['news','Boker News','Read fictional city news and updates'],['owl','NightOwl','Check late-night events and hangouts'],['snap','SnapTel','Take and save in-game photos'],['jobs','JobBoard','Find missions, gigs, and challenges']];
const css=document.createElement('style');
css.textContent=`#phone{width:min(300px,90vw)!important;height:min(600px,86dvh)!important;border-radius:42px!important;padding:10px!important;background:linear-gradient(145deg,#2b2d33,#0b0b0d)!important;box-shadow:0 12px 50px #000b,inset 0 0 0 2px #444!important}
#phone.hide{bottom:-900px!important}#phScr{position:relative;border-radius:32px!important;display:flex;flex-direction:column;overflow:hidden;font-size:12px}
#phone:before{content:'';position:absolute;top:14px;left:50%;width:74px;height:18px;margin-left:-37px;border-radius:12px;background:#000;z-index:3}
#phTop{display:flex;justify-content:space-between;padding:9px 18px 4px!important;font-size:11px;font-weight:700;background:#0005!important;z-index:2}#phTop b{letter-spacing:.5px;opacity:.9;margin-top:10px;position:absolute;left:0;right:0;text-align:center;font-size:9px}
#phBody.ph2{flex:1;overflow:auto;padding:10px 10px 6px!important;display:block!important;background:#0006}#phBody.ph2.home{background:transparent}
.hgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 4px;margin-top:6px}.hico{display:flex;flex-direction:column;align-items:center;font-size:9.5px;padding:5px 0;border-radius:12px;cursor:pointer;position:relative;text-align:center}.hico svg{width:46px;height:46px;filter:drop-shadow(0 3px 5px #0008)}.hico span{margin-top:3px;text-shadow:0 1px 2px #000}
.hico.on,.phi.on{background:#fff4!important;outline:2px solid #fff}.badge{position:absolute;top:1px;right:6px;background:#ff3b30;border-radius:9px;min-width:15px;padding:0 4px;font-size:10px;font-weight:800;line-height:15px;text-align:center}
.clockw{text-align:center;margin:16px 0 8px;text-shadow:0 2px 8px #0008}.clockw b{display:block;font-size:44px;font-weight:200;letter-spacing:2px}.clockw small{opacity:.85}
.ph2 h3{margin:2px 2px 8px;font-size:17px;display:flex;align-items:center;gap:8px}.ph2 h3 svg{width:24px;height:24px}.ph2 h4{margin:12px 2px 4px;font-size:10px;letter-spacing:2px;opacity:.65}
.ph2 .row{display:flex;align-items:center;gap:9px;background:#ffffff14;border-radius:12px;padding:8px 10px;margin:5px 0;cursor:pointer}.ph2 .row>i{font-style:normal;font-size:20px;width:26px;text-align:center}.ph2 .row>span{flex:1;min-width:0}.ph2 .row b{display:block;font-size:13px}.ph2 .row small{display:block;opacity:.75;font-size:10.5px;margin-top:1px}
.pb{background:#ffffff22;border:1px solid #ffffff33;color:#fff;border-radius:999px;padding:5px 10px;font:700 11px system-ui;cursor:pointer;margin:2px 2px 2px 0}.pb:hover,.pb.act{background:#fff;color:#000}.pb.pur{background:${PUR};border-color:${PUR}}.pb.yel{background:${YEL};color:#000}.pb.blu{background:${BLU};border-color:${BLU}}.pb.red{background:#ff3b30;border-color:#ff3b30}.pb.grn{background:#22d35a;color:#000;border-color:#22d35a}
.tabs{display:flex;gap:4px;margin-bottom:6px}.tabs .pb{flex:1;margin:0;text-align:center}
.bub{max-width:82%;padding:6px 10px;border-radius:14px;margin:4px 0;font-size:12px;line-height:1.35}.bub.me{margin-left:auto;background:#0a84ff}.bub.th{background:#ffffff26}
#phBar{display:flex;justify-content:space-around;align-items:center;padding:7px 20px 11px;background:#0008}#phBar button{background:none;border:0;color:#fff;font-size:17px;cursor:pointer;padding:2px 12px;border-radius:10px;opacity:.85}#phBar button:hover{background:#fff3}
#tzc{width:100%;border-radius:12px;background:#2b7fc2;touch-action:none;cursor:crosshair;display:block}
.chips{display:flex;gap:4px;margin:6px 0}.chips .pb{flex:1;margin:0;text-align:center;font-size:10px;padding:5px 3px}
.amt{font-size:34px;font-weight:800;letter-spacing:1px}.pos{color:#4cff8a}.neg{color:#ff6a5f}
.call{text-align:center;padding-top:30px}.call .av{font-size:64px}.call h2{margin:6px 0 2px}.wave{display:flex;gap:3px;height:28px;align-items:center;justify-content:center;margin:14px 0}.wave i{width:4px;height:6px;background:#22d35a;border-radius:2px}.wave.on i{animation:wv .5s infinite ease-in-out}.wave.on i:nth-child(2n){animation-delay:.12s}.wave.on i:nth-child(3n){animation-delay:.25s}@keyframes wv{50%{height:26px}}
.pbar{height:6px;background:#fff3;border-radius:4px;overflow:hidden;margin-top:4px}.pbar i{display:block;height:100%;background:#ffc83d}
#mapBar{position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:12;display:none;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;max-width:96vw;background:#0009;border:1px solid #fff3;border-radius:12px;padding:6px 10px;font:12px system-ui;color:#fff;backdrop-filter:blur(6px)}#mapBar b{letter-spacing:3px}#mapBar small{flex-basis:100%;text-align:center;opacity:.7}
#mapBar button,#pmapBar button{background:#ffffff1c;border:2px solid var(--c,#fff5);color:#fff;border-radius:999px;padding:5px 11px;font:700 12px system-ui;cursor:pointer}#mapBar button.on,#pmapBar button.on{background:var(--c,#fff);color:#000}#mapBar button.x{border-color:#fff8}#pmapBar{display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap}#pmapBar button{margin:0}
#snapUI{position:fixed;inset:0;z-index:26;display:none;pointer-events:none;color:#fff;font-family:system-ui}#snapUI .vf{position:absolute;inset:7% 5%;border:2px solid #ffffff55;border-radius:10px}#snapUI .vf:before,#snapUI .vf:after{content:'';position:absolute;left:33%;right:33%;top:0;bottom:0;border-left:1px solid #fff3;border-right:1px solid #fff3}#snapUI .vf:after{left:0;right:0;top:33%;bottom:33%;border:0;border-top:1px solid #fff3;border-bottom:1px solid #fff3}
#snapUI .ctl{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:center;gap:28px;pointer-events:auto}#snapUI .shut{width:70px;height:70px;border-radius:50%;background:#fff;border:5px solid #ff4fa8;cursor:pointer}#snapUI .sm{background:#0008;border:1px solid #fff6;color:#fff;border-radius:999px;padding:10px 16px;font:700 13px system-ui;cursor:pointer}#snapUI .tag{position:absolute;top:calc(7% + 8px);left:calc(5% + 10px);font-size:11px;letter-spacing:2px;text-shadow:0 1px 3px #000}
@media(max-width:700px),(max-height:520px){#phone{width:min(290px,92vw)!important;height:min(560px,84dvh)!important}}`;
document.head.appendChild(css);
const phScr=$('phScr');phScr.innerHTML='<div id="phTop"></div><div id="phBody"></div><div id="phBar"><button data-act="back" title="Back">◀</button><button data-act="home" title="Home">⬤</button><button data-act="close" title="Put phone away">✕</button></div>';
const body=()=>$('phBody');
const row=(ic,t,s,act,x='')=>`<div class="phi row" data-act="${act}"><i>${ic}</i><span><b>${t}</b><small>${s||''}</small></span>${x}</div>`;
const btn=(t,act,c='')=>`<button class="pb ${c}" data-act="${act}">${t}</button>`;
const hdr=id=>`<h3>${ICON[id]}${APPS.find(a=>a[0]===id)[1]}</h3>`;
function render(){
  if(!phoneOpen)return;const b=body(),a=PH.app;let h;
  $('phTop').innerHTML=`<span>${hhmm()}</span><b>iMitzPhone</b><span>📶 🔋</span>`;$('phScr').style.background=WALLS2[PH.wall];
  if(!a){b.className='ph2 home';h=`<div class="clockw"><b>${hhmm()}</b><small>iMitzPhone · Rehovot</small></div><div class="hgrid">${APPS.map(([id,n,d])=>`<div class="hico" data-act="open:${id}" title="${d}">${ICON[id]}<span>${n}</span>${PH.unread[id]?`<div class="badge">${PH.unread[id]}</div>`:''}</div>`).join('')}</div>`}
  else{b.className='ph2';h=hdr(a)+AP[a].render()}
  const keep=b.scrollTop;b.innerHTML=h;b.scrollTop=keep;if(a&&AP[a].after)AP[a].after();hi();
}
const items=()=>[...body().querySelectorAll('[data-act]')];
function hi(){const it=items();PH.idx=clamp(PH.idx,0,Math.max(0,it.length-1));it.forEach((e,i)=>e.classList.toggle('on',i===PH.idx&&PH.kb))}
function openApp(id,view,arg){PH.app=id;PH.view=view||null;PH.arg=arg||null;PH.idx=0;PH.kb=false;if(AP[id].open)AP[id].open();render();body().scrollTop=0;tone(1400,.03,'sine',.05)}
function openPhone2(){if(introOn||CUT_ACTIVE())return;phoneOpen=true;PH.app=null;PH.idx=0;$('phone').classList.add('on');$('phone').classList.remove('hide');document.exitPointerLock&&document.exitPointerLock();render();tone(900,.05,'sine',.06)}
const CUT_ACTIVE=()=>window.ITW&&ITW.CUT&&ITW.CUT.active;
function closePhone2(){phoneOpen=false;selfie=false;SNAP.live=false;snapShow(false);$('phone').classList.remove('on','hide');if(started&&!paused)document.body.classList.remove('cine');if(imode==='kb'&&started&&!paused&&!uiOpen)try{R.domElement.requestPointerLock()}catch(e){}}
window.openPhone=openPhone2;window.closePhone=closePhone2;window.phRender=render;
function back(){if(SNAP.live){snapExit();return}if(PH.app){if(PH.view&&AP[PH.app].back){AP[PH.app].back();render();return}PH.app=null;PH.idx=0;render()}else closePhone2()}
window.phBack=back;window.phSel=()=>{const e=items()[PH.idx];if(e)act(e.dataset.act,e)};
window.phNav=(dx,dy)=>{const it=items(),c=PH.app?1:4;PH.kb=true;PH.idx=(PH.idx+dx+dy*c+it.length)%Math.max(1,it.length);hi();const e=it[PH.idx];if(e&&e.scrollIntoView)e.scrollIntoView({block:'nearest'});tone(1100,.02,'sine',.04)};
window.phKey=e=>{if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return false;const m={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.code];
  if(m){e.preventDefault();phNav(...m);return true}if(e.code==='Enter'){e.preventDefault();phSel();return true}if(e.code==='Backspace'){back();return true}return false};
$('phone').addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;e.stopImmediatePropagation();e.preventDefault();act(t.dataset.act,t)},true);
function act(a,el){
  const[k,...r]=a.split(':'),v=r.join(':');
  if(k==='open')openApp(v);else if(k==='home'){PH.app=null;PH.idx=0;render()}else if(k==='back')back();else if(k==='close')closePhone2();
  else if(AP[PH.app]&&AP[PH.app].act)AP[PH.app].act(k,v,el);
}
/* ============================ KAV: calls · contacts · messages ============================ */
const nearCity=()=>{const p=ppos();let b='Rehovot',d=1e9;for(const c of cityInfo){const q=Math.hypot(c.x-p.x,c.z-p.z);if(q<d){d=q;b=c.n}}return b};
const CONTACT={
 lester:{n:'Lester',ic:'🕵',r:'Fixer · bank jobs',v:{g:'m',pitch:1.2,rate:1.12},call:()=>[['t','Lester, what is the word?'],['c',M[mi]?'Your current job: '+M[mi].t.split('—')[0].trim()+'. '+(BANK.cd>0?'Bank is on lockdown for '+Math.ceil(BANK.cd)+' seconds.':'Bank Leumi is ready when you are.'):'You finished everything. Go enjoy Miami.']]},
 moshe:{n:'Moshe',ic:'🥙',r:'Falafel · rumors',v:{g:'m',pitch:.85,rate:1.05},at:'moshe',call:()=>[['t','Moshe! Hungry.'],['c','Shalom, achi! Come to Herzl Street, best falafel in Rehovot! I will mark my stand for you.']]},
 saul:{n:'Saul',ic:'⚖',r:'Lawyer · clears stars',v:{g:'m',pitch:.95,rate:1.15},call:()=>[['t','Saul, I need help with the cops.'],['c',wanted?'Give me a second. Five hundred a star. Done, they are off your back.':'You are clean, kid. Do not call me for fun.']],fx:()=>{if(wanted)callLawyer()}},
 mech:{n:'Mechanic',ic:'🔧',r:'Repair / deliver a car · $200',v:{g:'m',pitch:.9,rate:1.05},call:()=>[['t','I need a ride. Or a fixed one.'],['c',inCar?'Fixed it remotely. Do not ask how.':'Two hundred shekels. A fresh car, right in front of you.']],fx:()=>callMech()},
 taxi:{n:'Avi (Taxi)',ic:'🚕',r:'Quick cab to your location',v:{g:'m',pitch:1.25,rate:1.3},at:'avi',call:()=>[['t','Avi, I need a cab.'],['c','Yalla, achi! Stay where you are, I am coming!']],fx:()=>callTaxi()},
 mom:{n:'Mom',ic:'👩',r:'Call home',v:{g:'f',pitch:1.2,rate:1},call:()=>[['t','Hi Mom.'],['c',pick(['Did you eat? Come for Shabbat dinner!','Why do you never call?','Stay away from those gangs, motek.'])]]},
 david:{n:'David',ic:'🧔',r:'Jerusalem shopkeeper',v:{g:'m',pitch:.8,rate:.92},at:'david',need:()=>mi>=3,call:()=>[['t','David, how is business?'],['c','Everything is a good price, brother. Come eat!']]},
 amir:{n:'Amir',ic:'☕',r:'Jerusalem cafe owner',v:{g:'m',pitch:.72,rate:.96},at:'amir',need:()=>mi>=4,call:()=>[['t','Amir, coffee?'],['c','On the house. But do not wreck my neighborhood.']]}
};
const THREAD={};
const nameToId=n=>Object.keys(CONTACT).find(k=>CONTACT[k].n.toLowerCase().startsWith(String(n).toLowerCase().split(' ')[0]))||('x:'+n);
function pushMsg(id,m){(THREAD[id]=THREAD[id]||[]).push({...m,time:hhmm()});if(THREAD[id].length>40)THREAD[id].shift()}
PHMSG.slice().reverse().forEach(m=>pushMsg(nameToId(m.f),{from:m.f,t:m.t}));
window.phMsg=function(f,t,loc){const id=nameToId(f);pushMsg(id,{from:f,t,loc});PH.unread.kav=(PH.unread.kav||0)+1;toast('📱 '+f+': '+t.slice(0,40));tone(1320,.08,'sine',.08);tone(1760,.12,'sine',.08,0,.1);if(phoneOpen)render()};
const CALL={on:false};
async function startCall(id){
  const c=CONTACT[id];if(!c||CALL.on)return;CALL.on=true;PH.calling=true;PH.view='call';PH.arg=id;PH.speaking='';render();
  const lines=c.call();let ok=true;CALL.cancel=()=>{ok=false;ITW.stopVoice()};
  await new Promise(r=>setTimeout(r,700));
  for(const[w,t]of lines){if(!ok)break;PH.speaking=w;if(PH.view==='call')render();await ITW.say(t,{actor:w==='t'?P:null,prof:w==='t'?ITW.profFor(P):{...c.v,n:c.n},key:w==='t'?'Tom':c.n});await new Promise(r=>setTimeout(r,250))}
  PH.speaking='';CALL.on=false;PH.calling=false;if(PH.view==='call'){PH.view=null;PH.arg=null}if(ok&&c.fx)c.fx();if(phoneOpen)render();
}
function locate(id){const c=CONTACT[id],n=c.at&&NP[c.at];if(!n){toast(c.n+' has no location to share');return}const x=n.g.position.x,z=n.g.position.z;if(!PINS.some(p=>p.label===c.n))addPin('person',x,z,c.n);setGPS(x,z,c.n)}
const REPL={lester:['Do not text me, text the bank. Kidding. Be careful.','Got it. Keep your head down.'],moshe:['Falafel is ready! Come, come!','Bring oranges next time, achi.'],saul:['Billing you for this text.','Call me if you get arrested.'],mom:['Eat something, motek!','Call me tonight.']};
const AP={};
AP.kav={view:'c',
 render(){const v=PH.view;
  if(v==='call'){const c=CONTACT[PH.arg];return`<div class="call"><div class="av">${c.ic}</div><h2>${c.n}</h2><div>${PH.speaking?'Connected':'Calling…'}</div><div class="wave ${PH.speaking?'on':''}">${'<i></i>'.repeat(9)}</div><small>${PH.speaking==='t'?'You are talking':PH.speaking==='c'?c.n+' is talking':''}</small><div style="margin-top:26px">${btn('☎ Hang up','hang','red')}</div></div>`}
  if(v==='thread'){const id=PH.arg,c=CONTACT[id],T=THREAD[id]||[];return`<div class="tabs">${btn('◀ Messages','tab:m')}</div><h4>${c?c.n:id.replace('x:','')}</h4>${T.map(m=>`<div class="bub ${m.me?'me':'th'}">${esc(m.t)}${m.loc?`<br>${btn('📍 View on Tzomet','loc:'+id+':'+m.loc.x+':'+m.loc.z,'blu')}`:''}</div>`).join('')||'<small>No messages yet.</small>'}<div style="margin-top:8px">${btn('👍 On my way','q:'+id+':ok')}${btn('❓ Who is this?','q:'+id+':who')}${btn('📍 Share my location','q:'+id+':loc')}</div>`}
  const tab=PH.tab||'c',tabs=`<div class="tabs">${btn('Contacts','tab:c',tab==='c'?'act':'')}${btn('Messages'+(PH.unread.kav?' ('+PH.unread.kav+')':''),'tab:m',tab==='m'?'act':'')}</div>`;
  if(tab==='m'){const ids=Object.keys(THREAD).filter(k=>THREAD[k].length);return tabs+(ids.map(k=>{const c=CONTACT[k],l=THREAD[k][THREAD[k].length-1];return row(c?c.ic:'👤',c?c.n:k.replace('x:',''),esc(l.t).slice(0,48),'thread:'+k)}).join('')||'<small>No messages.</small>')}
  return tabs+Object.keys(CONTACT).filter(k=>!CONTACT[k].need||CONTACT[k].need()).map(k=>{const c=CONTACT[k];return row(c.ic,c.n,c.r,'call:'+k,`<span>${btn('📞','call:'+k,'grn')}${btn('💬','thread:'+k)}${c.at?btn('📍','loc2:'+k,'blu'):''}</span>`)}).join('')},
 act(k,v){if(k==='call')startCall(v);else if(k==='thread'){PH.view='thread';PH.arg=v;PH.unread.kav=0;render()}else if(k==='tab'){PH.view=null;PH.tab=v;PH.unread.kav=0;render()}else if(k==='hang'){CALL.cancel&&CALL.cancel();CALL.on=false;PH.calling=false;PH.view=null;render()}
  else if(k==='loc2')locate(v);else if(k==='loc'){const[id,x,z]=v.split(':');addPin('person',+x,+z,(CONTACT[id]?CONTACT[id].n:'Friend'));setGPS(+x,+z,CONTACT[id]?CONTACT[id].n:'Friend');openApp('map')}
  else if(k==='q'){const[id,w]=v.split(':'),c=CONTACT[id];pushMsg(id,{me:1,t:w==='ok'?'On my way':w==='who'?'Who is this?':'📍 Sharing my location'});render();
    setTimeout(()=>{const n=c&&c.at&&NP[c.at];if(w==='loc'&&n)phMsg(c.n,'Here is where I am.',{x:n.g.position.x,z:n.g.position.z});else phMsg(c?c.n:id,pick(REPL[id]||['Okay.','Later.']))},1400)}},
 back(){if(PH.view==='thread')PH.view=null;else if(PH.view==='call'){CALL.cancel&&CALL.cancel();CALL.on=false;PH.calling=false;PH.view=null}}};
/* ============================ TZOMET: map, pins, GPS ============================ */
const TZ={R:320,cx:0,cz:0,follow:true};
function tzView(cv){const p=ppos();if(TZ.follow){TZ.cx=p.x;TZ.cz=p.z}const W=cv.width,H=cv.height,s=W/(2*TZ.R);return{W,H,s,Q:(x,z)=>[(x-TZ.cx)*s+W/2,(z-TZ.cz)*s+H/2],inv:(u,v)=>[TZ.cx+(u-W/2)/s,TZ.cz+(v-H/2)/s]}}
function tzDraw(){const cv=$('tzc');if(!cv)return;const g=cv.getContext('2d'),{W,H,s,Q}=tzView(cv);g.fillStyle='#2b7fc2';g.fillRect(0,0,W,H);
  g.drawImage(WM,(TZ.cx-TZ.R-WX0)*MS,(TZ.cz-TZ.R*H/W-WZ0)*MS,2*TZ.R*MS,2*TZ.R*H/W*MS,0,0,W,H);
  if(TZ.R<=700){g.fillStyle='rgba(60,66,78,.88)';for(const c of colliders){if(c.w>14)continue;const[u,v]=Q(c.x-c.w,c.z-c.d);if(u>W+5||v>H+5||u<-60||v<-60)continue;g.fillRect(u,v,c.w*2*s,c.d*2*s)}}
  g.font='bold 10px system-ui';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#000';g.fillStyle='#fff';for(const c of cityInfo){const[u,v]=Q(c.x,c.z);if(u>0&&v>0&&u<W&&v<H){g.strokeText(c.n,u,v);g.fillText(c.n,u,v)}}
  for(const sp of SHOPS2){const[u,v]=Q(sp.p.x,sp.p.z);if(u>0&&v>0&&u<W&&v<H){g.font='12px system-ui';g.fillText(sp.ic,u,v+4)}}
  drawOverlays(g,Q,W,H,true);const p=ppos(),[u,v]=Q(p.x,p.z);g.save();g.translate(u,v);g.rotate(Math.PI-(inCar?inCar.rotation.y:pyaw));g.fillStyle='#f33';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-8);g.lineTo(6,7);g.lineTo(0,4);g.lineTo(-6,7);g.closePath();g.fill();g.stroke();g.restore()}
AP.map={
 render(){const chips=`<div class="chips">${btn('🟣 GPS','mode:gps',PINMODE==='gps'?'pur':'')}${btn('🟡 Mission','mode:mission',PINMODE==='mission'?'yel':'')}${btn('🔵 Person','mode:person',PINMODE==='person'?'blu':'')}</div>`;
  const r=WP&&GPS.route?`<div class="row" style="cursor:default"><i>🟣</i><span><b>${esc(GPS.label)}</b><small>${fmtD(GPS.rem)} on route · ~${Math.ceil(GPS.rem/(inCar?17:5))}s</small></span>${btn('✖','clear','red')}</div>`:'<small>Tap the map to drop a pin anywhere. Tap an existing pin to navigate.</small>';
  const m=M[mi];return chips+'<canvas id="tzc" width="270" height="250"></canvas><div class="chips">'+btn('＋','zin')+btn('－','zout')+btn('◎ Me','me')+'</div>'+r+
   '<h4>QUICK GPS</h4>'+(m?row('🟡','Current mission',esc(m.t.split('—')[0].trim()),'gpsm'):'')+row('🏦','Bank Leumi','Rehovot','gpsb')+
   (PINS.length?'<h4>SAVED PINS</h4>'+PINS.map(p=>row(p.type==='mission'?'🟡':'🔵',esc(p.label),fmtD(Math.hypot(p.x-ppos().x,p.z-ppos().z)),'gpsp:'+p.id,btn('🗑','delp:'+p.id,'red'))).join(''):'')+
   '<h4>PEOPLE</h4>'+KEYPPL.filter(id=>NP[id]).map(id=>row('🔵',NP[id].name,fmtD(dist(NP[id].g.position,ppos())),'gpsn:'+id)).join('')+'<h4>CITIES</h4>'+cityInfo.filter(c=>c.n!=='Rehovot').map(c=>row('📍',c.n,fmtD(Math.hypot(c.x-ppos().x,c.z-ppos().z)),'gpsc:'+c.n)).join('')},
 after(){const cv=$('tzc');tzDraw();cv.addEventListener('pointerdown',e=>{e.preventDefault();const{inv,s}=tzView(cv),[x,z]=worldFromEvent(cv,e,inv);mapClick(x,z,14/s);render()})},
 act(k,v){if(k==='mode'){PINMODE=v;barRefresh();render()}else if(k==='clear'){clearGPS();render()}else if(k==='zin'){TZ.R=Math.max(80,TZ.R/1.6);tzDraw()}else if(k==='zout'){TZ.R=Math.min(2200,TZ.R*1.6);tzDraw()}else if(k==='me'){TZ.follow=true;tzDraw()}
  else if(k==='gpsm'){const q=mpos(M[mi]);setGPS(q.x,q.z,'Mission '+(mi+1));render()}else if(k==='gpsb'){setGPS(BANK.p.x,BANK.p.z,'Bank Leumi');render()}
  else if(k==='gpsp'){const p=PINS.find(p=>p.id==+v);if(p){setGPS(p.x,p.z,p.label);render()}}else if(k==='delp'){const i=PINS.findIndex(p=>p.id==+v);if(i>=0)PINS.splice(i,1);render()}
  else if(k==='gpsn'){const n=NP[v];setGPS(n.g.position.x,n.g.position.z,n.name);render()}else if(k==='gpsc'){const c=cityInfo.find(c=>c.n===v);setGPS(c.x,c.z,c.n);render()}}};

/* ============================ SHUK: shops + listings ============================ */
const LIST=[
 {id:'w1',ic:'🔪',n:'Knife',p:60,own:()=>WEAP[1]&&WEAP[1].owned,buy(){WEAP[1].owned=true}},
 {id:'w2',ic:'🏏',n:'Baseball Bat',p:80,own:()=>WEAP[2]&&WEAP[2].owned,buy(){WEAP[2].owned=true}},
 {id:'w4',ic:'🔫',n:'Micro SMG + ammo',p:450,own:()=>WEAP[4]&&WEAP[4].owned,buy(){WEAP[4].owned=true;WEAP[4].res=(WEAP[4].res||0)+60}},
 {id:'w5',ic:'🔫',n:'Pump Shotgun + shells',p:600,own:()=>WEAP[5]&&WEAP[5].owned,buy(){WEAP[5].owned=true;WEAP[5].res=(WEAP[5].res||0)+24}},
 {id:'w6',ic:'🔫',n:'Assault Rifle + ammo',p:900,own:()=>WEAP[6]&&WEAP[6].owned,buy(){WEAP[6].owned=true;WEAP[6].res=(WEAP[6].res||0)+90}},
 {id:'med',ic:'🩹',n:'First-aid kit (full health)',p:40,buy(){hp=100}},
 {id:'car',ic:'🚗',n:'Fresh ride delivered',p:0,note:'$200 via Mechanic',buy(){callMech()}}];
AP.shuk={render(){const tab=PH.tab2||'l',p=ppos();return`<div class="tabs">${btn('Listings','tab:l',tab==='l'?'act':'')}${btn('Shops','tab:s',tab==='s'?'act':'')}</div>`+
  (tab==='l'?LIST.map(i=>{const o=i.own&&i.own();return row(i.ic,i.n,o?'Owned ✓':(i.note||'$'+i.p),o?'x':'buy:'+i.id)}).join(''):
  SHOPS2.map(s=>row(s.ic,s.n.replace(/^\S+\s/,''),fmtD(dist(s.p,p)),'gps:'+s.id,btn('🟣 GPS','gps:'+s.id,'pur'))).join('')+row('🏦','Bank Leumi',fmtD(dist(BANK.p,p)),'gps:bank',btn('🟣 GPS','gps:bank','pur')))},
 act(k,v){if(k==='tab'){PH.tab2=v;render()}else if(k==='buy'){const i=LIST.find(x=>x.id===v);if(!i)return;TX.ctx='Shuk · '+i.n;if(i.p&&!pay(i.p))return;i.buy();toast('🛍 '+i.n);render()}
  else if(k==='gps'){const s=v==='bank'?{p:BANK.p,n:'Bank Leumi'}:SHOPS2.find(x=>x.id===v);setGPS(s.p.x,s.p.z,s.n.replace(/^\S+\s/,''));openApp('map')}}};
/* ============================ LEVPAY ============================ */
AP.pay={render(){const inc=TX.log.filter(t=>t.d>0).reduce((a,t)=>a+t.d,0),out=-TX.log.filter(t=>t.d<0).reduce((a,t)=>a+t.d,0);
  return`<div style="text-align:center;margin:6px 0 10px"><small>BALANCE</small><div class="amt">$${money.toLocaleString()}</div><small><span class="pos">▲ $${inc}</span> &nbsp; <span class="neg">▼ $${out}</span></small></div><h4>TRANSACTIONS</h4>`+
  TX.log.map(t=>row(t.d>0?'⬆':'⬇',esc(t.l),t.t,'x',`<b class="${t.d>0?'pos':'neg'}">${t.d>0?'+':''}${t.d}</b>`)).join('')}};
/* ============================ YALLA RIDE: taxi that actually drives you ============================ */
const RIDE={state:'',car:null,dest:null,fare:0,t:0,stuck:0,pi:0};
const fareFor=d=>Math.round(15+Math.hypot(d.x-ppos().x,d.z-ppos().z)*.025);
function rideDests(){const o=[];if(WP)o.push({x:WP.x,z:WP.z,label:GPS.label||'GPS pin',ic:'🟣'});const m=M[mi];if(m){const q=mpos(m);o.push({x:q.x,z:q.z,label:'Mission '+(mi+1),ic:'🟡'})}
  for(const p of PINS)o.push({x:p.x,z:p.z,label:p.label,ic:p.type==='mission'?'🟡':'🔵'});for(const c of cityInfo)o.push({x:c.x,z:c.z,label:c.n,ic:'📍'});return o}
AP.ride={render(){
  if(RIDE.state==='wait')return`<div class="call"><div class="av">🚕</div><h2>Driver is waiting</h2><div>Your cab is marked on the purple GPS route. Hop in with F.</div><div style="margin-top:14px">To: <b>${esc(RIDE.dest.label)}</b> · fare $${RIDE.fare}</div><div style="margin-top:18px">${btn('Cancel ride','cancel','red')}</div></div>`;
  if(RIDE.state==='drive')return`<div class="call"><div class="av">🚕</div><h2>On the way</h2><div>${esc(RIDE.dest.label)} · ${fmtD(GPS.rem)} left</div><div class="pbar"><i style="width:${clamp(100-GPS.rem/Math.max(1,RIDE.total)*100,0,100)}%"></i></div><small>Press W/A/S/D or Space to take over (no fare).</small></div>`;
  return`<small>Where to? Fare = $15 + $2.50 per 100 m.</small>`+rideDests().map((d,i)=>row(d.ic,esc(d.label),fmtD(Math.hypot(d.x-ppos().x,d.z-ppos().z))+' · $'+fareFor(d),'req:'+i)).join('')},
 act(k,v){if(k==='req'){const d=rideDests()[+v];if(!d)return;const f=fareFor(d);if(money<f){toast('Not enough money for this ride');return}RIDE.dest=d;RIDE.fare=f;RIDE.total=Math.hypot(d.x-ppos().x,d.z-ppos().z);callTaxi();RIDE.car=cars[cars.length-1];RIDE.state='wait';GPS.label='Your Yalla cab';render()}
  else if(k==='cancel'){RIDE.state='';render()}}};
const dkeys=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
window.addEventListener('keydown',e=>{if(RIDE.state==='drive'&&dkeys.has(e.code)){RIDE.state='manual';TCH.mx=TCH.mz=0;toast('🚕 You took the wheel')}},true);
function rideTick(dt){
  if(RIDE.state==='wait'&&inCar&&inCar===RIDE.car){RIDE.state='drive';RIDE.stuck=0;setGPS(RIDE.dest.x,RIDE.dest.z,RIDE.dest.label);toast('🚕 Yalla Ride started')}
  if(RIDE.state!=='drive'){if(RIDE.state==='manual'&&!inCar)RIDE.state='';return}
  const c=inCar;if(c!==RIDE.car||!c){RIDE.state='';TCH.mx=TCH.mz=0;return}
  const r=GPS.route;if(!r)return;const pts=r.pts,x=c.position.x,z=c.position.z,vf=c.v.x*Math.sin(c.rotation.y)+c.v.z*Math.cos(c.rotation.y);
  let pi=GPS.pi;const L=9+Math.abs(vf)*.5;let acc=0,i=pi;while(i<pts.length-1&&acc<L){acc+=Math.hypot(pts[i+1].x-pts[i].x,pts[i+1].z-pts[i].z);i++}
  const tg=pts[i],err=angd(c.rotation.y,Math.atan2(tg.x-x,tg.z-z)),fi=Math.min(pts.length-1,i+4),ang2=Math.abs(angd(c.rotation.y,Math.atan2(pts[fi].x-x,pts[fi].z-z))),dEnd=Math.hypot(RIDE.dest.x-x,RIDE.dest.z-z);
  let vt=clamp(22-ang2*14,6,22);if(dEnd<45)vt=Math.min(vt,dEnd*.4+2);if(cars.some(o=>o!==c&&ahead(c,o.position)))vt=0;
  if(Math.abs(err)>1.2)vt=Math.min(vt,5);
  let th=clamp((vt-vf)*.5,-1,1);RIDE.rev=(RIDE.rev||0)-dt;
  if(Math.abs(vf)<1&&vt>3&&RIDE.rev<=0){RIDE.stuck+=dt;if(RIDE.stuck>2.2){RIDE.rev=1.1;RIDE.stuck=0;RIDE.nstuck=(RIDE.nstuck||0)+1;if(RIDE.nstuck>=3){RIDE.nstuck=0;const q=pts[Math.min(pts.length-1,GPS.pi+5)];c.position.set(q.x,c.position.y,q.z);c.v.set(0,0,0)}}}else if(Math.abs(vf)>2)RIDE.stuck=0;
  let st=clamp(err*1.8,-1,1);if(RIDE.rev>0){th=-.8;st=-st}
  TCH.mx=-st;TCH.mz=-th;RIDE.dbg={err:+err.toFixed(2),st:+st.toFixed(2),th:+th.toFixed(2),vf:+vf.toFixed(1),vt:+vt.toFixed(1),hd:+c.rotation.y.toFixed(2),stuck:+RIDE.stuck.toFixed(1),rev:+RIDE.rev.toFixed(1)};
  if(dEnd<10||(dEnd<18&&Math.abs(vf)<2.5)||(dEnd<32&&(RIDE.stuck>1.2||(GPS.pi>=pts.length-2&&Math.abs(vf)<2.5)))){TCH.mx=TCH.mz=0;TX.ctx='Yalla Ride';if(pay(RIDE.fare))toast('🚕 Arrived · fare $'+RIDE.fare);RIDE.state='';clearGPS();setTimeout(()=>{if(inCar===c&&!introOn)toggleCar()},900)}
}
/* ============================ CARMEL FM ============================ */
const mf=n=>440*Math.pow(2,(n-69)/12);
const STN=[{n:'Carmel Hits',f:'98.3',bpm:108,root:57,sc:[0,2,3,5,7,8,10],ch:[[0,3,7],[8,0,3],[5,8,0],[7,10,2]],lead:[0,2,4,2,0,3,2,4],dr:'pop',w:'sawtooth',song:['Rehovot Nights','Orange Dreams','Falafel Heart']},
 {n:'Yalla Beats',f:'101.7',bpm:78,root:48,sc:[0,3,5,7,10],ch:[[0,3,7],[0,3,7],[5,8,0],[7,10,2]],lead:[4,-1,2,-1,3,-1,0,-1],dr:'trap',w:'square',song:['Gedera Trap','808 Shuk','Holon Drift']},
 {n:'Mizrahi Nights',f:'90.5',bpm:96,root:52,sc:[0,1,4,5,7,8,11],ch:[[0,4,7],[1,5,8],[0,4,7],[11,2,5]],lead:[0,1,4,1,0,4,5,4],dr:'dar',w:'triangle',song:['Layla Layla','Souk at Midnight','Jaffa Lights']},
 {n:'Lo-fi Levant',f:'87.9',bpm:68,root:50,sc:[0,2,4,7,9],ch:[[0,4,7],[5,9,0],[7,11,2],[0,4,7]],lead:[2,-1,-1,3,-1,1,-1,-1],dr:'lofi',w:'sine',song:['Hummus Rain','Study Break','Slow Bus to Ramla']},
 {n:'Boker Talk',f:'104.1',talk:1,song:['Live: city news']}];
const RAD={on:false,i:0,step:0,next:0,iv:null,talkT:0};
function radioStart(i){radioStop();RAD.i=i;RAD.on=true;RAD.step=0;RAD.song=pick(STN[i].song);if(STN[i].talk)RAD.talkT=1;else if(AU.ctx){RAD.next=AU.ctx.currentTime+.1;RAD.iv=setInterval(seq,60)}toast('📻 '+STN[i].n+' · '+STN[i].f);if(PH.app==='fm')render()}
function radioStop(){RAD.on=false;clearInterval(RAD.iv);RAD.iv=null;if(PH.app==='fm')render()}
function seq(){const c=AU.ctx;if(!c||paused||!RAD.on)return;const S_=STN[RAD.i],sp=60/S_.bpm/4,vol=(inCar?1:.45)*SET.vol;
  while(RAD.next<c.currentTime+.25){const s=RAD.step%16,bar=(RAD.step>>4)%4,dl=Math.max(0,RAD.next-c.currentTime),ch=S_.ch[bar],note=d=>S_.root+S_.sc[((d%S_.sc.length)+S_.sc.length)%S_.sc.length]+12*Math.floor(d/S_.sc.length);
    const K={pop:[0,4,8,12],trap:[0,7,10],dar:[0,6,10],lofi:[0,10]}[S_.dr],Sn={pop:[4,12],trap:[8],dar:[3,8,12],lofi:[8]}[S_.dr];
    if(K.includes(s))tone(S_.dr==='dar'?90:60,.14,'sine',.34*vol,30,dl);if(Sn.includes(s))noise(.09,.16*vol,S_.dr==='dar'?3000:1800,'bandpass',dl);if(S_.dr!=='lofi'?s%2:s%4===2)noise(.03,.05*vol,7500,'highpass',dl);
    if(s%4===0)tone(mf(S_.root+ch[0]-12),sp*3.4,S_.dr==='trap'?'sine':'triangle',.16*vol,0,dl);
    if(s===0)ch.forEach(n=>tone(mf(S_.root+n),sp*15,'triangle',.05*vol,0,dl));
    const L=S_.lead[(s>>1)%8];if(s%2===0&&L>=0&&(bar%2===0||s>7))tone(mf(note(L)+12),sp*1.8,S_.w,.06*vol,0,dl);
    RAD.next+=sp;RAD.step++}}
function radioTick(dt){if(RAD.on&&STN[RAD.i].talk){RAD.talkT-=dt;if(RAD.talkT<=0&&!VO_busy()){RAD.talkT=24;const n=newsItems();const it=pick(n);ITW.say('Boker Talk. '+it[0]+'. '+it[1],{prof:{g:'f',pitch:1.05,rate:1.05,n:'anchor'},interrupt:false})}}}
const VO_busy=()=>ITW.VO.busy;
window.addEventListener('keydown',e=>{if(e.code==='KeyV'&&inCar&&started&&!introOn&&!e.repeat&&!chat&&!typing){const i=RAD.on?RAD.i+1:0;if(i>=STN.length)radioStop(),toast('📻 Radio off');else radioStart(i)}},true);
AP.fm={render(){return`<div style="text-align:center;margin:4px 0 8px"><div style="font-size:11px;opacity:.7">${RAD.on?'NOW PLAYING':'RADIO OFF'}</div><b style="font-size:16px">${RAD.on?STN[RAD.i].n:'—'}</b><div style="opacity:.8">${RAD.on?'♪ '+esc(RAD.song)+' · FM '+STN[RAD.i].f:''}</div><div class="wave ${RAD.on?'on':''}">${'<i style="background:#a05bff"></i>'.repeat(11)}</div>${RAD.on?btn('⏹ Turn off','off','red'):''}</div>`+STN.map((s,i)=>row(s.talk?'🎙':'📻',s.n,'FM '+s.f+(s.talk?' · live news':''),'st:'+i,RAD.on&&RAD.i===i?'<b style="color:#c89bff">▶</b>':'')).join('')+'<small>Tip: press V in a car to change station.</small>'},
 act(k,v){if(k==='st')radioStart(+v);else if(k==='off')radioStop()}};
/* ============================ BOKER NEWS ============================ */
function newsItems(){
  const o=[],p=ppos();
  if(wanted>0)o.push(['BREAKING','Police chase near '+nearCity()+'. Suspect in a red shirt wanted at '+wanted+' stars. Residents advised to keep honking.']);
  if(BANK.cd>0)o.push(['Bank Leumi','Rehovot branch locked down after yet another robbery. Security guard says he "saw nothing, again".']);
  if(stats.kills>0)o.push(['Street brawls','Hospitals report '+stats.kills+' people knocked flat by a man in a red shirt. Several got up after about three seconds.']);
  if(stats.stolen>0)o.push(['Auto theft','Taxi driver Avi demands answers after '+stats.stolen+' cars were "borrowed" this week.']);
  if(RAIN.amt>.35)o.push(['Weather','Heavy rain across Gush Dan. Drivers asked to slow down. They will not.']);
  if(M[mi]&&/KMS|SSQ|Herzl/.test(M[mi].t))o.push(['Gang watch','Tension between KMS, SSQ and the Herzl Families is rising. Police say they are "monitoring" from a safe distance.']);
  const pool=[['City hall','Mayor promises a new bridge for the fifth year in a row.'],['Food','Falafel prices spark outrage on Herzl Street. Moshe: "It is the chickpeas, achi."'],['Sports','Local team wins 1-0 thanks to an own goal. Fans call it "tactical".'],['Tech','Ness Ziona lab reports a missing prototype. "Probably the guy in the red shirt."'],['Culture','Carmel FM voted best radio station by Carmel FM.'],['Traffic','Highway 4 closed because a goat has a lawyer.'],['Night life','Tel Aviv rooftop parties get louder. Neighbors reach for earplugs.'],['Weather','Sunny with a 40% chance of Moshe shouting.']];
  const seed=Math.floor(hourNow()/3);for(let i=0;i<4;i++)o.push(pool[(seed*3+i*2)%pool.length]);return o}
AP.news={render(){return`<h4>${new Date().toDateString().toUpperCase()} · ${hhmm()}</h4>`+newsItems().map((n,i)=>row(n[0]==='BREAKING'?'🚨':'📰',esc(n[0]),esc(n[1]),'read:'+i)).join('')+'<small>Tap a story to hear it read aloud.</small>'},
 act(k,v){if(k==='read'){const n=newsItems()[+v];if(n)ITW.say(n[0]+'. '+n[1],{prof:{g:'f',pitch:1.05,rate:1.05,n:'anchor'}})}}};
/* ============================ NIGHTOWL ============================ */
const OWL=[{id:'race',ic:'🏁',n:'Underground Race',h:[23,3],at:()=>cityPos('Holon'),rw:250,d:'Holon back streets. Bring a fast car.'},
 {id:'rave',ic:'🪩',n:'Rooftop Rave',h:[22,5],at:()=>cityPos('Tel Aviv-Yafo'),rw:200,d:'Tel Aviv skyline, loud music, free champagne.'},
 {id:'poker',ic:'🃏',n:'Old City Poker',h:[21,4],at:()=>cityPos('Jerusalem'),rw:300,d:'Back room, cash game, no cops.'},
 {id:'falafel',ic:'🥙',n:'Midnight Falafel',h:[20,2],at:()=>NP.moshe?NP.moshe.g.position:new V(-30,0,9),rw:60,d:'Moshe stays open late. Heals you up.',heal:1},
 {id:'port',ic:'📦',n:'Container Party',h:[0,5],at:()=>cityPos('Ashdod'),rw:220,d:'Ashdod port, forklift DJ.'},
 {id:'wine',ic:'🍷',n:'Cellar Tasting',h:[20,1],at:()=>cityPos('Yavne'),rw:180,d:'Illegal wine, legal hangover.'}];
const cityPos=n=>{const c=cityInfo.find(c=>c.n===n)||cityInfo[0];return new V(c.x,0,c.z)};
const owlOpen=e=>{const h=hourNow(),[a,b]=e.h;return a<b?h>=a&&h<b:h>=a||h<b};
const owlDone={};
AP.owl={render(){return`<small>Open between 20:00 and 05:00. It is ${hhmm()} now. Arrive while an event is open for a hangout bonus.</small>`+OWL.map(e=>{const p=e.at(),o=owlOpen(e);return row(e.ic,e.n+(o?' · OPEN':''),`${e.h[0]}:00–${e.h[1]}:00 · ${fmtD(dist(p,ppos()))} · ${e.d}`,'go:'+e.id,btn('🟣','go:'+e.id,'pur'))}).join('')},
 act(k,v){if(k==='go'){const e=OWL.find(x=>x.id===v),p=e.at();setGPS(p.x,p.z,e.n);openApp('map')}}};
let owlT=0;function owlTick(dt){owlT-=dt;if(owlT>0||introOn)return;owlT=1.5;const day=Math.floor(T/600);for(const e of OWL){if(!owlOpen(e)||owlDone[e.id]===day)continue;if(dist(e.at(),ppos())<22){owlDone[e.id]=day;money+=e.rw;if(e.heal)hp=100;toast('🦉 NightOwl hangout: '+e.n+' +$'+e.rw);tone(880,.1,'triangle',.1)}}}
/* ============================ SNAPTEL ============================ */
const SNAP={live:false,selfie:true,photos:[],sel:-1};
try{SNAP.photos=JSON.parse(localStorage.getItem('itw_photos')||'[]')}catch(e){}
const snapEl=document.createElement('div');snapEl.id='snapUI';snapEl.innerHTML='<div class="vf"></div><div class="tag">📷 SNAPTEL</div><div class="ctl"><button class="sm" data-s="flip">🔄 Flip</button><button class="shut" data-s="shot" aria-label="Take photo"></button><button class="sm" data-s="exit">✕ Done</button></div>';document.body.appendChild(snapEl);
const flash=document.createElement('div');flash.style.cssText='position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:27;transition:opacity .25s';document.body.appendChild(flash);
const snapShow=v=>{snapEl.style.display=v?'block':'none'};
function snapEnter(){SNAP.live=true;selfie=SNAP.selfie;$('phone').classList.add('hide');document.body.classList.add('cine');snapShow(true)}
function snapExit(){SNAP.live=false;selfie=false;snapShow(false);$('phone').classList.remove('hide');if(started&&!paused)document.body.classList.remove('cine');render()}
function snapShot(){snapShow(false);R.render(S,cam);const src=R.domElement,w=640,h=Math.round(w*src.height/src.width),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(src,0,0,w,h);const d=c.toDataURL('image/jpeg',.8);snapShow(SNAP.live);
  SNAP.photos.unshift({d,t:hhmm(),c:nearCity()});SNAP.photos.length=Math.min(SNAP.photos.length,10);try{localStorage.setItem('itw_photos',JSON.stringify(SNAP.photos.slice(0,5)))}catch(e){}
  flash.style.opacity=.9;setTimeout(()=>flash.style.opacity=0,90);tone(1800,.04,'square',.1);noise(.05,.12,3000,'highpass');toast('📸 Saved to SnapTel gallery')}
snapEl.addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;const s=b.dataset.s;if(s==='shot')snapShot();else if(s==='flip'){SNAP.selfie=!SNAP.selfie;selfie=SNAP.selfie}else snapExit()});
window.addEventListener('keydown',e=>{if(!SNAP.live)return;if(e.code==='Enter'||e.code==='Space'){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)snapShot()}else if(e.code==='Escape'||e.code==='Backspace'){e.stopImmediatePropagation();e.preventDefault();snapExit()}},true);
AP.snap={render(){
  if(PH.view==='photo'){const p=SNAP.photos[SNAP.sel];if(!p)return'';return`<img src="${p.d}" style="width:100%;border-radius:10px"><small>${p.c} · ${p.t}</small><div>${btn('⬇ Save to device','dl','grn')}${btn('🗑 Delete','del','red')}</div>`}
  return`<div class="tabs">${btn('🤳 Selfie','cam:1','pur')}${btn('📷 Scene','cam:0','pur')}</div><h4>GALLERY (${SNAP.photos.length})</h4><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px">${SNAP.photos.map((p,i)=>`<img class="phi" data-act="view:${i}" src="${p.d}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px;cursor:pointer">`).join('')}</div>`+(SNAP.photos.length?'':'<small>No photos yet. Open the camera and tap the shutter.</small>')},
 act(k,v){if(k==='cam'){SNAP.selfie=v==='1';snapEnter()}else if(k==='view'){SNAP.sel=+v;PH.view='photo';render()}else if(k==='del'){SNAP.photos.splice(SNAP.sel,1);try{localStorage.setItem('itw_photos',JSON.stringify(SNAP.photos.slice(0,5)))}catch(e){}PH.view=null;render()}
  else if(k==='dl'){const a=document.createElement('a');a.href=SNAP.photos[SNAP.sel].d;a.download='snaptel-'+Date.now()+'.jpg';a.click()}},
 back(){PH.view=null}};
/* ============================ JOBBOARD ============================ */
const GIG={on:null};const claimed={};
const CHAL=[['Knock out 10 people','🥊',()=>stats.kills,10,300],['Steal 5 cars','🚗',()=>stats.stolen,5,250],['Reach 4★ wanted','⭐',()=>stats.maxW,4,500],['Drive 5 km','🛣',()=>stats.km,5,300],['Fire 100 rounds','🔫',()=>stats.shots,100,200],['Complete 10 missions','🎯',()=>mi,10,800]];
AP.jobs={render(){const tab=PH.tab3||'m';const tabs=`<div class="tabs">${btn('Missions','tab:m',tab==='m'?'act':'')}${btn('Gigs','tab:g',tab==='g'?'act':'')}${btn('Challenges','tab:c',tab==='c'?'act':'')}</div>`;
  if(tab==='m')return tabs+M.map((m,i)=>{const done=i<mi,cur=i===mi,t=(SCRIPTS_T(i)||m.t.split('—')[0]).trim();return row(done?'✅':cur?'🟡':'🔒',esc(t),done?'Completed':cur?'Current · '+esc(m.t.split('—').slice(1).join('—').trim().slice(0,60)):'Locked','x',cur?btn('🟡 GPS','gpsm','yel')+btn('🎬','cine:'+i):done?btn('🎬','cine:'+i):'')}).join('');
  if(tab==='g'){if(GIG.on){const g=GIG.on;return tabs+`<div class="row" style="cursor:default"><i>${g.ic}</i><span><b>${g.n}</b><small>${g.txt()}</small></span>${btn('Abandon','abn','red')}</div>`}
    return tabs+[['courier','📦','Courier run','Deliver a parcel to the yellow pin before time runs out'],['brawl','🥊','Brawl club','Knock out 3 people in 2 minutes · $300'],['joy','🏎','Joyride','Drive 1.5 km in 2.5 minutes · $350']].map(g=>row(g[1],g[2],g[3],'gig:'+g[0])).join('')}
  return tabs+CHAL.map((c,i)=>{const v=Math.min(c[3],Math.floor(c[2]())),ok=v>=c[3];return`<div class="row" style="flex-wrap:wrap"><i>${c[1]}</i><span><b>${c[0]}</b><small>${v}/${c[3]} · reward $${c[4]}</small><div class="pbar"><i style="width:${v/c[3]*100}%"></i></div></span>${ok&&!claimed[i]?btn('Claim','claim:'+i,'grn'):ok?'✓':''}</div>`}).join('')},
 act(k,v){if(k==='tab'){PH.tab3=v;render()}else if(k==='gpsm'){const q=mpos(M[mi]);setGPS(q.x,q.z,'Mission '+(mi+1));openApp('map')}else if(k==='cine'){closePhone2();ITW.playCutscene(+v)}
  else if(k==='claim'){claimed[v]=1;money+=CHAL[v][4];TX.hint='Challenge reward';toast('🏆 +$'+CHAL[v][4]);render()}else if(k==='abn'){gigEnd(false)}else if(k==='gig')gigStart(v)}};
const SCRIPTS_T=i=>ITW.SCRIPTS[i]&&ITW.SCRIPTS[i].ttl;
function gigStart(t){const p=ppos();let g;
  if(t==='courier'){let q,n=0;do{q=new V((Math.floor(rnd(-4,5)))*40,0,rnd(-150,150));n++}while(dist(q,p)<120&&n<30);const pin={id:++pinId,type:'mission',x:q.x,z:q.z,label:'Courier drop',gig:1};PINS.push(pin);setGPS(q.x,q.z,'Courier drop');
    g={n:'Courier run',ic:'📦',t:Math.round(dist(q,p)/4+45),rw:Math.round(150+dist(q,p)*.4),pin,check:()=>dist(ppos(),q)<8,txt:()=>`Reach the yellow pin · ${Math.ceil(g.t)}s · $${g.rw}`}}
  else if(t==='brawl'){const k0=stats.kills;g={n:'Brawl club',ic:'🥊',t:120,rw:300,check:()=>stats.kills-k0>=3,txt:()=>`${stats.kills-k0}/3 knockouts · ${Math.ceil(g.t)}s`}}
  else{const k0=stats.km;g={n:'Joyride',ic:'🏎',t:150,rw:350,check:()=>stats.km-k0>=1.5,txt:()=>`${(stats.km-k0).toFixed(2)}/1.5 km · ${Math.ceil(g.t)}s`}}
  GIG.on=g;toast('💼 Gig started: '+g.n);closePhone2()}
function gigEnd(ok){const g=GIG.on;if(!g)return;if(g.pin){const i=PINS.indexOf(g.pin);if(i>=0)PINS.splice(i,1)}GIG.on=null;if(ok){money+=g.rw;TX.hint='Gig: '+g.n;toast('💼 Gig complete +$'+g.rw);tone(880,.15,'triangle',.1)}else toast('Gig ended');if(g.pin)clearGPS();if(PH.app==='jobs')render()}
function gigTick(dt){const g=GIG.on;if(!g||introOn)return;g.t-=dt;if(g.check())gigEnd(true);else if(g.t<=0)gigEnd(false)}
/* ============================ PER-FRAME WIRING ============================ */
let rT=0;
window.sysTick2=function(dt){_sys(dt);txTick();gpsUpdate(dt);ribbonTick(dt);poseTick(dt);rideTick(dt);gigTick(dt);owlTick(dt);radioTick(dt);
  if(WP&&GPS.route&&!BANK.on&&!introOn){const w=$('wpd');if(w)w.innerHTML=`📍 <b style="color:${PUR}">GPS</b> ${esc(GPS.label)} · ${fmtD(GPS.rem)}`+(GIG.on?' · '+GIG.on.txt():'')}
  else if(GIG.on&&!BANK.on){const w=$('wpd');if(w)w.innerHTML='💼 '+GIG.on.txt()}
  if(phoneOpen){rT-=dt;if(rT<=0){rT=.5;if(PH.app==='map')tzDraw();else if(!PH.app||PH.app==='pay'||PH.app==='ride'&&PH.view!==null)render();else if(PH.app==='ride')render();$('phTop').firstChild&&($('phTop').firstChild.textContent=hhmm())}}};
render;
ITW.phone={PH,PINS,GPS,setGPS,addPin,clearGPS,openApp,RIDE,SNAP,RAD,TX};
})();
