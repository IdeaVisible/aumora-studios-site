(() => {
  // Destination edges land on whole pixels in the cached surface. Only the
  // middle segment repeats; the two caps appear once per connected surface.
  function bands(length, capA, capB, period, source) {
    const a = Math.min(capA, Math.floor(length / 2)),
      b = Math.min(capB, length - a);
    const middle = length - a - b,
      count = Math.max(1, Math.round(middle / period));
    const result = [[0, source[0], 0, a]];
    for (let i = 0; i < count; i++) {
      const start = Math.round((middle * i) / count),
        end = Math.round((middle * (i + 1)) / count);
      if (end > start)
        result.push([source[0], source[1] - source[0], a + start, end - start]);
    }
    result.push([source[1], source[2] - source[1], length - b, b]);
    return result;
  }
  function bakeSurface(p) {
    const canvas = document.createElement("canvas"),
      wall = p.type === "wall";
    canvas.width = p.w;
    canvas.height = p.foundation ? 60 : p.h;
    const g = canvas.getContext("2d"),
      skin = Ninjury.level.skin ?? Ninjury.levelIndex;
    const img = Ninjury.frames[wall ? "district-walls" : "district-decks"][skin];
    const xs = wall
      ? [[0, 64, 0, p.w]]
      : bands(p.w, 18, 18, 310, [38, 682, 720]);
    const ys = wall
      ? bands(p.h, 17, 16, 92, [39, 280, 320])
      : bands(canvas.height, 8, 9, 43, [17, 78, 96]);
    for (const [sx, sw, x, w] of xs)
      for (const [sy, sh, y, h] of ys) {
        if (w && h)
          g.drawImage(
            img,
            sx,
            sy,
            sw,
            sh,
            x,
            y,
            w,
            h,
          );
      }
    return canvas;
  }
  function drawFoundation(g,p,viewTop,viewBottom) {
    const base=p.y+p.h, top=Math.max(p.y+8,viewTop-1), bottom=Math.min(base,viewBottom+1);
    if(viewTop<p.y+8)g.drawImage(p.art,0,0,p.w,8,p.x,p.y,p.w,8.5);
    if(bottom<=top)return;
    g.save();
    g.beginPath();g.rect(p.x,top,p.w,bottom-top);g.clip();
    const first=Math.max(0,Math.floor((top-p.y-8)/43));
    for(let y=p.y+8+43*first;y<bottom;y+=43)
      g.drawImage(p.art,0,8,p.w,43,p.x,y,p.w,43.5);
    const shade=g.createLinearGradient(0,p.y+9,0,Math.min(base,p.y+460));
    shade.addColorStop(0,"#15122608");shade.addColorStop(.38,"#151425a8");shade.addColorStop(1,"#0d1021df");
    g.fillStyle=shade;g.fillRect(p.x+2,top,p.w-4,bottom-top);
    // Recessed service lights mark the stories on the way down the shaft.
    for(let y=p.y+105+Math.max(0,Math.floor((top-p.y-105)/172))*172;y<bottom;y+=172){
      for(const x of [p.x+7,p.x+p.w-17]){
        g.fillStyle="#0b1019";g.fillRect(x-2,y-2,14,5);
        g.fillStyle=Ninjury.level.accent;g.globalAlpha=.68;g.fillRect(x,y,8,1.6);g.globalAlpha=1;
      }
    }
    g.restore();
  }
  function drawPiers(g,p,viewTop,viewBottom){
    const start=p.y+p.h-2,top=Math.max(start,viewTop-2),bottom=Math.min(viewBottom+2,Ninjury.LEVEL_BOTTOM);
    if(bottom<=top)return;
    g.save();
    g.globalAlpha=.68;
    for(const x of [p.x+p.w*.16,p.x+p.w*.81]){
      g.fillStyle="#17202c";g.fillRect(x-7,top,17,bottom-top);
      g.fillStyle="#38414b";g.fillRect(x-7,top,2,bottom-top);
      g.fillStyle="#28323e";g.fillRect(x+6,top,3,bottom-top);
      for(let y=start+Math.max(0,Math.floor((top-start)/96))*96;y<bottom;y+=96){
        bar(g,x-4,y+1,x+6,Math.min(y+48,bottom),2,"#404552");
        g.fillStyle="#444953";g.fillRect(x-9,y,21,3);
      }
    }
    g.restore();
  }
  function drawSurface(g, p, viewTop=p.y, viewBottom=p.y+p.h) {
    if (!p.art) p.art = bakeSurface(p);
    if (p.type === "roof" && p.w > 200 && p.i % 4 !== 2) {
      const w = Math.min(127, p.w * 0.3),
        h = w * 0.43;
      const x = p.x + (p.i % 2 ? 0.64 : 0.08) * p.w;
      g.save();
      g.globalAlpha = 0.78;
      g.drawImage(
        Ninjury.frames["roof-fittings"][Ninjury.level.skin ?? Ninjury.levelIndex],
        x,
        p.y - h,
        w,
        h,
      );
      g.restore();
    }
    if(p.foundation)drawFoundation(g,p,viewTop,viewBottom);
    else g.drawImage(p.art, p.x, p.y);
  }
  function sprite(g, index, x, y, w, h, angle = 0, flip = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(flip, 1);
    g.drawImage(
      Ninjury.frames.machinery[index],
      -w / 2,
      -h / 2,
      w,
      h,
    );
    g.restore();
  }
  const starSize=34;
  function sawTrack(h,surfaces){
    const deckSaw=h.kind==="rail",travel=deckSaw?72:h.travel,r=deckSaw?34:h.r;
    const y=deckSaw?h.y-33:h.y;
    function mount(dir){
      const end=h.x+dir*(travel+r*.78+14);
      let anchor={x:end,y:y+26},best=Infinity;
      for(const p of surfaces){
        if(p.motion||p.type!=="roof"||Math.abs(p.y-y)>115)continue;
        const x=Ninjury.clamp(end,p.x+7,p.x+p.w-7);
        if((x-h.x)*dir<travel+13)continue;
        const distance=Math.abs(x-end)+Math.abs(p.y-y)*.3;
        if(distance<best&&distance<140){anchor={x,y:p.y+3};best=distance;}
      }
      return anchor;
    }
    return {y,travel,r,left:mount(-1),right:mount(1)};
  }
  function geometry(h, t) {
    if (h.kind === "saw" || h.kind === "rail"){
      const track=h.track||sawTrack(h,[]);
      const phase=h.kind==="saw"?t*1.55+h.x:t*2.25+h.offset*6.28;
      return {x:h.x+Math.sin(phase)*track.travel,y:track.y,r:track.r,angle:t*5.6};
    }
    if(h.kind==="arcgate"||h.kind==="vent"){
      const phase=(t/(h.kind==="arcgate"?3.45-h.tier*.064:3.15-h.tier*.057)+h.offset)%1;
      const active=phase>.49&&phase<.75, warning=phase>.27&&phase<=.49;
      if(h.kind==="arcgate")return {x:h.x-14,y:h.y-139,w:28,h:138,active,warning};
      const height=active?25+85*Math.sin((phase-.49)/.26*Math.PI):8;
      return {x:h.x-35,y:h.y-height,w:70,h:height,active,warning};
    }
    if(h.kind==="sweeper"){
      const a=t*(1.84+h.tier*.06)+h.offset*Math.PI*2;
      return {x:h.x+Math.sin(a)*76,y:h.y-49-Math.cos(a)*35,r:18,angle:a};
    }
    if (h.kind === "spikes") return { x: h.x, y: h.y - 18, w: h.w, h: 18 };
    if (h.kind === "pendulum") {
      const angle = Math.sin(t * 2.05 + h.offset * 6.28) * 0.99;
      return {
        x: h.x + Math.sin(angle) * 145,
        y: h.y - 178 + Math.cos(angle) * 145,
        r: 21,
        angle,
      };
    }
    if (h.kind === "claw") {
      const phase = (t / 3.4 + h.offset) % 1;
      const k = Ninjury.clamp(
        phase < 0.54 ? (phase - 0.31) / 0.16 : (0.83 - phase) / 0.17,
        0,
        1,
      );
      const down = k * k * (3 - 2 * k);
      return {
        x: h.x + Math.sin(t * 1.7 + h.offset) * 20,
        y: h.y - 156 + down * 110,
        r: 17,
        active: phase > 0.42 && phase < 0.74,
        warning: phase > 0.14 && phase < 0.43,
      };
    }
    if (h.kind === "turret") return { x: h.x + h.dir * 19, y: h.y - 57 };
    const phase = (t / 3.9 + h.offset) % 1;
    const down =
      phase < 0.43
        ? 0
        : phase < 0.54
          ? (phase - 0.43) / 0.11
          : phase < 0.65
            ? 1
            : phase < 0.9
              ? 1 - (phase - 0.65) / 0.25
              : 0;
    return {
      x: h.x,
      y: h.y - 179 + down * 151,
      w: h.w,
      h: 28,
      warning: phase > 0.32 && phase < 0.54,
    };
  }
  function bar(g, x1, y1, x2, y2, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }
  function cable(g, x, y, xx, yy) {
    bar(g, x, y, xx, yy, 4, "#242332");
    bar(g, x - 1, y, xx - 1, yy, 1.4, "#b6a8a4");
  }
  function lamp(g, x, y, warn) {
    g.fillStyle = warn ? "#fff29f" : "#be5c5c";
    if (warn) {
      g.shadowColor = "#ff874a";
      g.shadowBlur = 8;
    }
    g.fillRect(x - 3, y - 2, 6, 4);
    g.shadowBlur = 0;
  }
  function drawSawTrack(g,track,v){
    const left=track.left.x,right=track.right.x,width=right-left,railY=track.y+8;
    for(const foot of [track.left,track.right]){
      const top=Math.min(foot.y,railY),height=Math.abs(foot.y-railY);
      g.fillStyle="#181b22";g.fillRect(foot.x-6,top,12,height);
      g.fillStyle="#555560";g.fillRect(foot.x-4,top,3,height);
      g.fillStyle="#7b6b63";g.fillRect(foot.x-10,foot.y-3,20,4);
    }
    g.fillStyle="#181b25";g.fillRect(left-5,railY-9,width+10,18);
    g.fillStyle="#807c81";g.fillRect(left,railY-7,width,3);
    g.fillStyle="#c9b9a7";g.fillRect(left,railY-7,width,1);
    g.fillStyle="#383b46";g.fillRect(left,railY-4,width,9);
    g.fillStyle="#171c24";g.fillRect(left,railY-2,width,4);
    g.fillStyle="#656975";g.fillRect(left,railY+5,width,2);
    g.fillStyle="#a18e72";
    for(let x=left+8;x<right-5;x+=8)g.fillRect(x,railY+1,3,2);
    for(const x of [left,right]){
      g.fillStyle="#252934";g.fillRect(x-6,railY-11,12,21);
      g.fillStyle="#bb8351";g.fillRect(x-4,railY-8,8,4);
      g.fillStyle="#98979a";g.fillRect(x-2,railY+2,4,4);
    }
    // The carriage rides in the guide; its spindle turns independently of the block.
    g.fillStyle="#222731";g.fillRect(v.x-20,railY-10,40,20);
    g.fillStyle="#938a83";g.fillRect(v.x-18,railY+5,36,3);
    sprite(g,0,v.x,v.y,v.r*2,v.r*2,v.angle);
  }
  function drawTrap(g, h, s) {
    const v = geometry(h, s.clock);
    switch (h.kind) {
      case "arcgate":
        bar(g,h.x,h.y-147,h.x,h.y-137,20,"#44515f");bar(g,h.x-14,h.y-3,h.x+14,h.y-3,6,"#869ba5");
        lamp(g,h.x,h.y-145,v.warning||v.active);
        if(v.active){for(let k=0;k<5;k++){const sway=Math.sin(s.clock*40+k)*8;
          bar(g,h.x+(k%2?sway:0),v.y+k*27,h.x+(k%2?0:sway),v.y+(k+1)*27,4,"#a1ffff");}}
        break;
      case "vent":
        bar(g,h.x-38,h.y-3,h.x+38,h.y-3,8,"#616873");lamp(g,h.x+32,h.y-6,v.warning||v.active);
        if(v.active||v.warning){g.save();g.globalAlpha=v.active?.8:.28;
          for(let k=-2;k<=2;k++)bar(g,h.x+k*10,h.y-6,h.x+k*14+Math.sin(s.clock*12+k)*4,v.warning?h.y-24:v.y+Math.abs(k)*8,7,"#e4f0ef");g.restore();}
        break;
      case "sweeper":
        bar(g,h.x,h.y-49,v.x,v.y,7,"#aa8873");sprite(g,0,v.x,v.y,40,40,v.angle*3);break;
      case "saw":
      case "rail":
        drawSawTrack(g,h.track||sawTrack(h,Ninjury.level.surfaces),v);
        break;
      case "spikes":
        sprite(g, 1, h.x + h.w / 2, h.y - 10, h.w, 22);
        break;
      case "press": {
        const top = h.y - 205;
        bar(g, h.x + h.w + 8, top, h.x + h.w + 8, h.y, 7, "#454152");
        for (const x of [h.x + 12, h.x + h.w - 12]) cable(g, x, top, x, v.y);
        sprite(g, 8, h.x + h.w / 2, top, h.w + 23, 23);
        sprite(g, 2, v.x + v.w / 2, v.y + 14, v.w, 28);
        lamp(g, h.x + h.w - 8, top - 3, v.warning);
        break;
      }
      case "pendulum":
        cable(g, h.x, h.y - 178, v.x, v.y);
        sprite(g, 8, h.x, h.y - 179, 50, 23);
        sprite(g, 3, v.x, v.y, 47, 45, -v.angle);
        break;
      case "claw":
        cable(g, h.x, h.y - 177, v.x, v.y - 13);
        sprite(g, 7, h.x, h.y - 179, 53, 29);
        sprite(g, 6, v.x, v.y - 3, v.active ? 35 : 43, 40);
        lamp(g, h.x - 13, h.y - 180, v.warning || v.active);
        break;
      case "turret": {
        const unit = s.launchers.get(h),
          locked = unit?.aim;
        bar(g, h.x + 9 * -h.dir, h.y, h.x + 9 * -h.dir, h.y - 56, 8, "#524e57");
        if (locked) {
          g.save();
          g.setLineDash([4, 7]);
          bar(
            g,
            v.x,
            v.y,
            v.x + locked.x * 350,
            v.y + locked.y * 350,
            1.4,
            "#ff9b7caa",
          );
          g.restore();
        }
        sprite(g, 4, h.x, h.y - 59, 50, 41, 0, -h.dir);
        lamp(g, h.x, h.y - 76, !!locked);
        break;
      }
    }
  }
  function drawPin(g, p, pin) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.angle);
    g.scale(p.face, 1);
    sprite(g, 5, pin.lx, pin.ly, starSize*.8, starSize*.8, pin.angle);
    g.restore();
  }
  Object.assign(Ninjury, {
    drawSurface,
    drawPiers,
    sawTrack,
    starSize,
    drawTrap,
    trapAt: geometry,
    drawPin,
    drawStar: (g, x, y, angle) => sprite(g, 5, x, y, starSize, starSize, angle),
  });
})();
