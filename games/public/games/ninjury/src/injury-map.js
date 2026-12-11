(() => {
  const canvas = document.getElementById("injuryMap");
  const g = canvas.getContext("2d");
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const pieces = [];
  function piece(id, path, x, y, mirror = false) {
    pieces.push({id, shape:new Path2D(path), x:mirror ? 64-x : x, y, mirror});
  }

  // Front view. The character's right shoulder appears on the viewer's left.
  for (const side of ["right","left"]) {
    const limb=(name,path,x,y)=>piece(side+"-"+name,path,x,y,side==="left");
    limb("upper-arm","M22 23 Q18 21 16 24 L12 36 18 39 24 29 Z",22,25);
    limb("forearm","M12 37 L18 40 13 49 8 47 Z",15,38);
    limb("hand","M8 48 L13 50 12 55 8 57 5 54 Z",10,49);
    limb("thigh","M23 49 L32 51 27 65 19 64 Z",26,50);
    limb("shin","M19 65 L26 66 22 78 16 77 Z",22,65);
    limb("foot","M16 78 L22 79 22 83 10 83 10 81 Z",19,78);
  }
  piece("pelvis","M23 44 L41 44 42 49 35 54 32 52 29 54 22 49 Z",32,45);
  piece("waist","M24 37 L40 37 41 44 23 44 Z",32,44);
  piece("chest","M24 22 L30 20 34 20 40 22 43 26 39 37 25 37 21 26 Z",32,37);
  piece("mask","M25 13 L39 13 38 18 34 22 30 22 26 18 Z",32,22);
  piece("crown","M25 13 L25 10 28 6 33 5 37 7 39 12 39 14 26 14 21 18 17 17 23 12 Z",32,14);

  let lastMissing=-1, lastWounds=-1, lastPulse=-1;
  function drawInjuries(s) {
    let missing=0, wounds=0;
    pieces.forEach(({id}, i) => {
      if (!s.missing.has(id)) return;
      missing |= 1<<i;
      const wound=s.wounds.get(id);
      if (!s.dead && wound && !s.missing.has(wound.parent)) wounds |= 1<<i;
    });
    const pulse=wounds&&!quiet.matches ? (1-Math.cos(s.clock*6.6))/2 : .65;
    if (missing===lastMissing && wounds===lastWounds && pulse===lastPulse) return;
    if (missing!==lastMissing || wounds!==lastWounds) {
      const list=bits=>pieces.filter((_,i)=>bits & (1<<i)).map(p=>p.id.replaceAll("-"," ")).join(", ");
      const label=missing ? "Detached: "+list(missing)+"." : "All body parts attached.";
      canvas.setAttribute("aria-label",label+(wounds?" Bleeding stumps: "+list(wounds)+".":""));
    }
    lastMissing=missing;lastWounds=wounds;lastPulse=pulse;
    g.setTransform(2,0,0,2,0,0);
    g.clearRect(0,0,64,88);
    g.lineJoin="round";
    pieces.forEach(({shape,mirror},i) => {
      const lost=Boolean(missing & (1<<i));
      g.save();
      if(mirror){g.translate(64,0);g.scale(-1,1);}
      g.fillStyle=lost?"#253239":"#a9e9d7";
      g.strokeStyle=lost?"#4a575c":"#264b4c";g.lineWidth=1;
      g.fill(shape);g.stroke(shape);g.restore();
    });
    if(!s.missing.has("mask")){
      g.fillStyle="#293443";g.fillRect(26,14,12,2);
      g.fillStyle="#fff6c7";g.fillRect(27,14.3,3,1);g.fillRect(34,14.3,3,1);
    }
    if(!s.missing.has("waist")){
      g.fillStyle="#91765b";g.fillRect(24,40,16,2);
    }
    pieces.forEach(({x,y},i)=>{
      if(!(wounds & (1<<i)))return;
      g.beginPath();g.arc(x,y,3.4+2.4*pulse,0,Math.PI*2);
      g.strokeStyle="rgba(255,79,92,"+(.75-.4*pulse)+")";g.lineWidth=1.7;g.stroke();
      g.beginPath();g.arc(x,y,2.3+.6*pulse,0,Math.PI*2);g.fillStyle="#ff595d";g.fill();
      g.fillStyle="#fff2d7";g.fillRect(x-.8,y-.8,1.6,1.6);
    });
  }
  Ninjury.drawInjuries=drawInjuries;
})();
