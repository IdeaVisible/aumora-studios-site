window.Ninjury = window.Ninjury || {};
(() => {
  const images = {};
  const frames = {};
  const sides = ["left", "right"];
  const names = ["pelvis","waist","chest","mask","crown",...sides.flatMap(s => ["thigh","shin","foot","upper-arm","forearm","hand"].map(p => s+"-"+p))];
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const xy = (x,y) => ({x,y});
  const lerp = (a,b,t) => a+(b-a)*t;
  const skylineLoads=new Map();
  let activeSkyline=[];
  async function loadSkyline(level){
    const layers=[level.far,level.near];
    for(const old of activeSkyline)if(!layers.includes(old))delete images[old];
    activeSkyline=layers;
    await Promise.all(layers.map(name=>{
      if(images[name])return;
      if(!skylineLoads.has(name)){
        const img=new Image();img.src="assets/"+name+".webp";
        skylineLoads.set(name,img.decode().then(()=>{
          if(activeSkyline.includes(name))images[name]=img;
        }).finally(()=>skylineLoads.delete(name)));
      }
      return skylineLoads.get(name);
    }));
  }
  async function loadArt() {
    const webpAssets = ["district-decks","district-walls","machinery","roof-fittings"];
    const assets = [...webpAssets,"shinobi","exposed-brain",...names.filter(n=>n!=="mask" && n!=="crown")];
    await Promise.all(assets.map(async name => {
      const img = new Image();
      img.src = "assets/" + name + (webpAssets.includes(name) ? ".webp" : ".png") + "?v=10";
      await img.decode();
      images[name] = img;
    }));
    // Copy each cell at native resolution. Filtering a rectangle directly
    // from a packed sheet can sample the opaque edge of its neighbor.
    function cell(image,x,y,w,h){
      const tile=document.createElement("canvas");
      tile.width=w;tile.height=h;
      const g=tile.getContext("2d");
      g.imageSmoothingEnabled=false;g.drawImage(image,-x,-y);
      return tile;
    }
    for(const [name,w,h] of [["district-decks",720,96],["district-walls",64,320],["roof-fittings",240,128],["machinery",192,192]]){
      const image=images[name],tiles=[];
      for(let y=0;y<image.height;y+=h)for(let x=0;x<image.width;x+=w)tiles.push(cell(image,x,y,w,h));
      frames[name]=tiles;
    }
    await loadSkyline(Ninjury.level);
    const head=images.shinobi;
    const cut=Math.round(head.height*.47);
    for(const [name,top,height] of [["crown",0,cut],["mask",cut,head.height-cut]]){
      images[name]=cell(head,0,top,head.width,height);
    }
  }
  // Contact, load, toe-off, flight, passing and reach, measured at the ankle.
  const stride = [[12,32],[3,34],[-9,33],[-19,26],[-22,12],[-10,6],[5,10],[17,22]];
  function footTarget(phase){
    const u=(phase%1)*stride.length, i=Math.floor(u), t=u-i;
    const p0=stride[(i+7)%8],p1=stride[i],p2=stride[(i+1)%8],p3=stride[(i+2)%8];
    const sample=j=>.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t*t*t);
    return xy(sample(0),sample(1));
  }
  function bend(a,b,l1,l2,sign){
    const dx=b.x-a.x,dy=b.y-a.y,dist=Math.max(.01,Math.hypot(dx,dy)), d=clamp(dist,Math.abs(l1-l2)+.01,l1+l2-.01);
    const along=(d*d+l1*l1-l2*l2)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-along*along))*sign;
    return xy(a.x+dx/dist*along+dy/dist*h,a.y+dy/dist*along-dx/dist*h);
  }
  function pose({x=0,y=0,mode="ready",phase=0,face=1,spin=0,rise=0,clock=0,gait="run",support="",ground=true,load=0,monoArm=false}={}){
    const run=mode==="run",flip=mode==="flip",air=mode==="jump",wall=mode==="wall";
    const crawl=gait==="crawl",hop=gait==="hop";
    const crouch=hop?load*7:mode==="land"?4:0, bob=crawl?Math.sin(phase*Math.PI*4)*.8:run?Math.cos(phase*4*Math.PI)*1.8:Math.sin(clock*2.9)*.65;
    const lean=run?8:flip?6:air?4:wall?-4:3;
    const pelvis=crawl?xy(-11,bob):xy(0,bob+crouch), waist=crawl?xy(-4,-3+bob):xy(lean*.36,-8+bob+crouch);
    const shoulder=crawl?xy(10,-9+bob):xy(lean,-25+bob+crouch);
    const neck=xy(shoulder.x+(crawl?4:1),shoulder.y-(crawl?1:3));
    const c=Math.cos(spin*face),s=Math.sin(spin*face);
    const world=p=>xy(x+p.x*face*c-p.y*s,y+p.x*face*s+p.y*c);
    const parts=[];
    function add(id,parent,center,w,h,ang,joint,z){
      const p=world(center);
      parts.push({id,parent,x:p.x,y:p.y,w,h,angle:(ang+spin)*face,face,joint:world(joint),z});
    }
    function link(id,parent,a,b,width,over,z,joint=a){
      add(id,parent,xy((a.x+b.x)/2,(a.y+b.y)/2),width,Math.hypot(a.x-b.x,a.y-b.y)+over,Math.atan2(a.x-b.x,b.y-a.y),joint,z);
    }
    add("pelvis",null,pelvis,19,14,-lean*.018,pelvis,4);
    link("waist","pelvis",xy(waist.x,waist.y-3),pelvis,19,3,5,pelvis);
    link("chest","waist",shoulder,waist,23,7,6,waist);
    for(const [i,side] of sides.entries()){
      const near=i===1,prefix=side+"-",cycle=(phase+(near?0:.5))%1;
      const hip=xy(pelvis.x+(near?-2:2),pelvis.y+2);
      let foot,hand;
      if(crawl){
        const stroke=monoArm?phase:cycle;
        const pull=stroke<.62;
        const reach=pull?1-stroke/.62:(stroke-.62)/.38;
        hand=xy(shoulder.x-6+26*reach,4-(pull?0:Math.sin(reach*Math.PI)*11));
        if(!ground)hand=xy(shoulder.x+19,shoulder.y-3);
        foot=xy(hip.x-32,4);
      }else if(hop&&!flip&&!wall){
        const lift=ground?0:clamp(1-Math.abs(rise)/500,.2,1);
        foot=side===support?xy(2+lift*9,34-lift*13):xy(-14,12);
        hand=xy(shoulder.x+(near?-13:13),shoulder.y+5+load*9-lift*5);
      }else if(run){
        foot=footTarget(cycle);
        const swing=Math.cos(cycle*2*Math.PI);
        hand=xy(shoulder.x+2-15*swing,shoulder.y+13+4*swing);
      }else if(flip){
        foot=near?xy(9,12):xy(-11,6);hand=near?xy(20,-8):xy(13,-11);
      }else if(wall){
        foot=near?xy(12,24):xy(20,7);hand=near?xy(21,-37):xy(17,-43);
      }else if(air){
        const lower=clamp(rise/600,-1,1);
        foot=near?xy(18,14+lower*9):xy(-19,20+lower*7);
        hand=near?xy(-11,-9):xy(22,-33);
      }else{
        foot=near?xy(-16,34):xy(14,34);
        hand=near?xy(-10,-6+bob):xy(21,-20+bob);
      }
      const knee=crawl?xy(hip.x-17,2):bend(hip,foot,20,20,1);
      link(prefix+"thigh","pelvis",hip,knee,13.6,4,near?7:0);
      link(prefix+"shin",prefix+"thigh",knee,foot,9,4,near?8:1);
      const footPitch=run?(cycle>.36&&cycle<.79?-.47:.04):flip?-.55:air?(near?-.1:.55):0;
      add(prefix+"foot",prefix+"shin",xy(foot.x+3,foot.y+2),16,8,footPitch,foot,near?9:2);
      const arm=xy(shoulder.x+(near?-3:3),shoulder.y+2);
      const elbow=bend(arm,hand,15,14,-1);
      link(prefix+"upper-arm","chest",arm,elbow,11.5,4,near?12:3);
      link(prefix+"forearm",prefix+"upper-arm",elbow,hand,8.5,3,near?13:3.1);
      add(prefix+"hand",prefix+"forearm",xy(hand.x+1.8,hand.y),10,8,-.35,hand,near?14:3.2);
    }
    const headX=neck.x+(crawl?3:-2),headTop=neck.y-(crawl?18:24),hw=31,hh=28,cut=hh*(images.crown?images.crown.height/images.shinobi.height:.47);
    add("mask","chest",xy(headX,headTop+cut+(hh-cut)/2),hw,hh-cut,0,neck,15);
    parts[parts.length-1].ribbon = Math.sin(clock*7 + phase*6.28)*2.1;
    add("crown","mask",xy(headX,headTop+cut/2),hw,cut,0,xy(headX+3,headTop+cut),16);
    return parts.sort((a,b)=>a.z-b.z);
  }
  function drawPart(ctx,p,wholeHead=false,exposedBrain=false){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.scale(p.face,1);
    if(p.id==="chest"){
      // The collar belongs to the chest, including when it becomes a rigid body.
      const y=-p.h/2;
      ctx.fillStyle="#242337";ctx.beginPath();ctx.moveTo(-7,y+6);
      ctx.lineTo(-5,y-3);ctx.lineTo(3,y-5);ctx.lineTo(7,y-2);
      ctx.lineTo(8,y+5);ctx.closePath();ctx.fill();
      ctx.fillStyle="#60556b";ctx.fillRect(-4,y-2,9,2);
    }
    if(p.id==="mask"){
      if(exposedBrain&&!wholeHead){
        const brain=images["exposed-brain"],w=p.w*.71,h=w*brain.height/brain.width;
        ctx.drawImage(brain,-p.w*.245,-p.h/2-h+2.8,w,h);
      }
      const wave=p.ribbon||0;
      ctx.fillStyle="#8e294a";ctx.beginPath();ctx.moveTo(-4,-6);ctx.lineTo(-15,-4);ctx.lineTo(-24,-7+wave);ctx.lineTo(-31,-4+wave);ctx.lineTo(-23,-2+wave);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();
      ctx.fillStyle="#fa5968";ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(-16,-9);ctx.lineTo(-24,-8+wave);ctx.lineTo(-34,-12+wave);ctx.lineTo(-26,-5+wave);ctx.lineTo(-16,-5);ctx.closePath();ctx.fill();
    }
    if(wholeHead){
      const h=p.h*images.shinobi.height/images.mask.height;
      ctx.drawImage(images.shinobi,-p.w/2,p.h/2-h,p.w,h);
    }else ctx.drawImage(images[p.id],-p.w/2,-p.h/2,p.w,p.h);
    ctx.restore();
  }
  function drawRig(ctx,parts,missing=new Set()){
    const intactHead=!missing.has("mask")&&!missing.has("crown");
    for(const p of parts) if(!missing.has(p.id)){
      if(p.id==="crown"&&intactHead)continue;
      drawPart(ctx,p,p.id==="mask"&&intactHead,missing.has("crown"));
    }
  }
  Object.assign(Ninjury,{images,frames,names,loadArt,loadSkyline,pose,drawRig,drawPart,clamp,lerp});
})();
