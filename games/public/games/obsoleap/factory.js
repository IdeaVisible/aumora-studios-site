"use strict";

const FactoryArt = (() => {
  const ink='#412c37', light='#f6e4ae', dark='#503840', brass='#e5ad56', coral='#ed7847';
  function box(c,x,y,w,h,r,fill,edge=ink,lw=2){
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(fill){c.fillStyle=fill;c.fill();}if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke();}
  }
  function poly(c,pts,fill,stroke=ink,lw=2){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
  }
  function line(c,x,y,X,Y,color,lw=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=lw;c.stroke();
  }
  function dot(c,x,y,r,fill,edge=null,w=1.5){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
  }
  function screw(c,x,y,r=3){
    dot(c,x,y,r,'#c8aa8c',ink,1.4);line(c,x-r*.48,y+r*.4,x+r*.48,y-r*.4,ink,1);
  }
  function stripes(c,x,y,w,h,base=brass){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle=base;c.fillRect(x,y,w,h);
    for(let a=x-h;a<x+w+h;a+=19) poly(c,[[a,y],[a+7,y],[a+7+h*.7,y+h],[a+h*.7,y+h]],ink,null);
    c.restore();
  }
  function label(c,text,x,y,font,color,align='center'){
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=font;c.fillText(text,x,y);
  }
  function girder(c,b){
    const {x,y,w,h}=b;
    box(c,x,y+6,w,h,3,'#65484a',ink,3);
    const grad=c.createLinearGradient(0,y,0,y+160);grad.addColorStop(0,'#775852');grad.addColorStop(.42,'#644849');grad.addColorStop(1,'#4d353e');
    box(c,x+6,y+19,w-12,h-18,4,grad,ink,1.4);
    c.save();c.beginPath();c.rect(x+7,y+25,w-14,h-25);c.clip();
    for(let a=x+11;a<x+w-12;a+=102){
      const width=Math.min(93,x+w-12-a);
      if(width<16)continue;
      box(c,a,y+31,width,72,4,'#644849','#4a333c',2);
      line(c,a+2,y+35,a+2,y+96,'#a37f6a',2);
      c.save();c.beginPath();c.rect(a+3,y+34,width-6,65);c.clip();
      line(c,a-8,y+107,a+width+3,y+30,'#4e363e',9);line(c,a-8,y+104,a+width+3,y+27,'#8d695c',3);
      c.restore();screw(c,a+7,y+38,2.2);screw(c,a+width-7,y+95,2.2);
      if(width>72){line(c,a+12,y+115,a+width-9,y+115,'#432e38',2);line(c,a+12,y+118,a+width-9,y+118,'#805f56',1);}
    }
    c.restore();
    c.save();c.beginPath();c.rect(x+4,y+22,w-8,h-23);c.clip();
    for(let i=0;i<w/10;i++){
      const ax=x+((i*79+11)%w),ay=y+26+(i*37%118);
      line(c,ax,ay,ax+2+(i%7),ay-1,i%3?'#f9c89032':'#21151d64',.9);
    }
    c.restore();
    box(c,x-1,y,w+2,20,3,'#826057',ink,3);
    box(c,x-1,y,w+2,7,2,'#d5bc9a',ink,1.8);
    line(c,x+3,y+2,x+w-3,y+2,'#f2eec6',2);
    for(let a=x+8;a<x+w-7;a+=80){screw(c,a,y+13,2.2);}
    for(const a of [x+3,x+w-29]){stripes(c,a,y+8,26,9);line(c,a,y+17,a+26,y+17,ink,1);}
  }
  function jumpMark(c,{x,y,w}){
    c.save();c.translate(x,y);
    box(c,0,1,w,20,3,'#46353c',ink,1.8);
    line(c,3,2,w-3,2,'#ffc361',2.4);
    for(let dx=13;dx<w-13;dx+=22){
      poly(c,[[dx-5,15],[dx+2,8],[dx-3,8],[dx-1,5],[dx+9,5],[dx+9,15],
        [dx+6,17],[dx+6,11],[dx,17]],'#ffd277',null);
    }
    for(const dx of [4,w-4])screw(c,dx,13,1.6);
    c.restore();
  }
  function exit(c,[x,y],dir,t,clear,locked,showArrow=true){
    c.save();c.translate(x,y);
    box(c,-43,-94,86,94,[24,24,1,1],'#6a4c4c',ink,3.3);
    box(c,-36,-86,72,84,[18,18,2,2],'#d1b796',ink,2.5);
    box(c,-30,-78,60,77,[13,13,0,0],'#432e38',ink,2);
    let g=c.createLinearGradient(0,-77,0,0);g.addColorStop(0,'#513840');g.addColorStop(1,'#b4937a');
    box(c,-25,-74,50,74,[9,9,0,0],g,null);
    if(showArrow){
      c.save();c.globalAlpha=.7+Math.sin(t*2)*.12;c.scale(dir,1);
      poly(c,[[-11,-48],[1,-48],[13,-36],[1,-24],[-11,-24],[1,-36]],'#e7d5ad',null);c.restore();
    }
    for(let a=-25;a<25;a+=10)line(c,a,-12,a+5,-9,'#906c5d',1.7);
    box(c,-28,-106,56,18,4,clear?'#ffd785':'#dfc9a4',ink,2.5);
    label(c,'E X I T',0,-97,'bold 11px monospace',ink);
    if(locked){
      box(c,-27,-76,54,74,[9,9,2,2],'#6a5254',ink,2);
      for(let a=-66;a<-3;a+=10)line(c,-25,a,25,a,'#382731',2);
      stripes(c,-25,-37,50,8);
      box(c,-14,-57,28,12,2,'#351e2a',ink,1.5);
      dot(c,0,-51,3.2,'#ff6546');
    }
    for(const a of [-38,38]){screw(c,a,-59,2);screw(c,a,-13,2);}
    box(c,-47,-4,94,6,2,'#e0cba6',ink,2);c.restore();
  }
  function sump(c,t,bottomY){
    c.save();const y=420;
    const w=Workshop.W;
    const glow=c.createLinearGradient(0,y,0,y+100);glow.addColorStop(0,'#ee8e3d');glow.addColorStop(.3,'#853e36');glow.addColorStop(1,'#2c1c29');c.fillStyle=glow;c.fillRect(0,y,w,Math.max(32,bottomY-y+3));
    c.beginPath();c.moveTo(0,bottomY+4);for(let x=0;x<=w;x+=4){c.lineTo(x,y+Math.sin(x*.074+t*2.3)*2.5+Math.sin(x*.033-t*2)*2);}
    c.lineTo(w,bottomY+4);c.lineTo(0,bottomY+4);c.closePath();c.fillStyle=glow;c.fill();
    for(let i=0;i<42;i++){const x=(i*79+t*(4+i%4))%w;const yy=426+(i*37%19);line(c,x,yy,x+5+(i%5)*2,yy,'#f4b063',1.6);}
    c.restore();
  }
  function press(c,m,t){
    const cx=m.x+m.w/2,base=389;
    box(c,cx-47,base-23,94,92,5,'#71524f',ink,3);
    box(c,cx-22,m.y+23,44,Math.max(12,base-m.y),4,'#b39178',ink,3);
    box(c,cx-10,m.y+25,8,Math.max(13,base-m.y-4),2,'#e2cea8',null);
    for(let i=0;i<3;i++)box(c,cx-31,base-13+i*10,62,7,2,'#836158',ink,1.6);
    box(c,m.x+9,m.y+10,m.w-18,28,6,'#944e38',ink,3);
    for(let a=m.x+20;a<m.x+m.w-10;a+=26){
      poly(c,[[a,m.y+34],[a+15,m.y+34],[a+8,m.y+45]],'#c9b591',ink,2);
    }
    box(c,m.x,m.y,m.w,24,5,coral,ink,3);box(c,m.x+2,m.y+1,m.w-4,6,2,'#ffe1a7',ink,1.3);
    stripes(c,m.x+17,m.y+10,m.w-34,9,'#f4bf6b');screw(c,m.x+8,m.y+15);screw(c,m.x+m.w-8,m.y+15);
  }
  function sledRail(c,base){
    const from=Math.min(base.x,base.endX)+base.w/2,to=Math.max(base.x,base.endX)+base.w/2, y=77;
    box(c,from-31,y-7,to-from+62,17,5,'#694c4c',ink,2.7);
    line(c,from-26,y-4,to+27,y-4,'#d2b896',3);line(c,from-23,y+4,to+23,y+4,'#47313a',2);
    for(const x of [from-19,to+19]){box(c,x-6,0,12,y-8,1,'#8c695c','#634749',2);screw(c,x,y,3);}
  }
  function sled(c,m,t){
    const cx=m.x+m.w/2;
    for(const dx of [-32,32]){
      line(c,cx+dx,90,cx+dx,m.y,ink,3.7);line(c,cx+dx-1,92,cx+dx-1,m.y,'#e2c997',1);
      box(c,cx+dx-4,m.y-9,8,12,2,'#c7aa76',ink,1.7);
    }
    box(c,cx-45,69,90,24,6,coral,ink,2.8);
    for(const dx of [-31,31]){dot(c,cx+dx,78,6.3,'#66494a',ink);screw(c,cx+dx,78,2.7);}
    box(c,cx-13,75,26,8,2,'#f3c27d',ink,1.5);
    poly(c,[[m.x+9,m.y+17],[m.x+m.w-9,m.y+17],[m.x+m.w-20,m.y+31],[m.x+19,m.y+31]],'#825638',ink,2.4);
    box(c,m.x,m.y,m.w,20,4,'#eaa951',ink,3);box(c,m.x+1,m.y,m.w-2,6,2,'#fff0bd',ink,1.5);
    stripes(c,m.x+16,m.y+9,m.w-32,8);screw(c,m.x+7,m.y+13,2.6);screw(c,m.x+m.w-7,m.y+13,2.6);
    if(m.oneShot){
      box(c,cx-24,m.y+14,48,15,3,'#46313b',ink,1.7);
      const lit=m.departure==='ready'||(m.departure==='armed'&&Math.floor(t*8)%2===0);
      dot(c,cx-15,m.y+21,3.6,lit?'#ffdb83':'#836453',ink,1);
      label(c,'1 TRIP',cx+4,m.y+22,'bold 7px monospace','#f7e4b8');
    }
  }
  function plate(c,s){
    const [x,y]=s.room.plate, on=s.active;
    box(c,x-6,y-4,63,7,2,'#7c694a',ink,2);
    box(c,x,y-(on?5:10),52,on?4:9,3,on?'#ccb091':'#ffb75f',ink,2.3);
    for(let a=x+7;a<x+48;a+=10)line(c,a,y-(on?4:8),a+4,y-(on?4:8),ink,1.6);
    const sx=x+24,sy=y-29;
    if(!on){poly(c,[[sx-4,sy-3],[sx+4,sy-3],[sx,sy+2]],'#a95733',null);}
  }
  function fanDraft(c,m,t){
    const cy=m.y;
    if(m.power){
      c.save();const fog=c.createLinearGradient(0,m.top,0,cy);
      fog.addColorStop(0,'#f7e6bd00');fog.addColorStop(.7,'#f7e7be4a');fog.addColorStop(1,'#f0dfb796');c.fillStyle=fog;c.fillRect(m.x,m.top,m.w,cy-m.top);
      for(let i=0;i<19;i++){
        const h=cy-m.top-14,p=(t*(100+i%4*13)+i*67)%h;
        const xx=m.x+8+(i*31)%(m.w-16)+Math.sin(p*.027+i)*4;
        c.globalAlpha=Math.sin(Math.PI*p/h)*.68;
        line(c,xx,cy-p,xx+1.5,cy-p-12-i%9,'#faeac1',2.2);
      }
      for(let i=0;i<3;i++){
        const f=(t*.8+i/3)%1,yy=cy-14-f*(cy-m.top-26);
        const xx=m.x+m.w*.5;
        c.globalAlpha=.63*Math.sin(Math.PI*f);c.lineJoin='round';
        c.beginPath();c.moveTo(xx-7,yy+4);c.lineTo(xx,yy-2);c.lineTo(xx+7,yy+4);
        c.lineWidth=4;c.strokeStyle='#664b50';c.stroke();c.lineWidth=2;c.strokeStyle='#fff0c1';c.stroke();
      }
      c.restore();
    }
  }
  function fanGrille(c,m,t,blocks){
    const cy=m.y,phase=t*(m.power?11:2);
    c.save();
    // Recess the intake between the banks, in front of the pit's foundation.
    for(const b of blocks){
      if(b.y>cy || b.x>=m.x+m.w+2 || b.x+b.w<=m.x-2)continue;
      c.beginPath();c.rect(m.x-2,cy-2,m.w+4,68);c.rect(b.x,cy-2,b.w,68);c.clip('evenodd');
    }
    box(c,m.x,cy,m.w,62,7,'#876459',ink,3);
    box(c,m.x+6,cy+3,m.w-12,27,5,dark,ink,2);
    c.save();c.beginPath();c.rect(m.x+7,cy+5,m.w-14,22);c.clip();
    for(let a=-1;a<8;a++){const x=m.x+a*29+(phase*6)%29;poly(c,[[x,cy+26],[x+13,cy+4],[x+25,cy+4],[x+15,cy+26]],'#c7a98b',null);}c.restore();
    for(let a=m.x+9;a<m.x+m.w-6;a+=17)line(c,a,cy+2,a,cy+30,ink,3);
    stripes(c,m.x+8,cy+36,m.w-16,9);screw(c,m.x+8,cy+52,2);
    c.restore();
  }
  function spring(c,m,s){
    const elapsed=s.t-s.springAt;
    const up=elapsed<.42?Math.sin(elapsed/.42*Math.PI)*25:0;
    const y=m.y-up;
    const dir=m.dir||1,signX=m.x+m.w*(dir>0?.24:.76);
    line(c,signX,m.y-22,signX,m.y-3,ink,3);
    c.save();c.translate(signX,m.y-24);c.scale(dir,1);
    box(c,-12,-9,24,17,3,'#49313a',ink,1.7);
    c.beginPath();c.moveTo(-8,5);c.quadraticCurveTo(-4,-4,5,-4);
    c.lineWidth=2.2;c.strokeStyle='#ffd277';c.stroke();
    poly(c,[[3,-7],[9,-4],[3,0]],'#ffd277',null);c.restore();
    box(c,m.x+5,m.y+5,m.w-10,13,2,'#47343b',ink,1.6);
    c.beginPath();c.moveTo(m.x+9,m.y+12);
    for(let a=m.x+12;a<m.x+m.w-12;a+=9){c.lineTo(a,m.y+8);c.lineTo(a+4,m.y+15);}
    c.strokeStyle='#e1ba8a';c.lineWidth=2;c.stroke();
    box(c,m.x-5,m.y-3,m.w+10,9,3,'#b38e60',ink,2.4);
    if(up>1) for(let i=0;i<3;i++){line(c,m.x+14,y+3+i*up/3,m.x+m.w-13,y+3+(i+1)*up/3,ink,4);}
    box(c,m.x,y-7,m.w,9,3,coral,ink,2.8);
    for(let a=m.x+9;a<m.x+m.w-7;a+=12)line(c,a,y-5,a+4,y-2,'#fff1bc',2);
  }
  function draw(c,s,time,bottomY=480){

    sump(c,time,bottomY);
    for(const m of s.room.machines)if(m.kind==='sled') sledRail(c,m);
    const {room}=s, dir=room.dir||1;
    if(room.fakeExit && s.fakeExitAt===null)exit(c,room.fakeExit,dir,time,false,false);
    else{
      if(room.fakeExit){
        const age=s.t-s.fakeExitAt;
        DoorCollapse.draw(c,...room.fakeExit,age,dir);
        if(age<1.2){
          const [x,y]=room.exit;
          c.save();c.globalAlpha=.45*(1-age/1.2);
          const halo=c.createRadialGradient(x,y-50,8,x,y-50,120);
          halo.addColorStop(0,'#ffe39a');halo.addColorStop(1,'#ffcf7000');c.fillStyle=halo;
          c.fillRect(x-120,y-170,240,240);c.restore();
        }
      }
      exit(c,room.exit,room.fakeExit||room.returnTrip?-dir:dir,time,s.phase==='clear',(room.returnTrip||room.interlock)&&!s.active);
    }
    for(const m of s.machines)if(m.kind==='fan')fanDraft(c,m,time);
    for(const b of s.room.blocks){
      const support=s.room.blocks.find(p=>p.y>b.y&&p.x<=b.x&&p.x+p.w>=b.x+b.w);
      girder(c,{...b,h:support?support.y-b.y:Math.max(b.h,bottomY-b.y+3)});
    }
    if(room.jumpMark)jumpMark(c,room.jumpMark);
    for(const b of room.catwalks||[]){
      box(c,b.x,b.y+2,b.w,11,2,'#62464b',ink,2);
      for(let x=b.x+4;x<b.x+b.w-12;x+=13)line(c,x,b.y+11,x+8,b.y+4,'#b08c71',2);
      box(c,b.x-1,b.y,b.w+2,4,1,'#e3c795',ink,1.2);
      for(const x of [b.x+4,b.x+b.w-4])screw(c,x,b.y+7,2);
    }
    const bridge=Workshop.bridge(s);
    if(bridge){
      const {x,y,w}=bridge;
      c.save();c.beginPath();c.rect(x-1,y-2,w+3,20);c.clip();
      box(c,x-185+w,y,185,13,2,'#947060',ink,2.5);
      for(let dx=w;dx>-8;dx-=22){
        line(c,x+dx,y+2,x+dx-9,y+11,'#583e43',3);
      }
      line(c,x,y+2,x+w,y+2,'#e3dabb',2);
      box(c,x+w-7,y-1,7,16,2,coral,ink,1.7);c.restore();
    }
    if(s.room.plate)plate(c,s);
    for(const m of s.machines){
      if(m.kind==='fan')fanGrille(c,m,time,room.blocks);
      if(m.kind==='sled')sled(c,m,time);
      if(m.kind==='press')press(c,m,time);
      if(m.kind==='spring')spring(c,m,s);
    }
  }
  return {draw,exit};
})();
