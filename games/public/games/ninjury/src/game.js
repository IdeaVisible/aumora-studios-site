(() => {
  const M=Phaser.Physics.Matter.Matter, STEP=1000/60, dt=1/60, TAU=Math.PI*2;
  const FLIP_DURATION=.44;
  const DEATH_HOLD=2.65;
  const S={state:"loading",clock:0,elapsed:0,x:0,y:0,cam:0,width:1200,cp:0,got:new Set(),saved:new Set(),missing:new Set(),parts:[],fx:[],debris:[],joints:[],ghosts:[],dead:false,best:0,muted:false,
    health:100,bleedRate:0,wounds:new Map(),drops:[],stains:[],shots:[],launchers:new Map(),grabs:[]};
  const saves=Ninjury.saves;
  const levelBest=()=>saves.data.bestTimes[Ninjury.level.id]??0;
  let audio,engine,core,uiClock=0,acc=0,frame,scene,previousState="playing";
  const trapBodies=[];
  function sound(key){
    if(S.muted||!audio||audio.state!=="running")return;
    const notes={start:[350,650,.11,"triangle"],jump:[220,560,.105,"square"],double:[350,880,.13,"triangle"],wall:[190,770,.12,"square"],flip:[520,180,.16,"sine"],shard:[840,1550,.18,"sine"],cut:[168,47,.2,"sawtooth"],death:[140,25,.39,"sawtooth"],check:[480,960,.27,"triangle"],win:[550,1320,.48,"triangle"],step:[75,42,.045,"triangle"],land:[120,45,.07,"triangle"]};
    notes.shaft=[460,250,.28,"square"];notes.fracture=[112,32,.16,"sawtooth"];notes.spring=[195,980,.22,"triangle"];
    const [a,b,d,type]=notes[key],o=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
    o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(key==="step"?.025:.065,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+d+.01);
  }
  function unlock(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{}}
  function emit(){Ninjury.refresh?.();}
  function toast(msg){Ninjury.notice?.(msg);}
  function bits(x,y,color,count=9){
    for(let i=0;i<count;i++)S.fx.push({x,y,vx:(Math.random()-.5)*150,vy:-40-Math.random()*140,life:.23+Math.random()*.36,size:1+Math.random()*3,color});
  }
  function buildWorld(){
    engine=M.Engine.create({positionIterations:7,velocityIterations:5,constraintIterations:3});
    engine.gravity.y=1.65;
    for(const p of Ninjury.level.surfaces){
      const body=M.Bodies.rectangle(p.x+p.w/2,p.y+p.h/2,p.w,p.h,{isStatic:true,friction:.6,label:"roof"});
      if(p.motion)p.body=body;
      M.Composite.add(engine.world,body);
    }
    M.Composite.add(engine.world,M.Bodies.rectangle(Ninjury.WORLD/2,Ninjury.STREET_Y+20,Ninjury.WORLD+1000,40,
      {isStatic:true,label:"lower-street",friction:.77,collisionFilter:{category:1,mask:4}}));
    Ninjury.addPitBodies(M,engine.world,Ninjury.level.pits);
    const left=Math.min(0,...Ninjury.level.surfaces.map(p=>p.x)),bottom=Ninjury.LEVEL_BOTTOM;
    const top=Math.min(...Ninjury.level.surfaces.map(p=>p.y))-1200;
    for(const x of [left-15,Ninjury.WORLD+15])
      M.Composite.add(engine.world,M.Bodies.rectangle(x,(bottom+top)/2,30,bottom-top,{isStatic:true,label:"boundary"}));
    M.Events.on(engine,"collisionStart",event=>{
      if(!S.dead||S.clock<S.nextImpactBlood)return;
      for(const pair of event.pairs){
        const a=pair.bodyA.parent,b=pair.bodyB.parent;
        const body=a.isStatic?b:b.isStatic?a:null;
        if(!body||!(body.collisionFilter.category&4))continue;
        const n=pair.collision.normal,speed=Math.abs(body.velocity.x*n.x+body.velocity.y*n.y);
        if(speed>4.5){Ninjury.impactBlood(S,pair.collision.supports[0]||body.position,speed);break;}
      }
    });
    for(const h of Ninjury.hazards){
      if(["turret","vent","arcgate","sweeper"].includes(h.kind))continue;
      const v=Ninjury.trapAt(h,0),options={isStatic:true,label:h.kind,friction:.48,collisionFilter:{category:8,mask:4}};
      const body=v.r?M.Bodies.circle(v.x,v.y,v.r*(h.track?1:.91),options):M.Bodies.rectangle(v.x+v.w/2,v.y+v.h/2,v.w,v.h,options);
      M.Composite.add(engine.world,body);trapBodies.push({hazard:h,body});
    }
  }
  function stepPhysics(){
    for(const {hazard:h,body} of trapBodies){
      if(h.kind==="spikes")continue;
      const v=Ninjury.trapAt(h,S.clock);
      M.Body.setPosition(body,v.r?{x:v.x,y:v.y}:{x:v.x+v.w/2,y:v.y+v.h/2},true);
      if(h.track)M.Body.setAngle(body,v.angle,true);
    }
    for(const grab of S.grabs){
      const claw=Ninjury.trapAt(grab.h,S.clock);
      M.Body.setVelocity(grab.body,{x:(claw.x-grab.body.position.x)*.38,y:(claw.y+12-grab.body.position.y)*.38});
    }
    S.grabs=S.grabs.filter(grab=>S.clock<grab.until);
    for(const d of S.debris){
      d.prevX=d.body.position.x;d.prevY=d.body.position.y;d.prevAngle=d.body.angle;
    }
    M.Engine.update(engine,STEP);
    for(let i=S.joints.length-1;i>=0;i--){
      const j=S.joints[i],a=j.bodyA.position,b=j.bodyB.position;
      const stretch=Math.hypot(a.x+j.pointA.x-b.x-j.pointB.x,a.y+j.pointA.y-b.y-j.pointB.y);
      if(stretch>15){
        M.Composite.remove(engine.world,j);S.joints.splice(i,1);
        if(S.dead)for(const id of branch(j.bodyB.label))S.missing.add(id);
      }
    }
  }
  function removeDebris(){
    for(const j of S.joints)M.Composite.remove(engine.world,j);
    for(const d of S.debris)M.Composite.remove(engine.world,d.body);
    S.joints.length=0;S.debris.length=0;
    S.grabs.length=0;
  }
  function spawn(ready){
    if(core)M.Composite.remove(engine.world,core);
    removeDebris();
    const cp=Ninjury.checkpoints[S.cp];
    Ninjury.resetPlatforms(S);
    S.routeIndex=cp.routeIndex;
    S.shots.length=0;S.launchers.clear();
    core=M.Bodies.rectangle(cp.x,cp.y-44,22,88,{label:"runner",inertia:Infinity,friction:0,frictionStatic:0,frictionAir:0,slop:.015,collisionFilter:{category:2,mask:1}});
    M.Body.setInertia(core,Infinity);M.Composite.add(engine.world,core);
    Object.assign(S,{state:ready?"ready":"playing",x:cp.x,y:cp.y-40,cam:Ninjury.clamp(cp.x-Math.min(S.width*.30,260),0,Math.max(0,Ninjury.WORLD-S.width)),camY:Math.min(0,cp.y-318),face:cp.dir||1,drive:0,vx:0,phase:0,ground:true,coyote:.1,jumps:0,queue:0,wall:0,wallLock:0,flipTime:0,flipUsed:false,landing:0,invuln:.35,dead:false,deathTime:0,stepPhase:0,reason:"",gait:"run",halfW:11,halfH:44,hopLoad:0,strideHop:false,vaulting:false,grip:null});
    S.missing.clear();mobility();Ninjury.heal(S,true);Ninjury.resetCamera(S);S.got=new Set(S.saved);S.fx.length=0;S.ghosts.length=0;S.parts=Ninjury.pose({x:S.x,y:S.y,face:S.face,mode:"ready"});emit();
    S.pace=1;S.ropeExit=0;S.previousParts=S.parts;S.deathFocus=null;S.deathPit=null;
  }
  function mobility(){
    const good=id=>!S.missing.has(id),sides=["left","right"];
    const legs=sides.filter(side=>["thigh","shin","foot"].every(p=>good(side+"-"+p)));
    const arms=sides.filter(side=>good(side+"-upper-arm"));
    S.armPower=arms.reduce((n,s)=>n+.42+.36*good(s+"-forearm")+.22*good(s+"-hand"),0);
    S.armCount=arms.length;S.support=legs[0];S.jumpPower=.60+.11*legs.length+.09*S.armPower;
    const gait=["crawl","hop","run"][legs.length];
    if(gait===S.gait)return;
    const halfH=gait==="crawl"?18:44,halfW=gait==="crawl"?20:11;
    const bottom=core.position.y+S.halfH;
    if(core.isStatic)M.Body.setStatic(core,false);
    M.Body.scale(core,halfW/S.halfW,halfH/S.halfH);
    M.Body.setPosition(core,{x:core.position.x,y:S.ground?bottom-halfH:core.position.y});
    M.Body.setInertia(core,Infinity);
    Object.assign(S,{gait,halfW,halfH,phase:0,hopLoad:0,strideHop:false,vaulting:false,grip:null,flipTime:0});
    S.y=core.position.y+(gait==="crawl"?9:4);
  }
  function resetCourse(ready=true){
    if(!engine)return;
    S.cp=0;S.elapsed=0;S.clock=0;S.saved.clear();S.got.clear();spawn(ready);
  }
  function selectLevel(index){
    if(!engine||!Number.isInteger(index)||!Ninjury.levels[index])return;
    removeDebris();
    M.Composite.clear(engine.world,false,true);M.Engine.clear(engine);
    trapBodies.length=0;core=null;
    for(const p of Ninjury.level.surfaces){p.art=null;if(p.motion)p.body=null;}
    Ninjury.useLevel(index);S.best=levelBest();
    Ninjury.loadSkyline(Ninjury.level).catch(()=>toast('District scenery could not load'));
    saves.data.selectedLevel=Ninjury.level.id;saves.persist();
    acc=0;buildWorld();resetCourse(true);
  }
  function advance(){
    if(S.state==="won")selectLevel((Ninjury.levelIndex+1)%Ninjury.levels.length);
  }
  function restart(){if(!engine)return;unlock();if(S.state==="won"){resetCourse(false);}else if(S.cp===0){resetCourse(false);}else spawn(false);toast("Checkpoint restored");sound("start");}
  function start(){if(S.state==="ready"){unlock();S.clock=0;S.state="playing";sound("start");emit();}}
  function pause(){
    if(S.state==="paused"){S.state=previousState;emit();return;}
    if(!["playing","ready"].includes(S.state))return;
    S.drive=0;S.vx=0;S.queue=0;S.wallLock=0;
    previousState=S.state;S.state="paused";emit();
  }
  function addFrontFlip(){
    S.flipTime+=FLIP_DURATION;
    S.flipUsed=true;
  }
  function flip(){
    if(S.gait==="crawl"||S.ground||S.state!=="playing"||S.flipUsed||S.flipTime>0)return;
    addFrontFlip();bits(S.x,S.y,"#85ebd6",5);sound("flip");
  }
  function move(axis){
    if(axis&&S.state==="ready")start();
    if(S.state!=="playing")return;
    const direction=Math.sign(axis);
    // Require a turn or a fresh push after leaving a shaft rope.
    if(direction!==S.ropeExit)S.ropeExit=0;
    S.drive=S.ropeExit?0:axis;
    if(S.drive&&S.wallLock<=0)S.face=direction;
  }
  function input(action,down=true){
    if(!down)return;
    if(action==="left"||action==="right"||action==="brake"){
      move(action==="left"?-1:action==="right"?1:0);
      return;
    }
    unlock();
    if(action==="pause"){pause();return;}
    if(action==="restart"){restart();return;}
    if(S.state==="dead"||S.state==="won"){if(action==="jump"){S.state==="won"?advance():restart();}return;}
    if(S.state==="paused"){if(action==="jump")pause();return;}
    if(S.state==="ready")start();
    if(S.state!=="playing")return;
    if(action==="jump")S.queue=.135;
    else if(action==="flip")flip();
  }
  function supportUnderfoot(){
    const {x,y}=core.position,feet=y+S.halfH;
    return Ninjury.level.surfaces.find(p=>!p.gone&&!p.passThrough&&x+S.halfW>p.x+1&&x-S.halfW<p.x+p.w-1&&feet>=p.y-1.8&&feet<=p.y+2.8);
  }
  function wallContact(){
    const {x,y}=core.position;
    for(const p of Ninjury.level.surfaces){
      if(p.gone||p.passThrough||y+S.halfH<p.y+5||y-S.halfH>p.y+p.h-1)continue;
      if(Math.abs(x+S.halfW-p.x)<3)return 1;
      if(Math.abs(x-S.halfW-p.x-p.w)<3)return -1;
    }
    return 0;
  }
  function leap(){
    const fromWall=S.wall&&!S.ground&&S.gait!=="crawl",groundStart=S.ground||S.coyote>0||S.strideHop;
    const boost=S.ground&&!S.grip?Ninjury.springBoost(S,core.position.y+S.halfH,bits,sound):1;
    if(S.gait==="crawl"){
      if(!groundStart||S.grip)return;
      S.vaulting=true;S.vx=S.drive*5.25*S.pace;S.queue=0;S.ground=false;S.coyote=0;
      M.Body.setVelocity(core,{x:S.vx,y:-(9+.75*S.armPower)*boost});sound("jump");return;
    }
    if(!fromWall&&!groundStart&&S.jumps>=2)return;
    const second=!fromWall&&!groundStart,vy=(fromWall?-10.7:second?-9.5:-10.85)*S.jumpPower*boost;
    if(fromWall){S.face=-S.wall;S.wallLock=.24;S.vx=S.face*5.8*S.pace;S.jumps=1;}
    else S.jumps=second?2:1;
    M.Body.setVelocity(core,{x:S.vx,y:vy});S.queue=0;S.ground=false;S.strideHop=false;S.hopLoad=0;S.coyote=0;S.landing=0;
    bits(S.x,S.y+30,second?"#80f5d6":"#c0adbe",second?12:7);
    if(second){addFrontFlip();S.ghosts.push({parts:S.parts,life:.25});}
    else S.flipTime=0;
    sound(fromWall?"wall":second?"double":"jump");
  }
  function branch(id){
    const ids=new Set([id]);
    for(let i=0;i<7;i++)for(const p of S.parts)if(ids.has(p.parent))ids.add(p.id);
    return ids;
  }
  function release(ids,cut,impulse=1){
    const released=new Map(),world=engine.world;
    for(const p of S.parts){
      if(S.missing.has(p.id)||!ids.has(p.id))continue;
      // Hands, lower limbs and feet can fold against the torso. Adjacent
      // overlapping pieces are free to pivot without forcing each other apart.
      const trunk=["pelvis","waist","chest","mask","crown"].includes(p.id);
      const distal=/-(hand|forearm|foot|shin)$/.test(p.id);
      const body=M.Bodies.rectangle(p.x,p.y,Math.max(4,p.w*.72),Math.max(4,p.h*.82),{
        label:p.id,angle:p.angle,density:.0019,friction:.65,restitution:.18,
        collisionFilter:{category:4|(trunk?16:distal?32:0),mask:9|(trunk?32:distal?16:0)}});
      if(S.dead){
        const prior=S.previousParts?.find(q=>q.id===p.id)||p;
        const vx=core.velocity.x,vy=core.velocity.y;
        M.Body.setVelocity(body,{x:Ninjury.clamp(p.x-prior.x,vx-6,vx+6)+(Math.random()-.5)*impulse,
          y:Ninjury.clamp(p.y-prior.y,vy-6,vy+6)-Math.random()*.6*impulse});
        const turn=p.angle-prior.angle;
        M.Body.setAngularVelocity(body,Ninjury.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-.5,.5)+.055*S.face);
      }else{
        M.Body.setVelocity(body,{x:S.vx*.65+(Math.random()-.5)*3.1*impulse,y:-.8-Math.random()*2*impulse});
        M.Body.setAngularVelocity(body,(Math.random()-.5)*.25*impulse);
      }
      const pins=[...S.wounds.values()].filter(w=>w.pin?.partId===p.id).map(w=>w.pin);
      M.Composite.add(world,body);released.set(p.id,body);
      S.debris.push({part:{...p},body,pins,prevX:p.x,prevY:p.y,prevAngle:p.angle});
      if(!S.dead)S.missing.add(p.id);
    }
    for(const p of S.parts){
      const a=released.get(p.parent),b=released.get(p.id);
      if(!a||!b||cut.has(p.id))continue;
      const j=M.Constraint.create({bodyA:a,bodyB:b,pointA:{x:p.joint.x-a.position.x,y:p.joint.y-a.position.y},pointB:{x:p.joint.x-b.position.x,y:p.joint.y-b.position.y},length:0,stiffness:.84,damping:.17});
      M.Composite.add(world,j);S.joints.push(j);
    }
    emit();
    return released;
  }
  function die(reason,cut=new Set(),hit=null){
    if(S.dead)return;
    S.dead=true;S.health=0;S.bleedRate=0;S.reason=reason;S.state="dying";S.deathTime=DEATH_HOLD;S.ghosts.length=0;
    if(hit?.pit){
      S.deathPit=hit.pit;
      for(const p of S.parts){
        const prev=S.previousParts.find(q=>q.id===p.id);
        p.x=Ninjury.lerp(prev.x,p.x,hit.fraction);p.y=Ninjury.lerp(prev.y,p.y,hit.fraction);
        p.joint.x=Ninjury.lerp(prev.joint.x,p.joint.x,hit.fraction);
        p.joint.y=Ninjury.lerp(prev.joint.y,p.joint.y,hit.fraction);
      }
      // The spike bed absorbs the downward impact before the jointed body settles.
      M.Body.setVelocity(core,{x:core.velocity.x,y:Math.min(6.5,core.velocity.y)});
    }
    const doll=release(new Set(Ninjury.names),cut,1.65);
    S.deathFocus=doll.get("pelvis")||doll.get("chest");
    Ninjury.deathBlood(S,doll,cut,hit,core.velocity);
    for(const id of cut)if(id!=="pelvis")for(const child of branch(id))S.missing.add(child);
    S.wounds.clear();M.Composite.remove(engine.world,core);core=null;
    if(S.y<Ninjury.HEIGHT+10)bits(S.x,S.y,"#ff727a",22);
    sound("death");emit();
  }
  function partHits(p,h,v){
    // Sample along each oriented cutout. The thin distal pieces can be grazed independently.
    const c=Math.cos(p.angle),s=Math.sin(p.angle),r=Math.max(2.4,Math.min(p.w,p.h)*.29);
    const vertical=p.h>=p.w,long=(vertical?p.h:p.w)*.32;
    for(const k of [-1,0,1]){
      const dx=vertical?0:k*long,dy=vertical?k*long:0, x=p.x+dx*c-dy*s,y=p.y+dx*s+dy*c;
      if(v.r){if(Math.hypot(x-v.x,y-v.y)<v.r+r-2)return true;}
      else if(x+r>v.x&&x-r<v.x+v.w&&y+r>v.y&&y-r<v.y+v.h)return true;
    }
    return false;
  }
  function hazards(){
    for(const h of Ninjury.hazards){
      if(h.kind==="turret"||Math.abs(h.x-S.x)>178)continue;
      const v=Ninjury.trapAt(h,S.clock);
      if(v.active===false)continue;
      const feet=core.position.y+S.halfH;
      if(h.kind==="press"&&v.y+v.h>h.y-S.halfH*1.5&&S.x>v.x-3&&S.x<v.x+v.w+3&&feet>v.y+3&&feet<h.y+16){
        die("Caught under the hydraulic press.",new Set(["waist","crown","right-upper-arm","left-thigh"]));return;
      }
      if(S.invuln>0)continue;
      const hits=S.parts.filter(p=>!S.missing.has(p.id)&&partHits(p,h,v));
      if(!hits.length)continue;
      const center=v.r?v:{x:v.x+v.w*.5,y:v.y+v.h*.5};
      hits.sort((a,b)=>Math.hypot(a.x-center.x,a.y-center.y)-Math.hypot(b.x-center.x,b.y-center.y));
      let hit=hits[0];
      if(h.kind==="claw")hit=hits.find(p=>p.id.startsWith("left-")||p.id.startsWith("right-"))||hit;
      if(["chest","waist","pelvis","mask"].includes(hit.id)){
        const cause={saw:"Rotary saw",rail:"Rail saw",claw:"Cable claw",pendulum:"Pendulum blade",press:"Hydraulic press",spikes:"Spike bed",arcgate:"Arc gate",vent:"Steam jet",sweeper:"Sweep rotor"};
        die(cause[h.kind]+" caught your core.",new Set([hit.id,"right-forearm"]),hit);return;
      }
      const caught=hit;
      if(h.kind==="claw"&&hit.id.includes("-")){
        const side=hit.id.split("-")[0],root=/thigh|shin|foot/.test(hit.id)?"thigh":"upper-arm";
        hit=S.parts.find(p=>p.id===side+"-"+root);
      }
      const released=release(branch(hit.id),new Set([hit.id]));
      if(h.kind==="claw")S.grabs.push({h,body:released.get(caught.id),until:S.clock+1.15});
      Ninjury.openWound(S,hit);S.invuln=.42;sound("cut");
      const before=S.gait;mobility();
      if(S.gait==="crawl"&&!S.armCount){die("Your rig has no limbs left to pull with.");return;}
      toast(S.gait!==before?(S.gait==="hop"?"One leg · Hopping":"Arm crawl · Follow the ropes"):hit.id.replaceAll("-"," ")+" detached");
      return;
    }
  }
  function checkpoint(){
    if(!S.ground)return;
    const feet=core.position.y+S.halfH;
    for(const p of Ninjury.level.anchors){
      const along=(S.x-p.x)*(p.dir||1);
      if(p.routeIndex>S.routeIndex&&Math.abs(feet-p.y)<5&&along>=0&&along<190)S.routeIndex=p.routeIndex;
    }
    const reached=Ninjury.checkpoints.findIndex((cp,i)=>{
      const along=(S.x-cp.x)*(cp.dir||1);
      return i>S.cp&&Math.abs(feet-cp.y)<5&&along>=0&&along<190;
    });
    if(reached<0)return;
    S.cp=reached;S.saved=new Set(S.got);S.missing.clear();Ninjury.heal(S);mobility();removeDebris();bits(S.x,S.y,"#86ffe1",20);sound("check");toast("Checkpoint "+S.cp+" · Fully healed");emit();
  }
  function findHandline(){
    if(!S.drive||S.vaulting&&core.velocity.y<0)return;
    const feet=core.position.y+S.halfH;
    const direction=Math.sign(S.drive);
    for(const line of Ninjury.lines){
      const first=line.points[0],last=line.points.at(-1);
      const at=(p)=>Math.abs(S.x-p[0])<=7&&Math.abs(feet-p[1])<=12;
      let d,sign;
      if(direction===line.enter&&at(first)){d=0;sign=1;}
      else if(direction===-(line.turn||line.enter)&&at(last)){d=line.length;sign=-1;}
      else if((!S.ground||line.lifeline)&&core.velocity.y>=0&&!line.turn){
        const span=line.rise?1:0,a=line.points[span],b=line.points[span+1];
        const f=(S.x-a[0])/(b[0]-a[0]);
        if(f>=0&&f<=1&&Math.abs(feet-Ninjury.lerp(a[1],b[1],f))<13){
          d=line.rise+line.lengths[span]*f;sign=direction;
        }
      }
      if(d===undefined)continue;
      S.grip={line,d,sign,intent:direction};S.vaulting=false;M.Body.setStatic(core,true);return;
    }
  }
  function pullAlongLine(speed){
    const g=S.grip,dir=Math.sign(S.drive)===g.intent?g.sign:-g.sign;
    const before=Ninjury.linePoint(g.line,g.d);
    g.d=Ninjury.clamp(g.d+dir*speed*Math.abs(S.drive),0,g.line.length);
    const p=Ninjury.linePoint(g.line,g.d),dx=p.x-core.position.x;
    if(Math.abs(dx)>.04){S.face=Math.sign(dx);S.gripTilt=Math.atan2(p.y-before.y,Math.abs(p.x-before.x));}
    M.Body.setPosition(core,{x:p.x,y:p.y-S.halfH-0.1});S.ground=true;S.queue=0;
    if(S.drive&&(dir>0&&g.d>=g.line.length||dir<0&&g.d<=0)){
      M.Body.setStatic(core,false);M.Body.setVelocity(core,{x:0,y:0});S.grip=null;
      if(g.line.turn){S.ropeExit=Math.sign(S.drive);S.drive=0;S.face=dir>0?g.line.turn:-g.line.enter;toast(S.face<0?"Turn left":"Turn right");}
    }
  }
  function moveBody(){
    const crawl=S.gait==="crawl",hop=S.gait==="hop";
    const pace = S.health < 50 ? .7 : 1;
    if(pace!==S.pace){S.vx*=pace/S.pace;S.pace=pace;}
    if(S.wallLock<=0&&S.drive)S.face=Math.sign(S.drive);
    const wave=Math.cos(S.phase*TAU);
    const pull=(.65+.64*S.armPower)*(S.armCount===1?.64+.40*wave:1+.22*Math.cos(S.phase*TAU*2));
    if(crawl&&!S.grip)findHandline();
    if(S.grip){pullAlongLine(pull*pace);stepPhysics();return;}
    let target=S.drive*6;
    if(crawl)target=S.drive*(S.vaulting?5.25:pull);
    if(hop)target=S.drive*(S.ground?1.45:4.85);
    if(S.wallLock<=0)S.vx=S.drive?Ninjury.lerp(S.vx,target*pace,S.ground?.26:.17):0;
    S.wall=wallContact();
    if(!crawl&&S.wall&&!S.ground&&core.velocity.y>2.35)M.Body.setVelocity(core,{x:core.velocity.x,y:2.35});
    M.Body.setVelocity(core,{x:S.vx,y:core.velocity.y});
    if(S.queue>0){leap();S.queue-=dt;}
    if(hop&&S.drive&&S.ground){
      S.hopLoad+=dt;
      if(S.hopLoad>=.115){S.hopLoad=0;S.strideHop=true;S.vx=S.drive*4.85*pace;M.Body.setVelocity(core,{x:S.vx,y:-3.9});sound("step");}
    }else S.hopLoad=0;
    stepPhysics();
  }
  function fixed(){
    S.prevX=S.x;S.prevY=S.y;S.prevCam=S.cam;S.prevCamY=S.camY;
    if(["paused","dead","won","loading"].includes(S.state))return;
    S.clock+=dt;
    if(S.state==="ready"){S.parts=Ninjury.pose({x:S.x,y:S.y,clock:S.clock});return;}
    if(S.state==="playing"){
      S.elapsed+=dt;S.invuln-=dt;S.wallLock-=dt;S.landing-=dt;
      const wasGround=S.ground;
      if(Ninjury.stepPlatforms(S,core,dt,bits,sound)){
        die("Crushed between the closing shaft walls.",new Set(["waist","left-thigh","right-forearm","crown"]));
        return;
      }
      moveBody();
      S.x=core.position.x;S.y=core.position.y+(S.gait==="crawl"?9:4);
      const support=!S.grip&&core.velocity.y>=-.12&&supportUnderfoot();
      S.riding=support?.motion?support:null;
      S.ground=!!(S.grip||support);S.wall=wallContact();
      if(support)Ninjury.landOn(support);
      if(S.ground){
        if(!wasGround){S.landing=.085;bits(S.x,core.position.y+S.halfH,"#a4a0ab",6);sound("land");}
        S.strideHop=false;S.vaulting=false;
        S.jumps=0;S.coyote=.09;S.flipTime=0;S.flipUsed=false;
      }else{
        S.coyote-=dt;
        if(S.coyote<=0&&S.jumps===0)S.jumps=1;
        if(S.strideHop&&core.velocity.y>5)S.strideHop=false;
        if(S.wall){S.jumps=1;S.flipUsed=false;}
      }
      const rate=S.gait==="crawl"?(S.grip||Math.abs(core.velocity.x)>.06?Math.abs(S.drive)*1.55*S.pace:0):Math.min(1,Math.abs(core.velocity.x)/6)*2.35;
      S.phase=(S.phase+rate*dt)%1;
      if(S.gait==="run"&&S.ground&&Math.abs(S.vx)>2&&Math.floor(S.phase*2)!==S.stepPhase)sound("step");
      S.stepPhase=Math.floor(S.phase*2);
      S.flipTime=Math.max(0,S.flipTime-dt);
      const mode=S.flipTime>0?"flip":!S.ground?(S.wall?"wall":"jump"):S.landing>0?"land":Math.abs(core.velocity.x)>.5?"run":"ready";
      S.previousParts=S.parts;
      S.parts=Ninjury.pose({x:S.x,y:S.y,phase:S.phase,mode,face:S.face,spin:S.grip?S.gripTilt||0:S.flipTime>0?(1-S.flipTime/FLIP_DURATION)*TAU:0,rise:core.velocity.y*60,clock:S.clock,gait:S.gait,support:S.support,ground:S.ground,load:S.hopLoad/.115,monoArm:S.armCount===1});
      if(S.flipTime>0&&Math.floor(S.flipTime*60)%5===0)S.ghosts.push({parts:S.parts,life:.22});
      const pitHit=Ninjury.pitImpact(S);
      if(pitHit)die("Impaled on the pit spikes.",new Set(),pitHit);
      else hazards();
      if(!S.dead){
        Ninjury.stepLaunchers(S,dt);
        Ninjury.shards.forEach(([x,y],i)=>{
          if(!S.got.has(i)&&Math.abs(S.x-x)<24&&Math.abs(S.y-13-y)<54){S.got.add(i);bits(x,y,"#ffd578",13);sound("shard");emit();}
        });
        checkpoint();
        Ninjury.bleed(S,dt);
        if(S.health<=0)die("You bled out before reaching a repair beacon.");
        else if((S.x-Ninjury.finish)*Ninjury.level.finishDir>=0&&Math.abs(S.x-Ninjury.finish)<120&&S.ground&&Math.abs(core.position.y+S.halfH-Ninjury.finishY)<5){
          S.state="won";
          if(!S.best||S.elapsed<S.best){
            S.best=S.elapsed;saves.data.bestTimes[Ninjury.level.id]=S.best;saves.persist();
          }
          sound("win");emit();
        }
      }
    }else if(S.state==="dying"){
      Ninjury.stepPlatforms(S,null,dt,bits,sound);
      stepPhysics();S.deathTime-=dt;
      if(S.deathFocus){S.x=S.deathFocus.position.x;S.y=S.deathFocus.position.y;}
      if(S.deathTime<=0){S.state="dead";emit();}
    }
    Ninjury.followCamera(S);Ninjury.stepBlood(S,dt);
    for(const f of S.fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=410*dt;f.life-=dt;}
    S.fx=S.fx.filter(f=>f.life>0);
    S.ghosts.forEach(g=>g.life-=dt);S.ghosts=S.ghosts.filter(g=>g.life>0);
  }
  function resize(){
    if(!scene)return;
    const el=document.getElementById("game"),w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);
    const zoom=Math.min(w/425,h/520);
    S.width=w/zoom;S.viewHeight=h/zoom;
    // The logical camera and the backing canvas share the viewport aspect ratio.
    const density=Math.min(window.devicePixelRatio||1,2,Math.sqrt(2073600/(w*h)));
    const pixelsWide=Math.max(1,Math.round(w*density)),pixelsHigh=Math.max(1,Math.round(h*density));
    if(frame.width!==pixelsWide||frame.height!==pixelsHigh){
      scene.scale.resize(pixelsWide,pixelsHigh);
      frame.setSize(pixelsWide,pixelsHigh);
      scene.image.setSizeToFrame();
    }
    S.cam=Ninjury.clamp(S.cam,0,Math.max(0,Ninjury.WORLD-S.width));
    S.prevCam=S.cam;
  }
  async function boot(){
    await saves.load();
    const selected=Ninjury.levels.findIndex(level=>level.id===saves.data.selectedLevel);
    Ninjury.useLevel(Math.max(0,selected));
    S.best=levelBest();S.muted=saves.data.muted;
    await Ninjury.loadArt();
    new Phaser.Game({type:Phaser.CANVAS,parent:"game",width:1280,height:Ninjury.HEIGHT,backgroundColor:"#25172d",banner:false,audio:{noAudio:true},input:{keyboard:false,mouse:false,touch:false},fps:{target:60},scene:{
      create(){
        scene=this;frame=this.textures.createCanvas("district-frame",1280,Ninjury.HEIGHT);this.image=this.add.image(0,0,"district-frame").setOrigin(0);
        buildWorld();resize();new ResizeObserver(resize).observe(document.getElementById("game"));resetCourse(true);
      },
      update(time,delta){
        acc+=Math.min(delta,85);while(acc>=STEP){fixed();acc-=STEP;}
        Ninjury.renderWorld(frame.context,S,S.width,Ninjury.clamp(acc/STEP,0,1));
        uiClock+=delta;if(uiClock>40){emit();uiClock=0;}
      }
    }});
  }
  function mute(){S.muted=!S.muted;saves.data.muted=S.muted;saves.persist();unlock();if(!S.muted)sound("shard");emit();}
  Object.assign(Ninjury,{S,input,move,start,pause,restart,resetCourse,selectLevel,advance,mute,unlock,boot});
})();
