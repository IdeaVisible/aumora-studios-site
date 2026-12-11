(() => {
  const W=5370,H=464;
  const roofs=[
    [0,342,420],[564,320,320],[977,289,488],[1570,309,455],
    [2140,280,330],[2468,151,121],[2685,221,375],[3160,282,425],
    [3710,306,355],[4168,264,400],[4653,301,680],
    [4860,-56,290,35],[4490,-76,275,35],[4100,-118,290,42],
    [3650,-118,350,37],[3180,-142,365,40],
    [3330,-496,440,40],[3870,-519,315,36],[4270,-535,355,67],
    [5150,-56,26,248,"wall"],[5290,-108,40,409,"wall"],
    [3148,-548,32,406,"wall"],[3298,-496,32,240,"wall"]
  ].map(([x,y,w,h=480,type="roof"],i)=>({x,y,w,h,type,i,foundation:h===480}));
  const checkpoints=[
    {x:192,y:342},{x:1635,y:309},{x:2770,y:221},{x:3805,y:306},{x:5000,y:301},
    {x:5060,y:-56,dir:-1},{x:3910,y:-118,dir:-1},{x:3425,y:-142,dir:-1},
    {x:3450,y:-496},{x:4320,y:-535}
  ];
  const hazards=[
    {kind:"saw",x:493,y:365,r:53,travel:29},
    {kind:"spikes",x:1164,y:289,w:82},
    {kind:"press",x:1811,y:309,w:90,offset:.1},
    {kind:"saw",x:2104,y:298,r:45,travel:29},
    {kind:"spikes",x:2922,y:221,w:63},
    {kind:"saw",x:3408,y:258,r:41,travel:45},
    {kind:"press",x:3930,y:306,w:92,offset:.46},
    {kind:"spikes",x:4405,y:264,w:76},
    {kind:"saw",x:4617,y:308,r:53,travel:22},
    {kind:"spikes",x:4570,y:-76,w:69},
    {kind:"saw",x:4051,y:-90,r:38,travel:24},
    {kind:"press",x:3695,y:-118,w:74,offset:.25},
    {kind:"spikes",x:4005,y:-519,w:65},
    {kind:"saw",x:4235,y:-497,r:42,travel:26}
  ];
  const shards=[[418,241],[481,215],[544,233],[920,206],[1280,177],[1512,198],[2092,187],[2521,91],[3105,137],[3555,181],[4132,180],[4636,168]];
  shards.push([5220,145],[5243,48],[5208,-43],[4814,-146],[4445,-191],[3585,-221],[3241,-283],[3226,-401],[3252,-494],[3815,-589],[4223,-620]);
  const finish=4550,finishY=-535;
  const lines=[];
  function makeHandline(x1,y1,x2,y2,enter=1,turn=0,rise=0){
    // Shaft guides carry the rope up and over the wall lip. A bridge has
    // a single straight span, with short climbs only when mounted on posts.
    const points=turn?[[x1,y1],[x1,y2-24],[x2,y2-24],[x2,y2]]:
      rise?[[x1,y1],[x1,y1-rise],[x2,y2-rise],[x2,y2]]:[[x1,y1],[x2,y2]];
    const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
    return {points,lengths,length:lengths.reduce((a,b)=>a+b,0),enter,turn,rise};
  }
  function join(a,b){
    const left=roofs[a],right=roofs[b];
    lines.push(makeHandline(left.x+left.w-22,left.y,right.x+22,right.y));
  }
  for(let i=0;i<10;i++)join(i,i+1);
  for(let i=15;i>11;i--)join(i,i-1);
  join(16,17);join(17,18);
  lines.push(makeHandline(5245,301,5133,-56,1,-1),makeHandline(3224,-142,3343,-496,-1,1));
  function linePoint(line,d){
    d=Ninjury.clamp(d,0,line.length);
    for(let i=0;i<line.lengths.length;i++){
      const l=line.lengths[i];
      if(d<=l||i===line.lengths.length-1){const f=d/l,a=line.points[i],b=line.points[i+1];return {x:Ninjury.lerp(a[0],b[0],f),y:Ninjury.lerp(a[1],b[1],f)};}
      d-=l;
    }
  }
  function progress(S){
    if(S.state==="won")return 100;
    const goals=Ninjury.level.goals;
    const a=goals[S.routeIndex||0],b=goals[a.routeIndex+1];
    if(!b)return 99;
    const dx=b.x-a.x,dy=b.y-a.y,len=b.distance-a.distance;
    const fraction=Ninjury.clamp(((S.x-a.x)*dx+(S.y+(S.gait==="crawl"?9:40)-a.y)*dy)/(len*len||1),0,1);
    return Math.min(99,Math.round(100*(a.distance+len*fraction)/Ninjury.level.distance));
  }
  function joinSurfaces(roofs){
    const surfaces=[];
    for(const p of [...roofs].sort((a,b)=>a.x-b.x||a.y-b.y)){
      if(p.motion){surfaces.push(p);continue;}
      const end=surfaces.find(q=>!q.motion&&q.type===p.type&&(p.type==="wall"?
        q.x===p.x&&q.w===p.w&&q.y+q.h===p.y:q.y===p.y&&q.h===p.h&&q.x+q.w===p.x));
      if(!end)surfaces.push({...p});
      else if(p.type==="wall")end.h+=p.h;
      else end.w+=p.w;
    }
    return surfaces;
  }
  function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function path(g,points,color,stroke,width=1){
    g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();
    if(color){g.fillStyle=color;g.fill();}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
  }
  function line(g,x,y,x2,y2,color,w=1){g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();}
  function lamp(g,x,y,rad,col){
    const glow=g.createRadialGradient(x,y,0,x,y,rad);
    glow.addColorStop(0,col);glow.addColorStop(1,"transparent");g.fillStyle=glow;g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  function text(g,value,x,y,size,color,font="monospace"){
    g.font="bold "+size+"px "+font;g.fillStyle=color;g.fillText(value,x,y);
  }
  let ropePattern;
  function ropeBraid(g){
    if(ropePattern)return ropePattern;
    const tile=document.createElement("canvas");
    tile.width=24;tile.height=18;
    const ctx=tile.getContext("2d");
    ctx.scale(3,3);
    const fiber=ctx.createLinearGradient(0,0,0,6);
    fiber.addColorStop(0,"#a4744a");fiber.addColorStop(.25,"#eac389");
    fiber.addColorStop(.55,"#c99b62");fiber.addColorStop(1,"#805237");
    ctx.fillStyle=fiber;ctx.fillRect(0,0,8,6);
    for(const x of [-8,0,8]){
      ctx.beginPath();ctx.moveTo(x+6,-1);ctx.bezierCurveTo(x+6,1,x+4,4,x,7);
      ctx.strokeStyle="#805236";ctx.lineWidth=1.7;ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+4.8,.5);ctx.quadraticCurveTo(x+4.3,2.5,x+2.5,4);
      ctx.strokeStyle="#f7d8a0";ctx.lineWidth=.85;ctx.stroke();
    }
    ropePattern=g.createPattern(tile,"repeat");
    ropePattern.setTransform(new DOMMatrix().scale(1/3));
    return ropePattern;
  }
  function drawHandline(g,rope,left,top,right,bottom){
    const pts=rope.points,margin=10;
    for(let i=0;i<rope.lengths.length;i++){
      const [x,y]=pts[i],[xx,yy]=pts[i+1];
      if(Math.max(x,xx)<left-margin||Math.min(x,xx)>right+margin||
         Math.max(y,yy)<top-margin||Math.min(y,yy)>bottom+margin)continue;
      if(rope.rise&&i!==1){
        const high=Math.min(y,yy),low=Math.max(y,yy);
        g.fillStyle="#3e2c2b";g.fillRect(x-4,high-5,8,low-high+7);
        g.fillStyle="#aa7950";g.fillRect(x-2,high-4,3,low-high+4);
        g.fillStyle="#716257";g.fillRect(x-6,low-2,12,4);
      }
      g.save();g.translate(x,y);g.rotate(Math.atan2(yy-y,xx-x));
      g.fillStyle="#493326";g.fillRect(0,-3.5,rope.lengths[i],7);
      g.translate(0,-3);g.fillStyle=ropeBraid(g);g.fillRect(0,0,rope.lengths[i],6);
      g.restore();
    }
    for(const [x,y] of pts){
      if(x<left-margin||x>right+margin||y<top-margin||y>bottom+margin)continue;
      // A timber pin and tight wraps make the attachment visible at game scale.
      rect(g,x-3,y-6,6,13,"#44312c");rect(g,x-2,y-5,3,11,"#af8057");
      for(const dy of [-2,1]){
        line(g,x-4,y+dy+1,x+4,y+dy-1,"#6b452f",3);
        line(g,x-4,y+dy,x+4,y+dy-2,"#e2b981",1.5);
      }
    }
  }
  function playerArrow(g,x,y,t){
    const bob=Math.sin(t*3);
    g.save();
    g.translate(x,y-80+bob*2);
    lamp(g,0,0,24+bob*2,"#42ffd68c");
    g.shadowColor="#36ffd0";g.shadowBlur=8;
    path(g,[[-14,-7],[0,-2],[14,-7],[0,10]],"#93ffdd","#124c45",1.4);
    g.shadowBlur=0;
    path(g,[[-12,-6],[0,-1],[12,-6],[0,3]],"#effff7");
    g.restore();
  }
  function beacon(g,cp,active,t){
    const x=cp.x-30,y=cp.y;rect(g,x-3,y-52,5,52,"#292433");rect(g,x-2,y-51,2,50,"#847384");
    path(g,[[x+1,y-50],[x+27,y-50],[x+21,y-41],[x+27,y-32],[x+1,y-32]],active?"#58b9a6":"#786c88");
    line(g,x+6,y-41,x+10,y-37,"#d0efdb",2);line(g,x+10,y-37,x+17,y-46,"#d0efdb",2);
    lamp(g,x,y-52,10+Math.sin(t*3)*2,"#5afad052");rect(g,x-2,y-54,4,3,"#a5ffe4");
  }
  function panorama(g,image,width,height,offset,y,viewportHeight){
    if(!image)return;
    const tileWidth=height*image.width/image.height;
    const first=-((offset%tileWidth+tileWidth)%tileWidth);
    for(let x=first;x<width;x+=tileWidth){
      if(y>0&&image===Ninjury.images[Ninjury.level.far])g.drawImage(image,0,0,image.width,1,x,0,tileWidth+.25,y+1);
      g.drawImage(image,x,y,tileWidth+.25,height);
      if(y+height<viewportHeight)g.drawImage(image,0,image.height-1,image.width,1,x,y+height-.25,tileWidth+.25,viewportHeight-y-height+1);
    }
  }
  function renderWorld(g,S,width,blend=1){
    const {roofs,hazards,shards,checkpoints,lines,signs,finish,finishY,far,near,weather}=Ninjury.level;
    const height=S.viewHeight||H;
    const cam=Ninjury.lerp(S.prevCam,S.cam,blend),cameraY=Ninjury.lerp(S.prevCamY,S.camY,blend),t=S.clock;
    const camY=cameraY-(height-H)*.52;
    g.save();
    g.scale(g.canvas.width/width,g.canvas.height/height);
    const farHeight=height+84;
    const skyOffset=Ninjury.clamp(farHeight*.61-width*.30,farHeight*.10,farHeight*.53);
    panorama(g,Ninjury.images[far],width,farHeight,cam*.10+skyOffset,-80-cameraY*.06,height);
    const nearHeight=(Ninjury.level===Ninjury.neonDistrict?330:405)+Math.max(0,height-520)*.38;
    const nearOffset=Ninjury.clamp((620-width)/200,0,1)*nearHeight*.96;
    const rooftopY=cameraY<-820?-820+(cameraY+820)*.16:cameraY;
    panorama(g,Ninjury.images[near],width,nearHeight,cam*.43+nearOffset,height+12-nearHeight-rooftopY*.24,height);
    const atm=g.createLinearGradient(0,0,0,height);atm.addColorStop(0,"#17102528");atm.addColorStop(.55,"#20162d12");atm.addColorStop(1,"#19121c57");rect(g,0,0,width,height,atm);
    if(weather){
      const rain=weather==="rain",ember=weather==="embers";
      g.strokeStyle=rain?"#dcccea30":ember?"#ffb35d9c":"#eef9ff9c";g.lineWidth=rain?.75:1.5;g.beginPath();
      for(let i=0;i<(rain?42:23);i++){
        const x=((i*117.73-t*(rain?63:20)-cam*.41)%(width+40)+width+40)%(width+40)-12;
        const y=((i*81.44+t*(rain?209:ember?-31:24))%height+height)%height;
        g.moveTo(x,y);g.lineTo(x-(rain?2:1),y+(rain?6:2));
      }
      g.stroke();
    }
    g.save();g.translate(-cam,-camY);
    if(camY+height>H){
      const depth=g.createLinearGradient(0,H,0,Ninjury.STREET_Y);
      depth.addColorStop(0,"#10122100");depth.addColorStop(.45,"#111728bd");depth.addColorStop(1,"#090f1afc");
      g.fillStyle=depth;g.fillRect(cam,H,width,Math.max(0,camY+height-H));
    }
    for(const p of Ninjury.level.overpasses){
      if(p.x+p.w>cam&&p.x<cam+width)Ninjury.drawPiers(g,p,camY,camY+height);
    }
    if(Ninjury.STREET_Y<camY+height){
      const street=Ninjury.STREET_Y,img=Ninjury.frames["district-decks"][Ninjury.levelIndex];
      const base=camY+height;
      for(let x=Math.floor(cam/256)*256;x<cam+width;x+=256){
        g.drawImage(img,38,0,644,78,x,street,256,34);
        for(let y=street+34;y<base;y+=32)g.drawImage(img,38,17,644,61,x,y,256,32);
      }
      const shadow=g.createLinearGradient(0,street,0,street+130);
      shadow.addColorStop(0,"#101722bc");shadow.addColorStop(.3,"#101722d1");shadow.addColorStop(1,"#0b131cf2");
      g.fillStyle=shadow;g.fillRect(cam,street,width,base-street);
      rect(g,cam,street,width,3,"#32353d");rect(g,cam,street+3,width,5,"#10151b");
      for(let x=Math.floor(cam/40)*40;x<cam+width;x+=40){
        rect(g,x,street+7,27,4,"#10141c");rect(g,x,street+11,27,1,"#545052");
      }
    }
    for(const p of Ninjury.level.surfaces){
      const margin=p.motion?.range||0;
      if(p.x+p.w<cam-10-margin||p.x>cam+width+10+margin||p.y+p.h<camY-5-margin||p.y>camY+height+100+margin)continue;
      if(p.motion)Ninjury.drawMovingSurface(g,p,S.state==="playing"||S.state==="dying"?blend:1,S.platformTime);else Ninjury.drawSurface(g,p,camY,camY+height);
    }
    if(camY+height>=Ninjury.STREET_Y-48)Ninjury.drawPits(g,cam,cam+width);
    Ninjury.drawStains(g,S);
    for(const pad of Ninjury.level.pads){
      if(pad.x>cam-30&&pad.x<cam+width+30&&pad.y>camY-10&&pad.y<camY+height+30)Ninjury.drawSpring(g,pad,S.platformTime);
    }
    if(S.gait==="crawl"&&!S.dead){
      for(const rope of lines)drawHandline(g,rope,cam,camY,cam+width,camY+height);
    }
    for(const [x,y,label] of signs){
      if(x<cam-160||x>cam+width||y<camY||y>camY+height+45)continue;
      rect(g,x,y-45,label.length*8+12,22,"#171c28");rect(g,x+4,y-23,3,23,"#514956");text(g,label,x+6,y-30,13,"#9ff6ce");
    }
    checkpoints.slice(1).forEach((cp,i)=>{if(cp.x>cam-25&&cp.x<cam+width+60)beacon(g,cp,i+1<=S.cp,t);});
    for(const h of hazards){
      if(h.x<cam-185||h.x>cam+width+185||h.y<camY-160||h.y>camY+height+220)continue;
      Ninjury.drawTrap(g,h,S);
    }
    shards.forEach(([x,sy],i)=>{
      if(S.got.has(i)||x<cam-16||x>cam+width+16)return;
      const y=sy+Math.sin(t*2.9+i)*3;
      lamp(g,x,y,22,"#ffbf5855");
      path(g,[[x,y-11],[x+7,y],[x,y+10],[x-7,y]],"#f4b759","#704751",1.5);
      path(g,[[x,y-8],[x,y+6],[x-4,y]],"#ffeb9a");path(g,[[x+1,y-6],[x+4,y],[x+1,y+5]],"#df8754");
      if((t+i)%2<.55){rect(g,x+9,y-8,1,5,"#ffeeb0");rect(g,x+7,y-6,5,1,"#ffeeb0");}
    });
    if(finish<cam+width+60){
      const y=finishY;lamp(g,finish,y-47,82,"#52f9d82b");rect(g,finish-28,y-88,6,88,"#6fb5ad");rect(g,finish+28,y-88,6,88,"#6fb5ad");rect(g,finish-30,y-91,66,6,"#91ffe0");
      for(let a=0;a<5;a++)rect(g,finish-21,y-80+((a*17+t*30)%75),47,2,"#8dffe342");
      text(g,"EXIT",finish-19,y-103,17,"#bdffdf");
    }
    if(!S.dead){
      const floor=roofs.filter(p=>!p.gone&&S.x>=p.x&&S.x<=p.x+p.w&&p.y>=S.y-1).sort((a,b)=>a.y-b.y)[0];
      if(floor){const f=Ninjury.clamp(1-(floor.y-S.y-38)/230,.12,1);g.fillStyle="rgba(8,6,12,"+(.35*f)+")";g.beginPath();g.ellipse(S.x,floor.y,20*f,3,0,0,Math.PI*2);g.fill();}
    }
    for(const ghost of S.ghosts){g.globalAlpha=ghost.life*.38;Ninjury.drawRig(g,ghost.parts,S.missing);}g.globalAlpha=1;
    const bodyBlend=S.state==="playing"||S.state==="dying"?blend:1;
    const crownDetached=S.dead&&!S.joints.some(j=>j.bodyB.label==="crown");
    for(const d of S.debris){
      const b=d.body,p={...d.part,x:Ninjury.lerp(d.prevX,b.position.x,bodyBlend),
        y:Ninjury.lerp(d.prevY,b.position.y,bodyBlend),angle:Ninjury.lerp(d.prevAngle,b.angle,bodyBlend)};
      Ninjury.drawPart(g,p,false,crownDetached);for(const pin of d.pins||[])Ninjury.drawPin(g,p,pin);
    }
    if(S.deathPit)Ninjury.drawEmbeddedSpikes(g,S);
    for(const shot of S.shots)Ninjury.drawStar(g,shot.x,shot.y,shot.angle);
    Ninjury.drawBlood(g,S);
    if(!S.dead){g.save();g.translate((S.prevX-S.x)*(1-blend),(S.prevY-S.y)*(1-blend));Ninjury.drawRig(g,S.parts,S.missing);Ninjury.drawWounds(g,S);
      if(S.state==="ready")playerArrow(g,S.x,S.y,t);
      g.restore();}
    for(const f of S.fx){g.globalAlpha=Math.min(1,f.life*3);rect(g,f.x,f.y,f.size,f.size,f.color);}g.globalAlpha=1;g.restore();
    const shade=g.createLinearGradient(0,height-55,0,height);shade.addColorStop(0,"transparent");shade.addColorStop(1,"#100e1b5c");rect(g,0,height-55,width,55,shade);
    g.restore();
  }
  const neonDistrict={id:"neon-district",name:"Neon District",accent:"#a8f6df",far:"skyline-far",near:"rooftops-near",weather:"rain",
    WORLD:W,roofs,hazards,shards,checkpoints,finish,finishY,finishDir:1,lines,
    signs:[[4940,301,"EAST SHAFT   ↑"],[4888,-56,"←   RETURN WEST"],[3350,-142,"←   WEST SHAFT   ↑"],[3510,-496,"EXTRACTION   →"]]};
  Object.assign(Ninjury,{HEIGHT:H,STREET_Y:H+1080,LEVEL_BOTTOM:H+1240,neonDistrict,makeHandline,linePoint,progress,joinSurfaces,renderWorld});
})();

