/* ======================================================================
   ITW COMBAT REMAKE
   - every punch/kick LUNGES the attacker forward and LAUNCHES the victim
   - ragdoll is pure physics (no animation is layered on it)
   - ~2.2 s ragdoll + 0.95 s get-up animation = about 3 s before you stand again
   ====================================================================== */
(()=>{
'use strict';
const RAG_T=2.2,GU_T=.95,INV_T=1.1;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
Object.assign(MV.jab,  {t:.30,dmg:8, rng:3.0,kb:9, up:3.2,lunge:1.5,down:1});
Object.assign(MV.cross,{t:.36,dmg:12,rng:3.1,kb:12,up:4.0,lunge:2.0,down:1});
Object.assign(MV.hook, {t:.40,dmg:14,rng:3.1,kb:14,up:4.5,lunge:1.8,down:1});
Object.assign(MV.upper,{t:.46,dmg:20,rng:2.9,kb:8, up:9.0,lunge:1.6,down:1});
Object.assign(MV.kick, {t:.50,dmg:18,rng:3.5,kb:16,up:5.0,lunge:2.4,down:1});
const ownerOf=g=>g===P?P:(npcs.find(n=>n.g===g)||null);

function initMove(g,mv){
  const own=ownerOf(g),isP=g===P,m=mv.m;let best=null,bd=5.4,bx=0,bz=0;
  const cands=isP?npcs:(own&&own.foe?[own.foe]:[]);
  for(const c of cands){
    if(c===own)continue;const tg=c===P?P:c.g;
    if(c===P?(inCar||dwait>0||P.u.rag>0||P.u.stand>0):(c.dead||c.car||!tg.visible||tg.u.rag>0))continue;
    const dx=tg.position.x-g.position.x,dz=tg.position.z-g.position.z,q=Math.hypot(dx,dz);if(q>=bd)continue;
    if(isP&&q>1.8&&Math.sin(g.rotation.y)*dx+Math.cos(g.rotation.y)*dz<q*.2)continue;
    bd=q;best=tg;bx=dx;bz=dz;
  }
  if(best){const yaw=Math.atan2(bx,bz);g.rotation.y=yaw;if(isP)pyaw=yaw;mv.tg=best;mv.lunge=Math.max(0,Math.min(m.lunge,bd-1.0))}
  else mv.lunge=m.lunge*.8;
}

window.walk=function(g,spd,dt,run){
  const u=g.u;let a=0,tx=0,ty=0;const mv=u.mv,lun=!!(mv&&mv.lv>0),sp=lun?Math.max(spd,5.5):spd;
  if(sp>.1){u.ph+=dt*sp*1.6;a=Math.sin(u.ph)*(run||lun?.9:.6)}else u.ph+=dt*2;
  const L=u.L,R=u.R,still=spd<=.1;
  L.sh.rotation.x=a;R.sh.rotation.x=-a;u.lL.hp.rotation.x=-a;u.lR.hp.rotation.x=a;
  L.el.rotation.x=-.15-Math.max(0,a)*.8;R.el.rotation.x=-.15-Math.max(0,-a)*.8;
  u.lL.kn.rotation.x=Math.max(0,-a)*1.2;u.lR.kn.rotation.x=Math.max(0,a)*1.2;
  const idle=still?Math.sin(u.ph*.72)*.045:0,breath=still?Math.sin(u.ph*.48)*.025:0,id=still?Math.sin(u.ph)*.03:0;
  L.sh.rotation.z=.06+id+idle;R.sh.rotation.z=-.06-id-idle;L.el.rotation.z=still?.04+breath:0;R.el.rotation.z=still?-.04-breath:0;
  u.hd.rotation.z=still?Math.sin(u.ph*.55)*.025:0;
  if(u.st&&!mv){const bb=Math.sin(u.ph*1.5)*.06;
    L.sh.rotation.x=-1+bb;L.el.rotation.x=-2;R.sh.rotation.x=-.9-bb;R.el.rotation.x=-2.1;L.sh.rotation.z=.3;R.sh.rotation.z=-.3;
    if(spd<=.1){u.lL.hp.rotation.x=-.25;u.lR.hp.rotation.x=.15;u.lL.kn.rotation.x=.4;u.lR.kn.rotation.x=.5;ty=.3+bb*2;tx=.12}}
  if(mv){
    if(!mv.init){mv.init=1;initMove(g,mv);noise(.09,.16,2600,'bandpass')}
    mv.t-=dt;const m=mv.m,p=Math.min(1,1-mv.t/m.t),n=mv.n;
    const f=p<.3?-.35*ease(p/.3):p<.5?-.35+1.35*ease((p-.3)/.2):p<.56?1:1-ease((p-.56)/.44);
    if(mv.lunge>0&&p>.2&&p<.54){let v=mv.lunge/(.34*m.t);
      if(mv.tg&&Math.hypot(mv.tg.position.x-g.position.x,mv.tg.position.z-g.position.z)<1.0)v=0;
      mv.lv=v;g.position.x+=Math.sin(g.rotation.y)*v*dt;g.position.z+=Math.cos(g.rotation.y)*v*dt}else mv.lv=0;
    const ld=Math.max(0,f);
    if(n==='jab'){L.sh.rotation.x=-1.55*f;L.el.rotation.x=-.1-.3*(1-Math.abs(f));L.sh.rotation.z=0;R.sh.rotation.x=-1;R.el.rotation.x=-2;ty=-.45*f;tx=.2*ld;
      if(!lun){u.lL.hp.rotation.x=-.5*ld;u.lR.hp.rotation.x=.35*ld}}
    else if(n==='cross'){R.sh.rotation.x=-1.6*f;R.el.rotation.x=-.1-.6*(1-Math.abs(f));R.sh.rotation.z=0;L.sh.rotation.x=-1;L.el.rotation.x=-2;ty=.85*f;tx=.25*ld;
      if(!lun){u.lL.hp.rotation.x=-.45*ld;u.lR.hp.rotation.x=.5*ld}u.lL.kn.rotation.x=.3*ld}
    else if(n==='hook'){R.sh.rotation.x=-1.35;R.sh.rotation.z=.9*ld+.2;R.el.rotation.x=-1.6;L.sh.rotation.x=-1;L.el.rotation.x=-2;ty=-.5+1.4*f;tx=.15*ld}
    else if(n==='upper'){const q=(f+.35)/1.35;R.sh.rotation.x=.7-3.3*q;R.el.rotation.x=-1.9+1.6*q;L.sh.rotation.x=-1;L.el.rotation.x=-2;tx=.35-.55*q;u.lL.kn.rotation.x=u.lR.kn.rotation.x=.6*(1-q)}
    else if(n==='kick'){const q=Math.max(0,f),w=Math.max(0,-f)/.35;u.lR.hp.rotation.x=-1.7*q+.5*w;u.lR.kn.rotation.x=.6*(1-q)+.8*w;u.lL.kn.rotation.x=.25;tx=-.3*q;L.sh.rotation.z=-q;R.sh.rotation.z=q}
    if(!mv.hit&&p>=.46){mv.hit=1;u.onHit&&u.onHit(m)}
    if(mv.t<=0)u.mv=null;
  }
  if(u.fl>0){u.fl-=dt;tx-=.6*Math.max(0,u.fl)/.25}
  u.ut.rotation.x=tx;u.ut.rotation.y=ty;u.ut.rotation.z=0;u.hd.rotation.x=u.fl>0?-.5*u.fl/.25:0;u.hd.rotation.y=0;mouthTick(g);
};

window.landHit=function(g,own,m){
  const isP=own===P,yaw=g.rotation.y,cand=isP?npcs:(own.foe?[own.foe]:[]);let best=null,bd=m.rng;
  for(const c of cand){
    if(c===own)continue;const tg=c===P?P:c.g;
    if(c===P?(inCar||dwait>0||P.u.rag>0||P.u.stand>0||P.u.inv>0):(c.dead||c.car||!tg.visible||tg.u.inv>0))continue;
    const dx=tg.position.x-g.position.x,dz=tg.position.z-g.position.z,q=Math.hypot(dx,dz);
    if(q<bd&&(q<1.4||Math.sin(yaw)*dx+Math.cos(yaw)*dz>q*.15)){bd=q;best=c}
  }
  if(!best)return;
  const tg=best===P?P:best.g,dx=tg.position.x-g.position.x,dz=tg.position.z-g.position.z,q=Math.hypot(dx,dz)||1,nx=dx/q,nz=dz/q;
  const wq=isP?WEAP[cw]:null,mul=wq&&wq.melee?wq.mul:1,knf=wq&&wq.n==='Knife',kbm=wq&&wq.n==='Baseball Bat'?1.35:1;
  const kv=new V(nx*m.kb*kbm,m.up,nz*m.kb*kbm),heavy=m.kb>=12||m.up>=9;
  if(!tg.u.rag){const fy=Math.atan2(-nx,-nz);if(best===P){pyaw=fy;P.rotation.y=fy}else tg.rotation.y=fy}
  sfxPunch(vd(g.position),knf);tone(85,.14,'sine',.28*vd(g.position),38);
  burst(new V(tg.position.x,tg.position.y+.2,tg.position.z),heavy?16:9,0xffe9b0,heavy?6:4);
  if(best===P)hitP(m.dmg,own,kv,true,'punch');
  else{hurt(best,m.dmg*mul,isP?P:own,kv,true,knf?'cut':'punch');
    if(isP){shake=Math.max(shake,heavy?.4:.25);pst=4;if(!best.dead&&best.foe===P&&Math.random()<.5)feed(best.name+': "'+pick(best.lines)+'"')}}
  if(heavy)slowT=Math.max(slowT,.07);
  if(best===P||isP)shake=Math.max(shake,.22);
};

window.punch=function(kind){
  if(inCar||chat||typing||uiOpen||!started||entering||P.u.mv||P.u.rag>0||P.u.stand>0||dwait>0)return;
  const now=performance.now();combo=now-lastAtk>900?0:combo+1;lastAtk=now;pst=4;
  const nm=kind||['jab','cross','hook','upper'][combo%4];P.u.mv={n:nm,m:MV[nm],t:MV[nm].t,hit:0};
};

const JT2=u=>[[u.L.sh,0],[u.R.sh,0],[u.lL.hp,0],[u.lR.hp,0],[u.hd,3],[u.L.el,1],[u.R.el,1],[u.lL.kn,2],[u.lR.kn,2],[u.ut,3]];
window.rag=function(g,vel,dur){
  const u=g.u;u.rag=Math.max(dur,RAG_T);u.stand=0;u.gs=null;u.mv=null;u.rv=vel.clone();u.rvp=vel.clone();
  const fx=Math.sin(g.rotation.y),fz=Math.cos(g.rotation.y),back=vel.x*fx+vel.z*fz<0,sp=Math.hypot(vel.x,vel.z);
  u.rw=new V(rnd(-1,1)*1.5+(back?-1:1)*Math.min(7,2+sp*.32),rnd(-3,3),rnd(-2.2,2.2));
  JT2(u).forEach(([o,t],i)=>{o.rs={wx:rnd(-9,9),wz:rnd(-9,9),rx:t==3?rnd(-.25,.25):t==1?-rnd(.3,1.4):t==2?rnd(.3,1.4):rnd(-.9,.9),rz:t?0:[-1,1,-1,1,0][i]*rnd(.3,1.2)}});
};

const GU={
  prone:{k1:{r:1.08,j:[[-1.08,.15],[-1.08,-.15],[0,.05],[0,-.05],[-.5,0],[-.1,0],[-.1,0],[0,0],[0,0],[0,0]]},
         k2:{r:.30,j:[[-.5,.2],[-.5,-.2],[-1.1,.1],[-1.1,-.1],[-.1,0],[-.6,0],[-.6,0],[1.8,0],[1.8,0],[.5,0]]}},
  supine:{k1:{r:-.75,j:[[-1.3,.2],[-1.3,-.2],[-1.0,.1],[-1.0,-.1],[.3,0],[-.4,0],[-.4,0],[1.4,0],[1.4,0],[.4,0]]},
          k2:{r:-.22,j:[[-.5,.2],[-.5,-.2],[-1.1,.1],[-1.1,-.1],[-.1,0],[-.6,0],[-.6,0],[1.8,0],[1.8,0],[.5,0]]}}};
const K3={r:0,j:[[0,.06],[0,-.06],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]};
function getUp(g,dt){
  const u=g.u;u.stand-=dt;const k=clamp(1-Math.max(0,u.stand)/GU_T,0,1),J=JT2(u);
  if(!u.gs)u.gs={face:g.rotation.x>=0?'prone':'supine',r0:g.rotation.x,z0:g.rotation.z,j:J.map(([o])=>[o.rotation.x,o.rotation.z])};
  const S=u.gs,F=GU[S.face],K0={r:S.r0,j:S.j};let A,B,t;
  if(k<.38){A=K0;B=F.k1;t=ease(k/.38)}else if(k<.8){A=F.k1;B=F.k2;t=ease((k-.38)/.42)}else{A=F.k2;B=K3;t=ease((k-.8)/.2)}
  const rx=lerp(A.r,B.r,t);g.rotation.x=rx;g.rotation.z=lerp(S.z0,0,ease(k/.4));
  g.position.y=.38*clamp((Math.abs(rx)-1.1)/.45,0,1);
  J.forEach(([o],i)=>{o.rotation.x=lerp(A.j[i][0],B.j[i][0],t);o.rotation.z=lerp(A.j[i][1],B.j[i][1],t)});
  if(u.stand<=0){u.gs=null;g.rotation.x=g.rotation.z=0;g.position.y=0;u.inv=INV_T;J.forEach(([o])=>{o.rotation.z=0})}
}

window.ragTick=function(g,dt){
  const u=g.u;
  if(u.rag>0){
    u.rag-=dt;u.rv.y-=22*dt;g.position.addScaledVector(u.rv,dt);let gr=false;
    if(g.position.y<=.38){g.position.y=.38;if(u.rv.y<-2)u.rv.y*=-.3;else u.rv.y=Math.max(0,u.rv.y);gr=u.rv.y<1}
    if(gr){u.rv.x*=Math.max(0,1-3.2*dt);u.rv.z*=Math.max(0,1-3.2*dt);u.rw.multiplyScalar(Math.max(0,1-5*dt));
      const rx=Math.atan2(Math.sin(g.rotation.x),Math.cos(g.rotation.x));g.rotation.x=rx+((rx>=0?1.55:-1.55)-rx)*Math.min(1,dt*7);g.rotation.z*=Math.max(0,1-dt*7)}
    else{g.rotation.x+=u.rw.x*dt;g.rotation.z+=u.rw.z*dt}
    g.rotation.y+=u.rw.y*dt;push(g.position,.5);
    const ac=u.rv.clone().sub(u.rvp).divideScalar(Math.max(dt,.001)).clampLength(0,90);u.rvp.copy(u.rv);
    JT2(u).forEach(([o,t])=>{const q=o.rs,spn=t===3,k=spn?40:10,dm=spn?7:1.2,ak=spn?.008:.05;
      q.wx+=(k*(q.rx-o.rotation.x)-dm*q.wx-ac.z*ak)*dt;o.rotation.x+=q.wx*dt;
      if(t===1)o.rotation.x=Math.max(-2.4,Math.min(0,o.rotation.x));else if(t===2)o.rotation.x=Math.max(0,Math.min(2.4,o.rotation.x));
      else{const lx=spn?.45:1.9,lz=spn?.3:1.4;o.rotation.x=Math.max(-lx,Math.min(lx,o.rotation.x));
        q.wz+=(k*(q.rz-o.rotation.z)-dm*q.wz+ac.x*ak)*dt;o.rotation.z=Math.max(-lz,Math.min(lz,o.rotation.z+q.wz*dt))}});
    if(u.rag<=0){u.stand=GU_T;u.gs=null}
    return;
  }
  if(u.stand>0)getUp(g,dt);
};

const _sys2=window.sysTick2;
window.sysTick2=function(dt){
  _sys2(dt);
  if(P.u.inv>0)P.u.inv-=dt;for(const n of npcs)if(n.g.u.inv>0)n.g.u.inv-=dt;
};
window.ITW=window.ITW||{};window.ITW.combat={RAG_T,GU_T};
})();
