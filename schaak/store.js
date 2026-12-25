/* Opslag. Als Claude-artifact: privé per gebruiker in de database, op elk apparaat hetzelfde.
   Los geopend: localStorage van deze browser. */
globalThis.Store = (() => {
  const PRE = 'schaak:', known = new Map(), want = new Map(), busy = new Set(), timers = new Map();
  let put, onChange, onStatus, kind;

  function take(entries) { // nieuwe stand uit de opslag; eigen lopende wijzigingen gaan voor
    const seen = new Set();
    let changed = false;
    for (const [id, data] of entries) {
      seen.add(id);
      if (want.has(id) || busy.has(id)) continue;
      const j = JSON.stringify(data, Object.keys(data).sort());
      if (known.get(id)?.j !== j) { known.set(id, { j, data }); changed = true; }
    }
    for (const id of [...known.keys()]) if (!seen.has(id) && !want.has(id) && !busy.has(id)) { known.delete(id); changed = true; }
    return changed;
  }
  const all = () => new Map([...known].map(([id, v]) => [id, v.data]));

  async function flush(id) {
    clearTimeout(timers.get(id)); timers.delete(id);
    if (busy.has(id) || !want.has(id)) return;
    const data = want.get(id);
    want.delete(id); busy.add(id);
    let failed;
    try { await put(id, data); } catch (e) { failed = e; }
    busy.delete(id);
    if (failed) {
      if (!want.has(id)) want.set(id, data);
      onStatus('error', failed);
      if (failed.code === 'unavailable' || failed.code === 'resource_exhausted') timers.set(id, setTimeout(flush, 5000, id));
      return;
    }
    if (want.has(id)) return flush(id);
    if (!want.size && !busy.size) onStatus('saved');
  }
  function set(id, data) {
    if (data) known.set(id, { j: JSON.stringify(data, Object.keys(data).sort()), data }); else known.delete(id);
    want.set(id, data);
    onStatus('saving');
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(flush, data ? 500 : 0, id));
  }
  const flushAll = () => { for (const id of [...want.keys()]) flush(id); };

  function local() {
    kind = 'local';
    const read = () => {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(PRE)) try { out.push([k.slice(PRE.length), JSON.parse(localStorage.getItem(k))]); } catch { /* beschadigd: overslaan */ }
      }
      return out;
    };
    put = (id, data) => data ? localStorage.setItem(PRE + id, JSON.stringify(data)) : localStorage.removeItem(PRE + id);
    let first = [];
    try { first = read(); } catch { kind = 'none'; put = () => { throw new Error('geen opslag'); }; }
    take(first);
    onChange(all());
    addEventListener('storage', () => { if (take(read())) onChange(all()); });
  }

  async function open(change, status) {
    onChange = change; onStatus = status;
    addEventListener('pagehide', flushAll);
    document.addEventListener('visibilitychange', () => document.hidden && flushAll());
    if (!globalThis.claude?.use) return local();
    const slow = setTimeout(() => status('slow'), 10000);
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const uid = db && user && await user.id();
    if (!uid) { clearTimeout(slow); return local(); }
    kind = 'db';
    const base = 'data/users/' + uid;
    put = (id, data) => { const d = db.doc(base + '/' + id); return data ? d.set(data) : d.delete(); };
    let ready = false;
    db.collection(base).onSnapshot(snap => {
      if (snap.metadata.fromCache) return; // pas bewerken op een bevestigde stand
      clearTimeout(slow);
      const changed = take(snap.docs.map(d => [d.id, d.data()]));
      if (changed || !ready) { ready = true; onChange(all()); }
    }, e => { clearTimeout(slow); status('lost', e); });
  }
  return { open, set, flushAll, get kind() { return kind; } };
})();
