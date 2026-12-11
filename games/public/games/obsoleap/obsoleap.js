"use strict";

(() => {
  const $=id=>document.getElementById(id);
  const canvas=$('game'), c=canvas.getContext('2d'), stage=$('stage');
  const STEP=1/120, INTRO=1.55, FADE=1.12, saveKey='obsoleap.decommission.v1';
  const DEBUG_LEVEL_SELECT=false;
  const levelSelect=$('levelSelect');
  let campaignCheckpoint=null;
  let checkpoint={level:0,rebuilds:0,recordedScrap:false,cleared:0};
  let ready=false,writable=false;
  const validLevel=value=>Number.isSafeInteger(value)&&value>=0&&value<Workshop.rooms.length;
  const progress=AumoraArcadeSaves.ArcadeSaves.forGame('obsoleap',{
    version:1,
    valid:value=>value&&validLevel(value.level)&&Number.isSafeInteger(value.rebuilds)&&value.rebuilds>=0&&
      typeof value.recordedScrap==='boolean'&&Number.isInteger(value.cleared)&&
      value.cleared>=value.level&&value.cleared<=Workshop.rooms.length,
    readLegacy:()=>{
      const raw=localStorage.getItem(saveKey);
      if(raw===null)return null;
      const stored=JSON.parse(raw);
      if(!stored||!validLevel(stored.level))throw new Error('Invalid Obsoleap checkpoint.');
      const rebuilds=Number(stored.rebuilds);
      return {version:1,data:{
        level:stored.level,recordedScrap:stored.recordedScrap===true,cleared:stored.level,
        rebuilds:Number.isSafeInteger(rebuilds)&&rebuilds>=0?rebuilds:0
      }};
    }
  });
  function save(){
    if(campaignCheckpoint||!writable)return;
    void progress.save(checkpoint).catch(()=>{$('announce').textContent='Campaign progress could not be saved.';});
  }
  let state=Workshop.load(checkpoint.level,checkpoint.recordedScrap), mode='title', dialog='', intro=0, time=0;
  let debris=[], particles=[], queued=false, scrapQueued=false, muted=false, audio=null, lastClock='';
  const keys=new Set(), fingers=new Map();
  let view,width,height,dpr,acc=0,last=performance.now();
  const format=s=>Math.floor(s/60)+':'+String(Math.floor(s)%60).padStart(2,'0');
  function soundStart(){
    if(muted)return;
    try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
  }
  function tone(from,to,duration,type,volume,delay=0){
    if(muted||!audio||audio.state!=='running')return;
    const t=audio.currentTime+delay,o=audio.createOscillator(),v=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);
    v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(volume,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration+.015);
  }
  function sfx(event){
    switch(event){
      case 'scan': tone(450,1080,.38,'sine',.06);break;
      case 'wake': tone(140,360,.24,'triangle',.07);tone(400,550,.15,'sine',.07,.19);break;
      case 'trigger': tone(147,78,.1,'sawtooth',.03);break;
      case 'jump': tone(260,520,.105,'sine',.075);break;
      case 'death': tone(174,46,.23,'triangle',.16);tone(650,96,.14,'square',.028,.03);break;
      case 'land': tone(130,63,.06,'triangle',.06);break;
      case 'switch': tone(430,530,.08,'square',.032);tone(620,700,.09,'sine',.07,.065);break;
      case 'crumble': tone(230,48,.27,'sawtooth',.07);tone(94,40,.16,'triangle',.1,.15);tone(587,698,.16,'sine',.085,.30);tone(784,880,.23,'sine',.08,.46);break;
      case 'spring': tone(120,777,.22,'triangle',.09);break;
      case 'air': tone(180,310,.16,'sine',.025);break;
      case 'clear': [392,494,587,784].forEach((hz,i)=>tone(hz,hz,.19,'triangle',.08,.08*i));break;
    }
  }
  function keysUp(){
    keys.clear();fingers.clear();queued=false;scrapQueued=false;
    document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'));
  }
  function setMode(next){
    mode=next;stage.dataset.mode=dialog||next;
    $('titleScreen').hidden=next!=='title'||!!dialog;
  }
  function roomLabel(){return state.room.zone+' · '+(state.index%20+1)+'/20 · '+state.room.name;}
  function hud(){
    $('zoneName').textContent=state.room.zone;$('level').textContent=(state.index%20+1)+'/20';stage.dataset.zone=state.room.zoneIndex;$('deaths').textContent=checkpoint.rebuilds;
    const clock=format(state.t);if(lastClock!==clock){$('clock').textContent=clock;lastClock=clock;}
  }
  function closeDialog(){
    dialog='';$('veil').hidden=true;$('manual').hidden=true;
    $('help').disabled=false;setMode(mode);
    if(mode==='title')$('begin').focus({preventScroll:true});else canvas.focus({preventScroll:true});
  }
  function showDialog(type){
    if(type==='help'&&dialog)return;
    dialog=type;keysUp();setMode(mode);$('veil').hidden=false;$('help').disabled=true;
    $('panelZone').textContent=roomLabel();
    $('manual').hidden=type!=='help';
    $('scrapUnit').hidden=mode!=='play';
    const causes={
      scanner:'The exit scanner found an unprocessed unit. This rebuild now carries the level’s scrap record.',
      ram:'The hydraulic press caught Pip.',spikes:'A blade punched through the deck.',saw:'A concealed saw crossed Pip’s path.',
      laser:'Pip broke the laser beam.',zap:'The contacts discharged.',magnet:'The magnet pulled Pip into its live coil.',
      sump:'Pip fell into the smelting bath.',recycle:'Pip has been recycled. The next unit gets a fresh run.',Machinery:'Pip got caught in the machinery.'
    };
    $('dialogTitle').textContent=type==='help'?'Field manual':type==='retry'?'Scrapped!':'Factory escaped!';
    const hint=state.room.hint||'Reach the exit. A machine’s moving parts can carry Pip to safety.';
    $('dialogText').textContent=type==='help'?hint:
      type==='retry'?(causes[state.cause]||'Pip needs a rebuild.'):campaignCheckpoint?'Test run complete. Open Rooms to choose another room or return to your saved level.':'Pip escaped all five zones and '+Workshop.rooms.length+' rooms with '+checkpoint.rebuilds+' rebuild'+(checkpoint.rebuilds===1?'':'s')+'.';
    $('accept').textContent=type==='help'?(mode==='title'?'Back':'Resume'):type==='retry'?'Retry':'Play again';
    $('accept').focus({preventScroll:true});$('announce').textContent=$('dialogTitle').textContent+' '+$('dialogText').textContent;
  }
  function loadLevel(index,cinematic=false){
    if(index!==checkpoint.level)checkpoint.recordedScrap=false;
    state=Workshop.load(index,checkpoint.recordedScrap);debris=[];particles=[];intro=0;time=0;keysUp();
    $('backdrop').classList.toggle('night',index%20>=10);
    if(dialog)closeDialog();
    checkpoint.level=index;save();setMode(cinematic?'intro':'play');hud();canvas.focus({preventScroll:true});
    $('announce').textContent=roomLabel();
  }
  function begin(){if(!ready||mode!=='title'||dialog)return;soundStart();loadLevel(checkpoint.level,checkpoint.level===0);sfx('wake');}
  function accept(){
    soundStart();
    if(dialog==='retry'){loadLevel(state.index);return;}
    if(dialog==='complete'){checkpoint={level:0,rebuilds:0,recordedScrap:false,cleared:checkpoint.cleared};loadLevel(0,true);sfx('wake');return;}
    if(dialog==='help')closeDialog();
  }
  function toggleSound(){muted=!muted;if(!muted)soundStart();$('sound').textContent=muted?'Sound off':'Sound on';$('sound').setAttribute('aria-pressed',String(!muted));}
  $('begin').onclick=begin;$('help').onclick=()=>showDialog('help');$('accept').onclick=accept;$('sound').onclick=toggleSound;
  $('scrapUnit').onclick=()=>{if(dialog==='help'&&mode==='play'){closeDialog();scrapQueued=true;}};
  if(DEBUG_LEVEL_SELECT){
    const grid=$('roomButtons'), back=$('returnToSave');
    Workshop.rooms.forEach((room,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=(room.zoneIndex+1)+'·'+String(index%20+1).padStart(2,'0');
      button.title=room.zone+' · Room '+(index%20+1)+' · '+room.name;
      button.setAttribute('aria-label',button.title);
      button.onclick=()=>{
        campaignCheckpoint??={...checkpoint};
        checkpoint={level:index,rebuilds:0,recordedScrap:false,cleared:index};
        stage.classList.add('testing');
        levelSelect.close();soundStart();loadLevel(index,index===0);
      };
      grid.append(button);
    });
    function openSelect(){
      keysUp();
      for(const [i,button] of Array.from(grid.children).entries()){
        if(i===state.index)button.setAttribute('aria-current','true');
        else button.removeAttribute('aria-current');
      }
      back.hidden=!campaignCheckpoint;
      levelSelect.showModal();grid.children[state.index].focus({preventScroll:true});
    }
    for(const button of [$('debug'),$('panelDebug')]){
      button.hidden=false;button.onclick=openSelect;
    }
    $('closeSelect').onclick=()=>levelSelect.close();
    levelSelect.addEventListener('close',()=>{
      if(!dialog && mode!=='title')canvas.focus({preventScroll:true});
    });
    back.onclick=()=>{
      checkpoint=campaignCheckpoint;campaignCheckpoint=null;
      stage.classList.remove('testing');levelSelect.close();loadLevel(checkpoint.level,checkpoint.level===0);
    };
  }
  const jumpKeys=['KeyW','Space','ArrowUp'];
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||levelSelect.open)return;
    if((e.code==='Enter'||e.code==='Space')&&e.target.closest?.('button'))return;
    if(dialog&&e.code==='Tab'){
      const buttons=[...$('veil').querySelectorAll('button')].filter(b=>b.offsetParent!==null);
      if(buttons.length){const i=buttons.indexOf(document.activeElement);buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();e.preventDefault();}
      return;
    }
    if(e.code==='Escape'||e.key==='?'){e.preventDefault();if(!e.repeat){if(dialog==='help')closeDialog();else if(!dialog&&(mode==='play'||mode==='intro'||mode==='title'))showDialog('help');}return;}
    if(e.code==='KeyM'){if(!e.repeat)toggleSound();return;}
    if(dialog){
      if(dialog==='retry'&&e.code==='KeyR'){e.preventDefault();if(!e.repeat)accept();}
      return;
    }
    if(mode==='title'&&(e.code==='Enter'||e.code==='Space')&&e.target!==$('help')){
      e.preventDefault();if(!e.repeat)begin();return;
    }
    if(mode==='play'&&e.code==='KeyR'){e.preventDefault();if(!e.repeat)scrapQueued=true;return;}
    if(!['KeyA','ArrowLeft','KeyD','ArrowRight',...jumpKeys].includes(e.code)||mode!=='play')return;
    e.preventDefault();if(!e.repeat){keys.add(e.code);soundStart();if(jumpKeys.includes(e.code))queued=true;}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',keysUp);
  document.addEventListener('visibilitychange',()=>{
    keysUp();last=performance.now();acc=0;
    if(document.hidden&&!dialog&&!levelSelect.open&&(mode==='play'||mode==='intro'))showDialog('help');
  });
  canvas.addEventListener('pointerdown',()=>{canvas.focus({preventScroll:true});soundStart();});
  document.querySelectorAll('.pad').forEach(b=>{
    b.addEventListener('pointerdown',e=>{
      if(mode!=='play'||dialog)return;e.preventDefault();soundStart();b.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,b.dataset.key);b.classList.add('pressed');if(b.dataset.key==='jump')queued=true;
    });
    function release(e){fingers.delete(e.pointerId);if(![...fingers.values()].includes(b.dataset.key))b.classList.remove('pressed');}
    b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);
    b.addEventListener('contextmenu',e=>e.preventDefault());
  });
  function drive(){
    const pressed=[...fingers.values()];
    return Number(keys.has('KeyD')||keys.has('ArrowRight')||pressed.includes('right'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')||pressed.includes('left'));
  }
  function pose(){
    const p=state.player;
    return {x:p.x,y:p.y,facing:p.facing,wheel:p.wheel,time,mode:mode==='clear'?'win':p.ground?(Math.abs(p.vx)>13?'run':'idle'):p.vy<0?'rise':'fall',
      squash:p.windup>0?Math.sin(Math.PI/2*(1-p.windup/.060))*.95:p.landing/.115*.6,lean:p.vx*.00023,blink:(time+1.4)%3.95<.11};
  }
  function burst(x,y,n){
    for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*150,vy:-30-Math.random()*120,life:.32+Math.random()*.34,r:1+Math.random()*2});
  }
  function effects(){
    if(debris.length){
      const floor=Workshop.solids(state);
      PipArt.updateDebris(debris,STEP,(x,oldY,newY)=>{
        let top=Infinity;for(const b of floor)if(x>b.x&&x<b.x+b.w&&oldY<=b.y+1&&newY>=b.y)top=Math.min(top,b.y);
        return top;
      });
      debris=debris.filter(p=>p.age<FADE);
    }
    for(const d of particles){d.life-=STEP;d.x+=d.vx*STEP;d.y+=d.vy*STEP;d.vy+=200*STEP;}
    particles=particles.filter(d=>d.life>0);
  }
  function step(){
    if(levelSelect.open||dialog==='help'||mode==='complete')return;
    time+=STEP;
    if(mode==='title')return;
    if(mode==='intro'){
      intro+=STEP;
      if(intro>=INTRO){setMode('play');keysUp();}
      return;
    }
    Workshop.tick(state,{dir:drive(),jump:queued,scrap:scrapQueued},STEP);
    queued=false;scrapQueued=false;
    for(const e of state.events){
      sfx(e);
      const p=state.player;
      if(e==='death'){
        debris=PipArt.breakApart(pose(),p.vx,p.vy);burst(p.x,p.y-17,18);checkpoint.rebuilds++;checkpoint.recordedScrap=true;save();keysUp();setMode('dead');
      }else if(e==='scan'){setMode('scan');keysUp();}
      else if(e==='crumble'){
        const [x,y]=state.room.fakeExit, [gx,gy]=state.room.exit;
        burst(x,y-35,23);burst(gx,gy-60,21);
        $('announce').textContent='The exit collapsed. Another door has powered up across the room.';
      }
      else if(e==='clear'){setMode('clear');keysUp();burst(p.x,p.y-25,24);}
      else if(e==='jump'||e==='land'||e==='spring')burst(p.x,p.y,5);
    }
    effects();hud();
    if(mode==='dead'&&state.phaseTime>.36&&!dialog)showDialog('retry');
    if(mode==='clear'&&state.phaseTime>=.84){
      if(!campaignCheckpoint)checkpoint.cleared=Math.max(checkpoint.cleared,state.index+1);
      if(state.index<Workshop.rooms.length-1)loadLevel(state.index+1);
      else{save();setMode('complete');showDialog('complete');}
    }
  }
  function size(){
    const rect=stage.getBoundingClientRect();width=rect.width;height=rect.height;
    dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    view=ZoneArt.worldBox(width,height);render();
  }
  function render(){
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width,height);
    ZoneArt.atmosphere(c,width,height,time,state.index%20>=10);
    c.translate(view.x,view.y);c.scale(view.scale,view.scale);
    ZoneArt.department(c,state.room.zoneIndex,state.room.accent);
    FactoryArt.draw(c,state,time,view.bottom);
    const opening=state.index===0;
    const hazards=Workshop.hazards(state);
    if(opening&&(mode==='title'||mode==='intro')){
      // The cutscene ends on the first simulation pose. Retry starts there directly.
      const head=hazards.find(h=>h.kind==='ram');
      if(head)head.y-=80*(1-Math.min(1,intro/INTRO));
    }
    if(opening)ZoneArt.heap(c,false,mode==='intro'?intro:0);
    HazardArt.draw(c,hazards,time,view.top);
    if(mode!=='dead'){
      const p=pose();
      if(opening&&(mode==='title'||mode==='intro')){
        const f=Workshop.clamp((intro-.49)/.82,0,1);
        p.y+=25*(1-f)-46*Math.sin(Math.PI*f);p.mode=f>0&&f<1?(f<.5?'rise':'fall'):'idle';p.blink=intro<.38;p.squash=intro>.34&&intro<.54?.85:0;
      }
      c.save();
      if(opening&&(mode==='title'||mode==='intro')){c.beginPath();c.rect(0,view.top,Workshop.W,343-view.top);c.clip();}
      if(state.player.ground&&mode!=='intro'){c.fillStyle='#27152043';c.beginPath();c.ellipse(p.x,state.player.y,16,2.9,0,0,Math.PI*2);c.fill();}
      PipArt.draw(c,p);c.restore();
    }
    if(opening){ZoneArt.heap(c,true);if(mode==='intro')ZoneArt.looseScrap(c,intro);}
    if(mode==='scan'){
      const [x,y]=state.room.exit, f=state.phaseTime/.42,beamY=y-64+f*59;
      c.fillStyle='rgba(255,92,67,'+(.10+f*.18)+')';c.fillRect(x-30,y-74,60,74);
      c.fillStyle='#ff734a';c.fillRect(x-30,beamY-2,60,5);c.fillStyle='#fff4be';c.fillRect(x-30,beamY,60,1.6);
    }
    if(debris.length){
      c.save();c.globalAlpha=Workshop.clamp((FADE-debris[0].age)/(.8*FADE),0,1);
      PipArt.drawDebris(c,debris);c.restore();
    }
    for(const d of particles){c.globalAlpha=Math.min(1,d.life*3);c.fillStyle='#ffcd82';c.fillRect(d.x,d.y,d.r,d.r);}c.globalAlpha=1;
    if(mode==='clear'){
      const [x,y]=state.room.exit;c.textAlign='center';c.font='italic 900 21px BarlowBlack, sans-serif';
      c.strokeStyle='#331e29';c.lineWidth=4;c.strokeText('CLEAR',x,y-117);c.fillStyle='#ffe6aa';c.fillText('CLEAR',x,y-117);
    }
  }
  function frame(now){
    acc+=Math.min(.085,Math.max(0,(now-last)/1000));last=now;
    while(acc>=STEP){step();acc-=STEP;}
    render();requestAnimationFrame(frame);
  }
  new ResizeObserver(size).observe(stage);size();hud();requestAnimationFrame(frame);
  void (async()=>{
    try{
      checkpoint=(await progress.load())??checkpoint;
      writable=true;
    }catch{
      $('announce').textContent='Campaign progress could not be loaded.';
    }
    state=Workshop.load(checkpoint.level,checkpoint.recordedScrap);
    $('backdrop').classList.toggle('night',state.index%20>=10);
    if(checkpoint.level>0)$('begin').querySelector('span').textContent='Continue escape';
    ready=true;
    $('begin').disabled=false;
    hud();
  })();
})();
