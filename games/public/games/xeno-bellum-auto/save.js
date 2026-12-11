(() => {
  const gameId = 'xeno-bellum-auto';
  const { units } = window.XenoData;
  const run = window.XenoRun;
  const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const count = (value) => Number.isSafeInteger(value) && value >= 0;
  const wave = (value) => Number.isInteger(value) && value >= 1 && value <= window.XenoData.totalEncounters;
  const boolean = (value) => typeof value === 'boolean';
  const validMap = (value, key, item) =>
    record(value) && Object.entries(value).every(([id, data]) => key(id) && item(data));
  const unitId = (id) => /^(0|[1-9]\d*)$/.test(id) && Number(id) < units.length;
  const waveId = (id) => String(Number(id)) === id && wave(Number(id));
  const army = (value) => validMap(value, unitId, count);
  const clears = (value) => validMap(value, waveId, (item) => boolean(item) || count(item));
  const tech = (value) => validMap(value, (id) => Object.hasOwn(run.nodes, id), count);
  const formation = (value) => ['Line', 'Wedge', 'Spread'].includes(value);
  const line = (value) => ['Front', 'Middle', 'Rear'].includes(value);
  const order = (value) =>
    value === undefined || ['Nearest', 'Hunt shooters', 'Focus leader'].includes(value);
  const deployment = (value) =>
    record(value) &&
    count(value.bio) &&
    army(value.army) &&
    formation(value.formation) &&
    order(value.order) &&
    validMap(value.lines, unitId, line);
  const report = (value) =>
    value === null ||
    (record(value) &&
      wave(value.n) &&
      boolean(value.won) &&
      (value.interrupted === undefined || boolean(value.interrupted)) &&
      [value.lost, value.alive, value.earned, value.shards].every(count) &&
      Number.isFinite(value.duration) &&
      value.duration >= 0);
  const validRecord = (value) =>
    deployment(value) &&
    wave(value.selected) &&
    wave(value.frontier) &&
    count(value.run) &&
    count(value.shards) &&
    tech(value.tech) &&
    validMap(value.strains, unitId, boolean) &&
    clears(value.cleared) &&
    clears(value.awarded) &&
    validMap(value.checkpoints, waveId, deployment) &&
    report(value.pending) &&
    [value.active, value.complete, value.sound, value.health, value.motion].every(boolean) &&
    (value.buff === null || Object.hasOwn(run.buffs, value.buff)) &&
    (value.profileStamp === undefined || typeof value.profileStamp === 'string');

  const valid = value => validRecord(value) && value.version===3 &&
    Object.hasOwn(window.XenoData.difficulties,value.difficulty);
  function migrateV2(value){
    if(!validRecord(value)||value.version!==2||value.frontier>60||value.selected>60||
       (value.pending && value.pending.n>60)||
       [value.cleared,value.awarded,value.checkpoints].some(map=>Object.keys(map).some(key=>+key>60)))
      throw new Error('Invalid six-sector commander save.');
    const result={...value,version:3,difficulty:'normal'};
    if(value.complete){
      result.complete=false;result.frontier=61;result.selected=61;
      result.checkpoints={...value.checkpoints,61:run.snapshot(result)};
    }
    return result;
  }

  function migrateV1(value) {
    if (
      !record(value) ||
      value.version !== 1 ||
      (!wave(value.frontier) || value.frontier>60) ||
      !count(value.bio) ||
      !army(value.army) ||
      !tech(value.tech) ||
      !clears(value.cleared) ||
      !formation(value.formation) ||
      (value.pending !== null &&
        (!record(value.pending) || !wave(value.pending.n) || !count(value.pending.earned)))
    )
      throw new Error('Invalid legacy commander save.');
    return {...run.migrate(value),version:2};
  }

  function readLegacy() {
    for (const version of [2, 1]) {
      const raw = localStorage.getItem(gameId + '.v' + version);
      if (raw === null) continue;
      const data = JSON.parse(raw);
      if (data?.version !== version) throw new Error('Unsupported legacy commander save.');
      return { version, data };
    }
    return null;
  }

  window.XenoSaves = {
    gameId,
    store: AumoraArcadeSaves.ArcadeSaves.forGame(gameId, {
      version: 3,
      valid,
      readLegacy,
      migrations: { 1: migrateV1, 2: migrateV2 },
    }),
  };
})();
