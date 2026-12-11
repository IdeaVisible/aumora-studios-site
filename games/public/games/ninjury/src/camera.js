(() => {
  // These discrete weights integrate the sine ease-in/out curve. A reversal
  // blends with motion already in the window, including mid-transition kicks.
  function sineWindow(ticks) {
    const weights = Array.from(
      { length: ticks },
      (_, i) =>
        (Math.cos((Math.PI * i) / ticks) -
          Math.cos((Math.PI * (i + 1)) / ticks)) *
        0.5,
    );
    const samples = new Float64Array(ticks);
    let cursor = 0;
    return {
      reset(value) {
        samples.fill(value);
        cursor = 0;
      },
      sample(value) {
        samples[cursor] = value;
        cursor = (cursor + 1) % ticks;
        let total = 0;
        for (let i = 0; i < ticks; i++)
          total += samples[(cursor + i) % ticks] * weights[i];
        return total;
      },
    };
  }
  const horizontal = sineWindow(17),
    vertical = sineWindow(19),
    look = sineWindow(55);
  let verticalTarget = 0;
  function resetCamera(s) {
    horizontal.reset(s.x);
    look.reset(0);
    verticalTarget = Math.min(0, s.y - 272);
    vertical.reset(verticalTarget);
    s.cam = Ninjury.clamp(s.x - s.width * 0.5, 0, Math.max(0, Ninjury.WORLD - s.width));
    s.camY = verticalTarget;
    s.prevCam = s.cam;
    s.prevCamY = s.camY;
    s.prevX = s.x;
    s.prevY = s.y;
  }
  function followCamera(s) {
    const direction = look.sample(Ninjury.clamp((s.x - s.prevX) / 6, -1, 1));
    const ahead = direction * Math.min(108, s.width * 0.14);
    s.cam = Ninjury.clamp(
      horizontal.sample(s.x) - s.width * 0.5 + ahead,
      0,
      Math.max(0, Ninjury.WORLD - s.width),
    );
    const fallingBelowRoute = s.y > Ninjury.HEIGHT-65 && !s.ground;
    const depth=Ninjury.clamp((s.y-Ninjury.HEIGHT+65)/220,0,1);
    const lead=fallingBelowRoute?Ninjury.clamp((s.y-s.prevY)*8,0,210)*depth:0;
    const visibleBelow=Ninjury.HEIGHT+((s.viewHeight||Ninjury.HEIGHT)-Ninjury.HEIGHT)*.48;
    verticalTarget = Math.min(
      s.dead || fallingBelowRoute ? Ninjury.LEVEL_BOTTOM-visibleBelow : 0,
      Ninjury.clamp(verticalTarget, s.y+lead-291, s.y+lead-157),
    );
    s.camY = vertical.sample(verticalTarget);
  }
  Object.assign(Ninjury, { resetCamera, followCamera });
})();
