(() => {
  const D=window.XenoData;
  const capacity=220, starters=[3,1,2];
  const families={Melee:[3,0,6,9,15,12],Ranged:[1,4,7,10,13,18],Flying:[2,8,14,16],Psionic:[5,11,17,19]};
  const buffs={
    resin:{name:'Shell lacquer',effect:'+30% maximum vitality',base:18,icon:'shield'},
    bile:{name:'Ichor primer',effect:'+22% attack damage',base:21,icon:'melee'},
    clot:{name:'Clotting serum',effect:'Regrow 1.2% vitality each second',base:24,icon:'dna'}
  };
  const total=s=>Object.values(s.army).reduce((sum,n)=>sum+n,0);
  const has=(s,id)=>Boolean(s.strains[id]);
  const starterBiomass=s=>96+8*(s.tech.reserve||0);
  function reward(n){
    // Advanced broods consume many more replacements once the second sector opens.
    const reserves=Math.min(10500,22*Math.max(0,n-14)**2);
    const bounty=n%10===0?190:n%5===0?110:0;
    return Math.round(77+4.9*n**1.54)+Math.round(3.2*n**1.72+reserves)+bounty;
  }
  const shardReward=n=>5+Math.floor(n*.74)+(n%10===0?14:0);
  const buffCost=(s,k)=>buffs[k].base+Math.floor(s.selected*2.2);
  const rank=(s,id)=>s.tech[id]||0;
  const nodes={};
  function node(key,name,desc,base,max,req=[],strain=null){nodes[key]={key,name,desc,base,max,req,strain};}
  for(const p of D.powers)if(p.helix)node(p.id,p.name,p.description,p.helix,1);
  function hasPower(s,index){
    const power=D.powers[index];
    return Boolean(power&&(!power.helix||rank(s,power.id)>0));
  }
  node('reserve','Yolk reservoir','+8 starting biomass per rank. Takes effect on the next new run.',14,50);
  for(const r of D.roles){
    const effects=['+2% attack damage per rank.', '+2% vitality and '+(['Ranged','Psionic'].includes(r)?'0.5% reach':'0.4% speed')+' per rank.','+1.2% attack rate per rank.'];
    D.roleBranches[r].forEach((name,i)=>node(r+i,name,effects[i],[10,16,24][i],50,i===0?[]:[[r+(i-1),i===1?3:5]]));
  }
  for(const u of D.units){
    node('a'+u.id,'Cutting tissue','+2% strain damage per rank.',8,50,[],u.id);
    node('h'+u.id,'Lamellar hide','+2% strain vitality per rank.',8,50,[],u.id);
    node('m'+u.id,u.trait+' mastery','+1% strain damage and attack rate per rank.',20,50,[['a'+u.id,3],['h'+u.id,3],[u.role+'0',2]],u.id);
  }
  const cost=(s,k)=>Math.ceil(nodes[k].base*Math.pow(1.17,rank(s,k)));
  const requires=(s,k)=>nodes[k].req.filter(([id,n])=>rank(s,id)<n);
  const canResearch=(s,k)=>!!nodes[k] && (nodes[k].strain===null||has(s,nodes[k].strain)) && rank(s,k)<nodes[k].max && requires(s,k).length===0&&s.shards>=cost(s,k);
  function research(s,k){if(!canResearch(s,k))return false;s.shards-=cost(s,k);s.tech[k]=rank(s,k)+1;return true;}
  function prerequisite(id){const row=families[D.units[id].role],i=row.indexOf(id);return i>0?row[i-1]:null;}
  function sequenceCost(id){return Math.round(9+D.units[id].unlock*1.05);}
  function sequence(s,id){
    if(!D.units[id]||has(s,id)||s.shards<sequenceCost(id))return false;
    const parent=prerequisite(id);if(parent!==null&&!has(s,parent))return false;
    s.shards-=sequenceCost(id);s.strains[id]=true;return true;
  }
  function defaultLine(id){return [0,3,6,9,12,15].includes(id)?'Front':D.units[id].role==='Flying'?'Middle':'Rear';}
  function line(s,id){return s.lines[id]||defaultLine(id);}
  function snapshot(s){return {bio:s.bio,army:{...s.army},formation:s.formation,order:s.order||'Nearest',lines:{...s.lines}};}
  function beginRun(s){
    Object.assign(s,{run:(s.run||0)+1,frontier:1,selected:1,complete:false,bio:starterBiomass(s),army:{3:3,1:1,2:1},
      lines:{},buff:null,formation:'Wedge',order:'Nearest',cleared:{},checkpoints:{},awarded:{},pending:null,active:false});
    s.checkpoints[1]=snapshot(s);return s;
  }
  function fresh(){return beginRun({version:3,difficulty:'normal',tech:{},strains:Object.fromEntries(starters.map(id=>[id,true])),shards:0,sound:true,health:true,motion:true});}
  function restore(s,n){
    const cp=s.checkpoints[n];if(!cp)return false;
    s.army={...cp.army};s.bio=cp.bio;s.lines={...cp.lines};s.formation=cp.formation;s.order=cp.order||'Nearest';
    for(const k of Object.keys(s.checkpoints))if(+k>n)delete s.checkpoints[k];
    for(const k of Object.keys(s.cleared))if(+k>=n)delete s.cleared[k];
    Object.assign(s,{selected:n,frontier:n,complete:false,buff:null,pending:null,active:false});
    return true;
  }
  function spawnPrice(s,id,qty=1){
    if(!D.units[id]||!Number.isInteger(qty)||qty<1||qty>capacity)return Infinity;
    const basic=starters.includes(id),threshold=basic?5:3,linear=.12,growth=basic?1.20:1.24;
    const owned=s.army[id]||0;
    let price=0;
    for(let j=0;j<qty;j++){
      const copies=owned+j,base=D.units[id].cost;
      const factor=(1+linear*Math.min(copies,threshold-1))*Math.pow(growth,Math.max(0,copies-threshold+1));
      price+=Math.ceil(base*factor-1e-9);
    }
    return price;
  }
  function buy(s,id,qty){
    if(!Number.isInteger(qty)||qty<1||!D.units[id]||!has(s,id)||s.active||s.pending||s.complete)return false;
    const price=spawnPrice(s,id,qty);if(price>s.bio||total(s)+qty>capacity)return false;
    s.bio-=price;s.army[id]=(s.army[id]||0)+qty;return true;
  }
  function provision(s,id){
    if(!buffs[id]||s.buff||s.active||s.pending||s.complete||s.bio<buffCost(s,id))return false;
    s.bio-=buffCost(s,id);s.buff=id;return true;
  }
  function survivors(b){
    const army={};for(const u of b.units)if(!u.team&&u.hp>0)army[u.id]=(army[u.id]||0)+1;
    return army;
  }
  function finish(s,b,won){
    if(!s.active||s.pending)return false;
    const n=b.m.n,bank=won?reward(n):0,shards=won&&!s.awarded[n]?shardReward(n):0;
    s.army=survivors(b);s.active=false;s.buff=null;
    const lost=b.original[0]-total(s);
    s.pending={won,n,lost,alive:total(s),earned:bank,shards,duration:b.clock};
    if(won){
      s.bio+=bank;s.shards+=shards;s.cleared[n]=true;s.awarded[n]=true;
      s.frontier=Math.min(D.totalEncounters,n+1);s.selected=s.frontier;s.complete=n===D.totalEncounters;
      if(!s.complete)s.checkpoints[s.frontier]=snapshot(s);
    }
    return true;
  }
  function migrate(old){
    const s=fresh(),next=Math.min(60,Math.max(1,old.frontier||1));
    const untouched=next===1&&!old.pending&&!Object.keys(old.cleared||{}).length&&!Object.keys(old.tech||{}).length&&old.bio===80&&[0,1,2].every((id)=>old.army[id]===[2,2,1][id])&&Object.keys(old.army).length===3;
    if(untouched){Object.assign(s,{sound:old.sound!==false,motion:old.motion!==false,health:old.health!==false});return s;}
    Object.assign(s,{sound:old.sound!==false,motion:old.motion!==false,health:old.health!==false,
      selected:next,frontier:next,complete:!!old.complete,formation:old.formation||'Wedge',bio:Math.max(0,old.bio||0),
      army:{...old.army},cleared:{...old.cleared},awarded:{...old.cleared},checkpoints:{}});
    for(const u of D.units)if(u.unlock<=next||s.army[u.id])s.strains[u.id]=true;
    for(const [k,v] of Object.entries(old.tech||{}))if(nodes[k])s.tech[k]=Math.min(50,Math.max(0,Math.round(v*(k.endsWith('2')?6:5))));
    if(old.pending?.earned)s.bio+=16+Math.floor(old.pending.n*1.2);
    s.shards=Object.keys(s.cleared).reduce((sum,n)=>sum+shardReward(+n),0);
    s.checkpoints[next]=snapshot(s);return s;
  }
  function resumeSave(s){
    for(const id of starters)s.strains[id]=true;
    if(s.active){s.active=false;s.buff=null;s.pending={interrupted:true,won:false,n:s.selected,alive:total(s),lost:0,earned:0,shards:0,duration:0};}
    return s;
  }
  window.XenoRun={snapshot,total,has,hasPower,capacity,starters,spawnPrice,families,buffs,starterBiomass,reward,shardReward,buffCost,rank,nodes,cost,requires,canResearch,research,prerequisite,sequenceCost,sequence,line,beginRun,fresh,restore,buy,provision,survivors,finish,migrate,resumeSave};
})();
