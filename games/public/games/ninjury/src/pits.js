(() => {
  const height=46, blade=32;
  // Tooth positions are measured in the five-spike machinery frame.
  const centers=[.145,.323,.502,.682,.86];
  function makePits(level){
    const pits=[];
    const buildings=level.surfaces.filter(p=>p.foundation).sort((a,b)=>a.x-b.x);
    let edge=Math.min(0,...level.surfaces.map(p=>p.x));
    function gap(end){
      if(end<=edge)return;
      const w=end-edge, modules=Math.ceil(w/96);
      pits.push({x:edge,y:Ninjury.STREET_Y-height,w,h:height,modules,pitch:w/modules,type:"pit"});
    }
    for(const p of buildings){gap(p.x);edge=Math.max(edge,p.x+p.w);}
    gap(level.WORLD);
    return pits;
  }
  function toothX(pit,index){
    return pit.x+(Math.floor(index/5)+centers[index%5])*pit.pitch;
  }
  // Sample the first metal under a horizontal interval, including the mounting rail.
  function pitSurface(pit,x,r=0){
    if(x+r<pit.x||x-r>pit.x+pit.w)return null;
    let best=blade,tooth=-1,hitX=Ninjury.clamp(x,pit.x,pit.x+pit.w);
    const low=Math.max(0,Math.floor((x-r-pit.x)/pit.pitch));
    const high=Math.min(pit.modules-1,Math.floor((x+r-pit.x)/pit.pitch));
    for(let m=low;m<=high;m++)for(let i=m*5;i<m*5+5;i++){
      const tip=toothX(pit,i),point=Ninjury.clamp(tip,x-r,x+r);
      const depth=Math.abs(tip-point)*blade/(pit.pitch*.077);
      if(depth<best){best=depth;tooth=i;hitX=point;}
    }
    return {x:hitX,y:pit.y+best,tooth,pit};
  }
  function addPitBodies(M,world,pits){
    for(const p of pits){
      const options={label:"pit-spikes",friction:.83,collisionFilter:{category:8,mask:4}};
      const pieces=[M.Bodies.rectangle(p.x+p.w/2,p.y+(blade+height)/2,p.w,height-blade,options)];
      // Cloth and soft tissue can slide partway down the blade before the
      // shoulders of the steel catch the ragdoll. Its tip still hits the live rig.
      const embedded=11,half=p.pitch*.077;
      for(let i=0;i<p.modules*5;i++){
        const x=toothX(p,i),y=p.y;
        pieces.push(M.Bodies.fromVertices(x,y+embedded+(blade-embedded)*2/3,
          [{x:0,y:0},{x:half,y:blade-embedded},{x:-half,y:blade-embedded}],options));
      }
      // Set static after assembling so Matter computes the compound's mass centre.
      const rack=M.Body.create({parts:pieces,label:options.label,collisionFilter:options.collisionFilter});
      M.Body.setStatic(rack,true);M.Composite.add(world,rack);
    }
  }
  function probe(p,offset){
    const axis=(p.h>=p.w?Math.PI/2:0)+p.angle;
    return {x:p.x+Math.cos(axis)*offset,y:p.y+Math.sin(axis)*offset};
  }
  function pitImpact(s){
    if(Math.max(s.y,s.prevY)<Ninjury.STREET_Y-130)return null;
    let first=null;
    for(const pit of Ninjury.level.pits){
      if(s.x<pit.x-65||s.x>pit.x+pit.w+65)continue;
      for(const [i,p] of s.parts.entries()){
        if(s.missing.has(p.id))continue;
        const prev=s.previousParts[i].id===p.id?s.previousParts[i]:s.previousParts.find(q=>q.id===p.id);
        const r=Math.max(2,Math.min(p.w,p.h)*.31);
        for(const k of [-.32,0,.32]){
          const off=Math.max(p.w,p.h)*k,a=probe(prev,off),b=probe(p,off);
          if(Math.max(a.y,b.y)+r<pit.y)continue;
          const steps=Math.max(1,Math.ceil(Math.abs(b.x-a.x)/3));
          for(let j=1;j<=steps;j++){
            const t=j/steps, x=Ninjury.lerp(a.x,b.x,t);
            const hit=pitSurface(pit,x,r);
            if(!hit||Ninjury.lerp(a.y,b.y,t)+r<hit.y)continue;
            const fraction=Ninjury.clamp((hit.y-a.y-r)/(b.y-a.y||1),(j-1)/steps,t);
            if(!first||fraction<first.fraction)first={...hit,fraction,part:p.id};
            break;
          }
        }
      }
    }
    return first;
  }
  function drawPits(g,left,right){
    const art=Ninjury.frames.machinery[1];
    for(const p of Ninjury.level.pits){
      if(p.x>right||p.x+p.w<left)continue;
      const first=Math.max(0,Math.floor((left-p.x)/p.pitch));
      for(let i=first;i<p.modules&&p.x+i*p.pitch<right;i++){
        const x=p.x+i*p.pitch;
        g.drawImage(art,x,p.y,p.pitch,p.h);
      }
    }
  }
  function drawEmbeddedSpikes(g,s){
    const pit=s.deathPit;
    if(!pit)return;
    const art=Ninjury.frames.machinery[1];
    const start=Math.max(0,Math.floor((s.x-72-pit.x)/pit.pitch));
    const end=Math.min(pit.modules,Math.ceil((s.x+72-pit.x)/pit.pitch));
    for(let i=start;i<end;i++){
      g.drawImage(art,0,0,art.width,art.height*.70,pit.x+i*pit.pitch,pit.y,pit.pitch,pit.h*.70);
    }
    for(const b of s.stains)if(b.surface===pit&&b.face==="spike")drawSpikeStain(g,b);
  }
  function drawSpikeStain(g,b){
    const p=b.surface,x=toothX(p,b.tooth),half=p.pitch*.077;
    g.save();g.beginPath();g.moveTo(x,p.y);g.lineTo(x+half,p.y+blade);
    g.lineTo(x-half,p.y+blade);g.closePath();g.clip();
    const length=Math.min(blade,8+b.width);
    const wet=g.createLinearGradient(x-half,0,x+half,0);
    wet.addColorStop(0,"#481424ed");wet.addColorStop(.32,"#832038f5");
    wet.addColorStop(.52,"#bd3047e8");wet.addColorStop(.72,"#760f29f5");wet.addColorStop(1,"#4e1925df");
    g.fillStyle=wet;g.fillRect(x-half,p.y,half*2,length);
    g.fillStyle="#9b1b37db";g.fillRect(x-.9,p.y+length-1,1.8,6);
    g.fillStyle="#ed7576ad";g.fillRect(x-.8,p.y+3,.7,length*.53);
    g.restore();
  }
  Object.assign(Ninjury,{makePits,addPitBodies,pitImpact,pitSurface,drawPits,drawEmbeddedSpikes,drawSpikeStain});
})();
