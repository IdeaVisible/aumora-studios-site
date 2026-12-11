"use strict";

const HazardArt = (() => {
  const ink = "#281c28", steel = "#786773", silver = "#d9bfaa";
  const cream = "#ffe3a2", amber = "#eaae58", rust = "#ae5a3c", black = "#392b37";

  function panel(c,x,y,w,h,r,fill,stroke=ink,weight=1.7) {
    if (w <= 0 || h <= 0) return;
    c.beginPath();
    c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=weight; c.stroke(); }
  }
  function line(c,x,y,X,Y,color,width=1.5) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function polygon(c,points,fill,stroke=ink,width=1.7) {
    c.beginPath();
    for(let i=0;i<points.length;i+=2) {
      if(i===0) c.moveTo(points[i],points[i+1]); else c.lineTo(points[i],points[i+1]);
    }
    c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function circle(c,x,y,r,color,stroke=null,width=1) {
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function bolt(c,x,y,r=2.2) {
    circle(c,x,y,r,"#c3ad98",ink,.95);
    line(c,x-r*.5,y+r*.5,x+r*.5,y-r*.5,"#53404a",.85);
  }
  function caution(c,x,y,w,h,band=14) {
    if(w<=0||h<=0)return;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    c.fillStyle=amber;c.fillRect(x,y,w,h);
    for(let i=x-h;i<x+w+band;i+=band){
      polygon(c,[i,y,i+band*.44,y,i+band*.44+h*.67,y+h,i+h*.67,y+h],black,null);
    }
    line(c,x,y+.7,x+w,y+.7,"#ffdd95",1);
    c.restore();
  }
  function spark(c,x,y,r,angle=0) {
    c.save(); c.translate(x,y); c.rotate(angle);
    polygon(c,[0,-r,r*.24,-r*.21,r*.76,0,r*.20,r*.22,0,r,-r*.22,r*.19,-r*.76,0,-r*.22,-r*.21],cream,null);
    c.restore();
  }
  function chrome(c,x,width) {
    const g=c.createLinearGradient(x,0,x+width,0);
    for(const [at,tint] of [[0,"#594a59"],[.16,"#9d8a8a"],[.29,"#f0dcc4"],[.39,"#ffecd4"],[.42,"#c3b0a9"],[.66,"#907b81"],[1,"#594752"]])g.addColorStop(at,tint);
    return g;
  }
  function hydraulic(c,m,time,topY) {
    const cx=m.x+m.w/2, y=m.y, w=m.w, h=m.h;
    const roof=Math.min(y-12,topY-5), travel=Math.max(0,y-roof);
    const piston=Math.min(31,w*.24), chamber=Math.min(62,w*.45);
    const chamberH=Math.min(92,travel*.49), collarY=roof+chamberH;
    // Split-height cylinder and flexible oil hose keep both attachments connected throughout the stroke.
    const oilX=cx-w*.28, portY=y+h*.25;
    if(travel>14){
      c.beginPath();c.moveTo(cx-chamber*.46,roof+chamberH*.42);
      c.bezierCurveTo(oilX-18,collarY+12,oilX-19,portY-26,oilX,portY-4);
      c.strokeStyle=ink;c.lineWidth=5;c.stroke();c.strokeStyle="#884e41";c.lineWidth=2;c.stroke();
      for(const side of [-1,1]){
        const guide=cx+side*w*.32;
        panel(c,guide-2.5,roof+4,5,travel+3,1,"#8a7780",ink,1.3);
        panel(c,guide-6,roof+4,12,Math.min(34,travel*.6),2,steel);
      }
    }
    panel(c,cx-piston/2,collarY,piston,Math.max(2,y-collarY+6),1,chrome(c,cx-piston/2,piston));
    panel(c,cx-chamber/2,roof,chamber,chamberH,4,"#99533b",ink,2.6);
    panel(c,cx-chamber*.36,roof+4,chamber*.20,chamberH-9,2,"#d4874e",null);
    for(const part of [.18,.80,.95]){
      const bandY=roof+chamberH*part;
      panel(c,cx-chamber*.57,bandY,chamber*1.14,5,1.7,"#8c7975",ink,1.6);
      line(c,cx-chamber*.5,bandY+1,cx+chamber*.5,bandY+1,silver,1.1);
    }
    if(chamberH>36){
      for(let i=0;i<4;i++)line(c,cx+chamber*.25,roof+chamberH*.35+i*4,cx+chamber*.39,roof+chamberH*.35+i*4,ink,1.7);
      if(w>105){
        const dialX=cx-chamber*.43,dialY=roof+chamberH*.59,rad=8;
        panel(c,dialX-6,dialY+3,13,6,1,steel,ink,1.3);
        circle(c,dialX,dialY,rad+1.3,black,ink,1.5);
        circle(c,dialX,dialY,rad-1,cream,ink,1.25);
        for(let i=0;i<5;i++){
          const a=(i*.21- .94)*Math.PI;
          line(c,dialX+Math.cos(a)*5.2,dialY+Math.sin(a)*5.2,dialX+Math.cos(a)*6,dialY+Math.sin(a)*6,ink,1);
        }
        const angle=(-.77+(m.strength||0)*.65)*Math.PI;
        line(c,dialX,dialY,dialX+Math.cos(angle)*5,dialY+Math.sin(angle)*5,"#b44e3c",1.3);
        circle(c,dialX,dialY,1.1,black);
      }
    }
    if(w>65){
      for(const side of [-1,1]){
        const x=cx+side*w*.27;
        polygon(c,[x-9,y+1,x-7,y-7,x+5,y-7,x+10,y+1],"#9b715f",ink,1.6);
        bolt(c,x,y-3,1.9);
        line(c,cx+side*piston*.54,y-9,x-side*5,y-2,ink,3.4);
      }
    }
    panel(c,cx-piston*.87,y-6,piston*1.74,9,2,steel,ink,1.8);
    // The flat bottom of the die is the collision face.
    const bevel=Math.min(9,w*.09,h*.23), stripeH=Math.min(9,h*.29);
    polygon(c,[m.x,y+bevel,m.x+bevel,y,m.x+w-bevel,y,m.x+w,y+bevel,m.x+w,y+h-bevel*.5,m.x+w-bevel*.5,y+h,m.x+bevel*.5,y+h,m.x,y+h-bevel*.5],rust,ink,2.8);
    line(c,m.x+bevel+1,y+2,m.x+w-bevel-1,y+2,"#ffb675",1.8);
    polygon(c,[m.x+2,y+h*.51,m.x+w-2,y+h*.51,m.x+w-4,y+h-2,m.x+4,y+h-2],"#4d3841",null);
    caution(c,m.x+3,y+h*.52,w-6,stripeH,Math.min(19,w*.16));
    panel(c,m.x+2,y+h-4.5,w-4,3.5,.6,chrome(c,m.x,w),ink,1);
    if(w>=52){
      const slotW=Math.min(37,w*.27), slotY=y+h*.19;
      panel(c,cx-slotW/2,slotY,slotW,Math.max(3,h*.19),2,black,ink,1);
      for(let i=0;i<3;i++)line(c,cx-slotW*.35+i*slotW*.28,slotY+1.7,cx-slotW*.27+i*slotW*.28,slotY+1.7,amber,1.3);
      const lamp=m.stage==="charge" ? "#ffae48" : m.active ? "#ffcf73" : "#906451";
      circle(c,m.x+w*.81,y+h*.29,Math.min(3,h*.095),lamp,ink,.9);
    }
    for(const dx of [.09,.91])bolt(c,m.x+w*dx,y+h*.28,Math.min(2.9,h*.10));
  }
  function slit(c,x,base,w,down,t,charge) {
    c.save();c.translate(x,base);c.scale(1,down?-1:1);
    panel(c,-2,-1.5,w+4,8,1.8,"#806a72",ink,1.6);
    line(c,0,-.1,w,-.1,silver,1);
    const count=Math.max(1,Math.round(w/16)),step=w/count;
    for(let i=0;i<count;i++){
      const a=i*step+.16*step,slot=step*.69;
      panel(c,a,1,slot,2.9,.7,black,ink,.8);
      if(charge)line(c,a+1,2.4,a+slot-1,2.4,amber,1.35);
    }
    if(w>20){bolt(c,1.2,4.5,1.25);bolt(c,w-1.2,4.5,1.25);}
    c.restore();
  }
  function spikes(c,m,time) {
    const down=m.direction==="down", base=Number.isFinite(m.baseY)?m.baseY:(down?m.y:m.y+m.h);
    slit(c,m.x,base,m.w,down,time,m.stage==="charge");
    if(!m.active||m.h<1)return;
    const count=Math.max(1,Math.round(m.w/16)), step=m.w/count;
    for(let i=0;i<count;i++){
      const x=m.x+i*step, foot=down?m.y:m.y+m.h, tip=down?m.y+m.h:m.y;
      polygon(c,[x+.5,foot,x+step*.57,tip,x+step-.4,foot],silver,ink,1.6);
      polygon(c,[x+step*.57,tip+Math.sign(foot-tip)*2,x+step*.68,foot,x+step-1,foot],"#826379",null);
      line(c,x+step*.14,foot+(tip-foot)*.12,x+step*.51,tip+(foot-tip)*.15,"#fff0b0",1.25);
    }
  }
  function saw(c,m,time){
    const down=m.direction==="down";
    const mx=m.mountX ?? m.x+m.w*.5, my=m.mountY ?? m.baseY ?? m.y+m.h*.5;
    // The fixed gearbox stays at the original aperture, even as the blade traverses.
    const slotW=Math.max(23,m.w+5);
    c.save();c.translate(mx,my);c.scale(1,down?-1:1);
    polygon(c,[-slotW*.54,2,-slotW*.43,-3,slotW*.43,-3,slotW*.54,2,slotW*.49,9,-slotW*.49,9],steel,ink,1.7);
    panel(c,-slotW*.39,-.8,slotW*.78,4,1.2,black,ink,.8);
    line(c,-slotW*.36,3.6,slotW*.36,3.6,silver,1);
    for(const side of [-1,1]){
      bolt(c,side*slotW*.445,5.8,1.5);
      if(m.stage==="charge")line(c,side*slotW*.22,1,side*slotW*.33,1,amber,1.8);
    }
    c.restore();
    if(!m.active)return;
    if(m.h<1||m.w<1)return;
    const r=m.w*.5, cx=m.x+r, cy=m.y+m.h*.5;
    line(c,mx,my,cx,cy,ink,6.2);
    line(c,mx,my,cx,cy,"#9c8490",3);
    c.save();c.translate(cx,cy);c.scale(1,m.h/m.w);c.rotate(time*6.2);
    const n=r>18?15:11, points=[];
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n;
      for(const [offset,radius] of [[0,.76],[.17,.98],[.48,1],[.78,.77]]){
        const ang=a+2*Math.PI*offset/n;
        points.push(Math.cos(ang)*r*radius,Math.sin(ang)*r*radius);
      }
    }
    polygon(c,points,"#c5a9a3",ink,1.75);
    circle(c,0,0,r*.67,"#695564",ink,1.4);
    for(let i=0;i<4;i++){
      const a=i*Math.PI*.5;
      line(c,Math.cos(a)*r*.41,Math.sin(a)*r*.41,Math.cos(a+.3)*r*.62,Math.sin(a+.3)*r*.62,silver,Math.max(1,r*.09));
    }
    circle(c,0,0,r*.27,amber,ink,1.6);bolt(c,0,0,Math.max(1.3,r*.11));
    c.restore();
  }
  function laser(c,m,time){
    const mid=m.y+m.h/2;
    const charging=m.stage==="charge";
    if(m.active){
      c.fillStyle="#fa59541f";c.fillRect(m.x,mid-m.h/2-2,m.w,m.h+4);
      c.fillStyle="#f25065";c.fillRect(m.x,mid-m.h*.5,m.w,m.h);
      c.fillStyle="#ffab88";c.fillRect(m.x,mid-m.h*.26,m.w,m.h*.52);
      line(c,m.x,mid,m.x+m.w,mid,"#fff0c6",Math.max(1,m.h*.18));
      spark(c,m.x+m.w-1,mid,5+Math.sin(time*10)*1.2,time*.8);
    }
    // Paired collimators are bolted into the rear wall. Their warning light stays
    // local to the lens so an unpowered span is visibly open.
    for(const side of [-1,1]){
      const x=side<0?m.x:m.x+m.w;
      c.save();c.translate(x,mid);c.scale(side<0?1:-1,1);
      panel(c,-23,-12,11,25,2,"#695867",ink,1.7);
      bolt(c,-18,-8,1.5);bolt(c,-18,9,1.5);
      c.beginPath();c.moveTo(-12,6);c.bezierCurveTo(-14,18,-25,18,-26,11);c.lineTo(-29,8);
      c.strokeStyle=ink;c.lineWidth=3.2;c.stroke();c.strokeStyle="#a56955";c.lineWidth=1.2;c.stroke();
      panel(c,-32,5,5,5,1,steel,ink,1);
      polygon(c,[-18,-4,-15,-8,-6,-8,-2,-5,-2,5,-6,8,-15,8,-18,4],"#ae664b",ink,1.8);
      for(let i=0;i<2;i++)line(c,-14+i*4,-4,-14+i*4,4,"#6e4344",1.5);
      panel(c,-5,-7,5,14,1.3,steel,ink,1.5);
      panel(c,-1.8,-4.3,2.7,8.6,.8,m.active?"#ffe9c4":charging?"#ffb46d":"#995f65",ink,.8);
      if(charging){
        const r=4.5+Math.sin(time*16)*1.2;
        c.beginPath();c.arc(0,0,r,-1.13,1.13);c.strokeStyle="#ffb87d";c.lineWidth=1.8;c.stroke();
        circle(c,-9,-4,1.5,"#ffe2a2");
      }
      c.restore();
    }
  }
  function zap(c,m,time) {
    const cx=m.x+m.w/2,y0=m.y,y1=m.y+m.h,half=m.w*.45;
    // Opposed ceramic posts remain legible with the discharge switched off.
    for(const [y,s] of [[y0,-1],[y1,1]]){
      c.save();c.translate(cx,y);c.scale(1,s);
      panel(c,-10,12,20,5,1.4,steel,ink,1.5);
      bolt(c,-6.8,14.4,1.3);bolt(c,6.8,14.4,1.3);
      panel(c,-3.8,1,7.6,12,1,"#b59a89",ink,1.3);
      for(const h of [4,8])panel(c,-6.2,h,12.4,2.6,.9,"#e3c7ad",ink,.85);
      circle(c,0,1,3.4,m.active?"#ffe19b":m.stage==="charge"?"#ffba73":"#a87354",ink,1.1);
      if(m.stage==="charge")spark(c,0,-1,2.6+.8*Math.sin(time*15),.2);
      c.restore();
    }
    if(!m.active)return;
    c.save();c.beginPath();c.rect(m.x,m.y,m.w,m.h);c.clip();
    c.fillStyle="#ffd88020";c.fillRect(m.x,y0,m.w,m.h);
    const steps=Math.max(3,Math.ceil(m.h/13)), seed=Math.floor(time*14);
    for(const [shift,width,color] of [[0,5,"#83434f"],[0,3.2,"#ff9767"],[0,1.35,"#fff0bd"],[.7,.9,"#eab2ee"]]){
      c.beginPath();c.moveTo(cx,y0);
      for(let i=1;i<steps;i++){
        const n=Math.sin((i*129.39+seed*1.21+shift)*19.2);
        c.lineTo(cx+n*half*.83,y0+m.h*i/steps);
      }
      c.lineTo(cx,y1);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    c.restore();
  }
  function magnet(c,m,time,topY){
    const cx=m.x+m.w*.5, half=Math.min(m.w*.45,31), band=Math.min(m.h,12);
    if(m.active&&m.h>22){
      c.save();c.beginPath();c.rect(m.x,m.y+band,m.w,m.h-band);c.clip();
      const grad=c.createLinearGradient(0,m.y+band,0,m.y+m.h);
      grad.addColorStop(0,"#fa9d6936");grad.addColorStop(1,"#d597f007");
      c.fillStyle=grad;c.fillRect(m.x,m.y+band,m.w,m.h);
      for(const direction of [-1,1]){
        for(let i=0;i<3;i++){
          const cycle=(time*.55+i/3)%1;
          const y=m.y+band+cycle*(m.h-band);
          const extent=m.w*(.19+.23*Math.sin(cycle*Math.PI*.6));
          c.globalAlpha=.55*Math.sin(cycle*Math.PI);
          c.beginPath();c.moveTo(cx+direction*(extent-7),y-2);
          c.quadraticCurveTo(cx+direction*extent,y-4,cx+direction*(extent+5),y-13);
          c.strokeStyle="#ffbf99";c.lineWidth=1.6;c.stroke();
        }
      }c.restore();
    }
    const anchor=cx-half*.55;
    line(c,anchor-2,topY,anchor-2,m.y-10,ink,2.4);
    line(c,cx+half*.55,topY,cx+half*.55,m.y-10,ink,2.4);
    panel(c,cx-half-4,m.y-14,half*2+8,6,2,"#5b4c5c",ink,1.5);
    for(const sign of [-1,1]){
      const coil=cx+sign*half*.65;
      panel(c,coil-5,m.y-16,10,16,2,"#cc834f",ink,1.4);
      for(let i=0;i<4;i++)line(c,coil-4,m.y-14+i*3,coil+4,m.y-12+i*3,m.stage==="charge"?"#ffd195":"#824335",1.2);
    }
    panel(c,m.x,m.y,m.w,band,2,"#7b515d",ink,1.6);
    panel(c,cx-half,m.y-6,half*2,Math.min(13,band+3),3,"#ba654a",ink,1.8);
    for(const sign of [-1,1]){
      const end=cx+sign*half;
      panel(c,end-5,m.y+1,10,Math.max(4,band-1),1.4,"#c2a9aa",ink,1.2);
    }
    for(let i=-1;i<=1;i++)line(c,cx+i*5,m.y-3,cx+i*5-2,m.y+4,cream,1.3);
  }
  function hatch(c,m){
    if(m.w<2||m.h<1)return;
    const h=Math.min(15,m.h);
    panel(c,m.x,m.y,m.w,h,1.8,"#726172",ink,2);
    line(c,m.x+1,m.y+2,m.x+m.w-1,m.y+2,silver,2);
    for(let i=m.x+10;i<m.x+m.w-2;i+=18)line(c,i-4,m.y+h-2,i+2,m.y+4,"#463744",1.5);
    if(m.w>16){bolt(c,m.x+4,m.y+h*.55,1.5);bolt(c,m.x+m.w-4,m.y+h*.55,1.5);}
  }
  function draw(c,hazards,time=0,topY=0){
    c.save();c.lineJoin="round";c.lineCap="round";
    for(const m of hazards){
      if(m.w<=0||m.h<0)continue;
      switch(m.kind){
        case "ram":hydraulic(c,m,time,topY);break;
        case "spikes":spikes(c,m,time);break;
        case "saw":saw(c,m,time);break;
        case "laser":laser(c,m,time);break;
        case "zap":zap(c,m,time);break;
        case "magnet":magnet(c,m,time,topY);break;
        case "hatch":hatch(c,m);break;
      }
    }c.restore();
  }
  return {draw};
})();
