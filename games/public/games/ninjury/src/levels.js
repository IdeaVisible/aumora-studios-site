(() => {
  // Each row is one traversal. A new row starts at the top of a wall-jump shaft
  // and runs in the opposite direction. Deck entries are [width, surface Y, gap after, trap].
  // A saw rides a track across the outgoing gap; presses and spikes sit on the deck itself.
  const plans = [
    {id:"lantern-canal", name:"Lantern Canal", accent:"#ffcd88", rows:[
      [[420,342,96],[350,315,120,"saw"],[475,278,108,"spikes"],[285,302,150],
       [445,325,100,"press"],[295,270,145,"saw"],[390,232,125],[425,245,0]]
    ]},
    {id:"freight-line", name:"Freight Line", accent:"#ffbe79", rows:[
      [[390,335,125],[510,330,82,"press"],[265,285,160,"saw"],[520,295,96,"spikes"],
       [320,318,114],[515,320,0]],
      [[370,-22,140],[545,-38,110,"press"],[285,-72,155,"saw"],[440,-82,0]]
    ]},
    {id:"glass-gardens", name:"Glass Gardens", accent:"#9de3bb", rows:[
      [[385,355,76],[350,266,102],[430,166,90,"spikes"],[295,67,116],
       [375,-42,100],[450,-136,125,"saw"],[300,-218,92],[460,-321,0]]
    ]},
    {id:"typhoon-port", name:"Typhoon Port", accent:"#7dd5ef", weather:"rain", rows:[
      [[410,327,150,"saw"],[310,307,170],[495,251,118,"press"],[260,293,145,"saw"],
       [440,323,165,"spikes"],[510,296,0]],
      [[400,-95,132],[300,-133,180,"saw"],[470,-92,115,"spikes"],[330,-46,160],[395,-84,0]]
    ]},
    {id:"ember-works", name:"Ember Works", accent:"#ff9c72", weather:"embers", rows:[
      [[400,339,108],[490,325,90,"press"],[440,294,112,"spikes"],[505,307,140,"press"],
       [320,250,155,"saw"],[480,226,95,"spikes"],[400,265,95,"press"],[485,250,0]],
      [[450,-124,122],[515,-96,90,"press"],[315,-145,155,"saw"],[475,-168,0]]
    ]},
    {id:"snow-relay", name:"Snow Relay", accent:"#b0ddff", weather:"snow", rows:[
      [[385,193,145],[285,242,180,"saw"],[390,290,165],[465,335,108,"spikes"],
       [330,260,150],[285,177,130,"saw"],[460,92,110,"press"],[330,8,155],[410,-66,0]]
    ]},
    {id:"night-market", name:"Night Market", accent:"#ff9ec7", rows:[
      [[405,345,93],[450,314,135,"spikes"],[350,285,110,"saw"],[475,312,90,"press"],
       [390,338,145],[500,327,0]],
      [[380,-12,113],[465,-36,115,"spikes"],[310,-67,140,"saw"],[475,-38,0]],
      [[375,-430,94],[510,-456,120,"press"],[310,-485,142],[405,-480,0]]
    ]},
    {id:"cloud-shrine", name:"Cloud Shrine", accent:"#ffbfce", rows:[
      [[400,330,110],[365,244,100],[445,143,130,"spikes"],[325,61,120,"saw"],
       [350,-35,105],[510,-120,0]],
      [[350,-508,138],[330,-468,162,"saw"],[470,-514,115,"spikes"],[345,-599,105],[390,-677,0]]
    ]},
    {id:"dawn-spire", name:"Dawn Spire", accent:"#ffe9a1", rows:[
      [[425,344,135],[365,279,145,"saw"],[530,292,125,"press"],[300,243,150],
       [455,294,160,"spikes"],[330,246,122,"saw"],[530,210,0]],
      [[380,-217,150],[500,-244,128,"press"],[340,-275,158,"saw"],[465,-249,105,"spikes"],[490,-300,0]],
      [[390,-732,112],[470,-692,145,"spikes"],[300,-735,155,"saw"],[485,-784,118,"press"],[420,-815,0]]
    ]}
  ];

  // Offsets are relative to the approach deck. Each passage changes elevation,
  // timing and landing distance, then reconnects to the authored district.
  const passages = {
    crossfire:[[520,-12,166,"turret"],[310,-84,185,"saw"],[570,-46,155,"claw"],[355,0,170]],
    foundry:[[530,6,145,"press"],[540,-58,172,"pendulum"],[300,-116,150],[510,-25,182,"rail"]],
    crane:[[560,0,162,"claw"],[335,48,184,"saw"],[560,-32,170,"turret"],[338,-68,146]],
    blades:[[520,-28,156,"rail"],[350,-91,192],[520,-72,168,"pendulum"],[455,0,164,"spikes"]],
    switchyard:[[305,-60,170],[560,-90,195,"turret"],[505,-10,124,"press"],[515,8,165,"rail"]],
    gallery:[[550,0,153,"pendulum"],[350,-68,174,"saw"],[550,-108,148,"claw"],[385,-25,185]],
    terrace:[[310,-73,155],[500,-140,172,"rail"],[555,-90,178,"turret"],[365,-16,145]]
  };
  const passagesByLevel = [
    ["crossfire","gallery"],["switchyard","crane","foundry"],["terrace","blades"],
    ["crane","blades","crossfire"],["foundry","gallery","switchyard"],["blades","terrace"],
    ["gallery","crossfire","crane"],["terrace","gallery","blades"],["switchyard","foundry","crossfire"]
  ];
  function longerRoute(plan,index){
    const sequence=passagesByLevel[index];
    const rows=plan.rows.map((row,floor)=>{
      const expanded=[];
      for(const [i,deck] of row.entries()){
        expanded.push(deck);
        if(i!==1 && i!==Math.max(2,row.length-2))continue;
        const key=sequence[(floor+(i===1?0:1))%sequence.length];
        const anchor=deck[1];
        expanded.push(...passages[key].map(([w,dy,gap,trap])=>[w,anchor+dy,gap,trap]));
      }
      return expanded;
    });
    if(rows.length===1){
      const top=rows[0].at(-1)[1]-365;
      rows.push([[470,top,155],...passages[sequence[1]].map(([w,dy,gap,trap])=>[w,top+dy,gap,trap]),
        [535,top-60,168,"turret"],[350,top-100,155],[460,top-122,0]]);
    }
    return {...plan,rows};
  }
  // Each bank has a distinct rhythm. Distances are measured at mid-travel.
  const banks = [
    [["ferry",142,0,146],["lift",118,-42,128],["crumble",116,-18,128]],
    [["crumble",112,-12,120],["crumble",102,-35,137],["ferry",142,-18,148]],
    [["lift",124,-15,152],["lift",116,-56,136],["crumble",116,-28,132]],
    [["ferry",132,12,148],["crumble",100,-14,138],["lift",120,-30,133]],
    [["crumble",112,-18,134],["lift",112,-46,132],["ferry",134,-12,154]],
    [["lift",120,8,144],["ferry",124,-34,144],["crumble",100,-35,134]]
  ];
  function movingBanks(decks, district, floor) {
    return decks.flatMap((deck, i) => {
      if (i !== 0 && i !== Math.floor(decks.length * .60)) return [deck];
      const bank = banks[(district + floor * 2 + (i ? 3 : 0)) % banks.length];
      return [deck, ...bank.map(([kind,w,dy,gap], j) => [
        w,deck[1]+dy,gap,null,{kind, range:kind==="ferry"?49+district*2:34+floor*5,
          period:3.8+((district+j)%4)*.37, phase:(i+floor+j)*2.12, delay:.92-district*.021-j*.032}
      ])];
    });
  }
  function buildCourse(plan,startX=0,suspended=false,district=0) {
    const roofs=[], hazards=[], lines=[], anchors=[], shards=[], signs=[], shafts=[], pads=[];
    const addRoof = (x,y,w,h,type) => {
      const roof = {x,y,w,h,type,i:roofs.length};
      roofs.push(roof);
      return roof;
    };
    let cursor=startX, dir=1, finish, finishY;
    for (const [floor,row] of plan.rows.entries()) {
      let previous, previousFixed;
      const decks=movingBanks(row,district,floor);
      if(plan.tier!==undefined){
        // Give upper traverses an inset so mirrored routes never run past the world's left edge.
        const target=10450+plan.tier*270-floor*220;
        const fixed=decks.filter(d=>!d[4]);
        const delta=target-decks.reduce((sum,d)=>sum+d[0]+d[2],0);
        fixed.forEach((d,i)=>{d[0]+=Math.round(delta*(i+1)/fixed.length)-Math.round(delta*i/fixed.length);});
      }
      for (const [i,[w,y,gap,trap,motion]] of decks.entries()) {
        const x = dir===1 ? cursor : cursor-w;
        const deck = addRoof(x,y,w,motion?24:40,"roof");
        deck.foundation=!motion&&floor===0&&(!suspended||x>=plan.WORLD);
        if(motion)Ninjury.movingSurface(deck,motion.kind,motion);
        const entry = cursor, end = entry+dir*w;
        if(i===0 && (!trap||trap==="saw")){
          const center=end-dir*130;
          pads.push({x:center,y,dir});
          // The high arc rewards a boosted jump, then leads back to the first carriage.
          shards.push([center+dir*104,y-210],[center+dir*158,y-247],[center+dir*213,y-233]);
        }
        if (!motion) {
          if (previousFixed) {
            const [left,right]=dir===1?[previousFixed,deck]:[deck,previousFixed];
            const line=Ninjury.makeHandline(left.x+left.w-22,left.y,right.x+22,right.y);
            line.lifeline=previousFixed!==previous;
            lines.push(line);
          }
          previousFixed=deck;
          anchors.push({x:entry+dir*(floor===0&&i===0?145:68),y,dir});
        }
        if (trap==="saw") hazards.push({kind:trap,x:end+dir*gap*.5,y:y+22,r:37,travel:Math.round(gap*.20)});
        if (trap==="spikes") hazards.push({kind:trap,x:x+w*.5-29,y,w:58});
        if (trap==="press") hazards.push({kind:trap,x:x+w*.5-39,y,w:78,offset:((i+floor*3)*.21)%1});
        if(["turret","rail","pendulum","claw","arcgate","vent","sweeper"].includes(trap)){
          hazards.push({kind:trap,x:x+w*.5,y,dir:-dir,offset:((i*7+floor*3)%13)/13,tier:plan.tier||0});
        }
        if(plan.tier!==undefined && !motion && i>0 && gap && (!trap || w>550)){
          // Leave the entry edge clear so the runner can read the first cycle after landing.
          const kit=plan.tier<1?["arcgate","rail","pendulum"]:
            plan.tier<3?["vent","arcgate","claw","rail"]:["vent","sweeper","arcgate","pendulum","turret"];
          const kind=kit[(floor+i+plan.tier)%kit.length];
          hazards.push({kind,x:entry+dir*w*(trap?0.81:0.60),
            y,dir:-dir,offset:((i*3+floor+2)%11)/11,tier:plan.tier});
        }
        shards.push([x+w*.52,y-(trap==="spikes"?120:83)]);
        if (gap) shards.push([end+dir*gap*.43,y-115]);
        previous=deck;
        cursor=end+dir*gap;
      }
      if (floor===plan.rows.length-1) {
        finish=cursor-dir*92;
        finishY=previous.y;
        break;
      }
      const nextY=plan.rows[floor+1][0][1], baseY=previous.y;
      anchors.push({x:cursor-dir*77,y:baseY,dir});
      const shaftWall=(edge,width,top,bottom) => addRoof(
        Math.min(cursor-dir*edge,cursor-dir*(edge+width)),top,width,bottom-top,"wall");
      shafts.push(Ninjury.closingShaft(roofs,shaftWall(0,28,nextY-50,baseY),shaftWall(142,26,nextY,baseY-114)));
      lines.push(Ninjury.makeHandline(cursor-dir*68,baseY,cursor-dir*192,nextY,dir,-dir));
      signs.push([cursor-(dir===1?350:-180),baseY,"CRUSH SHAFT   ↑"]);
      shards.push([cursor-dir*84,baseY-112],[cursor-dir*85,nextY+80]);
      cursor-=dir*168;
      dir=-dir;
      signs.push([cursor+(dir===1?40:-172),nextY,dir===1?"ASCENT   →":"←   RETURN"]);
    }
    return {id:plan.id,name:plan.name,accent:plan.accent,far:plan.id,near:plan.near||plan.id+"-near",skin:plan.skin,weather:plan.weather,
      WORLD:Math.max(...roofs.map(p=>p.x+p.w))+28,finish,finishY,finishDir:dir,roofs,hazards,lines,anchors,shards,signs,shafts,pads};
  }
  function extendNeon(level){
    const oldGate={x:level.finish,y:level.finishY,dir:1};
    const extension=buildCourse({...level,rows:[
      [[525,-550,164,"turret"],[475,-602,150,"rail"],[315,-657,186],[545,-625,190,"pendulum"],
       [540,-570,158,"claw"],[365,-624,177,"saw"],[515,-667,158,"press"],[550,-640,0]],
      [[440,-1010,156],[540,-1049,174,"turret"],[530,-1008,193,"pendulum"],[360,-955,186,"saw"],
       [550,-1001,169,"claw"],[465,-1036,160,"spikes"],[515,-1084,163,"rail"],[350,-1120,132],[505,-1094,0]],
      [[435,-1475,160],[555,-1514,162,"claw"],[390,-1550,193,"saw"],[555,-1500,174,"turret"],[495,-1536,0]]
    ]},4770,true);
    const start=level.roofs[18];
    level.lines.push(Ninjury.makeHandline(start.x+start.w-22,start.y,4792,-550));
    level.anchors=[...level.checkpoints,oldGate,...extension.anchors];
    level.shafts=[Ninjury.closingShaft(level.roofs,level.roofs[20],level.roofs[19]),
      Ninjury.closingShaft(level.roofs,level.roofs[21],level.roofs[22]),...extension.shafts];
    level.pads=[{x:304,y:342,dir:1},...extension.pads];
    // One-way decks leave the low route open under the optional shard run.
    const shortcut=(x,y,w,kind,settings)=>{
      const p={x,y,w,h:21,type:"bonus",i:level.roofs.length};
      level.roofs.push(Ninjury.movingSurface(p,kind,settings));
    };
    shortcut(459,179,84,"ferry",{range:31,period:4.4,phase:0});
    shortcut(641,141,101,"lift",{range:38,period:4.8,phase:.8});
    shortcut(850,117,93,"crumble",{delay:.92});
    level.shards.push([418,138],[475,95],[680,65],[886,55]);
    level.signs[0][2]="CRUSH SHAFT   ↑";level.signs[2][2]="←   CRUSH SHAFT";
    const n=level.roofs.length;
    extension.roofs.forEach((p,i)=>p.i=n+i);
    for(const key of ["roofs","hazards","lines","shards","signs"])level[key].push(...extension[key]);
    // A first launcher teaches the targeting flash before the long ascent.
    level.hazards.push({kind:"turret",x:756,y:320,dir:-1,offset:.3});
    Object.assign(level,{WORLD:extension.WORLD,finish:extension.finish,finishY:extension.finishY,finishDir:extension.finishDir});
    return level;
  }
  function fitBridge(line,hazards){
    if(line.turn)return line;
    const [[x1,y1],[x2,y2]]=line.points;
    let rise=0;
    for(const h of hazards){
      if(h.kind!=="saw"||h.x<x1||h.x>x2)continue;
      const slope=(y2-y1)/(x2-x1);
      const y=y1+(h.x-x1)*slope;
      const {travel,r}=h.track;
      if(Math.abs(y-h.y)>r+45)continue;
      // Keep the rope above the teeth over the whole travel of the spindle.
      const lowY=Math.min(Math.max(y1,y2),y+Math.abs(slope)*(travel+r+20));
      rise=Math.max(rise,Math.ceil(lowY-(h.y-r-8)));
    }
    if(rise<=0)return line;
    const raised=Ninjury.makeHandline(x1,y1,x2,y2,line.enter,0,rise);
    raised.lifeline=line.lifeline;
    return raised;
  }
  const levels=[extendNeon(Ninjury.neonDistrict),...plans.map((p,i)=>buildCourse(longerRoute(p,i),0,false,i+1)),
    ...Ninjury.upperDistricts.map((p,i)=>buildCourse(p,90,false,i+10))];
  for (const [index,level] of levels.entries()){
    level.goals=[...level.anchors,{x:level.finish,y:level.finishY,dir:level.finishDir}];
    let distance=0;
    level.goals.forEach((p,i)=>{
      if(i){const prev=level.goals[i-1];distance+=Math.hypot(p.x-prev.x,p.y-prev.y);}
      p.distance=distance;p.routeIndex=i;
    });
    level.distance=distance;
    const count=[3,1,2,1,2,2,1,2,2,2][index] ?? level.shafts.length+1;
    level.checkpoints=[level.goals[0]];
    for(let i=1;i<=count;i++){
      const fraction=index===0?[.08,.37,.73][i-1]:i/(count+1);
      const safe=level.anchors.filter(p=>!level.hazards.some(h=>Math.abs(p.x-h.x)<110&&Math.abs(p.y-h.y)<45)
        &&!level.roofs.some(r=>r.type==="wall"&&p.x>r.x-150&&p.x<r.x+r.w+150&&p.y>=r.y&&p.y<=r.y+r.h+160));
      const cp=index===0&&i===1 ? level.anchors[1] :
        safe.reduce((a,b)=>Math.abs(a.distance-distance*fraction)<Math.abs(b.distance-distance*fraction)?a:b);
      level.checkpoints.push(cp);
    }
    for(const roof of level.roofs)if(roof.foundation)roof.h=Ninjury.LEVEL_BOTTOM-roof.y;
    level.surfaces=Ninjury.joinSurfaces(level.roofs);
    for(const h of level.hazards){
      if(h.kind==="saw"||h.kind==="rail")h.track=Ninjury.sawTrack(h,level.surfaces);
    }
    level.lines=level.lines.map(line=>fitBridge(line,level.hazards));
    level.overpasses=level.surfaces.filter(p=>p.type==="roof"&&!p.motion&&!p.foundation);
    level.pits=Ninjury.makePits(level);
    level.movers=level.surfaces.filter(p=>p.motion);
    level.shortcuts=level.movers.filter(p=>p.type==="bonus");
    level.launchers=level.hazards.filter(h=>h.kind==="turret");
  }
  function useLevel(index) {
    const level=levels[index];
    Object.assign(Ninjury,{level,levelIndex:index,WORLD:level.WORLD,roofs:level.roofs,hazards:level.hazards,
      lines:level.lines,checkpoints:level.checkpoints,shards:level.shards,finish:level.finish,finishY:level.finishY});
  }
  Object.assign(Ninjury,{levels,useLevel});
  useLevel(0);
})();
