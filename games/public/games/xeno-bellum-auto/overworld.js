(() => {
  const {sectors, roman, mission} = window.XenoData;
  const width = 1536;
  const height = 1664;
  const zoomLevels = [0, .98, 1.4, 1.95, 2.65];
  const routes = [
    [[106,235],[143,300],[216,334],[279,303],[344,350],[412,321],[435,264],[351,229],[365,169],[448,143]],
    [[535,165],[597,184],[663,153],[730,177],[790,149],[855,184],[819,239],[729,263],[782,320],[905,295]],
    [[1000,284],[1065,252],[1146,275],[1184,213],[1124,168],[1193,145],[1270,183],[1353,211],[1325,288],[1375,348]],
    [[1382,437],[1320,494],[1390,555],[1337,625],[1388,694],[1350,783],[1268,811],[1194,763],[1130,808],[1063,854]],
    [[968,874],[898,902],[833,855],[758,882],[694,834],[739,779],[816,736],[842,663],[749,645],[662,671]],
    [[573,637],[530,702],[476,735],[445,808],[365,853],[295,822],[227,778],[159,731],[204,664],[283,618]],
    [[201,555],[120,598],[75,689],[91,782],[125,866],[172,941],[225,1008],[218,1090],[291,1132],[359,1076]],
    [[437,1052],[521,1081],[564,1147],[495,1202],[411,1221],[359,1295],[409,1364],[493,1399],[551,1341],[614,1277]],
    [[686,1240],[743,1171],[810,1116],[904,1098],[950,1170],[888,1233],[808,1270],[775,1354],[860,1401],[943,1362]],
    [[1023,1341],[1090,1284],[1152,1215],[1241,1202],[1322,1255],[1378,1338],[1328,1401],[1245,1444],[1159,1484],[1230,1550]]
  ];
  const points = routes.flat();
  const labels = [[275,78],[740,65],[1210,75],[1135,537],[805,542],[315,476],[233,950],[445,1140],[848,1181],[1225,1332]];
  const pad = n => String(n).padStart(2, '0');
  const validSector = n => Number.isInteger(n) && n >= 0 && n < sectors.length;
  const position = ([x,y]) => 'left:' + (100*x/width) + '%;top:' + (100*y/height) + '%';

  function focus(save) {
    const encounter = Math.max(1, Math.min(points.length, Number(save.selected || save.frontier) || 1));
    return Math.floor((encounter - 1) / 10);
  }

  function lineThrough(lastIndex) {
    let path = 'M ' + points[0].join(' ');
    for (let i = 0; i < lastIndex; i++) {
      const previous = points[Math.max(0,i-1)];
      const start = points[i], end = points[i+1];
      const next = points[Math.min(points.length-1,i+2)];
      const a = start.map((v,k) => (v + .13*(end[k]-previous[k])).toFixed(1));
      const b = end.map((v,k) => (v - .13*(next[k]-start[k])).toFixed(1));
      path += ' C ' + a.join(' ') + ' ' + b.join(' ') + ' ' + end.join(' ');
    }
    return path;
  }

  function knownCount(save) {
    return save.complete ? points.length : Math.max(1, Math.min(points.length, save.frontier || 1));
  }

  function marker(save, point, index) {
    const n = index + 1, m = mission(n);
    const current = n === knownCount(save) && !save.complete;
    const tier = m.boss ? 'apex' : m.miniboss ? 'miniboss' : 'common';
    const kind = m.mega ? ' · Hive Empress' : tier === 'apex' ? ' · Apex guardian' : tier === 'miniboss' ? ' · Miniboss' : '';
    const title = 'Wave ' + pad(n) + ' · ' + m.name + kind + (current ? ' · Current wave' : ' · Cleared');
    const caption = current ? '<span class="atlas-pin-caption"><small>Current wave ' + pad(n) +
      '</small><b>' + m.name + '</b></span>' : '';
    return '<button type="button" class="atlas-node ' + tier + (current ? ' current' : ' cleared') +
      '" style="' + position(point) + '" data-act="mission" data-id="' + n + '" aria-label="' + title +
      '" title="' + title + '"' + (current ? ' aria-current="step"' : '') + '><span class="atlas-number">' +
      pad(n) + '</span>' + caption + '</button>';
  }

  function terrain(known, complete) {
    const maskId = 'atlas-exploration';
    const explored = points.slice(0, known);
    // Each brush is a feathered, multi-lobed alpha stamp. Overlap opens a continuous
    // corridor rather than a necklace of clean circles around the expedition route.
    const stamps = explored.map(([x,y], i) => {
      const firstLanding = i === 0, newest = i === known-1;
      const w = firstLanding ? 505 : newest ? 400 : 365;
      const h = firstLanding ? 414 : newest ? 350 : 320;
      const cx = x + (firstLanding ? 40 : 0), cy = y - (firstLanding ? 12 : 0);
      return '<image href="assets/atlas-reveal.webp" x="' + (cx-w/2) + '" y="' + (cy-h/2) +
        '" width="' + w + '" height="' + h + '" preserveAspectRatio="none" transform="rotate(' +
        ((i*59)%45-22) + ' ' + cx + ' ' + cy + ')"/>';
    }).join('');
    const traveled = lineThrough(known-1);
    const [x,y] = explored[known-1];
    const next = points[known];
    let scouting = '';
    if (next) {
      const hx = x+(next[0]-x)*.46, hy = y+(next[1]-y)*.46;
      scouting = '<path class="atlas-trace-hint" d="M ' + x + ' ' + y + ' L ' + hx + ' ' + hy + '"/>';
    }
    const mask = complete ? '' : ' mask="url(#' + maskId + ')"';
    return '<svg class="atlas-chart" viewBox="0 0 1536 1664" aria-hidden="true" focusable="false">' +
      '<defs><mask id="' + maskId + '" maskUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1664">' +
      stamps + '</mask></defs><g' + mask + '><image class="atlas-geography" href="assets/overworld.webp?v=2" width="1536" height="1024"/>' +
      (known>60?'<image href="assets/southern-atlas.webp" y="1024" width="1536" height="640" preserveAspectRatio="none"/>':'') +
      '<path class="atlas-trace-shadow" d="' + traveled + '"/><path class="atlas-trace" d="' + traveled +
      '"/>' + scouting + '</g></svg>';
  }

  function render(save, focusedSector = focus(save)) {
    const known = knownCount(save);
    const lastSector = Math.floor((known-1)/10);
    const sector = validSector(focusedSector) ? Math.min(lastSector, focusedSector) : lastSector;
    const visibleSectors = sectors.slice(0,lastSector+1);
    const jumps = visibleSectors.map((s,i) => '<button type="button" data-atlas-sector="' + i +
      '" aria-pressed="' + (i===sector) + '"><b>' + roman[i] + '</b>' + s[0] + '</button>').join('');
    const captions = visibleSectors.map((s,i) => {
      const captionPoint = labels[i];
      // An in-world place name is printed only once surveyed from a nearby encounter.
      const near = routes[i].slice(0,Math.min(10, known-i*10)).some(([x,y]) =>
        Math.hypot(x-captionPoint[0], y-captionPoint[1]) < 145);
      return near || save.complete ? '<div class="atlas-label" style="' + position(captionPoint) +
        '"><small>Sector ' + roman[i] + '</small><strong>' + s[0] + '</strong></div>' : '';
    }).join('');
    const key = ['<span><i class="key-current"></i>Current wave</span>'];
    if (known > 1 || save.complete) key.push('<span><i class="key-cleared"></i>Cleared</span>');
    if (points.slice(0,known).some((_,i)=>mission(i+1).miniboss)) key.push('<span><i class="key-miniboss"></i>Miniboss</span>');
    if (points.slice(0,known).some((_,i)=>mission(i+1).boss)) key.push('<span><i class="key-apex"></i>Apex</span>');
    return '<section class="xeno-atlas" aria-label="Expedition atlas" data-current-sector="' + sector +
      '" data-known="' + known + '"><div class="atlas-viewport" tabindex="0" role="region" aria-label="Surveyed terrain. Drag or scroll to pan. Choose an encountered wave to inspect it.">' +
      '<div class="atlas-apron"><div class="atlas-surface">' + terrain(known, save.complete) +
      captions + points.slice(0,known).map((p,i)=>marker(save,p,i)).join('') + '</div></div></div>' +
      '<details class="atlas-region-dock"><summary title="Surveyed sectors"><span class="atlas-compass" aria-hidden="true">✥</span>' +
      '<span><small>Surveyed sectors</small><strong class="atlas-sector-name">' + visibleSectors[sector][0] +
      '</strong></span><i aria-hidden="true">⌃</i></summary><div class="atlas-index">' +
      '<div class="atlas-sector-controls" role="group" aria-label="Jump to a surveyed sector">' + jumps +
      '</div><div class="atlas-key" aria-label="Map legend">' + key.join('') + '</div></div></details>' +
      '<div class="atlas-zoom" role="group" aria-label="Map controls"><button type="button" data-atlas-locate title="Locate current wave" aria-label="Locate current wave">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/><circle cx="12" cy="12" r="1.7"/></svg></button>' +
      '<button type="button" data-atlas-zoom="-1" aria-label="Zoom out" title="Zoom out">−</button>' +
      '<button type="button" data-atlas-zoom="1" aria-label="Zoom in" title="Zoom in">+</button></div></section>';
  }

  function lookAt(root, [x,y], smooth) {
    const viewport = root.querySelector('.atlas-viewport'), surface = root.querySelector('.atlas-surface');
    const animate = smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewport.scrollTo({
      left: surface.offsetLeft + x/width * surface.offsetWidth - viewport.clientWidth*.5,
      top: surface.offsetTop + y/height * surface.offsetHeight - viewport.clientHeight*.5,
      behavior: animate ? 'smooth' : 'instant'
    });
  }

  function center(sector, smooth = false) {
    const root = document.querySelector('.xeno-atlas');
    if (!root || !validSector(sector)) return;
    const known = Number(root.dataset.known), last = Math.floor((known-1)/10);
    if (sector > last) return;
    root.dataset.currentSector = sector;
    for (const jump of root.querySelectorAll('[data-atlas-sector]')) {
      jump.setAttribute('aria-pressed', String(Number(jump.dataset.atlasSector) === sector));
    }
    root.querySelector('.atlas-sector-name').textContent = sectors[sector][0];
    const surveyedHere = routes[sector].slice(0, Math.min(10,known-sector*10));
    const target = sector===last ? surveyedHere.at(-1) : surveyedHere[Math.floor(surveyedHere.length/2)];
    lookAt(root, target, smooth);
  }

  function mount(save) {
    const root = document.querySelector('.xeno-atlas');
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = 'true';
    const viewport = root.querySelector('.atlas-viewport'), surface = root.querySelector('.atlas-surface');
    const apron = root.querySelector('.atlas-apron');
    let zoom = 1, drag, layoutFrame = 0, lastWidth = 0, lastHeight = 0;
    function setScale(next, preserveCenter = true) {
      const previous = zoom;
      const midX = (viewport.scrollLeft + viewport.clientWidth/2 - surface.offsetLeft) / surface.offsetWidth;
      const midY = (viewport.scrollTop + viewport.clientHeight/2 - surface.offsetTop) / surface.offsetHeight;
      zoom = Math.max(0, Math.min(zoomLevels.length-1, next));
      // The overview must fit both axes in short landscape frames and narrow embeds.
      const stageWidth = zoom === 0 ? Math.min(viewport.clientWidth, viewport.clientHeight*width/height)*.92 :
        viewport.clientWidth*zoomLevels[zoom];
      surface.style.width = stageWidth + 'px';
      const geography = surface.querySelector('.atlas-geography');
      if (stageWidth * (window.devicePixelRatio || 1) > 1450 && !geography.dataset.detailed) {
        geography.setAttribute('href', 'assets/overworld-engraved.webp');
        geography.dataset.detailed = 'true';
      }
      apron.style.padding = viewport.clientHeight*.5 + 'px ' + viewport.clientWidth*.5 + 'px';
      root.dataset.overview = String(zoom === 0);
      root.querySelector('[data-atlas-zoom="-1"]').disabled = zoom === 0;
      root.querySelector('[data-atlas-zoom="1"]').disabled = zoom === zoomLevels.length-1;
      if (zoom === 0) lookAt(root, [width/2,height/2], false);
      else if (preserveCenter && previous > 0) {
        viewport.scrollLeft = surface.offsetLeft + midX * surface.offsetWidth - viewport.clientWidth/2;
        viewport.scrollTop = surface.offsetTop + midY * surface.offsetHeight - viewport.clientHeight/2;
      } else center(Number(root.dataset.currentSector));
    }
    function layout() {
      layoutFrame = 0;
      if (!root.isConnected) { watcher.disconnect(); return; }
      const w = viewport.clientWidth, h = viewport.clientHeight;
      if (!w || !h || w === lastWidth && h === lastHeight) return;
      lastWidth = w; lastHeight = h;
      setScale(zoom, false);
    }
    const watcher = new ResizeObserver(() => {
      cancelAnimationFrame(layoutFrame);
      layoutFrame = requestAnimationFrame(layout);
    });
    watcher.observe(viewport);
    root.addEventListener('click', event => {
      const jump = event.target.closest('[data-atlas-sector]');
      if (jump) {
        root.querySelector('.atlas-region-dock').open = false;
        if (zoom === 0) setScale(1, false);
        center(Number(jump.dataset.atlasSector), true);
      }
      if (event.target.closest('[data-atlas-locate]')) {
        if (zoom === 0) setScale(1, false);
        center(Math.floor((Number(root.dataset.known)-1)/10), true);
      }
      const button = event.target.closest('[data-atlas-zoom]');
      if (button) setScale(zoom + Number(button.dataset.atlasZoom));
    });
    viewport.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return;
      drag = {x:event.clientX, y:event.clientY, left:viewport.scrollLeft, top:viewport.scrollTop};
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('dragging');
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag) return;
      viewport.scrollLeft = drag.left - (event.clientX - drag.x);
      viewport.scrollTop = drag.top - (event.clientY - drag.y);
    });
    viewport.addEventListener('lostpointercapture', () => {
      drag = null;
      viewport.classList.remove('dragging');
    });
    layoutFrame = requestAnimationFrame(layout);
  }

  window.XenoMap = {render, focus, mount, center};
})();
