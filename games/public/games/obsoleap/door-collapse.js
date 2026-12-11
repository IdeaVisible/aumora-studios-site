"use strict";

const DoorCollapse = (() => {
  const left = -49, top = -110, width = 98, height = 114;
  let cachedPlate;
  const clamp = n => Math.max(0, Math.min(1, n));
  function path(c, points) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
  }

  // These plate fragments tile the *visible* door. Splitting the printed sign
  // along the same fracture as the casing keeps its broken lettering legible.
  const rows = [
    [[-49,-110],[-31,-110],[-4,-110],[30,-110],[49,-110]],
    [[-49,-85],[-32,-84, -29,-88],[-3,-85, 2,-90],[31,-86, 28,-89],[49,-85]],
    [[-49,-56],[-30,-56, -33,-60],[6,-56, 0,-60],[34,-53, 29,-58],[49,-55]],
    [[-49,-28],[-32,-29, -28,-34],[-6,-32, 1,-36],[29,-27, 34,-33],[49,-29]],
    [[-49,4],[-31,4],[-3,4],[31,4],[49,4]]
  ];
  const pieces = [];
  for (let row = 0; row < rows.length - 1; row++) {
    for (let col = 0; col < rows[row].length - 1; col++) {
      const tl = rows[row][col], tr = rows[row][col+1];
      const bl = rows[row+1][col], br = rows[row+1][col+1];
      const pt = p => [p[0],p[1]];
      const points = [pt(tl), pt(tr)];
      if (br.length > 2) points.push([br[2],br[3]]);
      points.push(pt(br),pt(bl));
      if (bl.length > 2) points.push([bl[2],bl[3]]);
      const px = points.reduce((n,p)=>n+p[0],0)/points.length;
      const py = points.reduce((n,p)=>n+p[1],0)/points.length;
      const id = row*4+col+1;
      const side = px < 0 ? -1 : 1;
      const yaw = side*(.15+((id*23)%45)/40);
      const pointsLocal = points.map(([x,y])=>[x-px,y-py]);
      const finalScale = .22+(id%4)*.075;
      const floorExtent = Math.max(...pointsLocal.map(([x,y]) =>
        (x*Math.sin(yaw)+y*Math.cos(yaw))*finalScale));
      const restY = -floorExtent - Math.max(0,1-Math.abs(px)/36)*((id*17)%9);
      pieces.push({points,px,py,id,yaw,side,finalScale,restY,
        settleX:px*.62+side*(4+(id*11)%20),
        delay:.062+((id*13)%31)/300, duration:.25+(-py)/570,
        hop:6+((id*19)%13)});
    }
  }

  function plate() {
    if (cachedPlate) return cachedPlate;
    const atlas = document.createElement('canvas');
    atlas.width = width*2; atlas.height = height*2;
    const c = atlas.getContext('2d');
    c.scale(2,2); c.translate(-left,-top);
    FactoryArt.exit(c,[0,0],1,0,false,false,false);
    cachedPlate=atlas;
    return atlas;
  }
  function arrow(c, age, dir) {
    const t=clamp(age/.27);
    if(t>=1) return;
    c.save(); c.translate(0,-36+t*24);
    c.rotate(dir*t*.77);c.scale(dir*(1-t*.26),1-t*.96);
    c.globalAlpha=.8*(1-t*t);
    path(c,[[-11,-12],[1,-12],[13,0],[1,12],[-11,12],[1,0]]);
    c.closePath();c.fillStyle=t>.09?'#ffbc51':'#e7d5ad';c.fill();
    c.restore();
  }
  function shard(c, image, p, age, dir) {
    const local=Math.max(0,age-p.delay);
    const fall=clamp(local/p.duration);
    const after=clamp((local-p.duration)/.28);
    const bounce=Math.abs(Math.sin(after*Math.PI*2))*(1-after)*(1-after);
    const travel=.77*fall+.23*after;
    const x=p.px+(p.settleX-p.px)*travel+dir*4*travel;
    const y=p.py+(p.restY-p.py)*fall*fall-p.hop*Math.sin(fall*Math.PI)-bounce*p.hop*.57;
    const angle=p.yaw*fall+Math.sin(after*Math.PI*2)*.22*(1-after)*p.side;
    const scale=1-(1-p.finalScale)*fall;
    c.save();c.translate(x,y);c.scale(1,scale);c.rotate(angle);c.translate(-p.px,-p.py);
    path(c,p.points);c.closePath();c.clip();
    c.drawImage(image,left,top,width,height);
    c.restore();
  }
  function flashes(c, age, dir) {
    for(let i=0;i<17;i++){
      const t=age-.055-(i%5)*.032;
      if(t<0||t>.48)continue;
      const angle=(i*2.39996)-1.3, speed=25+(i*17)%67;
      const vx=Math.cos(angle)*speed+dir*10;
      const vy=-67-Math.sin(angle)*speed*.45;
      const x=(i%2?5:-13)+vx*t,y=-50-(i%4)*9+vy*t+205*t*t;
      c.globalAlpha=(1-t/.48)*.9;
      c.strokeStyle=i%3?'#ffb154':'#fff2c7';c.lineWidth=1.1+(i%3)*.3;
      path(c,[[x,y],[x-vx*.028,y-(vy+410*t)*.028]]);c.stroke();
    }
    for(let i=0;i<12;i++){
      const t=age-.36-((i*7)%9)*.024;
      if(t<0||t>.42)continue;
      const u=t/.42,side=i%2?1:-1;
      const x=side*(12+(i*11)%33+u*(11+i%6));
      const y=-3-u*(10+(i*7)%19);
      c.globalAlpha=.35*(1-u);c.fillStyle=i%3?'#caa17d':'#765557';
      c.beginPath();c.ellipse(x,y,3+u*6,2+u*4,side*.3,0,Math.PI*2);c.fill();
    }
    c.globalAlpha=1;
  }
  function draw(c,x,y,age,dir=1){
    age=Math.max(0,age);dir=dir<0?-1:1;
    const image=plate();
    c.save();c.translate(x,y);
    // The deck's contact shadow stays put while the empty door folds down.
    c.fillStyle='#2f20334a';c.beginPath();c.ellipse(0,-1,44,2.5,0,0,Math.PI*2);c.fill();
    if(age<.062){
      c.translate(Math.sin(age*210)*age*17,0);
      c.drawImage(image,left,top,width,height);
    }else{
      c.save();c.beginPath();c.rect(-110,-148,220,149);c.clip();
      for(const p of pieces)shard(c,image,p,age,dir);
      c.restore();
    }
    arrow(c,age,dir);if(age<1)flashes(c,age,dir);
    c.restore();
  }
  return {draw};
})();
