// Pip's parts share the same drawing and attachment points in motion and in flight.
const PipArt = (() => {
  const ink = '#422d37';
  const rubber = '#4f363f';
  const shell = '#fff0cf';
  const shadow = '#d5bd91';
  const orange = '#f17249';
  const umber = '#b9533f';
  const glow = '#ecdab3';
  const tau = Math.PI * 2;

  function paint(c, fill, edge = ink, width = 1.65) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
  }

  function oval(c, x, y, rx, ry, fill, edge, width) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    paint(c, fill, edge, width);
  }

  function panel(c, x, y, w, h, r, fill, edge, width) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(c, fill, edge, width);
  }

  function line(c, color, width, points) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    paint(c, null, color, width);
  }

  function ball(c, p) {
    oval(c, 0, 0, 9.5, 9.5, rubber);
    c.save();
    c.beginPath();
    c.arc(0, 0, 8.65, 0, tau);
    c.clip();
    c.rotate(p.roll);
    // Curved seams and one coloured tread make the ball's roll readable in either direction.
    c.beginPath();
    c.moveTo(-8, -8);
    c.bezierCurveTo(1, -8, 6, 2, 4, 11);
    paint(c, null, '#3a2833', 3.6);
    c.beginPath();
    c.moveTo(-8, -8);
    c.bezierCurveTo(1, -8, 6, 2, 4, 11);
    paint(c, null, '#997362', 1.1);
    c.beginPath();
    c.moveTo(-11, 2);
    c.bezierCurveTo(-1, 7, 7, 4, 10, -5);
    paint(c, null, '#3e2b35', 1.8);
    panel(c, -6, -4, 4.3, 3.4, 1.5, orange, null);
    c.restore();
    c.beginPath();
    c.arc(-1.2, -1, 6.9, 3.6, 4.25);
    paint(c, null, '#bc9c81', 1.45);
  }

  function spring(c) {
    panel(c, -3.5, -3.8, 7, 8, 2, '#6a4d4c', ink, 1.4);
    line(c, '#dfd6ac', 1.1, [-3.1, -1.1, 2.7, -2.6]);
    line(c, '#dfd6ac', 1.1, [-3.1, 1.9, 2.7, .4]);
  }

  function body(c) {
    c.beginPath();
    c.moveTo(-10, -4.8); c.quadraticCurveTo(-13, -4.5, -12.2, -.2);
    c.lineTo(-10.4, 4.7); c.quadraticCurveTo(-9, 6.1, -6.4, 6.1);
    c.lineTo(7.8, 5.6); c.quadraticCurveTo(10, 5.3, 10.8, 3);
    c.lineTo(12.3, -2.5); c.quadraticCurveTo(12.4, -5.3, 8.6, -5.5);
    c.closePath(); paint(c, orange);
    panel(c, -7.6, -2.1, 9.9, 5, 1.8, ink, null);
    panel(c, -5.8, -.6, 4.2, 1.65, .8, glow, null);
    line(c, '#ffe0a9', 1.35, [5.3, -1.5, 8.5, -1.8]);
  }

  function antenna(c) {
    c.beginPath(); c.moveTo(.6, 2); c.quadraticCurveTo(0, -1.9, -2.4, -4.2);
    paint(c, null, ink, 2.2);
    oval(c, -2.7, -5.2, 2.9, 2.6, orange, ink, 1.25);
    oval(c, -3.35, -5.8, .65, .55, '#fff6c7', null);
  }

  function eyes(c, p) {
    const lively = p.mode === 'rise' || p.mode === 'win';
    const startled = p.mode === 'fall' || p.mode === 'broken';
    for (const ex of [-6.15, 6.2]) {
      if (p.blink || lively) {
        c.beginPath();
        c.moveTo(ex - 2.55, .55);
        c.quadraticCurveTo(ex, p.blink ? .7 : -4.9, ex + 2.65, .25);
        paint(c, null, glow, 2.05);
      } else {
        const radius = startled ? 2.85 : 2.45;
        oval(c, ex + .5, -1.05, radius, startled ? 3.65 : 3.15, glow, null);
        oval(c, ex + .9, -2.1, 1, 1, '#faeac1', null);
        if (startled) oval(c, ex + .9, -.85, .85, 1.2, ink, null);
      }
    }
    if (startled) {
      oval(c, .85, 3.3, 1.6, 1.75, glow, null);
    } else {
      c.beginPath(); c.moveTo(-1.65, 2.55); c.quadraticCurveTo(.9, 6.25, 3.4, 2.55);
      paint(c, null, glow, 1.25);
    }
  }

  function head(c, p) {
    // A single pearly soap-bar casing surrounds a low, curved display.
    c.beginPath();
    c.moveTo(-15,-7.5); c.quadraticCurveTo(-13.6,-12.1,-8.4,-12.7);
    c.quadraticCurveTo(.9,-14.4,11,-12.2); c.quadraticCurveTo(16.4,-11.1,17.1,-5.3);
    c.lineTo(17.55,3.3); c.quadraticCurveTo(17.5,9.2,12.5,10.9);
    c.quadraticCurveTo(1.5,14.2,-10.1,11); c.quadraticCurveTo(-15.9,9.8,-16.5,5.1);
    c.quadraticCurveTo(-18, -1.3,-15,-7.5); c.closePath(); paint(c,shell,ink,2.05);
    c.beginPath(); c.moveTo(-13.9,5); c.quadraticCurveTo(-5,12.5,11.8,9.1);
    paint(c,null,shadow,1.65);
    // A warm enamel patch and exposed round side hinge identify Pip in silhouette.
    c.beginPath(); c.moveTo(-7.8,-11.6); c.quadraticCurveTo(-3,-12.7,.45,-12.15);
    c.lineTo(-1.5,-9.5); c.quadraticCurveTo(-5.3,-9.6,-9.2,-8.9);
    c.closePath(); paint(c,orange,null);
    oval(c,-15.55,1.4,3.1,4.65,orange,ink,1.35);
    line(c,umber,1.15,[-16,0,-16,2.7]);
    c.beginPath();
    c.moveTo(-11.6,-3.8); c.quadraticCurveTo(-11.2,-6.7,-6.6,-7.2);
    c.quadraticCurveTo(2.4,-8.2,10.9,-6.7); c.quadraticCurveTo(14.6,-6.1,14.5,-2.8);
    c.lineTo(14.4,2.9); c.quadraticCurveTo(14.4,6.7,9.5,7.3);
    c.quadraticCurveTo(.2,8.3,-8.1,6.8); c.quadraticCurveTo(-12,6,-12.1,2.9);
    c.closePath(); paint(c,'#442f39',ink,1.15);
    line(c,'#634749',1.05,[-8.5,-5.6,-4.45,-6.05]);
    eyes(c,p);
  }

  function elbow(c) {
    panel(c,-1.9,-1.7,3.8,8.4,1.8,'#967160',ink,1.35);
    oval(c,0,.1,2.7,2.65,orange,ink,1.25);
  }

  function mitt(c) {
    panel(c,-3.8,-2.4,7.8,6.6,2.8,shell,ink,1.45);
    line(c,shadow,1.1,[.25,1.45,2.25,.95]);
  }

  const illustrators = { ball, spring, body, antenna, head, elbow, mitt };

  function assemble(pose) {
    const {x, y} = pose;
    const face = pose.facing < 0 ? -1 : 1;
    const t = pose.time || 0;
    const mode = pose.mode || 'idle';
    const compress = Math.max(0, Math.min(1, pose.squash || 0));
    const active = mode === 'run';
    const airborne = mode === 'rise' || mode === 'fall';
    const sway = active ? Math.sin((pose.wheel || 0) * 1.2) : Math.sin(t * 3.1);
    const lift = !airborne && !compress ? sway * (active ? .65 : .4) : 0;
    const stretch = airborne ? 1.6 : 0;
    const angle = (pose.lean || 0) * face;
    const parts = [];
    function part(kind, localX, localY, rotation, radius, sx = 1, sy = 1) {
      parts.push({ kind, x: x + localX * face, y: y + localY, angle: rotation * face,
        sx: sx * face, sy, radius, roll:(pose.wheel || 0) * face,
        mode, blink: !!pose.blink || compress > .75 });
    }
    const chestX = angle * 13;
    const chestY = -24.4 + compress * 3.8 - stretch + lift;
    const headX = angle * 28 + .4;
    const headY = -39.6 + compress * 8.1 - stretch + lift;
    const headAngle = angle + .019 * sway;
    function arm(side) {
      const upperAngle = side * (mode === 'win' ? -2.45 : airborne ? -1.08 : -.34) + (active ? sway * .31 * side : 0);
      const ax = chestX + side * 11.5;
      const ay = chestY - .5;
      part('elbow', ax, ay, upperAngle, 2.9);
      part('mitt', ax - Math.sin(upperAngle)*6.6, ay + Math.cos(upperAngle)*6.6, upperAngle, 3.7);
    }
    arm(-1);
    part('ball',0,-9.5,0,9.5);
    part('spring',chestX * .4, -18 + compress * .8 - stretch * .38,angle,3.5,1,1 + stretch*.24);
    part('body', chestX,chestY,angle,8.6);
    arm(1);
    // The aerial is anchored to the head's upper back corner as the casing tilts.
    const headScaleY = 1 - .15 * compress;
    const anchorX = -9.4, anchorY = -11.3 * headScaleY;
    part('antenna',headX + Math.cos(headAngle)*anchorX - Math.sin(headAngle)*anchorY,
      headY + Math.sin(headAngle)*anchorX + Math.cos(headAngle)*anchorY,
      headAngle + sway*.12 - compress*.25, 3.3);
    part('head',headX,headY,headAngle,13.1,1 + compress*.045,headScaleY);
    return parts;
  }

  function drawPart(c, p) {
    c.save();
    c.translate(p.x, p.y); c.rotate(p.angle); c.scale(p.sx, p.sy);
    c.lineCap = 'round'; c.lineJoin = 'round';
    illustrators[p.kind](c, p);
    c.restore();
  }

  function draw(c, pose) { for (const p of assemble(pose)) drawPart(c, p); }

  function breakApart(pose, vx = 0, vy = 0) {
    return assemble(pose).map(p => {
      const side = p.x - pose.x;
      const scatter = (Math.random() - .5) * 145;
      const velocityX = vx * .29 + side * 4.9 + scatter;
      return { ...p, mode:'broken', blink:false, age:0, vx:velocityX,
        vy:Math.min(0,vy) * .12 - 84 - Math.random()*118 + (p.y - pose.y)*1.2,
        spin: (velocityX / 23) + (Math.random() - .5) * 6 };
    });
  }

  function updateDebris(parts, dt, floorAt) {
    for (const p of parts) {
      p.age += dt; p.vy += 790 * dt;
      const prevFoot = p.y + p.radius;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.angle += p.spin * dt;
      const surface = p.vy > 0 && floorAt ? floorAt(p.x, prevFoot, p.y + p.radius) : Infinity;
      if (Number.isFinite(surface) && prevFoot <= surface + 1 && p.y + p.radius >= surface) {
        p.y = surface - p.radius;
        p.vy = p.vy > 30 ? -p.vy * .38 : 0;
        const friction = p.kind === 'ball' ? .93 : .64;
        p.vx *= friction; p.spin *= friction;
      }
    }
  }

  function drawDebris(c, parts) { for (const p of parts) drawPart(c,p); }
  return { draw, breakApart, updateDebris, drawDebris };
})();
