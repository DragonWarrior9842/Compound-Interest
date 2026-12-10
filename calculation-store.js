// Live entries are kept in arrays. A tab-scoped snapshot carries them across page navigation.
const calculationStore = (() => {
  const key = 'compoundcalc:entries:' + new URL('.', location.href).pathname;
  const tables = new Map();

  function restore(clear = false) {
    let snapshot = {};
    try {
      const saved = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (!clear && saved) {
        const parsed = JSON.parse(saved);
        for (const [name, rows] of Object.entries(parsed)) {
          if (Array.isArray(rows)) snapshot[name] = rows.filter(row => row &&
            ['principal', 'amount', 'interest', 'months'].every(field => Number.isFinite(row[field])) &&
            (row.rate == null || Number.isFinite(row.rate)) &&
            (row.days == null || Number.isInteger(row.days)) &&
            (row.period == null || [1, 3, 6, 12].includes(row.period)));
        }
      }
    } catch {
      // The current page remains usable when browser storage is unavailable.
    }
    for (const [name, entries] of tables) {
      entries.length = 0;
      if (Array.isArray(snapshot[name])) {
        for (const entry of snapshot[name]) entries.push(entry);
      }
    }
    return snapshot;
  }

  let snapshot = restore(performance.getEntriesByType('navigation')[0]?.type === 'reload');
  window.addEventListener('pagehide', () => {
    try {
      for (const [name, entries] of tables) snapshot[name] = entries;
      sessionStorage.setItem(key, JSON.stringify(snapshot));
    } catch {
      // Entries are still available in memory until this page unloads.
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      snapshot = restore();
      window.dispatchEvent(new Event('calculations-restored'));
    }
  });

  return {
    entries(name) {
      if (!tables.has(name)) tables.set(name, Array.isArray(snapshot[name]) ? snapshot[name] : []);
      return tables.get(name);
    }
  };
})();
