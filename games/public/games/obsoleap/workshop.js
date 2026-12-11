"use strict";

const Workshop = (() => {
  const W = 1400, H = 448, R = 14, BODY = 40;
  const rooms = typeof DecommissionCampaign !== 'undefined' ? DecommissionCampaign : require('./campaign.js');
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const smooth = x => x*x*(3-2*x);
  function cycle(t, rest, move) {
    const p = t % (2*(rest+move));
    if (p < rest) return 0;
    if (p < rest+move) return smooth((p-rest)/move);
    if (p < 2*rest+move) return 1;
    return 1-smooth((p-2*rest-move)/move);
  }
  function machines(room, t, active, activation) {
    return room.machines.map((base,i) => {
      const m = { ...base, id:'m'+i };
      if (m.kind === 'sled') {
        const elapsed=Math.max(0,t-activation);
        const a = !active ? 0 : m.oneShot
          ? smooth(clamp((elapsed-(m.dock??1.05))/(m.travel??2.15),0,1))
          : cycle(elapsed,1.05,2.15);
        m.departure=!active?'ready':a===0?'armed':a===1?'spent':'moving';
        m.x += (m.endX-m.x)*a; m.y += (m.endY-m.y)*a;
      } else if (m.kind === 'press') {
        const a = cycle(t+m.phase,0.83,1.23);
        m.y += (m.endY-m.y)*a;
      } else if (m.kind === 'fan') {
        m.power = m.steady || ((t+m.phase)%3.1)<2.38;
      }
      return m;
    });
  }
  function load(index, recordedScrap=false) {
    const room = rooms[index];
    const [x,y] = room.spawn;
    return {index,room,recordedScrap,t:0,life:0,active:false,activation:0,fakeExitAt:null,machines:machines(room,0,false,0),
      player:{x,y,vx:0,vy:0,ground:'s0',facing:room.dir||1,wheel:0,coyote:.1,buffer:0,windup:0,landing:0,boost:0},
      triggerTimes:room.traps.map(b=>b.trigger===0?0:null), phase:'play',phaseTime:0,events:[],springAt:-10, fanInside:false};
  }
  function kill(s, cause='Machinery') {
    if(s.phase!=='play') return;
    s.phase='dead'; s.cause=cause; s.phaseTime=0; s.events.push('death');
  }
  function bridge(s) {
    if(!s.room.bridge) return null;
    const b=s.room.bridge;
    const retract=s.active ? smooth(clamp((s.t-s.activation-.33)/.52,0,1)) : 0;
    const w=b.w*(1-retract);
    return w>2 ? {...b,w,h:13,id:'bridge'} : null;
  }
  // Trigger times belong to an attempt. Both collision and drawing consume the
  // same sampled geometry, including partially extended blades and hatch lips.
  function hazardShape(b,start,t,id,dir) {
    const armed=start!==null;
    const elapsed=t-start;
    const age=armed ? (b.repeat?elapsed%b.repeat:elapsed)-b.delay : -Infinity;
    const end=b.rise+b.hold;
    const stage=!armed?'idle':age<0?'charge':age<end+b.fall?'live':'spent';
    let k=0;
    if(age>=0){
      if(b.rise>0 && age<b.rise)k=smooth(age/b.rise);
      else if(age<end)k=1;
      else if(b.fall>0)k=1-smooth(clamp((age-end)/b.fall,0,1));
    }
    const out={kind:b.kind,x:b.x,y:b.baseY,w:b.w||0,h:b.h||0,baseY:b.baseY,
      stage,active:stage==='live'&&k>.01,direction:b.direction,strength:k,id};
    switch(b.kind){
      case 'hatch':
        out.w=b.w*(1-k);if(out.w<=1)return null;
        if(dir===-1)out.x+=b.w-out.w;
        out.stage=armed?'live':'spent';out.active=false;
        break;
      case 'ram':
        out.y=b.baseY+(b.endY-b.baseY)*k;
        break;
      case 'spikes':
        out.h=b.height*k;out.y=b.baseY-out.h;
        break;
      case 'saw':
        out.mountX=b.x;out.mountY=b.baseY;
        out.x=b.x+b.dx*k-b.r;out.y=b.baseY+b.dy*k-b.r;
        out.w=b.r*2;out.h=b.r*2;
        break;
    }
    return out;
  }
  function hazards(s,withDecoys=true){
    const visible=[];
    for(let i=0;i<s.room.traps.length;i++){
      const b=hazardShape(s.room.traps[i],s.triggerTimes[i],s.t,'trap'+i,s.room.dir);
      if(b)visible.push(b);
    }
    if(withDecoys)for(const [i,b] of (s.room.decoys||[]).entries()){
      const shape=hazardShape(b,null,s.t,'dud'+i,s.room.dir);
      if(shape)visible.push(shape);
    }
    return visible;
  }
  function danger(p,h){
    if(!h.active || h.kind==='hatch')return false;
    const l=p.x-R+2,r=p.x+R-2,top=p.y-BODY+2,bottom=p.y-1;
    if(h.kind==='saw'){
      const rad=h.w/2-2,cx=h.x+h.w/2,cy=h.y+h.w/2;
      return (cx-clamp(cx,l,r))**2+(cy-clamp(cy,top,bottom))**2<rad**2;
    }
    const height=h.kind==='magnet'?12:h.h;
    return r>h.x+1 && l<h.x+h.w-1 && bottom>h.y+1 && top<h.y+height-1;
  }
  function solids(s) {
    const span=bridge(s);
    return [...s.room.blocks.map((b,i)=>({...b,id:'s'+i})),
      ...(s.room.catwalks||[]).map((b,i)=>({...b,id:'c'+i,oneWay:true})),
      ...(span?[span]:[]),
      ...s.room.traps.flatMap((b,i)=>{
        if(b.kind!=='hatch')return [];
        const hatch=hazardShape(b,s.triggerTimes[i],s.t,'trap'+i,s.room.dir);
        return hatch?[hatch]:[];
      }),
      ...s.machines.filter(m=>m.kind==='sled'||m.kind==='press')];
  }
  function tick(s,input,dt) {
    s.events.length=0;
    s.phaseTime+=dt;
    if(s.phase==='scan'&&s.phaseTime>=.42){
      s.phase='play';kill(s,'scanner');return;
    }
    if(s.phase!=='play') return;
    if(input.scrap){kill(s,'recycle');return;}
    s.t+=dt; s.life+=dt;
    const p=s.player, oldMachines=s.machines;
    const oldX=p.x, oldY=p.y;
    s.machines=machines(s.room,s.t,s.active,s.activation);
    const surfaces=solids(s);
    const riderIndex=oldMachines.findIndex(m=>m.id===p.ground);
    if(riderIndex>=0){
      p.x+=s.machines[riderIndex].x-oldMachines[riderIndex].x;
      p.y+=s.machines[riderIndex].y-oldMachines[riderIndex].y;
    }
    p.coyote=p.ground ? .095 : Math.max(0,p.coyote-dt);
    p.buffer=input.jump ? .14 : Math.max(0,p.buffer-dt);
    p.landing=Math.max(0,p.landing-dt);
    if(p.buffer>0&&p.coyote>0&&p.windup<=0){
      p.windup=.060; p.buffer=0;
    }
    if(p.windup>0){
      p.windup-=dt;
      if(p.windup<=0){ p.vy=-605; p.ground=null; p.coyote=0; s.events.push('jump'); }
    }
    const dir=input.dir||0;
    p.boost=Math.max(0,p.boost-dt);
    const target=dir*274;
    const accel=p.boost>0 ? (dir && Math.sign(p.vx)!==dir?600:80) : p.ground ? (dir?2400:3100) : (dir?990:180);
    p.vx+=clamp(target-p.vx,-accel*dt,accel*dt);
    if(dir) p.facing=dir;
    p.x=clamp(p.x+p.vx*dt,R,W-R);
    for(const b of surfaces){
      if(b.oneWay)continue;
      if(p.y<=b.y+2 || p.y-BODY>=b.y+b.h || p.x+R<=b.x || p.x-R>=b.x+b.w) continue;
      if(oldX+R<=b.x+2 && p.vx>0){p.x=b.x-R;p.vx=0;}
      else if(oldX-R>=b.x+b.w-2 && p.vx<0){p.x=b.x+b.w+R;p.vx=0;}
    }
    for(let i=0;i<s.room.traps.length;i++){
      const b=s.room.traps[i];
      const dir=(b.afterReveal||b.returning?-1:1)*(s.room.dir||1);
      if(b.afterReveal && s.fakeExitAt===null)continue;
      if(b.returning && !s.active)continue;
      if(s.triggerTimes[i]===null && (p.x-b.trigger)*dir>=0){
        s.triggerTimes[i]=s.t;s.events.push('trigger');
      }
    }
    const exposed=hazards(s,false);
    for(const h of exposed){
      if(h.kind==='magnet' && h.active && p.x>h.x && p.x<h.x+h.w && p.y>h.y && p.y<h.y+h.h){
        p.vy=Math.max(-470,p.vy-3220*dt);
      }
    }
    let inFan=false;
    for(const m of s.machines){
      if(m.kind==='fan' && m.power && p.x>m.x && p.x<m.x+m.w && p.y>m.top && p.y<m.y+6){
        p.vy=Math.max(-363,p.vy-3100*dt); inFan=true;
      }
    }
    if(inFan&&!s.fanInside) s.events.push('air');
    s.fanInside=inFan;
    p.vy=Math.min(780,p.vy+(inFan?350:1590)*dt);
    const prevY=p.y;
    p.y+=p.vy*dt;
    if(p.y<62){p.y=62;p.vy=Math.max(0,p.vy);}
    const wasGround=p.ground;
    p.ground=null;
    let floor=Infinity;
    for(const b of surfaces){
      if(p.x+R<=b.x+1 || p.x-R>=b.x+b.w-1) continue;
      const old=oldMachines.find(m=>m.id===b.id)||b;
      if((prevY<=b.y+2 || oldY<=old.y+1) && p.y>=b.y-.01 && p.vy>=0 && b.y<floor){
        floor=b.y; p.ground=b.id;
      }else if((b.kind==='press'||b.kind==='sled') && p.y>b.y+3 && p.y-BODY<b.y+b.h && prevY>b.y+2){
        if(b.kind==='press' && b.y>old.y+.01){kill(s);return;}
        if(p.vy<0 && prevY-BODY>=old.y+old.h-3){p.y=b.y+b.h+BODY;p.vy=0;}
      }
    }
    if(p.ground){p.y=floor; if(!wasGround&&p.vy>180){p.landing=.115;s.events.push('land');}p.vy=0;}
    p.wheel+=(p.ground?p.vx:p.vx*.52)*dt/11;
    if(s.room.plate&&!s.active){
      const [px,py]=s.room.plate;
      if(p.x>px-10&&p.x<px+60&&Math.abs(p.y-py)<8){
        s.active=true;s.activation=s.t;s.events.push('switch');
      }
    }
    for(const m of s.machines){
      if(m.kind==='spring' && p.ground && p.x>m.x+2 && p.x<m.x+m.w && s.t-s.springAt>.45){
        p.vy=-866;p.vx=510*(m.dir||1);p.ground=null;p.coyote=0;p.windup=0;p.boost=.65;
        s.springAt=s.t;s.events.push('spring');
      }
      if(m.kind==='fan'&&p.y>=m.y-1&&p.x>m.x&&p.x<m.x+m.w){kill(s);return;}
    }
    for(const h of exposed)if(danger(p,h)){kill(s,h.kind);return;}
    if(p.y>422){kill(s,'sump');return;}
    if(s.room.fakeExit && s.fakeExitAt===null){
      const [x,y]=s.room.fakeExit;
      if(Math.abs(p.x-x)<28 && p.y>y-73 && p.y-BODY<y+3){
        s.fakeExitAt=s.t;s.events.push('crumble');
      }
      return;
    }
    const [gx,gy]=s.room.exit;
    if((!(s.room.returnTrip||s.room.interlock)||s.active) && Math.abs(p.x-gx)<28 && Math.abs(p.y-gy)<22 && p.ground){
      // Each department gate accepts units that its own disposal line has logged.
      s.phase=s.index>0&&!s.recordedScrap?'scan':'clear';
      s.phaseTime=0;s.events.push(s.phase);
    }
  }
  return {W,H,rooms,load,tick,solids,bridge,hazards,clamp};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=Workshop;

