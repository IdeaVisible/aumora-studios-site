(() => {
  const TAU=Math.PI*2;
  const eliteStyle={
    champion:{scale:1.85,main:0xffb342,light:0xffdf83,shadow:0x703507},
    empress:{scale:3.35,main:0xff4d55,light:0xffecbb,shadow:0x590522},
    sovereign:{scale:2.65,main:0xf05254,light:0xffdc82,shadow:0x640d2e}
  };

  function drawEliteAura(g,x,y,size,rank,t,casting,enraged,motion){
    const style=eliteStyle[rank], sovereign=rank!=='champion';
    const pulse=motion?(1+Math.sin(t*(casting?7:2.3)))*.5:.45;
    const rx=size*.39, ry=size*.105, cy=y+size*.225;
    g.fillStyle(style.shadow,.42).fillEllipse(x,cy,rx*2.35,ry*2.65);
    g.fillStyle(style.main,.10+pulse*.06).fillEllipse(x,cy,rx*2.15,ry*2.30);
    g.lineStyle(Math.max(1.25,size*.008),style.main,.80).strokeEllipse(x,cy,rx*2,ry*2);
    if(sovereign)g.lineStyle(1,style.light,.68).strokeEllipse(x,cy,rx*1.84,ry*1.84);
    const marks=sovereign?8:4;
    for(let i=0;i<marks;i++){
      const a=i*TAU/marks+Math.PI/4, cx=Math.cos(a), sy=Math.sin(a);
      const px=x+cx*rx*1.07, py=cy+sy*ry*1.07;
      g.lineStyle(1.6,style.light,.85).lineBetween(px,py,x+cx*rx*1.18,cy+sy*ry*1.31);
    }
    if(casting){
      const charge=motion?(t*.8)%1:.58;
      g.lineStyle(2.6,style.light,.82*(1-charge)).strokeEllipse(x,cy,rx*(2.1+.8*charge),ry*(2.1+.8*charge));
    }
    if(enraged){
      const orbit=motion?t*.84:0;
      for(let i=0;i<6;i++){
        const a=orbit+i*TAU/6;
        const px=x+Math.cos(a)*rx*1.09,py=cy+Math.sin(a)*ry*1.23;
        const w=Math.max(1.4,size*.016),height=size*(.045+.018*pulse);
        g.fillStyle(0xf04832,.91).fillTriangle(px-w,py,px+1,py-height,px+w,py);
        g.fillStyle(0xffd36a,.96).fillTriangle(px-w*.4,py,px+1,py-height*.51,px+w*.5,py);
      }
    }
  }

  function drawCrest(g,x,y,size,rank,hp,casting,t,motion){
    const style=eliteStyle[rank], sovereign=rank!=='champion';
    const s=Math.max(6, Math.min(11,size*.055)), bar=Math.max(36,Math.min(94,size*.43));
    const pulse=casting&&motion?(1+Math.sin(t*8))*.5:0;
    const edge=sovereign?style.light:style.main;
    g.fillStyle(0x140c0a,.92).fillRect(x-bar/2-1.5,y-1.5,bar+3,5.5);
    g.fillStyle(style.shadow,1).fillRect(x-bar/2,y,bar,2.5);
    g.fillStyle(style.main,1).fillRect(x-bar/2,y,bar*hp,2.5);
    const cy=y-s*1.3-3;
    if(pulse>0)g.fillStyle(edge,.10+.20*pulse).fillCircle(x,cy,s*(1.4+.6*pulse));
    g.fillStyle(0x1e1011,.96).fillTriangle(x-s,cy,x,cy-s,x+s,cy);
    g.fillTriangle(x-s,cy,x,cy+s,x+s,cy);
    g.lineStyle(1.65,edge,1);
    g.beginPath().moveTo(x,cy-s).lineTo(x+s,cy).lineTo(x,cy+s).lineTo(x-s,cy).closePath().strokePath();
    if(sovereign){
      g.fillStyle(edge,1).fillTriangle(x-s*.56,cy-s*.25,x-s*.42,cy+s*.38,x,cy+s*.32);
      g.fillTriangle(x,cy-s*.52,x-s*.42,cy+s*.38,x+s*.42,cy+s*.38);
      g.fillTriangle(x+s*.56,cy-s*.25,x+s*.42,cy+s*.38,x,cy+s*.32);
      g.lineStyle(1.35,edge,.85).lineBetween(x-s*1.5,cy-s*.6,x-s*2,cy);
      g.lineBetween(x+s*1.5,cy-s*.6,x+s*2,cy);
    }else{
      g.fillStyle(edge,1).fillTriangle(x,cy-s*.45,x+s*.44,cy+s*.27,x-s*.44,cy+s*.27);
    }
  }

  function drawCast(g,z,sx,sy){
    const x=z.x*sx,y=z.y*sy,rx=Math.max(3,z.r*sx),ry=Math.max(3,z.r*sy);
    const progress=Math.max(0,Math.min(1,1-z.t/Math.max(.001,z.duration)));
    const ink=z.color??0xff9359;
    g.fillStyle(ink,.12+.10*progress).fillEllipse(x,y,rx*2,ry*2);
    g.lineStyle(5,0x24110f,.77).strokeEllipse(x,y,rx*2,ry*2);
    g.lineStyle(2,ink,.98).strokeEllipse(x,y,rx*2,ry*2);
    const inner=.15+.78*progress;
    g.lineStyle(1.4,0xffe0a1,.8).strokeEllipse(x,y,rx*2*inner,ry*2*inner);
    // Teeth point inward at the exact boundary. The inner ring fills the target as the cast resolves.
    const teeth=8;
    for(let i=0;i<teeth;i++){
      const a=i*TAU/teeth,dx=Math.cos(a),dy=Math.sin(a);
      const tx=x+dx*rx*.91,ty=y+dy*ry*.91;
      g.fillStyle(ink,.95).fillTriangle(
        x+Math.cos(a-.045)*rx,y+Math.sin(a-.045)*ry,
        x+Math.cos(a+.045)*rx,y+Math.sin(a+.045)*ry,tx,ty
      );
    }
    const q=Math.max(5,Math.min(12,rx*.16));
    g.lineStyle(1.65,0xffedc2,.95);
    g.fillStyle(0xffedc2,.95);
    switch(z.kind){
      case 'Bonefall':
        for(let i=-1;i<=1;i++){
          const px=x+i*q*.85, py=y+Math.abs(i)*q*.28;
          g.fillTriangle(px-q*.22,py-q,px+q*.22,py-q,px,py+q*.64);
        }
        break;
      case 'Spine storm':
        for(let i=0;i<6;i++){
          const a=TAU*i/6,c=Math.cos(a),s=Math.sin(a);
          g.fillTriangle(x+c*q*1.38,y+s*q*1.38,x+c*q*.32-s*q*.21,y+s*q*.32+c*q*.21,
            x+c*q*.32+s*q*.21,y+s*q*.32-c*q*.21);
        }
        break;
      case 'Bile well':
        g.strokeCircle(x-q*.4,y+q*.27,q*.54).strokeCircle(x+q*.45,y-q*.44,q*.4);
        g.fillCircle(x+q*.67,y+q*.54,q*.18);
        break;
      case 'Marrow quake':
        g.beginPath().moveTo(x-q,y+q*.8).lineTo(x-q*.13,y+q*.12).lineTo(x-q*.34,y-q*.05)
          .lineTo(x+q*.54,y-q*.95).lineTo(x+q*.21,y-q*.12).lineTo(x+q*.55,y+q*.04)
          .closePath().strokePath();
        break;
      case 'Nerve siphon':
        for(let i=0;i<3;i++){
          const a=i*TAU/3-Math.PI/2,px=x+Math.cos(a)*q,py=y+Math.sin(a)*q;
          g.lineBetween(x,y,px,py).strokeCircle(px,py,q*.22);
        }
        g.fillCircle(x,y,q*.25);
        break;
      case 'Gravity shear':
        g.strokeEllipse(x,y,q*2.6,q*.82).strokeEllipse(x,y,q*.88,q*2.2);
        g.fillCircle(x,y,q*.28);
        break;
      default:
        g.lineBetween(x-q,y,x+q,y).lineBetween(x,y-q,x,y+q);
    }
  }

  function drawBilePools(g,pools,sx,sy,t,motion){
    for(const p of pools){
      const x=p.x*sx,y=p.y*sy,rx=p.r*sx,ry=p.r*sy;
      const fade=Math.max(0,Math.min(1,p.t*2.5));
      g.fillStyle(0x4b5f19,.38*fade).fillEllipse(x,y,rx*2,ry*2);
      g.lineStyle(1,0xc8e564,.75*fade).strokeEllipse(x,y,rx*2,ry*2);
      for(let i=0;i<6;i++){
        const a=i*2.4+p.x, phase=motion?(t*.64+i*.37)%1:.45;
        const spread=.24+(i%3)*.23;
        const px=x+Math.cos(a)*rx*spread,py=y+Math.sin(a)*ry*spread;
        g.lineStyle(1,0xd5ec89,fade*(1-phase)*.8).strokeEllipse(px,py,rx*(.07+phase*.18),ry*(.04+phase*.13));
      }
    }
  }
  class FieldRenderer {
    constructor(onTick,onTarget){
      this.host=document.getElementById('phaser');this.onTick=onTick;this.onTarget=onTarget;
      this.sprites=[];this.particles=Array.from({length:30},(_,i)=>({x:(i*73.817)%1000,y:(i*46.741)%470,r:.55+(i%4)*.3}));
      this.elapsed=0;this.pointer=null;this.ready=false;this.atlasLoads=new Map();
      const self=this;
      const engine=location.protocol==='file:'?Phaser.CANVAS:Phaser.AUTO;
      this.game=new Phaser.Game({type:engine,parent:this.host,width:Math.max(32,this.host.clientWidth),height:Math.max(32,this.host.clientHeight),
        transparent:true,banner:false,antialias:true,pixelArt:false,roundPixels:false,audio:{noAudio:true},
        fps:{target:60,forceSetTimeOut:false},input:{keyboard:false,mouse:false,touch:false,gamepad:false},
        render:{transparent:true,antialias:true,powerPreference:'high-performance'},scene:{
          create(){
            self.scene=this;self.floor=this.add.graphics().setDepth(-100);
            self.fx=this.add.graphics().setDepth(10000);
            this.scale.resize(Math.max(32,self.host.clientWidth),Math.max(32,self.host.clientHeight));
            Promise.all(['brood','feral'].map(key=>self.loadAtlas(key)))
              .then(()=>{self.ready=true;self.resetSprites();})
              .catch(err=>{document.getElementById('phaseText').textContent=err.message;});
          },
          update(_,ms){self.frame(Math.min(.08,ms/1000));}
        }});
      this.resize=new ResizeObserver(()=>{
        if(this.scene&&this.game.canvas&&this.host.clientWidth&&this.host.clientHeight)this.game.scale.resize(this.host.clientWidth,this.host.clientHeight);
      });this.resize.observe(this.host);
      this.host.addEventListener('pointermove',e=>{this.pointer=this.coords(e);});
      this.host.addEventListener('pointerleave',()=>{this.pointer=null;});
      this.host.addEventListener('pointerdown',e=>{const pt=this.coords(e);this.onTarget(pt.x,pt.y);});
    }
    coords(e){const box=this.host.getBoundingClientRect();return {x:(e.clientX-box.left)*1000/box.width,y:(e.clientY-box.top)*470/box.height};}
    setBattle(battle){this.battle=battle;this.resetSprites();}
    loadAtlas(key){
      if(this.atlasLoads.has(key))return this.atlasLoads.get(key);
      const loaded=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>{
          const side=eliteStyle[key]?256:128;
          try{this.scene.textures.addSpriteSheet(key,img,{frameWidth:side,frameHeight:side});resolve();}
          catch(error){reject(error);}
        };
        img.onerror=()=>reject(new Error('Missing '+key+' atlas'));
        img.src='assets/'+key+'.webp';
      }).catch(error=>{this.atlasLoads.delete(key);throw error;});
      this.atlasLoads.set(key,loaded);return loaded;
    }
    resetSprites(){
      if(!this.ready||!this.battle)return;
      const battle=this.battle;
      this.sprites.forEach(s=>s.destroy());
      const needed=new Set();
      this.sprites=battle.units.map(u=>{
        let key=u.team?'feral':'brood';
        if(eliteStyle[u.eliteRank]){
          if(this.scene.textures.exists(u.eliteRank))key=u.eliteRank;
          else needed.add(u.eliteRank);
        }
        return this.scene.add.image(0,0,key,key==='empress'?0:u.id*8).setOrigin(.5);
      });
      for(const key of needed)this.loadAtlas(key).then(()=>{
        if(battle!==this.battle)return;
        for(const u of battle.units)if(u.eliteRank===key)this.sprites[u.uid].setTexture(key,key==='empress'?0:u.id*8);
      }).catch(error=>console.warn(error.message));
    }
    frame(dt){
      const b=this.battle;
      if(!this.ready||!b||!this.host.clientWidth||document.hidden)return;
      if(this.game.canvas.width!==this.host.clientWidth||this.game.canvas.height!==this.host.clientHeight){
        this.scene.scale.resize(this.host.clientWidth,this.host.clientHeight);
      }
      const advancing=b.state!=='paused';
      if(advancing)this.elapsed+=dt;
      if(b.state==='battle'){
        const now=performance.now();
        let remaining=Math.min(2,Math.max(0,(now-b.wallTime)/1000))*b.speed;
        b.wallTime=now;
        while(remaining>.000001&&b.state==='battle'){const chunk=Math.min(1/30,remaining);b.step(chunk);remaining-=chunk;}
      }
      this.onTick();
      const w=this.game.scale.width,h=this.game.scale.height,sx=w/1000,sy=h/470;
      const scale=Math.min(sx,sy*1.28), t=this.elapsed, g=this.floor, f=this.fx;
      const motion=b.save.motion;
      g.clear();f.clear();
      if(b.bossPools?.length)drawBilePools(g,b.bossPools,sx,sy,t,motion);
      const crests=[];
      const crowd=Math.min(1,Math.max(.44,1.05-(b.units.length-25)*.0017));
      for(const u of b.units){
        const sp=this.sprites[u.uid];if(!sp)continue;
        if(u.hp<=0&&u.death<=0){sp.setVisible(false);continue;}
        const flying=u.role==='Flying'||[5,11,17].includes(u.id);
        const animTime=motion?t:0;
        const phase=animTime+u.angle*5;
        const posX=u.x*sx, posY=u.y*sy;
        const elite=eliteStyle[u.eliteRank];
        const base=(u.large?143:u.team?66:83)*(u.id===3?.83:1);
        const normalSize=Math.min(u.large?144:76,base*scale)*crowd;
        const eliteMinimum=w>=650?(u.eliteRank==='empress'?212:u.eliteRank==='sovereign'?170:117):0;
        const size=elite?Math.min(h*.81,w*.57,Math.max(eliteMinimum,base*scale*elite.scale)):normalSize;
        const col=u.hp<=0?(u.death>.32?6:7):u.atk>0?(u.atk>.17?4:5):u.moving?(2+Math.floor(phase*7)%2):Math.floor(phase*1.7)%2;
        const hopping=flying?(4+Math.sin(phase*3.5)*2.2)*scale:u.moving?Math.abs(Math.sin(phase*12))*1.4*scale:0;
        const y=posY-hopping;
        const color=u.team?0xfa654a:0xcad782;
        g.fillStyle(0x090714,.5).fillEllipse(posX,posY+size*.24,size*.7,size*.21);
        if(u.hp>0&&elite){
          drawEliteAura(g,posX,posY,size,u.eliteRank,t,!!b.bossCast,u.enraged,motion);
        }else if(u.hp>0){
          g.lineStyle(1,color,.56).strokeEllipse(posX,posY+size*.24,size*.72,size*.23);
          g.fillStyle(color,.07).fillEllipse(posX,posY+size*.24,size*.72,size*.23);
        }
        const flip=u.target&&u.target.hp>0?u.target.x<u.x:!!u.team;
        sp.setVisible(true).setPosition(posX,y).setFrame((sp.texture.key==='empress'?0:u.id*8)+col).setDisplaySize(size,size).setFlipX(flip).setDepth(Math.round(posY)+(elite&&u.hp>0?500:0))
          .setAlpha(u.hp>0?1:Math.min(.85,u.death*3.6));
        if(u.hp>0&&elite){
          const crestX=Math.max(35,Math.min(w-35,posX)),crestY=Math.max(26,Math.min(h-5,y-size*.39));
          crests.push([crestX,crestY,size,u.eliteRank,u.hp/u.maxHp]);
        }else if(u.hp>0&&b.save.health){
          const bw=Math.max(8,Math.min(size*.34,(u.large?29:u.team?17:23)*scale*crowd)),bh=Math.max(2,Math.min(3,2.8*scale));
          const by=y-size*.39;
          f.fillStyle(0x090b16,.92).fillRect(posX-bw/2-1,by-1,bw+2,bh+2);
          f.fillStyle(color,.98).fillRect(posX-bw/2,by,bw*u.hp/u.maxHp,bh);
        }
        if(u.stun>0&&u.hp>0)f.lineStyle(1.4,0xc895ff,.9).strokeEllipse(posX,y-size*.24,17*scale,6*scale);
      }
      for(const s of b.shots){
        const acid=[4,8,10,18].includes(s.u.id),psy=s.u.role==='Psionic',color=acid?0xb6fa66:psy?0xc7a2ff:s.u.team?0xff9179:0xe8d788;
        const x=s.x*sx,y=s.y*sy-(acid?Math.sin(s.age/s.duration*Math.PI)*24*scale:0);
        const dx=(s.v.x-s.fromX)*sx,dy=(s.v.y-s.fromY)*sy,dd=Math.max(1,Math.hypot(dx,dy));
        f.lineStyle(5*scale,color,.2).lineBetween(x-dx/dd*15*scale,y-dy/dd*15*scale,x,y);
        f.lineStyle(2.1*scale,color,.95).lineBetween(x-dx/dd*10*scale,y-dy/dd*10*scale,x,y);
        f.fillStyle(0xf3fff7,.96).fillCircle(x,y,(acid?3.3:2)*scale);
      }
      if(b.hazard){
        const z=b.hazard,wx=z.x*sx,wy=z.y*sy,k=1-z.t/2.5;
        f.fillStyle(z.color,.10).fillEllipse(wx,wy,z.r*2*sx,z.r*2*sy);
        f.lineStyle(2,z.color,.9).strokeEllipse(wx,wy,z.r*2*sx,z.r*2*sy);
        f.lineStyle(2,z.color,.6).strokeEllipse(wx,wy,z.r*2*sx*(1-k),z.r*2*sy*(1-k));
      }
      for(const e of b.effects){
        const k=Math.min(1,e.t/e.duration),a=1-k,x=e.x*sx,y=e.y*sy,r=e.r*(.18+.82*k);
        f.lineStyle(Math.max(1,(e.type==='rift'?3:2)*scale*a),e.color,a).strokeEllipse(x,y,r*2*sx,r*2*sy);
        f.fillStyle(e.color,a*.18).fillEllipse(x,y,r*2*sx,r*2*sy);
        if(e.type==='rift')f.lineStyle(1.5,e.color,a*.8).strokeEllipse(x,y,r*1.25*sx,r*1.25*sy);
        if(motion)for(let i=0;i<(e.r>60?24:6);i++){
          const ang=i*2.39996+e.seed*TAU,spread=r*(.35+(i%7)*.12);
          const px=x+Math.cos(ang)*spread*sx,py=y+Math.sin(ang)*spread*sy-Math.sin(k*Math.PI)*6;
          f.fillStyle(e.color,a).fillCircle(px,py,(e.type==='acid'?3.3:1.9)*scale*(1-k*.65));
        }
      }
      if(b.bossCast)drawCast(f,b.bossCast,sx,sy);
      if(motion)for(const p of this.particles){
        const x=((p.x+Math.sin(t*.21+p.y)*5)*sx),y=((p.y-t*(.6+p.r))%470+470)%470*sy;
        f.fillStyle(p.r>1.2?0xfac085:0xd1bd98,.25+.16*Math.sin(t+p.x)).fillCircle(x,y,p.r*scale);
      }
      if(b.aim>=0&&this.pointer){
        const {x,y}=this.pointer;
        if(b.aim===3){
          const px=x*sx,py=y*sy,r=Math.max(8,Math.min(16,13*scale));
          f.fillStyle(0xffedc8,.14).fillCircle(px,py,r);
          f.lineStyle(3,0x33251b,.92).strokeCircle(px,py,r);
          f.lineStyle(1.25,0xffeed7,.96).strokeCircle(px,py,r);
          for(let i=0;i<4;i++){
            const a=i*TAU/4,dx=Math.cos(a),dy=Math.sin(a);
            f.lineBetween(px+dx*r*.78,py+dy*r*.78,px+dx*r*1.32,py+dy*r*1.32);
          }
          f.fillStyle(0xfff2d4,1).fillCircle(px,py,2);
        }else{
          const rad=b.aim===0?103:132,c=b.aim===0?0xb2f56e:0xc08bff;
          f.fillStyle(c,.13).fillEllipse(x*sx,y*sy,rad*2*sx,rad*2*sy);
          f.lineStyle(1.5,c,.9).strokeEllipse(x*sx,y*sy,rad*2*sx,rad*2*sy);
        }
      }
      for(const crest of crests)drawCrest(f,...crest,!!b.bossCast,t,motion);
    }
  }
  window.XenoField=FieldRenderer;
})();
