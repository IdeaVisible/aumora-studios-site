(() => {
  const rows = [
    ['Riftskitter','Melee','Sickle rush','A low-slung hunter that closes the gap on hooked forelimbs.',115,13,68,30,.85,18,1],
    ['Spinecaster','Ranged','Spine volley','A walking quiver that fires barbed spines from behind the frontline.',82,16,43,183,1.28,22,1],
    ['Veilwing','Flying','Swoop strike','A membranous ray that glides over the frontline to hunt fragile shooters.',85,12,86,45,.96,24,1],
    ['Gulletmite','Melee','Feeding frenzy','Its ring of rasping teeth tears through a target in quick, shallow bites.',65,8,75,28,.53,12,2],
    ['Blistersac','Ranged','Acid splash','A volatile acid bladder ruptures on impact and burns clustered enemies.',90,19,37,164,1.63,31,4],
    ['Synapse Leech','Psionic','Nerve drain','A levitating parasite that feeds on the vitality it steals with each pulse.',92,17,51,135,1.28,34,6],
    ['Hollowhorn','Melee','Ramming crest','Hollow chitin horns protect this heavy shock organism as it charges.',247,24,47,40,1.44,38,8],
    ['Quillback','Ranged','Needle fan','Its fanned quill membrane peppers a second target near the first.',102,20,42,196,1.24,37,10],
    ['Vesper Moth','Flying','Dust cloud','A bone-winged flier that scatters caustic dust across a small area.',112,21,70,108,1.42,39,12],
    ['Suture Worm','Melee','Drill bite','Segmented cutting plates drill into prey and return vitality to the worm.',163,23,62,35,1.13,37,15],
    ['Mire Mortar','Ranged','Bile bombard','Lobs caustic shells in a slow arc from the safety of the rear rank.',134,35,32,256,2.18,46,18],
    ['Prism Wraith','Psionic','Synaptic arrest','Its crystalline fins focus a neural pulse that briefly stuns prey.',132,24,55,160,1.62,48,21],
    ['Carapace Ox','Melee','Bulwark','A colossal armored grazer that absorbs incoming hits behind a mineral shell.',420,29,35,52,1.64,66,24],
    ['Needle Choir','Ranged','Choral volley','A cluster of polychaete throats fires synchronized volleys into packed ranks.',149,28,42,212,1.39,52,27],
    ['Rift Medusa','Flying','Paralytic lash','Long aerial tendrils deliver a stunning discharge from above.',164,25,64,122,1.25,54,30],
    ['Hookmaw','Melee','Reaping claws','Paired mantis jaws rip through nearby prey in sweeping arcs.',228,36,69,41,1.24,52,33],
    ['Gall Harrier','Flying','Venom lance','An aerial pursuit predator with a long-range corrosive stinger.',143,27,91,156,1.16,53,36],
    ['Siphon Crown','Psionic','Vital siphon','A crown of sensory stalks converts enemy vitality into self-repair.',196,32,47,172,1.5,59,40],
    ['Marrow Siege','Ranged','Ossuary shell','A living siege engine that bombards an entire cluster with acid.',310,51,26,278,2.25,83,45],
    ['Abyssal Regent','Psionic','Brood fracture','A many-legged psychic leviathan whose pulse fractures nearby nervous systems.',410,48,38,174,1.9,96,50]
  ];
  const units = rows.map(([name,role,trait,description,hp,attack,speed,range,interval,cost,unlock],id) =>
    ({id,name,role,trait,description,hp,attack,speed,range,interval,cost,unlock,large:[12,18,19].includes(id)}));
  const sectors = [
    ['Sporefall Basin','A feral brood stirs beneath the fractured spore beds.','Basalt nursery','The First Molt',0],
    ['The Glass Expanse','Needle colonies hold the approaches to a field of singing crystal.','Crystal barrens','The Glass Choir',19],
    ['Suture Marsh','Old feeding channels carry corrosive tides through the living mire.','Caustic wetlands','The Mire Engine',-35],
    ['The Hollow Spine','Hardened broods guard the exposed ribs of a buried titan.','Ossuary ridge','The Hollow Colossus',53],
    ['Vesper Rift','Psionic hunters gather where the crust opens onto a second sky.','Rift highlands','The Vesper Crown',-20],
    ['Crown of the Abyss','The oldest brood converges on the heart of the planet.','Abyssal caldera','The Last Regent',94],
    ['Pearlgrave Shelf','The receding ocean uncovers a brood of reef hunters.','Tidal terraces','The Pearl Leviathan',146],
    ['Cindergrass Steppe','Buried spore nests erupt across the burned savanna.','Spore savanna','The Saffron Furnace',31],
    ['Synaptic Fault','A planet-wide nerve carries the summons of the first hive.','Resonant chasm','The Sevenfold Mind',260],
    ['The First Hive','Every surviving colony answers the call from the obsidian nest.','Brood crucible','Empress of the First Hive',350]
  ];
  const variants = [
    ['First contact','Engage the scouting brood.','balanced'],
    ['Razor tide','A quick melee swarm is massing.','rush'],
    ['Spindle line','A firing line is forming behind a thin vanguard.','volley'],
    ['Wing shadow','Fast hunters plan to outflank your brood.','air'],
    ['The broodguard','A hardened guard holds the center.','armor'],
    ['Cluster bloom','Acid carriers advance in a tight pack.','acid'],
    ['Signal loss','A synaptic strain stalks the flanks.','mind'],
    ['Feeding grounds','A dense feeding swarm crowds the basin.','swarm'],
    ['Deep cover','A mixed brood approaches in three ranks.','balanced'],
    ['Apex contact','Break the apex guardian and its escort.','apex']
  ];
  const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
  const roles = ['Melee','Ranged','Flying','Psionic'];
  const roleBranches = {
    Melee:['Sickle edge','Layered hide','Frenzy glands'],
    Ranged:['Barbed volley','Sighting pits','Rapid gestation'],
    Flying:['Razor vanes','Hollow bones','Hunting dive'],
    Psionic:['Nerve current','Synaptic reach','Neural cascade']
  };
  const commanders=[
    ['Throatwarden','The First Molt',0,6],['Glass Harrier','The Glass Choir',8,13],
    ['Mire Keeper','The Mire Engine',4,10],['Ribbreaker','The Hollow Colossus',15,12],
    ['Vesper Siphon','The Vesper Crown',11,17],['Cinder Harrier','The Last Regent',16,19],
    ['Reef Stalker','The Pearl Leviathan',14,12],['Ash Runner','The Saffron Furnace',15,18],
    ['Pulse Keeper','The Sevenfold Mind',17,11],['Crown Herald','Empress of the First Hive',19,19]
  ];
  const techniques=[
    ['Bonefall','A crushing eruption knocks clustered ranks apart.'],
    ['Spine storm','A needle storm pierces organisms caught inside its ring.'],
    ['Bile well','The blast leaves a dissolving acid pool for four seconds.'],
    ['Marrow quake','A shockwave stuns organisms in its impact zone.'],
    ['Nerve siphon','The caster heals for part of the damage inflicted.'],
    ['Gravity shear','The strike drags its victims into the heart of the rift.']
  ];
  const encountersPerSector=10, totalEncounters=sectors.length*encountersPerSector;
  const difficulties={
    easy:{label:'Easy',strength:.85,swarm:.9},
    normal:{label:'Normal',strength:1,swarm:1},
    hard:{label:'Hard',strength:1.06,swarm:1.025}
  };
  // Each late biome has its own local brood mixed into the ten scouting formations.
  const broods=[[14,6,7,2],[3,8,10,15],[11,17,13,18],[3,15,16,19]];
  function mission(n,difficulty='normal') {
    const chapter=Math.floor((n-1)/encountersPerSector), local=(n-1)%encountersPerSector;
    const sector=sectors[chapter], [label,brief,style]=variants[local];
    const boss=local===9,miniboss=local===4,leader=boss||miniboss;
    const commander=commanders[chapter],special=techniques[(chapter+(miniboss?1:0))%6];
    const mega=n===totalEncounters;
    const base=mega?520:28+Math.floor((n-1)*3.08)+(boss?16:miniboss?8:style==='swarm'?12:0);
    const pressure=Math.min(1,Math.max(0,(n-5)/38)), mode=difficulties[difficulty]||difficulties.normal;
    return {n,chapter,local,sector,style,boss,miniboss,mega,name:leader?commander[boss?1:0]:label,brief:mega?'Break the Empress and her successive broods. Her casts change as she molts. Killing her stuns the swarm and weakens every remaining brood.':brief,
      leaderId:leader?commander[boss?3:2]:null,spell:special[0],spellInfo:special[1],
      count:Math.round(base*(1+(mode.swarm-1)*pressure))};
  }
  function enemyList(n,difficulty='normal') {
    const m=mission(n,difficulty);
    if(n===1) return Array.from({length:m.count},(_,i)=>[3,3,0,3,1][i%5]);
    const available=units.filter(u=>u.unlock<=n+3);
    const prefer={rush:'Melee',volley:'Ranged',air:'Flying',armor:'Melee',mind:'Psionic',swarm:'Melee'};
    let pool=available.filter(u=>u.role===prefer[m.style]);
    if(m.style==='acid') pool=available.filter(u=>[4,8,10,18].includes(u.id));
    const list=[];
    for(let i=0;i<m.count;i++){
      if(m.mega && i>=200 && i%3!==0){
        // Each breach brings a different brood: hatchlings, winged hunters, then guards.
        const phase=i<310?[3,3,0,2]:i<415?[3,2,8,16]:[3,6,15,7];
        list.push(phase[(Math.floor(i/3)+i)%phase.length]);continue;
      }
      if(m.chapter>=6 && i%4===1){
        const brood=broods[m.chapter-6];list.push(brood[(Math.floor(i/4)+m.local)%brood.length]);continue;
      }
      const group=(pool.length && i%3!==0)?pool:available;
      list.push(group[(i*7+Math.floor(i/4)+n*3)%group.length].id);
    }
    if(m.leaderId!==null)list[0]=m.leaderId;
    return list;
  }
  const powers=[
    {id:'acid',name:'Acid Bloom',short:'Area damage',description:'Rupture the ground. All enemies in the impact zone take acid damage.',cd:60,helix:0,color:'#c4d670'},
    {id:'rift',name:'Psionic Rift',short:'Area stun',description:'Stun ordinary enemies for 3.5 seconds. Strike a leader or its warning circle to interrupt its cast.',cd:17,helix:8,color:'#e2af6a'},
    {id:'surge',name:'Brood Surge',short:'Army overdrive',description:'Heal the brood for 24% of maximum vitality and boost its movement and attack speed for 5 seconds.',cd:22,helix:16,color:'#dc9671'}
  ];
  function categories(u){return u.range>65 && u.role!=='Ranged'?[u.role,'Ranged']:[u.role];}
  function speciesStats(id,s){
    const u=units[id],t=s.tech,r=u.role;
    const ranks=tier=>categories(u).reduce((sum,c)=>sum+(t[c+tier]||0),0);
    const fireRate=.012*ranks(2)+.01*(t['m'+id]||0);
    return {...u,hp:Math.round(u.hp*(1+.02*(t['h'+id]||0)+.02*ranks(1))),
      attack:Math.round(u.attack*(100+2*(t['a'+id]||0)+2*ranks(0)+(t['m'+id]||0)))/100,
      interval:u.interval/(1+fireRate),
      range:u.range*(1+(u.range>65?.005*((t.Ranged1||0)+(r==='Psionic'?(t.Psionic1||0):0)):0)),
      speed:u.speed*(1+(['Flying','Melee'].includes(r)?.004:0)*(t[r+'1']||0))};
  }
  window.XenoData={totalEncounters,encountersPerSector,difficulties,units,sectors,variants,roles,roman,roleBranches,mission,enemyList,powers,speciesStats,categories};
})();
