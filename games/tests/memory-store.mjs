export function memoryStore() {
  const records = new Map();
  let version = 0;
  return {
    records,
    async read(key) {
      return structuredClone(records.get(key)) ?? null;
    },
    async write(key, expected, value) {
      if ((records.get(key)?.revision ?? null) !== expected) return null;
      const revision = '"revision-' + ++version + '"';
      records.set(key, { value: structuredClone(value), revision });
      return revision;
    },
    async remove(key) {
      records.delete(key);
    },
  };
}
