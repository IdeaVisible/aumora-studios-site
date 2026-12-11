(() => {
  const BLEED_PER_SECOND = 2;
  const severities = {
    thigh: 0.78,
    "upper-arm": 0.62,
    shin: 0.5,
    forearm: 0.44,
    foot: 0.34,
    hand: 0.28,
    crown: 0.38,
  };
  function heal(s, clearWorld = false) {
    s.health = 100;
    s.bleedRate = 0;
    s.wounds.clear();
    if (clearWorld) {
      s.drops.length = 0;
      s.stains.length = 0;
      s.deathLeaks = [];
      s.nextImpactBlood = 0;
    }
  }
  function drop(s, x, y, vx, vy, size) {
    if (s.drops.length < 320) s.drops.push({ x, y, vx, vy, size, life: 2.4,bright:Math.random()<.34 });
  }
  function spray(s,x,y,count,power,drift=0){
    for(let i=0;i<count;i++){
      const angle=(.08+Math.random()*.84)*Math.PI;
      const speed=power*(.25+Math.random()*.75);
      drop(s,x+(Math.random()-.5)*5,y-1-Math.random()*4,
        Math.cos(angle)*speed+drift,-Math.sin(angle)*speed,.9+Math.random()**2*4);
    }
  }
  function deathBlood(s,doll,cut,hit,velocity){
    const injured=[...s.wounds.values()];
    const sources=[...cut].map(id=>doll.get(id)).filter(Boolean);
    const origin=hit||sources[0]?.position||injured[0]||doll.get("chest").position;
    const power=hit?.pit?440:330;
    spray(s,origin.x,origin.y,76,power,velocity.x*10);
    if(hit?.pit){
      stain(s,hit.pit,hit.x,hit.y,hit.tooth<0?"rail":"spike",9,hit.tooth);
      stain(s,hit.pit,hit.x,hit.pit.y+33,"rail",8);
    }
    const leaks=new Set([doll.get(hit?.part),...sources,...injured.map(w=>doll.get(w.parent)),doll.get("chest")]);
    s.deathLeaks=[...leaks].filter(Boolean).slice(0,5).map(body=>({body,wait:0,time:1.85}));
    for(const l of s.deathLeaks)spray(s,l.body.position.x,l.body.position.y,10,power*.51);
    s.nextImpactBlood=s.clock+.14;
  }
  function impactBlood(s,point,speed){
    if(s.clock<s.nextImpactBlood)return;
    spray(s,point.x,point.y,Math.min(34,Math.round(speed*1.8)),Math.min(325,85+speed*10));
    s.nextImpactBlood=s.clock+.22;
  }
  function burst(s, p) {
    const { x, y } = p.joint;
    for (let i = 0; i < 12; i++)
      drop(
        s,
        x,
        y,
        (Math.random() - 0.5) * 150 + s.vx * 8,
        -35 - Math.random() * 100,
        1.3 + Math.random() * 1.7,
      );
  }
  function updateRate(s) {
    s.bleedRate = s.wounds.size ? BLEED_PER_SECOND : 0;
  }
  function embedStar(s, p, x, y, rotation) {
    const c = Math.cos(p.angle),
      n = Math.sin(p.angle),
      dx = x - p.x,
      dy = y - p.y;
    const pin = {
      partId: p.id,
      lx: Ninjury.clamp((dx * c + dy * n) * p.face, -p.w * 0.42, p.w * 0.42),
      ly: Ninjury.clamp(dy * c - dx * n, -p.h * 0.42, p.h * 0.42),
      angle: (rotation - p.angle) * p.face,
    };
    s.wounds.set(pin, { parent: p.id, pin, severity: 0.32, wait: 0, x, y });
    s.health = Math.max(0, s.health - 4);
    updateRate(s);
    burst(s, { joint: { x, y } });
    Ninjury.notice?.("Shuriken embedded");
  }
  function openWound(s, p) {
    for (const [id, w] of s.wounds)
      if (s.missing.has(w.parent)) s.wounds.delete(id);
    const severity = severities[p.id.replace(/^(left|right)-/, "")] ?? 0.5;
    s.wounds.set(p.id, {
      parent: p.parent,
      severity,
      wait: 0,
      x: p.joint.x,
      y: p.joint.y,
    });
    s.health = Math.max(0, s.health - 1 - 2 * severity);
    updateRate(s);
    burst(s, p);
  }
  function bleed(s, dt) {
    for (const [id, w] of s.wounds) {
      // The missing child's pivot is still evaluated by the live rig. Its
      // parent can turn, tuck, hop, or crawl without detaching the emitter.
      const p = s.parts.find((p) => p.id === (w.pin?.partId || id));
      if (w.pin) {
        const c = Math.cos(p.angle),
          n = Math.sin(p.angle),
          lx = w.pin.lx * p.face,
          ly = w.pin.ly;
        w.x = p.x + lx * c - ly * n;
        w.y = p.y + lx * n + ly * c;
      } else {
        w.x = p.joint.x;
        w.y = p.joint.y;
      }
      w.wait -= dt;
      if (w.wait <= 0) {
        w.wait = (0.14 + Math.random() * 0.12) / (w.severity + 0.5);
        drop(
          s,
          w.x,
          w.y + 1,
          s.vx * 12 + (Math.random() - 0.5) * 17,
          12 + Math.random() * 24,
          1.7 + Math.random() * 1.5,
        );
      }
    }
    s.health = Math.max(0, s.health - dt * s.bleedRate);
  }
  function stain(s,surface,worldX,worldY,face,size,tooth=-1){
    const x=worldX-surface.x,y=worldY-surface.y;
    const nearby=s.stains.find(b=>b.surface===surface&&b.face===face&&
      (face==="spike"?b.tooth===tooth:Math.abs(b.x-x)<7&&Math.abs(b.y-y)<7));
    if(nearby){
      nearby.width=Math.min(32,nearby.width+size*.8);nearby.life=18;
      return;
    }
    if(s.stains.length>=240)s.stains.shift();
    s.stains.push({surface,x,y,face,tooth,width:size*2.5,life:18,run:.45+Math.random()*.85});
  }
  function stepBlood(s, dt) {
    for(const leak of s.deathLeaks||[]){
      if(leak.time<=0)continue;
      leak.time-=dt;leak.wait-=dt;
      if(leak.wait>0)continue;
      const {position,velocity}=leak.body;
      drop(s,position.x,position.y-2,velocity.x*25+(Math.random()-.5)*85,-20-Math.random()*78,2+Math.random()*2);
      leak.wait=.05+.11*(1-leak.time/1.85);
    }
    for (const d of s.drops) {
      const x=d.x,y=d.y,dx=d.vx*dt,dy=d.vy*dt;
      d.x+=dx;d.y+=dy;d.vy+=540*dt;d.life-=dt;
      let t=Infinity,surface,face,tooth=-1;
      for(const p of Ninjury.level.surfaces){
        if(p.gone||Math.max(x,d.x)<p.x||Math.min(x,d.x)>p.x+p.w||
          Math.max(y,d.y)<p.y||Math.min(y,d.y)>p.y+p.h)continue;
        if(dy>0){
          const f=(p.y-y)/dy,at=x+dx*f;
          if(f>=0&&f<=1&&f<t&&at>=p.x&&at<=p.x+p.w){t=f;surface=p;face="top";}
        }
        if(dx){
          const f=((dx>0?p.x:p.x+p.w)-x)/dx,at=y+dy*f;
          if(f>=0&&f<=1&&f<t&&at>=p.y&&at<=p.y+p.h){t=f;surface=p;face=dx>0?"left":"right";}
        }
      }
      if(dy>=0&&d.y>=Ninjury.STREET_Y-46){
        for(const p of Ninjury.level.pits){
          if(d.x<p.x||d.x>p.x+p.w)continue;
          const hit=Ninjury.pitSurface(p,d.x,Math.min(1,d.size*.3));
          if(d.y<hit.y||y>Ninjury.STREET_Y)break;
          const f=Ninjury.clamp((hit.y-y)/(dy||1),0,1);
          if(f<t){t=f;surface=p;face=hit.tooth<0?"rail":"spike";tooth=hit.tooth;}
          break;
        }
      }
      if(surface){
        stain(s,surface,x+dx*t,y+dy*t,face,d.size,tooth);
        d.life=0;
      }
    }
    s.drops = s.drops.filter((d) => d.life > 0);
    for (const b of s.stains) b.life -= dt;
    s.stains = s.stains.filter((b) => b.life > 0 && !b.surface.gone);
  }
  function drawStains(g, s) {
    g.save();
    for (const b of s.stains) {
      const p=b.surface,x=p.x+b.x,y=p.y+b.y,w=b.width;
      g.globalAlpha=Math.min(.98,b.life*.55);
      if(b.face==="spike"){Ninjury.drawSpikeStain(g,b);continue;}
      g.save();g.beginPath();g.rect(p.x,p.y-1,p.w,p.h+1);g.clip();
      const side=b.face==="left"||b.face==="right";
      const inward=b.face==="right"?-1:1;
      const cx=side?x+inward*w*.14:x,cy=b.face==="rail"?p.y+34:y+1;
      g.fillStyle="#6e1029";g.beginPath();
      g.ellipse(cx,cy,side?w*.24:w*.61,side?w*.54:1.3+w*.14,0,0,Math.PI*2);g.fill();
      g.fillStyle="#ae203c";g.beginPath();
      g.ellipse(cx,cy+1,side?w*.13:w*.44,1+w*.08,0,0,Math.PI*2);g.fill();
      const trail=(2+w*.7)*b.run;
      g.fillRect(cx-w*.08,cy+1,Math.max(1,w*.12),trail);
      g.fillStyle="#e54a59";g.fillRect(cx-w*.09,cy,Math.max(1,w*.17),1);
      g.restore();
    }
    g.restore();
  }
  function drawBlood(g, s) {
    g.save();
    g.lineCap = "round";
    for (const d of s.drops) {
      const dx = d.vx * 0.019,
        dy = Ninjury.clamp(d.vy * 0.023, -4, 8);
      g.beginPath();
      g.moveTo(d.x - dx, d.y - dy);
      g.lineTo(d.x, d.y);
      g.strokeStyle = "#71102d";
      g.lineWidth = d.size + 1.3;
      g.stroke();
      g.strokeStyle = d.bright?"#f0445c":"#ae1e40";
      g.lineWidth = d.size;
      g.stroke();
    }
    g.restore();
  }
  function drawWounds(g, s) {
    for (const [id,w] of s.wounds) {
      // The exposed brain sprite supplies the wound at the headband.
      if(id==="crown")continue;
      const size = 2 + w.severity + Math.max(0, 0.25 - w.wait) * 5;
      g.fillStyle = "#891830";
      g.fillRect(w.x - size, w.y - 1, size * 2, size + 1);
      g.fillStyle = "#ff5267";
      g.fillRect(w.x - 1, w.y, 2, size);
      if (w.pin)
        Ninjury.drawPin(
          g,
          s.parts.find((p) => p.id === w.pin.partId),
          w.pin,
        );
    }
  }
  Object.assign(Ninjury, {
    heal,
    embedStar,
    openWound,
    bleed,
    stepBlood,
    drawBlood,
    drawStains,
    deathBlood,
    impactBlood,
    drawWounds,
    bloodBurst: burst,
  });
})();
