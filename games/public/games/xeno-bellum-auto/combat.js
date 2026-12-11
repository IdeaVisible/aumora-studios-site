(() => {
  const D=window.XenoData;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function noise(i,k){const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v);}
  const squareDistance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  class Battle {
    constructor(save,notify=()=>{}){
      this.save=save;this.notify=notify;this.m=D.mission(save.selected,save.difficulty);
      // Extra relief for the opening brood tapers away at the first sovereign.
      const openingRelief=Math.max(0,(10-this.m.n)/9);
      const mode=D.difficulties[save.difficulty]||D.difficulties.normal;
      const ramp=save.difficulty==='hard'?Math.min(1,Math.max(0,(this.m.n-4)/48)):1;
      this.hostileStrength=(.80-.06*openingRelief)*(1+(mode.strength-1)*ramp);
      this.state='ready';this.clock=0;this.cool=[0,0,0];this.surge=0;this.aim=-1;
      this.units=[];this.shots=[];this.effects=[];this.speed=1;this.counter=0;this.grid=new Map();
      this.hazard=null;this.nextHazard=9;this.bossCast=null;this.nextCast=4.2;this.bossPools=[];
      this.rally=null;this.rallyCooldown=0;
      const allies=Object.entries(save.army).flatMap(([id,count])=>Array(count).fill(+id));
      this.original=[allies.length,this.m.count];
      const enemies=D.enemyList(save.selected,save.difficulty);
      this.fieldLimit=this.m.chapter<6?enemies.length:Math.min(enemies.length,185+5*(this.m.chapter-6));
      this.reserves=enemies.slice(this.fieldLimit);this.reserveIndex=0;this.reinforcementNo=0;this.broodPhase=1;this.hiveBroken=false;
      this.formArmy(allies,0);this.formArmy(enemies.slice(0,this.fieldLimit),1);
      this.counts=[...this.original];this.leader=this.units.find(u=>u.elite)||null;
    }
    formArmy(list,team,slots=null){
      const n=list.length;
      if(!n)return;
      const ranks=['Front','Middle','Rear'];
      const byRank=ranks.map(r=>list.filter(id=>XenoRun.line(this.save,id)===r).length);
      const placed=[0,0,0];
      let rows=Math.ceil(Math.sqrt(n*1.15));
      const formation=team?'Swarm':this.save.formation;
      if(formation==='Line')rows=Math.min(n,Math.ceil(rows*1.45));
      const cols=Math.ceil(n/rows);
      const spacingY=Math.min(formation==='Spread'?84:64,295/Math.max(1,rows-1));
      const spacingX=Math.min(formation==='Spread'?86:68,225/Math.max(1,cols-1));
      list=list.map((id,i)=>({id,i})).sort((a,b)=>{
        if(team && this.m.leaderId!==null && (a.i===0||b.i===0))return a.i===0?-1:1;
        return D.units[a.id].range-D.units[b.id].range;
      });
      list.forEach(({id,i:originalIndex},i)=>{
        const col=Math.floor(i/rows), row=i%rows, rowsHere=Math.min(rows,n-col*rows);
        let x=(team?648:360)+(team?1:-1)*col*spacingX;
        if(formation==='Wedge') x-=Math.abs(row-(rowsHere-1)/2)*27;
        if(formation==='Swarm')x+=Math.abs(row-(rowsHere-1)/2)*12;
        x+=(noise(i,4)-.5)*(team?39:20);
        let y=240+(row-(rowsHere-1)/2)*spacingY+(noise(i,8)-.5)*(team?33:19)+(col%2)*8;
        const rank=team?(D.units[id].range>65?'Rear':'Front'):XenoRun.line(this.save,id);
        if(!team){
          const lane=ranks.indexOf(rank),index=placed[lane]++,count=byRank[lane];
          const tall=Math.min(count,Math.ceil(Math.sqrt(count)*(formation==='Line'?2.5:1.7)));
          const row=index%tall, column=Math.floor(index/tall);
          const inColumn=Math.min(tall,count-column*tall);
          const offset=row-(inColumn-1)/2;
          y=235+offset*Math.min(formation==='Spread'?95:65,300/Math.max(1,tall-1))+(noise(i,8)-.5)*13;
          x=[385,250,125][lane]-column*Math.min(22,85/Math.ceil(count/tall))+(noise(i,1)-.5)*15;
          if(formation==='Wedge')x-=Math.abs(offset/tall)*58;
        }
        const stats=team?{...D.units[id]}:D.speciesStats(id,this.save);
        const elite=!slots&&team===1&&this.m.leaderId!==null&&originalIndex===0;
        const eliteRank=elite?(this.m.mega?'empress':this.m.boss?'sovereign':'champion'):null;
        if(elite){y=235;x=team?668:x;}
        const level=this.m.n-1;
        const scale=team?(.36+Math.min(level,22)*.014+Math.max(0,level-22)*.0035)*this.hostileStrength:1;
        const armor=team&&this.m.style==='armor'?1.16:1;
        const maxHp=Math.round(stats.hp*(!team&&this.save.buff==='resin'?1.30:1)*scale*(elite?(this.m.mega?32:this.m.boss?10:6):1)*armor);
        const uid=slots?slots[i]:this.units.length;
        if(slots){x=clamp(785+col*14,780,965);y=clamp(y+(this.reinforcementNo%2?40:-40),34,436);}
        this.units[uid]={...stats,eliteRank,spawnX:x,spawnY:y,enraged:false,uid,team,x,y,maxHp,hp:maxHp,
          damage:Math.max(2,stats.attack*scale*(elite?(this.m.mega?3.25:this.m.boss?2.7:1.9):1)*(team&&this.hiveBroken?.72:1)*(!team&&this.save.buff==='bile'?1.22:1)),elite,rank,
          cooldown:noise(i,team+1)*.45,seek:noise(i,3)*.22,target:null,atk:0,stun:0,death:0,moving:false,angle:noise(i,12),fresh:false
        };
      });
    }
    reinforce(){
      const remaining=this.reserves.length-this.reserveIndex;
      if(!remaining)return;
      const deployed=this.counts[1]-remaining;
      const threshold=this.m.mega?95+18*(this.broodPhase-1):110;
      if(deployed>threshold)return;
      // Reuse fallen feral slots only after their death animation. Projectiles keep
      // the old unit object, so a late hit cannot damage its replacement.
      const slots=this.units.filter(u=>u.team&&!u.elite&&!u.hp&&!u.death).map(u=>u.uid);
      const size=Math.min(slots.length,remaining,this.m.mega?84:57);
      if(size<Math.min(remaining,24)&&deployed>0)return;
      if(!size)return;
      this.reinforcementNo++;
      this.formArmy(this.reserves.slice(this.reserveIndex,this.reserveIndex+size),1,slots);
      this.reserveIndex+=size;this.notify('reinforcements',size);
    }
    begin(){if(this.state==='ready'){this.state='battle';this.wallTime=performance.now();this.notify('start');}}
    pause(){if(this.state==='battle'||this.state==='paused'){this.state=this.state==='paused'?'battle':'paused';this.wallTime=performance.now();this.aim=-1;this.notify('hud');}}
    effect(type,x,y,r,color,duration=.55){
      if(this.effects.length>460)this.effects.shift();
      this.effects.push({type,x,y,r,color,t:0,duration,seed:noise(++this.counter,7)});
    }
    hit(u,amount){
      if(!u||u.hp<=0)return;
      u.hp=Math.max(0,u.hp-amount*(u.id===12?.82:1));
      if(!u.hp&&u.elite&&this.m.mega){
        this.hiveBroken=true;
        for(const foe of this.units)if(foe.team&&foe.hp){foe.damage*=.72;foe.stun=Math.max(foe.stun,1.8);}
        this.notify('hivebreak');
      }
      if(!u.hp){if(u.elite)this.bossCast=null;this.notify('death',u);u.death=.65;u.moving=false;this.counts[u.team]--;this.effect('burst',u.x,u.y,15,u.team?0xff806a:0x4cebe0,.4);}
    }
    cast(index,x,y){
      if(this.state!=='battle')return false;
      if(index===3){
        if(this.rallyCooldown>0)return false;
        if(x==null){this.aim=this.aim===3?-1:3;this.notify('aim');return true;}
        this.aim=-1;this.rallyCooldown=9;this.rally={x:clamp(x,55,945),y:clamp(y,55,410),t:2.1};
        this.effect('pulse',x,y,46,0xf1cf85,1.1);this.notify('rally');return true;
      }
      if(this.cool[index]>0||!XenoRun.hasPower(this.save,index))return false;
      if(index!==2&&x==null){this.aim=this.aim===index?-1:index;this.notify('aim');return true;}
      this.aim=-1;this.cool[index]=D.powers[index].cd;
      const level=this.m.n;
      if(index===2){
        this.surge=5;
        this.units.forEach(u=>{if(!u.team&&u.hp>0){u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.24);this.effect('pulse',u.x,u.y,25,0x52ffbf);}});
      }else{
        const rad=index===0?103:132;
        if(index===1&&this.bossCast){
          const c=this.bossCast,l=this.leader;
          if(Math.hypot(c.x-x,c.y-y)<=rad||Math.hypot(l.x-x,l.y-y)<=rad){
            this.bossCast=null;this.nextCast=this.clock+6;this.notify('interrupt');
          }
        }
        if(index===1&&this.hazard&&Math.hypot(this.hazard.x-x,this.hazard.y-y)<=rad+this.hazard.r){
          this.effect('rift',this.hazard.x,this.hazard.y,this.hazard.r,0xbb98f6,.7);
          this.hazard=null;this.notify('disrupt');
        }
        this.effect(index===0?'acid':'rift',x,y,rad,index===0?0xb3ff4b:0xc38aff,index===0?.88:1.1);
        this.units.forEach(u=>{if(u.team&&u.hp>0&&(u.x-x)**2+(u.y-y)**2<=rad*rad){
          this.hit(u,(index===0?30:12)*(1+level*.042));if(index===1)u.stun=u.elite?.85:3.5;
        }});
      }
      this.notify('cast',index);return true;
    }
    acquire(u,enemies){
      let best=null,score=Infinity;
      for(const v of enemies){
        if(v.hp<=0)continue;
        let d=squareDistance(u,v);
        if(u.role==='Flying'&&v.role==='Ranged')d*=.63;
        if(!u.team&&this.save.order==='Hunt shooters'&&v.range>65)d*=.30;
        if(!u.team&&this.save.order==='Focus leader'&&v.elite)d*=.10;
        if(u.team&&v.rank==='Front'&&[6,12].includes(v.id)&&d<128*128)d*=.32;
        if(d<score){best=v;score=d;}
      }
      u.target=best;u.seek=.38+u.angle*.24;
    }
    matchup(a,v){
      const counter=(a.role==='Ranged'&&v.role==='Flying')||(a.role==='Flying'&&v.role==='Melee')||
        (a.role==='Melee'&&v.role==='Ranged')||(a.role==='Psionic'&&(v.elite||v.id===12||v.id===6));
      return (counter?1.35:1)*(a.enraged?1.24:1);
    }
    impact(attacker,v,x,y){
      const aoe=[4,8,10,15,18,19].includes(attacker.id);
      const fan=[7,13].includes(attacker.id);
      const psychic=attacker.role==='Psionic';
      if(v.hp>0)this.hit(v,attacker.damage*this.matchup(attacker,v));
      if(aoe||fan){
        let count=0;
        const rad=attacker.large?65:44;
        for(const other of this.units){
          if(other===v||other.hp<=0||other.team===attacker.team)continue;
          if((other.x-x)**2+(other.y-y)**2<rad*rad){this.hit(other,attacker.damage*.55*this.matchup(attacker,other));if(fan && ++count>=2)break;}
        }
      }
      if([5,9,17].includes(attacker.id)&&attacker.hp>0)attacker.hp=Math.min(attacker.maxHp,attacker.hp+attacker.damage*.28);
      if([11,14,19].includes(attacker.id))v.stun=Math.max(v.stun,.5);
      if(aoe)this.notify('splash',attacker);
      const color=aoe?0xa3f542:psychic?0xce8aff:attacker.team?0xfe816d:0x5cf7e2;
      this.effect(aoe?'acid':psychic?'rift':'hit',x,y,aoe?31:13,color,.27);
    }
    commandBoss(dt,allies){
      const l=this.leader;
      for(const pool of this.bossPools){
        pool.t-=dt;
        for(const u of allies)if(squareDistance(u,pool)<pool.r*pool.r)this.hit(u,u.maxHp*.047*dt*this.hostileStrength);
      }
      this.bossPools=this.bossPools.filter(p=>p.t>0);
      if(!l||!l.hp||!allies.length)return;
      if(this.m.mega){
        const phase=l.hp<=l.maxHp/3?3:l.hp<=l.maxHp*2/3?2:1;
        if(phase>this.broodPhase){
          this.broodPhase=phase;this.effect('pulse',l.x,l.y,125,0xff5843,1);
          this.notify('phase',phase);
        }
      }
      if(l.hp<l.maxHp*.45&&!l.enraged){l.enraged=true;this.effect('pulse',l.x,l.y,82,0xff8e48,1);this.notify('enrage');}
      if(!this.bossCast&&this.clock>=this.nextCast&&l.stun<=0){
        const target=allies.reduce((best,u)=>u.maxHp>best.maxHp?u:best);
        const duration=this.m.boss?2.4:2.7;
        this.bossCast={x:target.x,y:target.y,r:this.m.boss?96:72,t:duration,duration,color:this.m.boss?0xff7950:0xffc575,kind:this.m.mega?['Marrow quake','Bile well','Gravity shear'][this.broodPhase-1]:this.m.spell};
        this.notify('warning');
      }
      const c=this.bossCast;if(!c)return;
      c.t-=dt;if(c.t>0)return;
      this.bossCast=null;this.nextCast=this.clock+(l.enraged?4.5:this.m.boss?6:8);
      this.effect(c.kind==='Bile well'?'acid':'rift',c.x,c.y,c.r,c.color,.9);
      if(c.kind==='Bile well')this.bossPools.push({...c,t:4});
      for(const u of allies){
        if(u.hp<=0||squareDistance(u,c)>c.r*c.r)continue;
        const amount=(u.maxHp*(this.m.boss?.31:.23)*(l.enraged?1.2:1)+(c.kind==='Spine storm'?8:3))*this.hostileStrength;
        if(c.kind==='Nerve siphon')l.hp=Math.min(l.maxHp,l.hp+Math.min(u.hp,amount)*.7);
        this.hit(u,amount);
        if(c.kind==='Marrow quake')u.stun=Math.max(u.stun,1.7);
        if(c.kind==='Gravity shear'){u.x+=(c.x-u.x)*.65;u.y+=(c.y-u.y)*.65;}
        if(c.kind==='Bonefall'){
          const dx=u.x-c.x,dy=u.y-c.y,d=Math.hypot(dx,dy)||1;
          u.x=clamp(u.x+dx/d*40,30,970);u.y=clamp(u.y+dy/d*40,40,428);
        }
      }
    }
    terrainPulse(dt,teams){
      if(!this.m.chapter)return;
      const chapter=this.m.chapter;
      if(!this.hazard&&this.clock>=this.nextHazard){
        const candidates=teams[Math.floor(this.clock)%2];
        if(!candidates.length)return;
        const u=candidates[Math.floor(noise(this.counter+1,this.m.n)*candidates.length)];
        this.hazard={x:u.x,y:u.y,r:70,t:2.5,color:[0xff8c88,0x6eeafa,0xc4ef67,0xf4c183,0xd999ff,0xff8658,0x8de2d7,0xffad58,0xd8a7ff,0xff6963][chapter]};
        this.nextHazard=this.clock+12;
      }
      const h=this.hazard;if(!h)return;
      h.t-=dt;if(h.t>0)return;
      this.effect(chapter===2||chapter===5?'acid':'rift',h.x,h.y,h.r,h.color,.85);
      for(const u of this.units){
        if(!u.hp||Math.hypot(u.x-h.x,u.y-h.y)>h.r)continue;
        if(chapter===1){u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.18);continue;}
        if(chapter===6){u.x=clamp(u.x+(u.x<h.x?-38:38),30,970);continue;}
        if(chapter===8)u.stun=Math.max(u.stun,2.2);
        if(chapter===3||chapter===4)u.stun=Math.max(u.stun,chapter===4?1.8:.9);
        if(chapter===4){u.x+=(h.x-u.x)*.45;u.y+=(h.y-u.y)*.45;}
        this.hit(u,u.maxHp*(chapter===9?.23:chapter===7?.16:chapter===5?.19:.12));
      }
      this.hazard=null;
    }
    step(dt){
      if(this.state!=='battle')return;
      this.clock+=dt;this.surge=Math.max(0,this.surge-dt);
      this.cool=this.cool.map(v=>Math.max(0,v-dt));
      this.reinforce();
      const teams=[[],[]];this.grid.clear();
      for(const u of this.units){
        if(u.hp<=0){u.death=Math.max(0,u.death-dt);continue;}
        teams[u.team].push(u);
        const key=Math.floor(u.x/40)+32*Math.floor(u.y/40);
        const cell=this.grid.get(key);if(cell)cell.push(u);else this.grid.set(key,[u]);
      }
      this.commandBoss(dt,teams[0]);this.terrainPulse(dt,teams);
      this.rallyCooldown=Math.max(0,this.rallyCooldown-dt);
      if(this.rally&&(this.rally.t-=dt)<=0)this.rally=null;
      const frontX=Math.max(-100,...teams[0].filter(u=>u.rank==='Front'&&u.hp>0).map(u=>u.x));
      this.frontX=frontX;
      for(const u of this.units){
        if(!u.hp)continue;
        u.stun=Math.max(0,u.stun-dt);u.atk=Math.max(0,u.atk-dt);u.seek-=dt;u.moving=false;
        if(!u.team&&this.save.buff==='clot')u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.012*dt);
        if(u.stun>0)continue;
        if(!u.team&&this.rally){
          const dx=clamp(this.rally.x+(u.spawnX-250)*.32,30,970)-u.x;
          const dy=clamp(this.rally.y+(u.spawnY-235)*.48,40,428)-u.y;
          const d=Math.hypot(dx,dy),travel=Math.min(d,u.speed*2*dt);
          if(d>2){u.x+=dx/d*travel;u.y+=dy/d*travel;u.moving=true;}
          continue;
        }
        const boost=!u.team&&this.surge>0?1.65:1;
        u.cooldown-=dt*boost;
        if(!u.target||!u.target.hp||u.seek<=0)this.acquire(u,teams[1-u.team]);
        const v=u.target;if(!v)continue;
        const dx=v.x-u.x,dy=v.y-u.y,d=Math.max(.01,Math.hypot(dx,dy));
        if(d>u.range){
          let stride=Math.min(d-u.range+1,u.speed*boost*dt);
          if(!u.team&&frontX>0&&u.rank!=='Front'&&dx>0){
            const gap=u.rank==='Rear'?Math.min(u.range*.65,90):Math.min(u.range*.35,46);
            if(u.x>frontX-gap)stride*=.13;
          }
          u.x+=dx/d*stride;u.y+=dy/d*stride;u.moving=true;
        }else if(u.cooldown<=0){
          u.cooldown=u.interval;u.atk=.35;this.notify('attack',u);
          if(u.range>65){
            this.shots.push({u,v,fromX:u.x,fromY:u.y,x:u.x,y:u.y,age:0,duration:Math.max(.13,d/480)});
          }else this.impact(u,v,v.x,v.y);
        }
        const cx=Math.floor(u.x/40),cy=Math.floor(u.y/40);
        const radius=this.units.length>120?11:20;
        for(let ox=-1;ox<=1;ox++)for(let oy=-1;oy<=1;oy++){
          const cell=this.grid.get(cx+ox+32*(cy+oy));if(!cell)continue;
          for(const other of cell){
            if(other===u||other.hp<=0||other.team!==u.team)continue;
            const sx=u.x-other.x,sy=u.y-other.y,dist=Math.hypot(sx,sy);
            if(dist<radius&&dist>.01){const repel=(radius-dist)/dist*dt*3.1;u.x+=sx*repel;u.y+=sy*repel;}
          }
        }
        u.x=clamp(u.x,30,970);u.y=clamp(u.y,40,428);
      }
      for(const s of this.shots){
        s.age+=dt;const k=Math.min(1,s.age/s.duration);
        s.x=s.fromX+(s.v.x-s.fromX)*k;s.y=s.fromY+(s.v.y-s.fromY)*k;
        if(k>=1)this.impact(s.u,s.v,s.x,s.y);
      }
      this.shots=this.shots.filter(s=>s.age<s.duration);
      this.effects=this.effects.filter(e=>(e.t+=dt)<e.duration);
      if(this.counts[0]===0||this.counts[1]===0){this.state=this.counts[0]>0?'won':'lost';this.notify('finish',this.state==='won');}
    }
  }
  window.XenoBattle=Battle;
})();
