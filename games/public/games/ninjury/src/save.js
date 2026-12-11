(() => {
  const levelIds = new Set(Ninjury.levels.map(level => level.id));
  const defaults = () => ({
    selectedLevel: Ninjury.levels[0].id,
    bestTimes: {},
    muted: false,
    touchButtons: false,
  });
  const isRecord = value => value && typeof value === "object" && !Array.isArray(value);
  const isBoolean = value => typeof value === "boolean";
  const isTime = value => Number.isFinite(value) && value > 0;

  function legacyValue(key, decode, valid) {
    for (const prefix of ["ninjury.", "nz.district."]) {
      const raw = localStorage.getItem(prefix + key);
      if (raw === null) continue;
      try {
        const value = decode(JSON.parse(raw));
        if (valid(value)) return value;
      } catch {
        // Preserve the broken entry and try the older version of this field.
      }
    }
  }

  function readLegacy() {
    const data = defaults();
    const selectedLevel = legacyValue("selectedLevel", value => value, id => levelIds.has(id));
    const muted = legacyValue("muted", value => value, isBoolean);
    const touchButtons = legacyValue("touchButtons", value => value, isBoolean);
    for (const id of levelIds) {
      const time = legacyValue("movingCourseBest." + id, value =>
        typeof value === "string" || typeof value === "number" ? Number(value) : NaN, isTime);
      if (time !== undefined) data.bestTimes[id] = time;
    }
    if (selectedLevel === undefined && muted === undefined && touchButtons === undefined &&
        !Object.keys(data.bestTimes).length) return null;
    data.selectedLevel = selectedLevel ?? data.selectedLevel;
    data.muted = muted ?? data.muted;
    data.touchButtons = touchButtons ?? data.touchButtons;
    return { version: 1, data };
  }

  const store = AumoraArcadeSaves.ArcadeSaves.forGame("ninjury", {
    version: 1,
    readLegacy,
    valid: value => isRecord(value) && levelIds.has(value.selectedLevel) &&
      isBoolean(value.muted) && isBoolean(value.touchButtons) && isRecord(value.bestTimes) &&
      Object.entries(value.bestTimes).every(([id, time]) => levelIds.has(id) && isTime(time)),
  });
  const saves = {
    data: defaults(),
    async load() {
      try {
        saves.data = (await store.load()) ?? defaults();
        writable = true;
        if (store.warning) report(store.warning);
      } catch (error) {
        report(error);
      }
    },
    persist() {
      if (writable) void store.save(saves.data).catch(report);
    },
  };
  let writable = false;
  function report(error) {
    console.warn("Ninjury progress storage:", error);
    Ninjury.notice?.("Progress could not be saved");
  }
  Ninjury.saves = saves;
})();
