(() => {
  // Parametric segment/box entry, also used for oriented rig pieces after
  // transforming the shot to local space. A wall wins ties with a target.
  function entry(x, y, dx, dy, left, top, right, bottom) {
    let lo = 0,
      hi = 1;
    for (const [p, d, min, max] of [
      [x, dx, left, right],
      [y, dy, top, bottom],
    ]) {
      if (Math.abs(d) < 1e-8) {
        if (p < min || p > max) return Infinity;
        continue;
      }
      const a = (min - p) / d,
        b = (max - p) / d;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
      if (lo > hi) return Infinity;
    }
    return lo;
  }
  function terrainHit(x, y, dx, dy, radius) {
    let hit = Infinity;
    for (const p of Ninjury.level.surfaces) {
      if (p.gone) continue;
      if (p.x > Math.max(x, x + dx) + radius || p.x + p.w < Math.min(x, x + dx) - radius)
        continue;
      hit = Math.min(
        hit,
        entry(x, y, dx, dy, p.x - radius, p.y - radius, p.x + p.w + radius, p.y + p.h + radius),
      );
    }
    return hit;
  }
  // Sweep the hub and both the belly and tip of each curved blade. Open
  // space between the blades stays open as the sprite spins past a limb.
  const probes=[{x:0,y:0,r:Ninjury.starSize*.19}];
  for(let i=0;i<4;i++){
    const c=Math.cos(i*Math.PI/2),n=Math.sin(i*Math.PI/2);
    for(const [x,y,r] of [[-.075,-.27,.10],[0,-.45,.045]]){
      probes.push({x:(x*c-y*n)*Ninjury.starSize,y:(x*n+y*c)*Ninjury.starSize,r:r*Ninjury.starSize});
    }
  }
  function advanceShot(s, shot, dt) {
    const dx=shot.vx*dt,dy=shot.vy*dt,nextAngle=shot.angle+dt*16;
    const c0=Math.cos(shot.angle),s0=Math.sin(shot.angle),c1=Math.cos(nextAngle),s1=Math.sin(nextAngle);
    const nearRunner=!s.dead&&Math.abs(shot.x-s.x)<110&&Math.abs(shot.y-s.y)<120;
    let wallAt=Infinity,partAt=Infinity,part=null;
    for(const probe of probes){
      const ox=probe.x*c0-probe.y*s0,oy=probe.x*s0+probe.y*c0;
      const px=shot.x+ox,py=shot.y+oy;
      const vx=dx+probe.x*c1-probe.y*s1-ox,vy=dy+probe.x*s1+probe.y*c1-oy;
      wallAt=Math.min(wallAt,terrainHit(px,py,vx,vy,probe.r));
      if(!nearRunner)continue;
      for(const p of s.parts){
        if(s.missing.has(p.id))continue;
        const c = Math.cos(p.angle),
          n = Math.sin(p.angle),
          x = px - p.x,
          y = py - p.y;
        const f = entry(
          x * c + y * n,
          y * c - x * n,
          vx * c + vy * n,
          vy * c - vx * n,
          -p.w * 0.38 - probe.r,
          -p.h * 0.39 - probe.r,
          p.w * 0.38 + probe.r,
          p.h * 0.39 + probe.r,
        );
        if (f < partAt) {
          partAt = f;
          part = p;
        }
      }
    }
    if (partAt<wallAt && s.invuln <= 0)
      Ninjury.embedStar(s,part,shot.x+partAt*dx,shot.y+partAt*dy,Ninjury.lerp(shot.angle,nextAngle,partAt));
    if (Math.min(partAt,wallAt)!==Infinity) return false;
    shot.x += dx;
    shot.y += dy;
    shot.angle = nextAngle;
    shot.life -= dt;
    return shot.life > 0;
  }
  function stepLaunchers(s, dt) {
    for (const h of Ninjury.level.launchers) {
      const muzzle = Ninjury.trapAt(h, s.clock),
        dx = s.x - muzzle.x,
        dy = s.y - 12 - muzzle.y;
      let unit = s.launchers.get(h);
      if (!unit) {
        unit = { next: 0, aim: null };
        s.launchers.set(h, unit);
      }
      if (unit.aim && s.clock >= unit.next) {
        s.shots.push({
          x: muzzle.x,
          y: muzzle.y,
          vx: unit.aim.x * 276,
          vy: unit.aim.y * 276,
          angle: 0,
          life: 1.85,
        });
        unit.aim = null;
        unit.next = s.clock + 2.05;
      } else if (
        !unit.aim &&
        s.clock >= unit.next &&
        dx * h.dir > 12 &&
        dx * h.dir < 368 &&
        dy > -121 &&
        dy < 25 &&
        terrainHit(muzzle.x, muzzle.y, dx, dy, Ninjury.starSize*.45) === Infinity
      ) {
        const length = Math.hypot(dx, dy);
        unit.aim = { x: dx / length, y: dy / length };
        unit.next = s.clock + 0.68;
      }
    }
    s.shots = s.shots.filter((shot) => advanceShot(s, shot, dt));
  }
  Ninjury.stepLaunchers = stepLaunchers;
})();
