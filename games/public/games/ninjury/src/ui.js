(() => {
  const byId = id => document.getElementById(id);
  const S = Ninjury.S, game = byId("game"), guide = byId("guide"), layer = byId("stateLayer");
  const cabinet=byId("cabinet"), touchControls=byId("touchControls");
  const joypad=byId("joypad"), jumpButton=byId("touchJump");
  const movementKeys=new Map();
  let stick=null, stickAxis=0;
  const focusGame = () => game.focus({ preventScroll: true });
  const put = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const clock = t => {
    const ticks = Math.floor(t * 100);
    const pad = n => String(n).padStart(2, "0");
    return pad(Math.floor(ticks / 6000)) + ":" + pad(Math.floor(ticks / 100) % 60) + "." + pad(ticks % 100);
  };
  const levelMenu=byId("levelMenu"), levelButtons=[];
  let restoreAfterDialog=false, lastState, lastHP, lastLevel, noticeTimer;
  const title=byId("districtTitle");
  const modalOpen=()=>guide.open||levelMenu.open||!title.hidden;
  const canPlay=()=>!modalOpen()&&(S.state==="ready"||S.state==="playing");
  for (const [index,level] of Ninjury.levels.entries()) {
    const button=document.createElement("button");
    button.className="level-card";
    button.style.setProperty("--panorama",'url("assets/'+level.far+(level.skin!==undefined?'-card':'')+'.webp")');
    button.style.setProperty("--district", level.accent);
    const number=document.createElement("small"), name=document.createElement("b");
    number.textContent=String(index+1).padStart(2,"0");
    name.textContent=level.name;
    button.append(number,name);
    button.onclick=()=>{
      if(!title.hidden){title.hidden=true;restoreAfterDialog=false;Ninjury.selectLevel(index);Ninjury.start();}
      else if(index!==Ninjury.levelIndex){
        restoreAfterDialog=false;
        Ninjury.selectLevel(index);
      }
      levelMenu.close();
    };
    levelButtons.push(button);
    byId("levelList").append(button);
  }

  function notice(message) {
    clearTimeout(noticeTimer);
    const toast = byId("toast");
    put(toast, message);
    toast.classList.add("visible");
    noticeTimer = setTimeout(() => toast.classList.remove("visible"), 1300);
  }

  function refresh() {
    byId("menuRun").disabled=byId("menuDistricts").disabled=S.state==="loading";
    const playing=canPlay();
    if(!playing&&(movementKeys.size||stick))clearControls();
    if(touchControls.hidden===playing)touchControls.hidden=!playing;
    if (lastLevel!==Ninjury.levelIndex) {
      lastLevel=Ninjury.levelIndex;
      document.title="Ninjury — "+Ninjury.level.name;
      byId("cabinet").style.setProperty("--accent", Ninjury.level.accent);
      put(byId("levelNumber"),"LEVEL "+String(lastLevel+1).padStart(2,"0")+" / "+Ninjury.levels.length);
      put(byId("levelName"),Ninjury.level.name);
      levelButtons.forEach((button,i)=>button.setAttribute("aria-current",String(i===lastLevel)));
    }
    byId("chooseLevel").disabled=S.state==="loading";
    const progress=S.state==="loading"?0:Ninjury.progress(S);
    put(byId("routeValue"),progress+"%");
    byId("routeFill").style.transform="scaleX("+progress/100+")";
    put(byId("liveTime"),clock(S.elapsed).slice(0,5));
    put(byId("liveCheckpoint"),S.cp+" / "+(Ninjury.checkpoints.length-1));
    const hp = S.health > 0 ? Math.max(1, Math.floor(S.health)) : 0;
    if (lastHP !== hp) {
      const panel = byId("healthPanel");
      panel.classList.toggle("recovering", lastHP === undefined || hp > lastHP);
      panel.classList.toggle("critical", hp <= 25 && hp > 0);
      put(byId("healthLabel"),hp===0?"Fatal Ninjury":hp<=25?"Critical":hp<50?"Slowed":"Vitality");
      panel.style.setProperty("--remaining", hp + "%");
      lastHP = hp;
      put(byId("hp"), String(hp));
      byId("healthMeter").setAttribute("aria-valuenow", String(hp));
    }
    const bleed = byId("bleedState");
    bleed.hidden = !S.bleedRate || S.dead;
    byId("healthPanel").classList.toggle("bleeding", !bleed.hidden);
    if (!bleed.hidden) put(bleed, "BLEED −" + S.bleedRate.toFixed(1) + "/s");
    put(byId("shards"), String(S.got.size));
    Ninjury.drawInjuries(S);

    const paused = S.state === "paused", won = S.state === "won", dead = S.state === "dead";
    layer.hidden = modalOpen() || !(paused || dead || won);
    if (!layer.hidden) {
      put(byId("audio"), S.muted ? "Unmute audio" : "Mute audio");
      byId("audio").setAttribute("aria-pressed", String(S.muted));
      put(byId("time"), clock(S.elapsed));
      put(byId("best"), S.best ? clock(S.best) : "—");
      put(byId("cpNumber"), S.cp + "/" + (Ninjury.checkpoints.length - 1));
    }
    if (lastState === S.state) return;
    lastState = S.state;
    const pause = byId("pauseBtn");
    pause.classList.toggle("resume", paused);
    pause.setAttribute("aria-label", paused ? "Resume" : "Pause");
    pause.title = paused ? "Resume (P)" : "Pause (P)";
    pause.disabled = !["ready", "playing", "paused"].includes(S.state);
    byId("options").hidden = !paused;
    byId("newRun").disabled = S.elapsed === 0;
    if (paused || dead || won) {
      layer.dataset.state=S.state;
      put(byId("stateTitle"), paused ? "Paused" : won ? Ninjury.level.name+" cleared" : "Fatal Ninjury");
      const next=Ninjury.levels[Ninjury.levelIndex+1];
      put(byId("stateAction"), paused ? "Resume run" : won ? (next?"Next · "+next.name:"Return to Neon District") : "Retry checkpoint");
      const detail = byId("stateText");
      detail.hidden = paused;
      if (!paused) put(detail, dead ? S.reason : S.got.size + "/" + Ninjury.shards.length + " shards  ·  " +
        (Ninjury.names.length - S.missing.size) + "/" + Ninjury.names.length + " parts intact");
      if (!modalOpen()) byId("stateAction").focus({ preventScroll: true });
    }
    if (S.state !== "playing") byId("toast").classList.remove("visible");
  }

  byId("stateAction").onclick = () => {
    if (S.state === "won") Ninjury.advance();
    else if (S.state === "dead") Ninjury.restart();
    else Ninjury.pause();
    focusGame();
  };
  byId("pauseBtn").onclick = () => { Ninjury.pause(); if (S.state !== "paused") focusGame(); };
  byId("restart").onclick = () => { Ninjury.restart(); focusGame(); };
  byId("newRun").onclick = () => { Ninjury.resetCourse(false); focusGame(); };
  byId("audio").onclick = Ninjury.mute;

  function openDialog(dialog) {
    restoreAfterDialog = S.state === "ready" || S.state === "playing";
    dialog.showModal();
    if (restoreAfterDialog) Ninjury.pause();
    refresh();
  }
  byId("menuRun").onclick=()=>{title.hidden=true;if(S.state==="paused")Ninjury.pause();Ninjury.start();refresh();focusGame();};
  byId("menuDistricts").onclick=()=>{levelMenu.showModal();levelButtons[Ninjury.levelIndex].focus();};
  byId("toTitle").onclick=()=>{title.hidden=false;byId("menuRun").textContent="Continue run";refresh();byId("menuRun").focus();};
  byId("help").onclick=()=>openDialog(guide);
  byId("chooseLevel").onclick=()=>{openDialog(levelMenu);levelButtons[Ninjury.levelIndex].focus();};
  for(const dialog of [guide,levelMenu]){
    dialog.addEventListener("close", () => {
      if (restoreAfterDialog && S.state === "paused") Ninjury.pause();
      restoreAfterDialog = false;
      refresh();
      if (!title.hidden) byId("menuDistricts").focus();
      else if (layer.hidden) focusGame();
      else byId("stateAction").focus({ preventScroll: true });
    });
    dialog.addEventListener("click", e => {
      if (e.target !== dialog) return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
  }

  const full = byId("full");
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await byId("cabinet").requestFullscreen();
    } catch { notice("Fullscreen unavailable"); }
  };
  document.addEventListener("fullscreenchange", () => put(full, document.fullscreenElement ? "Exit fullscreen" : "Fullscreen"));

  const directions={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1,KeyS:0,ArrowDown:0};
  const keymap={Space:"jump",KeyW:"jump",ArrowUp:"jump",KeyF:"flip",KeyP:"pause",Escape:"pause",KeyR:"restart"};
  function syncMovement(){
    Ninjury.move([...movementKeys.values()].at(-1)??stickAxis);
  }
  function releaseStick(){
    const pointerId=stick?.id;
    stick=null;stickAxis=0;
    joypad.classList.remove("active");
    if(pointerId!==undefined&&game.hasPointerCapture(pointerId))game.releasePointerCapture(pointerId);
  }
  function clearControls(){
    movementKeys.clear();
    releaseStick();
    Ninjury.move(0);
  }
  window.addEventListener("keydown", e => {
    if (modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    const direction=directions[e.code], action=keymap[e.code];
    if(direction===undefined&&!action)return;
    if (e.code === "Space" && e.target.closest?.("button")) return;
    e.preventDefault();
    if(e.repeat)return;
    if(direction!==undefined){
      if(!canPlay())return;
      movementKeys.set(e.code,direction);
      syncMovement();
    }else{
      if(action==="restart")clearControls();
      Ninjury.input(action);
    }
    if(canPlay()&&e.target.closest?.("button"))focusGame();
  });
  window.addEventListener("keyup",e=>{
    if(movementKeys.delete(e.code))syncMovement();
  });
  const autoPause=()=>{clearControls();if(S.state==="playing")Ninjury.pause();};
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoPause(); });
  window.addEventListener("blur", autoPause);

  // The floating stick uses CSS pixels, independently of the canvas scale.
  const stickRadius=32, deadZone=7;
  function drawThumb(x,y){
    joypad.style.setProperty("--thumb-x",x+"px");
    joypad.style.setProperty("--thumb-y",y+"px");
  }
  game.addEventListener("pointerdown",e=>{
    if(!canPlay()||e.button!==0)return;
    if(e.pointerType==="mouse"){
      focusGame();
      if(S.state==="ready")Ninjury.start();
      else Ninjury.input("jump");
      return;
    }
    if(e.pointerType!=="touch"||stick)return;
    const bounds=game.getBoundingClientRect(),x=e.clientX-bounds.left,y=e.clientY-bounds.top;
    if(x>=bounds.width/2)return;
    e.preventDefault();
    stick={id:e.pointerId,x:e.clientX,y:e.clientY};
    game.setPointerCapture(e.pointerId);
    joypad.style.left=Ninjury.clamp(x,46,bounds.width-46)+"px";
    joypad.style.top=Ninjury.clamp(y,46,bounds.height-46)+"px";
    drawThumb(0,0);
    joypad.classList.add("active");
  });
  game.addEventListener("pointermove",e=>{
    if(e.pointerId!==stick?.id||!canPlay())return;
    const x=e.clientX-stick.x,y=e.clientY-stick.y;
    const scale=stickRadius/Math.max(stickRadius,Math.hypot(x,y));
    drawThumb(x*scale,y*scale);
    const power=Ninjury.clamp((Math.abs(x*scale)-deadZone)/(stickRadius-deadZone),0,1);
    const axis=Math.sign(x)*power;
    if(axis!==stickAxis){stickAxis=axis;syncMovement();}
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"]){
    game.addEventListener(type,e=>{
      if(e.pointerId!==stick?.id)return;
      releaseStick();
      syncMovement();
    });
  }
  jumpButton.addEventListener("pointerdown",e=>{
    if(e.button!==0||!canPlay())return;
    e.preventDefault();
    Ninjury.input("jump");
  });
  jumpButton.addEventListener("click",e=>{
    if(e.detail===0&&canPlay())Ninjury.input("jump");
  });
  // Preserve native toolbar taps even immediately after a game drag.
  for(const target of [game,jumpButton]){
    target.addEventListener("touchstart",e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  }

  Ninjury.refresh = refresh;
  Ninjury.notice = notice;
  refresh();
  Ninjury.boot().catch(error => {
    title.hidden=true;
    layer.hidden = false;
    byId("options").hidden = byId("runStats").hidden = true;
    byId("stateText").hidden = false;
    put(byId("stateTitle"), "Course unavailable");
    put(byId("stateText"), error.message);
    put(byId("stateAction"), "Reload");
    byId("stateAction").onclick = () => location.reload();
    console.error(error);
  });
})();
