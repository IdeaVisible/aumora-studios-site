(() => {
  const R=window.XenoRun,D=window.XenoData,I=window.icon;
  const roleArt=r=>'assets/organ-'+r.toLowerCase()+'.webp';
  const unitArt=id=>'assets/units/'+id+'.webp';
  function loci(s,page,strain){
    const items=[],edges=[];
    function add(key,name,img,x,y,level,locked=false){items.push({key,name,img,x,y,level,locked});}
    if(page==='Organs'){
      add('reserve','Yolk reservoir',unitArt(3),10,50,R.rank(s,'reserve')+'/50');
      D.roles.forEach((r,i)=>{
        const y=14+i*24;
        for(let j=0;j<3;j++){
          const k=r+j,x=36+j*26;
          add(k,D.roleBranches[r][j],roleArt(r),x,y,R.rank(s,k)+'/50',R.requires(s,k).length>0);
          edges.push([j?r+(j-1):'reserve',k]);
        }
      });
    }else if(page==='Powers'){
      D.powers.forEach((p,i)=>{
        const owned=R.hasPower(s,i);
        add(p.id,p.name,'assets/'+p.id+'.webp',i===0?23:72,i===0?50:i===1?26:74,owned?'AVAILABLE':p.helix+' HELIX',!owned);
        if(i>0)edges.push([D.powers[0].id,p.id]);
      });
    }else if(page==='Lineages'){
      D.roles.forEach((r,i)=>{
        const row=R.families[r];row.forEach((id,j)=>{
          const u=D.units[id],parent=R.prerequisite(id),x=9+16.4*j,y=14+i*24;
          add('u'+id,u.name,unitArt(id),x,y,R.has(s,id)?'SEQUENCED':R.sequenceCost(id)+' HELIX',!R.has(s,id));
          if(parent!==null)edges.push(['u'+parent,'u'+id]);
        });
      });
    }else{
      const u=D.units[strain],tag='u'+strain;
      add(tag,u.name,unitArt(strain),13,50,R.has(s,strain)?'SEQUENCED':'DORMANT',!R.has(s,strain));
      for(const [k,x,y] of [['a',46,28],['h',46,73],['m',81,50]]){
        const key=k+strain;add(key,R.nodes[key].name,roleArt(u.role),x,y,R.rank(s,key)+'/50',!R.has(s,strain)||R.requires(s,key).length>0);
      }
      edges.push([tag,'a'+strain],[tag,'h'+strain],['a'+strain,'m'+strain],['h'+strain,'m'+strain]);
    }
    return {items,edges};
  }
  function render(s,prefs,live){
    const {page,strain}=prefs,{items,edges}=loci(s,page,strain);
    const pick=items.find(n=>n.key===prefs.selected)||items[0],lookup=Object.fromEntries(items.map(n=>[n.key,n]));
    const edgesSvg=edges.map(([a,b])=>{const p=lookup[a],q=lookup[b],mx=(p.x+q.x)*5;
      return '<path class="'+(q.locked?'dormant':'')+'" d="M '+p.x*10+' '+p.y*4+' C '+mx+' '+p.y*4+' '+mx+' '+q.y*4+' '+q.x*10+' '+q.y*4+'"/>';
    }).join('');
    const strand=pick.key.startsWith('u'),id=strand?Number(pick.key.slice(1)):null;
    let detail='';
    if(page==='Powers'){
      const i=D.powers.findIndex(p=>p.id===pick.key),p=D.powers[i],owned=R.hasPower(s,i);
      detail='<span class="leaf-kicker">Commander power · key '+(i+1)+'</span><h2>'+p.name+'</h2><p>'+p.description+'</p>'+
        '<div class="lab-reading"><span>Cooldown</span><b>'+p.cd+' seconds</b></div>';
      if(owned)detail+='<div class="lab-reading"><span>Access</span><b>'+(p.helix?'Permanently unlocked':'Starting power')+'</b></div>';
      else detail+='<button class="primary" data-act="research" data-key="'+p.id+'" '+(live||!R.canResearch(s,p.id)?'disabled':'')+'>'+I('dna',16)+'Unlock · '+p.helix+' Helix</button>'+
        '<small>'+(live?'Unlock between encounters.':s.shards<p.helix?'Earn '+(p.helix-s.shards)+' more Helix to unlock this power for every run.':'Available in every run after purchase.')+'</small>';
    }else if(strand){
      const u=D.units[id],parent=R.prerequisite(id),ready=parent===null||R.has(s,parent),known=R.has(s,id);
      detail='<span class="leaf-kicker">'+u.role+' lineage</span><h2>'+u.name+'</h2><p>'+u.description+'</p><div class="lab-reading"><span>Next spawn</span><b>'+R.spawnPrice(s,id)+' biomass</b></div><div class="lab-reading"><span>Inherited trait</span><b>'+u.trait+'</b></div>'+
      (known?'<button class="primary" data-act="strainLab" data-id="'+id+'">Inspect strain mutations</button>':
      '<button class="primary" data-act="sequence" data-id="'+id+'" '+(!ready||live||s.shards<R.sequenceCost(id)?'disabled':'')+'>'+I('dna',16)+'Sequence · '+R.sequenceCost(id)+' helix</button>')+
      (!ready?'<small>Sequence '+D.units[parent].name+' first.</small>':known?'':'<small>Sequencing opens this strain for biomass hatching in every run.</small>');
    }else{
      const k=pick.key,n=R.nodes[k],level=R.rank(s,k),need=R.requires(s,k),price=R.cost(s,k);
      const family=D.roles.find(r=>k.startsWith(r));
      const scope=family==='Ranged'?'Every projectile strain':family?'Every '+family.toLowerCase()+' strain':k==='reserve'?'Founding a brood':D.units[n.strain].name;
      detail='<span class="leaf-kicker">'+scope+'</span><h2>'+n.name+'</h2><p>'+n.desc+'</p><div class="lab-reading"><span>Rank</span><b>'+level+' / 50</b></div>'+
      (k==='reserve'?'<div class="lab-reading"><span>New-run reserves</span><b>'+R.starterBiomass(s)+' biomass</b></div>':/^[ah]|0$/.test(k)&&!k.startsWith('m')?'<div class="lab-reading"><span>Branch bonus</span><b>+'+level*2+'%</b></div>':'')+
      '<div class="rankstrip" style="--filled:'+level*2+'%"></div><button class="primary" data-act="research" data-key="'+k+'" '+(!R.canResearch(s,k)||live?'disabled':'')+'>'+I('dna',16)+(level>=50?'Fully expressed':'Evolve · '+price+' helix')+'</button>'+
      (need.length?'<small>Requires '+need.map(([key,rank])=>R.nodes[key].name+' '+rank).join(' + ')+'.</small>':s.shards<price&&level<50?'<small>Earn helix shards by clearing waves.</small>':'');
    }
    return '<div class="lab-tabs"><div class="filterbar">'+['Organs','Lineages','Strain mutations','Powers'].map(p=>'<button data-lab-page="'+p+'" class="'+(page===p?'active':'')+'">'+p+'</button>').join('')+
      (page==='Strain mutations'?'<select id="speciesSelect" aria-label="Select strain" class="speciesselect">'+D.units.filter(u=>R.has(s,u.id)).map(u=>'<option value="'+u.id+'" '+(strain===u.id?'selected':'')+'>'+u.name+'</option>').join('')+'</select>':'')+'</div><span>'+I('dna',16)+' '+s.shards+' helix shards</span></div>'+
      '<div class="lab-layout"><section class="lab-paper"><div class="lab-caption">'+(page==='Organs'?'Brood anatomy':page==='Lineages'?'Strain phylogeny':page==='Powers'?'Commander powers':D.units[strain].name)+'</div><div class="lab-scroll"><div class="phylogeny '+(page==='Lineages'?'lineages':page==='Powers'?'powers':'')+'">'+
      '<svg aria-hidden="true" viewBox="0 0 1000 400" preserveAspectRatio="none">'+edgesSvg+'</svg>'+items.map(n=>'<button class="locus '+(n.key===pick.key?'chosen ':'')+(n.locked?'dormant':'')+'" style="left:'+n.x+'%;top:'+n.y+'%" data-locus="'+n.key+'" aria-pressed="'+(n.key===pick.key)+'"><span class="organ"><img src="'+n.img+'" alt=""></span><b>'+n.name+'</b><small>'+n.level+'</small></button>').join('')+
      '</div></div></section><aside class="lab-detail panel"><div class="specimen-window"><img src="'+pick.img+'" alt=""></div>'+detail+'</aside></div>';
  }
  window.XenoLab={render};
})();
