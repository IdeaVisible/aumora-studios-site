(() => {
  const M = Phaser.Physics.Matter.Matter;
  const wave = a => (1 - Math.cos(Math.PI * Ninjury.clamp(a, 0, 1))) / 2;

  function movingSurface(p, kind, settings = {}) {
    p.motion = { kind, homeX: p.x, homeY: p.y, ...settings };
    return p;
  }

  function closingShaft(roofs, outer, inner) {
    const [left, right] = [outer, inner].sort((a, b) => a.x - b.x);
    const shaft = { left, right, top: inner.y, bottom: outer.y + outer.h,
      west: left.x + left.w, east: right.x, age: -1 };
    for (const wall of [left, right])
      movingSurface(wall, "jaw", { shaft, dir: wall === left ? 1 : -1 });
    const sill = inner.y + inner.h;
    const h = shaft.bottom - sill;
    const panel = { x: inner.x, y: sill - h, w: inner.w, h, type: "wall", i: roofs.length };
    shaft.panel = movingSurface(panel, "shutter", { shaft, dir: inner === left ? 1 : -1 });
    roofs.push(panel);
    return shaft;
  }

  function place(p, x, y) {
    p.prevX = p.x; p.prevY = p.y;
    p.x = x; p.y = y;
    if (x !== p.prevX || y !== p.prevY)
      M.Body.setPosition(p.body, { x: x + p.w / 2, y: y + p.h / 2 });
  }

  function setSolid(p, solid) {
    p.gone = !solid;
    p.body.collisionFilter.mask = solid ? 0xffffffff : 0;
  }

  function ridePosition(p, time) {
    const m = p.motion;
    const offset = m.range * Math.sin(time * Math.PI * 2 / m.period + m.phase);
    place(p, m.homeX + (m.kind === "ferry" ? offset : 0), m.homeY + (m.kind === "lift" ? offset : 0));
  }

  function resetPlatforms(s) {
    s.platformTime = 0; s.riding = null;
    for (const pad of Ninjury.level.pads) pad.fired = -Infinity;
    for (const shaft of Ninjury.level.shafts) {
      shaft.age = -1; shaft.squeeze = 0; shaft.seal = 0; shaft.locked = false;
    }
    for (const p of Ninjury.level.movers) {
      const m = p.motion;
      p.fuse = -1; p.returnTime = 0; p.passThrough = false;
      setSolid(p, true);
      if (m.kind === "lift" || m.kind === "ferry") ridePosition(p, 0);
      else place(p, m.homeX, m.homeY);
      p.prevX = p.x; p.prevY = p.y;
    }
  }

  function overlaps(p, core, s) {
    return core.position.x + s.halfW > p.x && core.position.x - s.halfW < p.x + p.w &&
      core.position.y + s.halfH > p.y && core.position.y - s.halfH < p.y + p.h;
  }

  function cycleShaft(a, s, core, dt, sound) {
    const pos = core?.position;
    const inside = pos && pos.x >= a.west + s.halfW - 2 && pos.x <= a.east - s.halfW + 2 &&
      pos.y < a.bottom && pos.y + s.halfH > a.top;
    if (a.age < 0) {
      if (!inside) a.locked = false;
      if (!inside || a.locked) return;
      a.age = 0;
      sound("shaft");
      // A one-armed runner needs extra time to climb the rescue cable.
      const pullSpeed = 60 * (.65 + .64 * s.armPower) * (s.armCount === 1 ? .64 : 1);
      const standingTime = 3.7 - Ninjury.levelIndex * .075 + (s.gait === "hop" ? .45 : 0);
      a.closeTime = s.gait === "crawl" ? 1 + (a.bottom - a.top + 100) / pullSpeed : standingTime;
    }
    a.age += dt;
    const t = a.age, close = a.closeTime;
    a.squeeze = wave((t - .75) / close) * (1 - wave((t - close - 1.22) / 1.25));
    a.seal = wave((t - .26) / .72) * (1 - wave((t - close - 1.45) / 1.05));
    if (t > close + 2.55) {
      a.age = -1; a.squeeze = 0; a.seal = 0; a.locked = inside;
    }
  }

  function stepPlatforms(s, core, dt, bits, sound) {
    const level = Ninjury.level;
    s.platformTime += dt;
    for (const a of level.shafts) cycleShaft(a, s, core, dt, sound);
    for (const p of level.movers) {
      const m = p.motion;
      if (m.kind === "lift" || m.kind === "ferry") ridePosition(p, s.platformTime);
      else if (m.kind === "jaw" || m.kind === "shutter") {
        const a = m.shaft, travel = (a.east - a.west - 3) / 2;
        place(p, m.homeX + m.dir * a.squeeze * travel, m.homeY + (m.kind === "shutter" ? a.seal * p.h : 0));
      } else if (m.kind === "crumble") {
        if (p.gone) {
          p.returnTime -= dt;
          if (p.returnTime <= 0 && (!core || !overlaps(p, core, s))) setSolid(p, true);
        } else if (p.fuse >= 0) {
          p.fuse -= dt;
          if (p.fuse <= 0) {
            setSolid(p, false); p.fuse = -1; p.returnTime = 3.15;
            if (Math.abs(p.x - s.x) < s.width / 2) sound("fracture");
            for (let dx = 8; dx < p.w; dx += 18) bits(p.x + dx, p.y + 5, "#edb177", 3);
          }
        }
      }
    }
    if (!core) return false;
    for (const p of level.shortcuts) {
      const feet = core.position.y + s.halfH;
      const canLand = feet <= p.prevY + 2.8 && core.velocity.y >= -.12;
      p.passThrough = !canLand;
      if (!p.gone) p.body.collisionFilter.mask = canLand ? 0xffffffff : 0xfffffffd;
    }
    const deck = s.riding;
    if (deck && s.ground && !s.grip) {
      if (deck.gone) { s.ground = false; s.riding = null; }
      else M.Body.translate(core, { x: deck.x - deck.prevX, y: deck.y - deck.prevY });
    }
    // Check the narrowing free space before Matter can push the runner out.
    return level.shafts.some(a => {
      const gapLeft = a.left.x + a.left.w, gapRight = a.right.x;
      const { x, y } = core.position;
      return a.squeeze > 0 && gapRight - gapLeft < s.halfW * 2 - 1 &&
        x >= gapLeft - s.halfW && x <= gapRight + s.halfW &&
        y + s.halfH > a.top + 3 && y - s.halfH < a.bottom - 2;
    });
  }

  function landOn(p) {
    if (p?.motion?.kind === "crumble" && !p.gone && p.fuse < 0) p.fuse = p.motion.delay;
  }

  function springBoost(s, feet, bits, sound) {
    const pad = Ninjury.level.pads.find(p => Math.abs(s.x - p.x) <= 25 && Math.abs(feet - p.y) < 4);
    if (!pad) return 1;
    pad.fired = s.platformTime;
    bits(pad.x, pad.y - 2, "#9cffe0", 12); sound("spring");
    return 1.41;
  }

  function drawSpring(g, pad, time) {
    const {x,y} = pad, age = time - pad.fired;
    const extend = age < .4 ? 6 * Math.sin(age / .4 * Math.PI) * (1 - age / .4) : 0;
    const top = y - 3 - extend;
    g.fillStyle = "#101c27"; g.fillRect(x - 28, y - 2, 56, 10);
    for (const dx of [-19, 0, 19]) {
      stroke(g, [[x+dx-4,y+6],[x+dx+4,y+3],[x+dx-4,top+4],[x+dx+4,top+1]], "#80c7b6", 1.6);
    }
    g.fillStyle = "#376c68"; g.fillRect(x - 26, top, 52, 4);
    g.fillStyle = "#adffe1"; g.fillRect(x - 26, top, 52, 1.5);
    const drift = (time * 7) % 6;
    g.save(); g.globalAlpha = .65 + .25 * Math.sin(time * 6);
    for (const h of [7, 13]) stroke(g, [[x-5,top-h-drift],[x,top-h-4-drift],[x+5,top-h-drift]], "#b3ffe6", 2);
    g.restore();
  }

  function stroke(g, coords, color, width) {
    g.beginPath(); g.moveTo(...coords[0]);
    for (const pt of coords.slice(1)) g.lineTo(...pt);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }

  function drawTrack(g, p) {
    const m = p.motion, lift = m.kind === "lift", ferry = m.kind === "ferry";
    if (m.kind === "jaw") {
      const x = m.homeX + (m.dir > 0 ? -8 : p.w + 8), y = m.homeY;
      g.fillStyle = "#30303d"; g.fillRect(x - 4, y + 5, 8, p.h - 8);
      g.fillStyle = "#676573"; g.fillRect(x - 3, y + 6, 2, p.h - 10);
      for (let n = 13; n < p.h - 4; n += 20) {
        g.fillStyle = "#242533"; g.fillRect(x - 3, y + n, 7, 3);
      }
    }
    if (!lift && !ferry) return;
    const x = m.homeX + p.w / 2, y = m.homeY + p.h / 2;
    const dx = ferry ? m.range : 0, dy = lift ? m.range : 0;
    const ends = [[x - dx, y - dy], [x + dx, y + dy]];
    stroke(g, ends, "#15202b", 6);
    g.save(); g.setLineDash([5, 5]); stroke(g, ends, lift ? "#78ddd1" : "#96b5ed", 2); g.restore();
    for (const [cx, cy] of ends) {
      g.fillStyle = "#293841"; g.fillRect(cx - 4, cy - 4, 8, 8);
      g.fillStyle = "#bcddd9"; g.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }

  function drawMovingSurface(g, p, blend, time) {
    const m = p.motion, kind = m.kind;
    drawTrack(g, p);
    if (p.gone) {
      const age = 3.15 - p.returnTime;
      if (age < .68 && p.art) {
        g.save(); g.globalAlpha = Math.max(0, 1 - (age / .68) ** 2);
        for (let i = 0; i < 5; i++) {
          const a = Math.floor(p.w * i / 5), b = Math.floor(p.w * (i + 1) / 5);
          g.save();
          g.translate(p.x + (a + b) / 2 + age * (i - 2) * 14, p.y + p.h / 2 + 215 * age * age + age * Math.cos(i * 3) * 12);
          g.rotate(age * Math.sin(i * 8 + 1) * 1.7);
          g.drawImage(p.art, a, 0, b - a, p.h, (a - b) / 2, -p.h / 2, b - a, p.h);
          g.restore();
        }
        g.restore();
      }
      if (p.returnTime < .65 && Math.floor(time * 10) % 2) {
        g.save(); g.setLineDash([4, 6]); stroke(g, [[p.x + 4, p.y], [p.x + p.w - 4, p.y]], "#f3c37b", 2); g.restore();
      }
      return;
    }
    g.save();
    g.translate((p.prevX - p.x) * (1 - blend), (p.prevY - p.y) * (1 - blend));
    if (p.fuse >= 0) g.translate(Math.sin(time * 88) * (1 - p.fuse / m.delay) * 2, 0);
    if (kind === "shutter" && m.shaft.seal <= .001) { g.restore(); return; }
    Ninjury.drawSurface(g, p);
    const x = p.x, y = p.y, w = p.w;
    if (kind === "jaw" || kind === "shutter") {
      const a = m.shaft, active = a.age >= 0, dx = m.dir;
      const edge = dx > 0 ? x + w - 5 : x + 5;
      const color = active ? (Math.floor(time * 7) % 2 ? "#ffb256" : "#ff635a") : "#d9a267";
      g.fillStyle = "#24232b"; g.fillRect(edge - 4, y + 6, 8, p.h - 12);
      for (let n = 12; n < p.h - 9; n += 25)
        stroke(g, [[edge - dx * 2, y + n - 4], [edge + dx * 2, y + n], [edge - dx * 2, y + n + 4]], color, 2);
      g.fillStyle = color; g.fillRect(x + 6, y + 6, w - 12, 3);
      if (kind === "jaw") {
        const travel = Math.abs(x - m.homeX);
        for (let n = 36; n < p.h - 10; n += 82) {
          const back = dx > 0 ? x : x + w, base = back - dx * (travel + 8), cy = y + n;
          stroke(g, [[base, cy], [back, cy]], "#20202b", 10);
          stroke(g, [[base, cy - 1], [back, cy - 1]], "#8c979f", 4);
          g.fillStyle = "#45424f"; g.fillRect(base - 4, cy - 7, 8, 14);
          g.fillStyle = "#c0a889"; g.fillRect(base - 3, cy - 5, 2, 2);
        }
      }
    } else {
      const amber = kind === "crumble", lift = kind === "lift";
      const col = amber ? "#ffb45e" : lift ? "#85ffdc" : "#9ac2ff";
      g.fillStyle = "#19232d"; g.fillRect(x + 6, y + 4, w - 12, 9);
      g.fillStyle = col; g.fillRect(x + 7, y + 5, 9, 2); g.fillRect(x + w - 16, y + 5, 9, 2);
      for (const dx of [w * .30, w * .50, w * .70]) {
        if (amber) {
          const depth = p.fuse < 0 ? 7 : 8 + 14 * (1 - p.fuse / m.delay);
          stroke(g, [[x + dx - 3, y + 1], [x + dx + 2, y + 4], [x + dx - 1, y + 7], [x + dx + 4, y + depth]], col, 1.6);
        } else {
          const direction = Math.cos(time * Math.PI * 2 / m.period + m.phase) >= 0 ? 1 : -1;
          const mark = lift ? [[x + dx - 4, y + 8 - 2 * direction], [x + dx, y + 8 + 2 * direction], [x + dx + 4, y + 8 - 2 * direction]] :
            [[x + dx - 2 * direction, y + 5], [x + dx + 2 * direction, y + 8], [x + dx - 2 * direction, y + 11]];
          stroke(g, mark, col, 1.8);
        }
      }
      if (amber && p.fuse >= 0) {
        g.fillStyle = "#fff0ad"; g.fillRect(x + 6, y + 1, (w - 12) * p.fuse / m.delay, 2);
      }
    }
    g.restore();
  }

  Object.assign(Ninjury, { movingSurface, closingShaft, resetPlatforms, stepPlatforms, landOn, springBoost, drawSpring, drawMovingSurface });
})();
