(async () => {
  const D=window.XenoData,R=window.XenoRun,$=id=>document.getElementById(id),I=window.icon;
  const { gameId, store } = window.XenoSaves;
  const pad=n=>String(n).padStart(2,'0');
  const time=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60));
  const role=u=>'<span class="role '+u.role.toLowerCase()+'">'+I(u.role.toLowerCase(),12)+u.role+'</span>';
  const biomass=n=>'<span class="wallettext">'+I('shards',14)+n+'</span>';
  const total=s=>Object.values(s.army).reduce((a,b)=>a+b,0);
  const maxBrood=R.capacity;
  const pulseNames=['Apex rupture','Restorative crystal pulse','Corrosive vent','Ossuary tremor','Gravity well','Caldera eruption','Tidal surge','Ash vent','Synaptic shock','Nest rupture'];
  const terrainNotes=['Spore beds provide open ground.','Crystal pulses restore organisms in their radius.','Corrosive vents damage both armies.','Ground tremors briefly stun organisms.','Gravity wells pull organisms inward and stun them.','Caldera eruptions scorch both armies.','Tidal surges scatter packed ranks.','Ash vents sear both broods.','Fault pulses stun for two seconds.','Nest ruptures take almost a quarter of an organism’s vitality.'];
  let loaded, canSave=false;
  try {
    loaded=await store.load();
    canSave=true;
  } catch(error) {
    $('saveStatus').textContent='Session only · saved progress could not be read';
    console.warn('Xeno Bellum progress storage:',error);
  }
  let save=loaded?R.resumeSave(loaded):R.fresh(),view='battle',filter='All',batch=1,dirty=false;
  const localProfileStamps=new Set([save.profileStamp]);
  const lab={page:'Organs',selected:'Melee0',strain:3};
  let resetBackup=null;
  let battle,renderer,lastHud=-1,toastTimer,modalType='',autoPaused=false;
  document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=I(el.dataset.icon);});
  const modal=$('modal');
  function persist(){
    $('balance').textContent=save.bio.toLocaleString();$('shards').textContent=save.shards.toLocaleString();dirty=false;
    if(!canSave)return;
    void store.save(save).then(
      ()=>$('saveStatus').textContent='Local save active',
      error=>{
        $('saveStatus').textContent='Progress could not be saved · reload to retry';
        console.warn('Xeno Bellum progress storage:',error);
      },
    );
  }
  window.addEventListener('storage',event=>{
    if(event.key!=='aumora:save:v1:'+gameId||!event.newValue)return;
    let incoming;
    try{incoming=JSON.parse(event.newValue);}catch{return;}
    if(incoming?.gameId!==gameId||incoming.format!==1)return;
    // The host's storage event also arrives in the iframe that initiated the write.
    if(incoming.deleted||(incoming.version===3&&incoming.data&&!localProfileStamps.has(incoming.data.profileStamp))){
      dirty=false;window.location.reload();
    }
  });
  function toast(message){$('toast').textContent=message;$('toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),2400);}
  function cue(name,options){window.XenoAudio?.play(name,options);}
  function activateAudio(){window.XenoAudio?.unlock();}
  document.addEventListener('pointerdown',activateAudio,{capture:true});
  document.addEventListener('keydown',activateAudio,{capture:true});
  window.addEventListener('pagehide',()=>{if(dirty)persist();});
  const live=()=>battle&&['battle','paused'].includes(battle.state);
  function showDialog(type,tag,title,body,closable=true){
    if(!modal.open && battle?.state==='battle'){battle.pause();autoPaused=true;}
    modalType=type;
    $('modalBody').innerHTML='<div class="modalhead"><div><div class="eyebrow">'+tag+'</div><h2>'+title+'</h2></div>'+
      (closable?'<button data-act="close" class="square" aria-label="Close dialog">'+I('close',16)+'</button>':'')+'</div>'+body;
    modal.setAttribute('aria-label',title);if(!modal.open)modal.showModal();
  }
  function closeDialog(){
    if(!modal.open)return;modal.close();modalType='';
    if(autoPaused&&battle?.state==='paused'&&view==='battle')battle.pause();autoPaused=false;
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();if(modalType!=='result')closeDialog();});
  modal.addEventListener('click',e=>{if(e.target===modal&&modalType!=='result'){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog();}});
  function refreshSound(){window.XenoAudio?.setEnabled(save.sound);$('sound').innerHTML=I(save.sound?'sound':'mute');$('sound').setAttribute('aria-label',save.sound?'Mute sound':'Enable sound');$('sound').title=save.sound?'Mute sound':'Enable sound';}
  function newBattle(){battle=new XenoBattle(save,handleBattle);renderer?.setBattle(battle);lastHud=-1;drawBattle();}
  function drawBattle(){
    const m=battle.m;
    $('campaignLabel').textContent='CAMPAIGN  /  SECTOR '+pad(m.chapter+1);
    $('difficultyButton').textContent=D.difficulties[save.difficulty].label;
    $('sectorName').textContent=m.sector[0];
    $('objectiveName').textContent=m.name;$('objectiveName').title=m.brief;
    $('terrain').classList.toggle('first-biome',m.chapter===0);
    $('terrain').style.backgroundImage=m.chapter?'url(assets/sector-'+m.chapter+'.webp), url(assets/terrain.webp)':'url(assets/terrain.webp)';
    $('encounterNo').innerHTML=pad(m.n)+' <small>/ '+D.totalEncounters+'</small>';
    const entries=Object.entries(save.army).filter(([,n])=>n>0);
    const countRoles={};
    for(const id of D.enemyList(m.n,save.difficulty)){const r=D.units[id].role;countRoles[r]=(countRoles[r]||0)+1;}
    const main=Object.keys(countRoles).sort((a,b)=>countRoles[b]-countRoles[a])[0];
    $('scoutText').textContent=(m.mega?'Hive Empress':m.boss?'Sovereign':m.miniboss?'Champion':main+' host')+' · Scout';
    $('strainCount').textContent=pad(entries.length);
    $('armyList').innerHTML=entries.map(([id,count])=>{
      const u=D.units[id];return '<button class="unitrow" data-act="unit" data-id="'+id+'"><span class="unitpic"><img src="assets/units/'+id+'.webp" alt=""></span><span class="unittext"><b>'+u.name+'</b>'+role(u)+'<small class="linehint">'+R.line(save,+id)+' line</small></span><span class="quantity"><span>×</span>'+count+'</span></button>';
    }).join('');
    $('buffStatus').hidden=!save.buff;
    $('buffStatus').textContent=save.buff?R.buffs[save.buff].name+' · primed':'';
    $('formations').innerHTML=['Line','Wedge','Spread'].map(f=>'<button data-formation="'+f+'" class="'+(save.formation===f?'active':'')+'" aria-pressed="'+(save.formation===f)+'">'+I(f.toLowerCase(),16)+f+'</button>').join('');
    $('powerGrid').innerHTML=D.powers.map((p,i)=>{
      const locked=!R.hasPower(save,i);
      const hint=locked?'Unlock in Evolution for '+p.helix+' Helix':p.description;
      return '<button class="powercard'+(locked?' locked':'')+'" data-power="'+i+'" style="--tone:'+p.color+'" title="'+hint+'"><img src="assets/'+p.id+'.webp" alt=""><span class="powertext"><strong>'+(locked?I('lock',12)+' ':'')+p.name+'</strong><small id="powerLabel'+i+'"></small></span><kbd class="powerkey">'+(i+1)+'</kbd><i class="timerline"></i></button>';
    }).join('');
    document.querySelectorAll('[data-field-power]').forEach(btn=>{
      const i=Number(btn.dataset.fieldPower),p=D.powers[i],locked=!R.hasPower(save,i);
      btn.innerHTML=(locked?I('lock',12)+' ':'')+['Acid','Rift','Surge'][i];
      btn.title=locked?p.name+' · unlock for '+p.helix+' Helix':p.name;
      btn.setAttribute('aria-label',btn.title);
    });
    hud(true);
  }
  function hud(force=false){
    if(!battle)return;
    const tick=Math.floor(battle.clock*8);
    if(!force&&tick===lastHud)return;lastHud=tick;
    const b=battle;if(dirty)persist();
    $('allyCount').innerHTML=pad(b.counts[0])+' <small>UNITS</small>';$('enemyCount').innerHTML=pad(b.counts[1])+' <small>UNITS</small>';
    const health=[0,0],max=[0,0];b.units.forEach(u=>{health[u.team]+=u.hp;max[u.team]+=u.maxHp;});
    $('allyHp').style.width=(100*health[0]/Math.max(1,max[0]))+'%';$('enemyHp').style.width=(100*health[1]/max[1])+'%';
    $('battleClock').textContent=time(b.clock);$('speed').textContent=b.speed+'×';
    $('objectiveName').textContent=b.hazard?pulseNames[b.m.chapter]+' · '+Math.ceil(b.hazard.t)+'s':b.m.name;
    const l=b.leader;
    $('leaderHud').hidden=!l||!l.hp;
    if(l){
      $('leaderLabel').textContent=b.m.mega?'Hive Empress · Phase '+b.broodPhase+'/3':b.m.boss?'Sovereign':'Champion';$('leaderName').textContent=b.m.name;
      $('leaderHealth').style.width=(100*l.hp/l.maxHp)+'%';
      $('leaderAction').textContent=b.bossCast?b.bossCast.kind+' · '+b.bossCast.t.toFixed(1)+' s':l.enraged?'Enraged':b.m.spell;
    }
    $('rallyLabel').textContent=b.rallyCooldown>0?Math.ceil(b.rallyCooldown)+'s':'Reposition';
    $('rally').classList.toggle('aimed',b.aim===3);
    $('manage').disabled=b.state!=='ready'||save.complete;
    $('phaseText').textContent=({ready:'Deployment phase',battle:'Combat live',paused:'Combat paused',won:'Sector secured',lost:'Brood defeated'})[b.state];
    $('phaseText').parentElement.classList.toggle('fighting',b.state==='battle');
    $('pauseBanner').hidden=b.state!=='paused';$('aimHint').hidden=b.aim<0;
    if(b.aim>=0)$('aimHint').textContent=b.aim===3?'Select rally point':'Select impact zone · '+D.powers[b.aim].name;
    $('field').classList.toggle('aim',b.aim>=0);
    const btnText=({ready:'Begin battle',battle:'Pause battle',paused:'Resume battle',won:'Battle report',lost:'Battle report'})[b.state];
    $('start').innerHTML=I(b.state==='battle'?'pause':b.state==='won'||b.state==='lost'?'flag':'play',16)+btnText;
    $('fieldStart').innerHTML=I(b.state==='battle'?'pause':'play',14);$('fieldStart').setAttribute('aria-label',btnText);
    $('powerGuide').textContent=live()?'Select a power · click terrain to target':'Available during combat';
    document.querySelectorAll('[data-power]').forEach((btn,i)=>{
      const cd=b.cool[i],p=D.powers[i];
      btn.classList.toggle('aimed',b.aim===i);btn.classList.toggle('cool',cd>0);
      $('powerLabel'+i).textContent=!R.hasPower(save,i)?'Unlock · '+p.helix+' Helix':cd>0?'Recharging · '+Math.ceil(cd)+'s':p.short+' · '+p.cd+'s cooldown';
      btn.querySelector('.timerline').style.width=cd>0?((1-cd/p.cd)*100)+'%':'0';
    });
    document.querySelectorAll('[data-formation]').forEach(el=>el.disabled=b.state!=='ready');
  }
  function startButton(){
    if(modal.open)return;
    if(battle.state==='ready'){
      if(save.complete){newRunDialog();return;}
      if(!R.total(save)){toast('Spawn an organism or choose Replay Encounter');openRecruit();return;}
      resetBackup=null;save.active=true;persist();cue('deploy');battle.begin();
    }
    else if(live())battle.pause();
    else resultDialog(battle.state==='won');
    hud(true);
  }
  function handleBattle(event,value){
    if(event==='attack'||event==='splash'||event==='death'){
      if(event==='death'&&!value.team&&save.active){
        save.army[value.id]=Math.max(0,(save.army[value.id]||0)-1);dirty=true;
      }
      const type=event==='death'?'death':event==='splash'?'acid':value.role==='Psionic'?'psychic':value.role==='Flying'?'wing':value.range>65?'spine':'melee';
      cue(type,{x:value.x/1000,heavy:value.large||value.elite});return;
    }
    if(event==='finish'){
      document.querySelector('.arena').classList.remove('theater');
      if(R.finish(save,battle,value))persist();
      cue(value?'victory':'defeat');hud(true);resultDialog();return;
    }
    if(event==='cast')cue(['power-acid','power-psi','power-frenzy'][value]);
    if(event==='warning')cue('psychic',{heavy:true});
    if(event==='interrupt'){toast('Cast interrupted');cue('power-psi');}
    if(event==='rally')cue('deploy');
    if(event==='hivebreak')toast('Hive link severed · surviving hostiles weakened');
    if(event==='phase')toast('The Empress molts · phase '+value);
    if(event==='reinforcements')toast('Brood breach · '+value+' more hostiles');
    if(event==='disrupt')toast('Rift disrupted the incoming pulse');
    hud(true);
  }
  function resultDialog(){
    const p=save.pending;if(!p)return;
    autoPaused=false;
    const title=p.interrupted?'Encounter interrupted':p.won?(p.n===D.totalEncounters?'The First Hive falls':'Ground secured'):'Brood extinguished';
    const details=p.interrupted?'The surviving organisms were withdrawn. The encounter infusion has been consumed.':
      p.won?'Surviving organisms have healed. Fallen organisms have been removed from the brood.':
      'This deployment was lost. Return to the checkpoint to try a different spawn order or battle line.';
    const stats='<div class="facts"><div class="fact"><span>Survived</span><b>'+p.alive+'</b></div>'+
      (p.interrupted?'':'<div class="fact"><span>Lost</span><b>'+p.lost+'</b></div>')+
      (p.won?'<div class="fact"><span>Biomass</span><b>+'+p.earned+'</b></div><div class="fact"><span>Helix</span><b>+'+p.shards+'</b></div>':'')+'</div>';
    const action=p.won?'<button class="primary" data-act="continue">'+I('map')+(save.complete?'Return to the atlas':'Continue to wave '+pad(save.selected))+'</button>':
      '<button class="primary" data-act="loadCheckpoint" data-id="'+p.n+'">'+I('flag')+'Replay Encounter</button>'+
      (p.interrupted&&p.alive?'<button class="outline" data-act="continue">Keep surviving brood</button>':'');
    showDialog('result','WAVE '+pad(p.n)+'  /  '+(p.won?'AFTER ACTION':'BROOD REPORT'),title,stats+'<p class="bodycopy">'+details+'</p><div class="modalactions">'+action+'</div>',false);
  }
  function continueRun(){
    if(!save.pending)return;
    save.pending=null;persist();closeDialog();newBattle();navigate('map');
  }
  function loadCheckpoint(n){
    if(!R.restore(save,n))return;
    persist();autoPaused=false;closeDialog();newBattle();navigate('battle');toast('Wave '+pad(n)+' ready to replay');
  }
  function confirmCheckpoint(n){
    const cp=save.checkpoints[n];if(!cp||live())return;
    showDialog('restore','RUN '+pad(save.run),'Replay Encounter', '<p class="bodycopy">Replay wave '+pad(n)+' with the brood and '+cp.bio+' biomass banked before this wave. Later spending and campaign progress in this run will be rewound. Your helix shards, sequenced strains and research carry over.</p><div class="modalactions"><button class="primary" data-act="loadCheckpoint" data-id="'+n+'">Replay Encounter</button><button class="outline" data-act="close">Cancel</button></div>');
  }
  function newRunDialog(){
    showDialog('newrun','HATCHERY','Found a new brood?', '<p class="bodycopy">Start wave 01 with five basic organisms and '+R.starterBiomass(save)+' biomass. This replaces the current run and its checkpoints. Your '+save.shards+' helix shards, sequenced strains and research carry over.</p><div class="modalactions"><button class="primary" data-act="newRun">Found brood</button><button class="outline" data-act="close">Cancel</button></div>');
  }
  function showUnit(id){
    const u=D.units[id];if(!u)return;
    const st=D.speciesStats(id,save),known=R.has(save,id),own=save.army[id]||0,price=R.spawnPrice(save,id);
    showDialog('unit','SPECIMEN '+pad(id+1),u.name,'<div class="specimen"><img src="assets/units/'+id+'.webp" alt=""><div>'+role(u)+'<h3>'+u.trait+'</h3><p class="bodycopy">'+u.description+'</p></div></div>'+
      '<div class="facts">'+[['Vitality',st.hp],['Damage',st.attack],['Reach',Math.round(st.range)]].map(([k,v])=>'<div class="fact"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div><div class="modalactions">'+
      (known?'<button class="primary" data-act="buy" data-id="'+id+'" data-qty="1" '+(live()||save.complete||save.bio<price||total(save)>=maxBrood?'disabled':'')+'>Spawn · '+price+' biomass</button><button class="outline" data-act="strainLab" data-id="'+id+'">Strain mutations</button>':'<button class="primary" data-act="showSequence" data-id="'+id+'">Inspect lineage</button>')+
      (own&&!live()&&!save.complete?'<button class="outline" data-act="recycle" data-id="'+id+'">Recycle one · +'+Math.floor(u.cost/2)+'</button>':'')+'</div>');
  }
  function openRecruit(){
    const unlocked=D.units.filter(u=>R.has(save,u.id));
    const rows=unlocked.map(u=>{
      const price=R.spawnPrice(save,u.id,batch),owned=save.army[u.id]||0;
      const disabled=save.bio<price||live()||save.complete||total(save)+batch>maxBrood;
      return '<div class="dialogrow spawnrow"><img src="assets/units/'+u.id+'.webp" alt=""><div><b>'+u.name+'</b>'+role(u)+'<small>'+owned+' deployed · '+(R.starters.includes(u.id)?'Basic':'Advanced')+'</small></div><button data-act="buy" data-id="'+u.id+'" data-qty="'+batch+'" class="spawnbutton" '+(disabled?'disabled':'')+' aria-label="Spawn '+batch+' '+u.name+' for '+price+' biomass">'+I('plus',13)+'Spawn · '+price.toLocaleString()+'</button></div>';
    }).join('');
    showDialog('recruit','HATCHERY  /  WAVE '+pad(save.selected),'Spawn organisms',
      '<div class="hatchledger"><span>'+biomass(save.bio)+' biomass</span><span>'+total(save)+' / '+maxBrood+' organisms</span></div>'+
      '<div class="filterbar hatchbatch"><span>Spawn batch</span>'+[1,5,10].map(q=>'<button class="'+(q===batch?'active':'')+'" data-batch="'+q+'">×'+q+'</button>').join('')+'</div>'+
      '<div class="dialoglist">'+rows+'</div><p class="bodycopy pricenote">Each living copy raises its species’ price. Growth turns exponential after 5 basic or 3 advanced organisms.</p><div class="modalactions"><button class="outline" data-act="lineages">'+I('tree')+'Sequence more strains</button></div>');
  }
  function buy(id,qty){
    if(live()||!R.buy(save,id,qty))return;
    persist();newBattle();cue('hatch');if(modalType==='recruit')openRecruit();else showUnit(id);
    toast(qty+' '+D.units[id].name+' spawned');
  }
  function deployment(){
    const owned=D.units.filter(u=>save.army[u.id]>0);
    const shapes='<div class="mobile-orders"><div class="rosterlabel">Formation</div><div class="orderstrip">'+['Line','Wedge','Spread'].map(f=>'<button data-shape="'+f+'" aria-pressed="'+(save.formation===f)+'" '+(live()?'disabled':'')+'>'+I(f.toLowerCase(),13)+' '+f+'</button>').join('')+'</div></div>';
    showDialog('deployment','FIELD ORDERS','Battle orders',shapes+'<div class="rosterlabel">Target priority</div><div class="orderstrip">'+['Nearest','Hunt shooters','Focus leader'].map(k=>'<button data-order="'+k+'" aria-pressed="'+((save.order||'Nearest')===k)+'" '+(live()?'disabled':'')+'>'+k+'</button>').join('')+'</div><p class="bodycopy">The front rank advances first. Rear ranks hold behind it and fire from reach. Hollowhorns and Carapace Oxen draw nearby attackers when stationed in front.</p><div class="dialoglist">'+owned.map(u=>
      '<div class="dialogrow linerow"><img src="assets/units/'+u.id+'.webp" alt=""><div><b>'+u.name+'</b><small>×'+save.army[u.id]+'</small></div><div class="lineswitch">'+['Rear','Middle','Front'].map(l=>'<button class="'+(R.line(save,u.id)===l?'active':'')+'" data-line="'+l+'" data-id="'+u.id+'" '+(live()?'disabled':'')+'>'+l+'</button>').join('')+'</div></div>').join('')+'</div>');
  }
  function provisions(){
    showDialog('provisions','HATCHERY  /  '+save.bio+' BIOMASS','Encounter infusions','<p class="bodycopy">Prime one army-wide infusion for wave '+pad(save.selected)+'. It expires when this encounter ends.</p><div class="dialoglist">'+Object.entries(R.buffs).map(([k,b])=>
      '<div class="dialogrow"><span class="infuseicon">'+I(b.icon==='shield'?'bug':b.icon,23)+'</span><div><b>'+b.name+'</b><small>'+b.effect+'</small></div><button class="outline" data-act="infuse" data-key="'+k+'" '+(live()||save.buff||save.complete||save.bio<R.buffCost(save,k)?'disabled':'')+'>'+(save.buff===k?'Primed':biomass(R.buffCost(save,k)))+'</button></div>').join('')+'</div>');
  }
  function navigate(target){
    if(save.pending){resultDialog();return;}
    if(!['battle','evolution','bestiary','map'].includes(target))return;
    if(target!=='battle'&&battle.state==='battle')battle.pause();
    if(modal.open){autoPaused=false;closeDialog();}
    document.querySelector('.arena').classList.remove('theater');
    view=target;document.body.dataset.view=target;$('battleView').hidden=view!=='battle';$('otherView').hidden=view==='battle';
    document.querySelectorAll('nav [data-nav]').forEach(b=>{const active=b.dataset.nav===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    if(view==='battle'){hud(true);}else renderView();
    window.scrollTo(0,0);
  }
  function sectionHead(tag,name){return '<div class="pagehead"><div><div class="eyebrow"><span class="headmark"></span>'+tag+'</div><h1>'+name+'</h1></div><button data-nav="battle" class="outline">'+I('left',15)+'Battlefront</button></div>';}
  function mapView(){
    const m=D.mission(save.selected,save.difficulty);
    const action=save.complete?'<button class="primary" data-act="askNewRun">Found new brood</button>':'<button class="spawnbutton" data-act="mapSpawn">'+I('plus',15)+'Spawn</button><button class="outline" data-nav="battle">Prepare '+pad(m.n)+' '+I('battle',14)+'</button>';
    return XenoMap.render(save,XenoMap.focus(save))+'<div class="pagehead atlashead"><div class="eyebrow">SECTOR '+D.roman[m.chapter]+' &nbsp;/&nbsp; WAVE '+pad(m.n)+' OF '+D.totalEncounters+'</div><h1>'+m.sector[0]+'</h1><div class="mapactions"><button class="outline" data-act="difficulty" aria-label="Change campaign difficulty">'+D.difficulties[save.difficulty].label+'</button>'+action+'</div></div>';
  }
  function inspectMission(n){
    const m=D.mission(n,save.difficulty),cp=save.checkpoints[n],current=n===save.selected&&!save.complete,known=Boolean(save.cleared[n]||current);
    if(!known)return;
    const hazard=m.leaderId!==null?m.spell+'. '+m.spellInfo+(R.hasPower(save,1)?' Hit the caster or impact zone with Psionic Rift to interrupt.':' Rally outside the warning circle before impact.'):terrainNotes[m.chapter];
    const targets={Melee:'flyers',Ranged:'melee',Flying:'shooters',Psionic:'long-range fire'};
    const counts=D.enemyList(n,save.difficulty).reduce((out,id)=>{const r=D.units[id].role;out[r]=(out[r]||0)+1;return out;},{});
    const scouting=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
    const intel='<div class="intel">'+scouting.map(([r,v])=>'<span>'+I(r.toLowerCase(),13)+' '+v+' '+r+'</span>').join('')+'</div><p class="bodycopy">Bring '+targets[scouting[0][0]]+' against their '+scouting[0][0].toLowerCase()+' core.</p>';
    const actions=current&&view!=='battle'?'<button class="primary" data-nav="battle">Prepare wave '+pad(n)+'</button>':'';
    const rewind=cp?'<button class="outline" data-act="confirmCheckpoint" data-id="'+n+'" '+(live()?'disabled':'')+'>Replay Encounter</button>':'';
    showDialog('mission','WAVE '+pad(n)+'  /  '+m.sector[0],m.name,'<p class="bodycopy">'+m.brief+' '+hazard+'</p>'+intel+'<div class="facts">'+[['Hostiles',m.count],['Biomass',R.reward(n)],['Helix',save.awarded[n]?'Claimed':R.shardReward(n)]].map(([k,v])=>'<div class="fact"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>'+
    (known?'':'<p class="bodycopy">Reach wave '+pad(n)+' to deploy here.</p>')+'<div class="modalactions">'+actions+rewind+'</div>');
  }
  function bestiaryView(){
    return sectionHead('FIELD ARCHIVE  /  20 STRAINS','Bestiary')+'<div class="filterbar">'+['All',...D.roles].map(v=>'<button data-filter="'+v+'" class="'+(filter===v?'active':'')+'">'+v+'</button>').join('')+'</div><div class="bestiarygrid">'+D.units.filter(u=>filter==='All'||D.categories(u).includes(filter)).map(u=>'<button class="beastcard '+(R.has(save,u.id)?'sequenced':'locked')+'" data-act="unit" data-id="'+u.id+'"><img src="assets/units/'+u.id+'.webp" loading="lazy" alt=""><div class="cardline">'+role(u)+'<small>'+(!R.has(save,u.id)?I('lock',11)+' UNSEQUENCED':'SEQUENCED')+'</small></div><h3>'+u.name+'</h3></button>').join('')+'</div>';
  }
  function renderView(){
    const scroll=view==='evolution'?document.querySelector('.lab-scroll')?.scrollLeft||0:0;
    $('otherView').innerHTML=view==='map'?mapView():view==='evolution'?sectionHead('HERITABLE RESEARCH','Evolution lab')+XenoLab.render(save,lab,live()):bestiaryView();
    if(view==='map')XenoMap.mount(save);
    if(view==='evolution')document.querySelector('.lab-scroll').scrollLeft=scroll;
  }
  function research(k){
    if(live()||save.pending||!R.research(save,k))return;
    persist();newBattle();renderView();cue('research');toast(R.nodes[k].name+(R.nodes[k].max===1?' unlocked':' · rank '+save.tech[k]));
  }
  function resetCommander(undo=false){
    if(undo&&!resetBackup)return;
    if(!undo)resetBackup=structuredClone(save);
    if(undo){save=R.resumeSave(resetBackup);resetBackup=null;}
    else save=R.fresh();
    save.profileStamp=crypto.randomUUID?.()||String(Date.now());dirty=false;batch=1;
    localProfileStamps.add(save.profileStamp);
    autoPaused=false;closeDialog();refreshSound();persist();newBattle();navigate('map');
    toast(undo?'Commander recovered':'Fresh brood founded');
  }
  function settings(){
    const options=Object.entries(D.difficulties).map(([id,mode])=>
      '<option value="'+id+'" '+(save.difficulty===id?'selected':'')+'>'+mode.label+'</option>').join('');
    const mode='<label class="settingrow"><span><b>Campaign difficulty</b><small>'+
      (live()?'Available between encounters.':'Changes hostile strength and swarm size on the next deployment.')+
      '</small></span><select id="campaignDifficulty" '+(live()?'disabled':'')+'>'+options+'</select></label>';
    showDialog('settings','COMMAND CONSOLE','Settings',mode+[['sound','Sound effects','Attacks, deaths, powers and field orders'],['motion','Ambient motion','Creature motion and drifting spores'],['health','Unit health bars','Show vitality above individual organisms']].map(([k,title,desc])=>'<label class="settingrow"><span><b>'+title+'</b><small>'+desc+'</small></span><input type="checkbox" data-setting="'+k+'" '+(save[k]?'checked':'')+'></label>').join('')+
    '<div class="modalactions"><button data-act="guide" class="outline">'+I('book')+'How to play</button><button class="outline" data-act="currentCheckpoint">Replay Encounter</button><button class="outline" data-act="askNewRun">Found new brood</button>'+(live()?'<button class="outline" data-act="retreat">Retreat to deployment</button>':'')+'</div><div class="resetrow">'+(resetBackup?'<button class="outline" data-act="undoReset">Undo commander reset</button>':'<button class="outline" data-act="askReset">Reset commander</button>')+'</div>');
  }
  function guide(){
    showDialog('guide','FIELD MANUAL','How to play','<div class="dialoglist">'+[
      ['Spawn and deploy','Buy sequenced strains with run biomass. Set battle lines, keep tanks in front, and prime one optional infusion before deploying.'],
      ['Counter the enemy','Melee deal 35% extra damage to ranged, ranged to flyers, and flyers to melee. Psionics gain the same bonus against tanks and leaders. Use Orders to prioritize targets.'],
      ['Evade a cast','Press R, then select terrain to rally your brood. A Psionic Rift on a leader or its warning circle interrupts the cast.'],
      ['Keep them alive','Casualties are permanent within the run. Survivors return at full vitality. Press 1 for Acid Bloom. Unlock keys 2 and 3 with Helix in Evolution → Powers. Space pauses.'],
      ['Bank the spoils','Each victory banks biomass for the next encounter and awards permanent helix shards. Buy permanent ranks and unlock strains in the evolution lab.'],
      ['Replan','The atlas stores your brood and biomass before spending at each wave. Use Replay Encounter to change those purchases. Claimed helix rewards cannot be claimed twice by rewinding.'],
      ['New brood','A new run begins with five organisms and your upgraded starting biomass. It inherits your helix balance, sequenced strains and research.']
    ].map(([t,d])=>'<div class="dialogrow"><div><b>'+t+'</b><small>'+d+'</small></div></div>').join('')+'</div>');
  }
  function power(i){
    if(!R.hasPower(save,i)){
      if(battle.state==='ready'){lab.page='Powers';lab.selected=D.powers[i].id;navigate('evolution');}
      else toast(D.powers[i].name+' requires '+D.powers[i].helix+' Helix in Evolution');
      return;
    }
    if(battle.state==='ready'){
      const p=D.powers[i];showDialog('power','COMMANDER POWER  /  KEY '+(i+1),p.name,'<div class="specimen"><img src="assets/'+p.id+'.webp" alt=""><div><h3>'+p.short+'</h3><p class="bodycopy">'+p.description+'</p></div></div><p class="bodycopy">'+p.cd+' second cooldown. '+(i===2?'Activate during battle to affect your entire brood.':'Activate during battle, then select a point on the terrain.')+'</p>');return;
    }
    if(battle.state==='paused'){toast('Resume battle to cast a power');return;}
    if(!battle.cast(i)&&battle.cool[i]>0)toast(D.powers[i].name+' recharges in '+Math.ceil(battle.cool[i])+'s');
    hud(true);
  }
  function expand(){const a=document.querySelector('.arena');a.classList.toggle('theater');$('expand').setAttribute('aria-label',a.classList.contains('theater')?'Restore battlefield size':'Expand battlefield');}
  document.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el||el.disabled)return;
    if(!el.dataset.power&&!el.dataset.fieldPower)cue('ui');
    if(el.dataset.nav){navigate(el.dataset.nav);return;}
    if(el.dataset.formation&&battle.state==='ready'){save.formation=el.dataset.formation;persist();newBattle();return;}
    if(el.dataset.shape&&battle.state==='ready'){save.formation=el.dataset.shape;persist();newBattle();deployment();return;}
    if(el.dataset.order&&battle.state==='ready'){save.order=el.dataset.order;persist();newBattle();deployment();return;}
    if(el.dataset.power!==undefined){power(+el.dataset.power);return;}
    if(el.dataset.fieldPower!==undefined){power(+el.dataset.fieldPower);return;}
    if(el.dataset.filter){filter=el.dataset.filter;renderView();return;}
    if(el.dataset.batch){batch=+el.dataset.batch;openRecruit();return;}
    if(el.dataset.line&&!live()&&save.army[+el.dataset.id]>0){save.lines[+el.dataset.id]=el.dataset.line;persist();newBattle();deployment();return;}
    if(el.dataset.labPage){lab.page=el.dataset.labPage;lab.selected=lab.page==='Organs'?'Melee0':lab.page==='Lineages'?'u1':lab.page==='Powers'?'rift':'a'+lab.strain;renderView();return;}
    if(el.dataset.locus){lab.selected=el.dataset.locus;renderView();return;}
    const id=+el.dataset.id,act=el.dataset.act;
    switch(act){
      case 'mapSpawn':navigate('battle');if(!live())openRecruit();break;
      case 'scout':inspectMission(save.selected);break;
      case 'difficulty':settings();break;
      case 'askReset':showDialog('wipe','COMMANDER RECORD','Start from scratch?','<p class="bodycopy">Clear this commander’s run, Helix shards, upgrades and sequenced strains on this browser. Start wave 01 with the three basic strains. You can undo this in Settings until your first battle or reload.</p><div class="modalactions"><button class="primary" data-act="reset">Start from scratch</button><button class="outline" data-act="close">Cancel</button></div>');break;
      case 'reset':resetCommander();break;
      case 'undoReset':resetCommander(true);break;
      case 'close':closeDialog();break;
      case 'unit':showUnit(id);break;
      case 'buy':buy(id,Number(el.dataset.qty)||1);break;
      case 'recycle':if(!live()&&save.army[id]>0&&total(save)>1&&!save.pending){save.army[id]--;save.bio+=Math.floor(D.units[id].cost/2);persist();newBattle();showUnit(id);toast('Organism recycled');}break;
      case 'continue':continueRun();break;
      case 'loadCheckpoint':loadCheckpoint(id);break;
      case 'confirmCheckpoint':confirmCheckpoint(id);break;
      case 'currentCheckpoint':if(live()){toast('Withdraw before restoring a checkpoint');}else confirmCheckpoint(save.selected);break;
      case 'askNewRun':newRunDialog();break;
      case 'newRun':autoPaused=false;R.beginRun(save);persist();closeDialog();newBattle();navigate('map');break;
      case 'mission':inspectMission(id);break;
      case 'deployment':deployment();break;
      case 'provisions':provisions();break;
      case 'infuse':if(!live()&&R.provision(save,el.dataset.key)){persist();newBattle();provisions();cue('hatch');}break;
      case 'research':research(el.dataset.key);break;
      case 'sequence':if(!live()&&R.sequence(save,id)){persist();newBattle();renderView();cue('research');toast(D.units[id].name+' sequenced');}break;
      case 'lineages':lab.page='Lineages';lab.selected='u1';navigate('evolution');break;
      case 'showSequence':lab.page='Lineages';lab.selected='u'+id;navigate('evolution');break;
      case 'strainLab':lab.strain=id;lab.page='Strain mutations';lab.selected='a'+id;navigate('evolution');break;
      case 'guide':guide();break;
      case 'retreat':showDialog('retreat','ACTIVE ENCOUNTER','Retreat to deployment?','<p class="bodycopy">Withdraw the surviving organisms at full health. Fallen organisms stay lost and your infusion expires. This wave pays no rewards.</p><div class="modalactions"><button class="primary" data-act="confirmRetreat">Retreat</button><button class="outline" data-act="close">Continue battle</button></div>');break;
      case 'confirmRetreat':save.army=R.survivors(battle);save.active=false;save.buff=null;persist();autoPaused=false;closeDialog();newBattle();navigate('battle');break;
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='campaignDifficulty'&&!live()&&Object.hasOwn(D.difficulties,e.target.value)){
      save.difficulty=e.target.value;persist();newBattle();renderView();
    }
    if(e.target.dataset.setting){save[e.target.dataset.setting]=e.target.checked;persist();refreshSound();}
    if(e.target.id==='speciesSelect'){lab.strain=+e.target.value;lab.selected='a'+lab.strain;renderView();}
  });
  $('fieldStart').onclick=startButton;$('start').onclick=startButton;$('restorePrep').onclick=()=>live()?toast('Withdraw before restoring a checkpoint'):confirmCheckpoint(save.selected);$('manage').onclick=()=>live()?toast('Reinforce between encounters'):openRecruit();
  $('difficultyButton').onclick=settings;$('settings').onclick=settings;$('sound').onclick=()=>{save.sound=!save.sound;refreshSound();persist();if(save.sound)cue('ui');};
  $('speed').onclick=()=>{battle.speed=battle.speed===1?2:battle.speed===2?3:1;hud(true);};
  function rally(){
    if(battle.state==='ready'){showDialog('rally','FIELD ORDER  /  KEY R','Rally','<p class="bodycopy">Select a point during combat. The brood breaks off its attacks and moves there for two seconds while keeping its formation. Rally recharges in nine seconds.</p>');return;}
    if(!battle.cast(3))toast(battle.rallyCooldown?'Rally recharges in '+Math.ceil(battle.rallyCooldown)+'s':'Resume battle to rally');hud(true);
  }
  $('rally').onclick=rally;
  $('expand').onclick=expand;
  $('formationInfo').onclick=()=>showDialog('formation','DEPLOYMENT','Formations','<div class="dialoglist">'+[['Line','Deploy a wide frontline to intercept advancing enemies.'],['Wedge','Concentrate the vanguard at a point with shooters behind it.'],['Spread','Disperse your brood to limit splash damage and cover the flanks.']].map(([n,d])=>'<div class="dialogrow">'+I(n.toLowerCase())+'<div><b>'+n+'</b><small>'+d+'</small></div></div>').join('')+'</div>');
  document.addEventListener('keydown',e=>{
    if(modal.open||view!=='battle'||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    if(e.code==='Space'&&(live()||e.target.tagName!=='BUTTON')){e.preventDefault();startButton();}
    if(['1','2','3'].includes(e.key)){e.preventDefault();power(+e.key-1);}
    if(e.key.toLowerCase()==='r'){e.preventDefault();rally();}
    if(e.key==='Escape'){if(battle.aim>=0){battle.aim=-1;hud(true);}else if(document.querySelector('.arena').classList.contains('theater'))expand();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&battle.state==='battle')battle.pause();});
  refreshSound();persist();newBattle();
  renderer=new XenoField(()=>hud(),(x,y)=>{if(battle.aim>=0)battle.cast(battle.aim,x,y);});renderer.setBattle(battle);
  if(save.pending)resultDialog();else navigate('map');
})().catch(error=>{
  document.getElementById('saveStatus').textContent='Campaign unavailable · reload to retry';
  console.error(error);
});
