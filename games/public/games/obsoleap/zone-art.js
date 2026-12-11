"use strict";

const ZoneArt = (() => {
  const scrap=new Image();
  scrap.src='assets/scrap-pile.webp';
  function worldBox(w,h){
    const scale=Math.min(w/Workshop.W,h/630);
    const x=(w-Workshop.W*scale)/2;
    const y=Math.min(h-448*scale,Math.max(0,h*.80-343*scale));
    return {scale,x,y,top:-y/scale,bottom:(h-y)/scale};
  }
  function atmosphere(c,w,h,t,night){
    const wash=c.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,'rgba(29,14,25,.18)');wash.addColorStop(.39,night?'rgba(77,44,51,.14)':'rgba(246,191,131,.13)');
    wash.addColorStop(.7,'rgba(104,53,55,.12)');wash.addColorStop(1,'rgba(33,16,28,.3)');
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    for(let i=0;i<30;i++){
      const f=((i*.0717+t*(.008+(i%4)*.001))%1);
      const x=((i*.3133+Math.sin(t*.55+i)*.009)%1+1)%1*w,y=(1-f)*h;
      c.globalAlpha=Math.sin(Math.PI*f)*.53;c.fillStyle=i%3===0?'#ffc375':'#fbdeb0';
      const r=Math.min(w/900,1.8)*(i%3+.7);c.fillRect(x,y,r,r*.7);
    }
    c.globalAlpha=1;
  }
  function heap(c,front,t=0){
    if(!scrap.complete||!scrap.naturalWidth)return;
    const w=225,h=w*scrap.naturalHeight/scrap.naturalWidth;
    const shake=t>0&&t<.7?Math.sin(46*t)*Math.sin(Math.PI*t/.7)*1.8:0;
    const x=-12+shake,y=344-h;
    if(!front)c.drawImage(scrap,x,y,w,h);
    else {
      // Only the bottom of the heap crosses the wheel at spawn.
      c.save();c.beginPath();c.rect(0,332,169,12);c.clip();c.drawImage(scrap,x,y,w,h);c.restore();
    }
  }
  function looseScrap(c,t){
    if(t<.6||t>1.27||!scrap.complete||!scrap.naturalWidth)return;
    const f=(t-.6)/.67;
    for(let i=0;i<4;i++){
      const side=i%2?1:-1;
      c.save();c.translate(99+side*(18+f*(30+i*4)),330-Math.sin(Math.PI*f)*(24+i*7));c.rotate(side*f*(i+.7));
      c.drawImage(scrap,65+i*184,90,48,42,-5,-4,10,8);c.restore();
    }
  }
  function department(c,zone,color){
    if(!zone)return;
    c.save();c.fillStyle='#201d31';c.strokeStyle=color;c.globalAlpha=.42;c.lineWidth=4;
    for(let n=0;n<6;n++){
      const x=58+n*244, y=50+(n%3)*24;
      if(zone===1){
        c.beginPath();c.roundRect(x,y,100,242,28);c.fill();c.stroke();
        c.fillRect(x+34,y-31,31,33);c.strokeRect(x+12,y+62,76,7);
      }else if(zone===2){
        c.fillRect(x,y-60,28,200);c.fillRect(x-30,y+119,92,33);
        c.fillRect(x-38,y+205,108,20);c.strokeRect(x-28,y+125,88,11);
      }else if(zone===3){
        for(let j=0;j<5;j++){c.beginPath();c.ellipse(x+50,y+28*j,62,13,0,0,Math.PI*2);c.stroke();}
        c.fillRect(x+32,y-45,36,190);
      }else{
        c.beginPath();c.moveTo(x+36,y-48);c.lineTo(x+65,y+30);c.lineTo(x+70,y+171);
        c.lineTo(x+2,y+171);c.lineTo(x+7,y+30);c.closePath();c.fill();c.stroke();
        c.fillRect(x-25,y+90,19,125);c.fillRect(x-24,y+97,39,9);
      }
    }
    c.restore();
  }
  return {worldBox,atmosphere,heap,looseScrap,department};
})();
