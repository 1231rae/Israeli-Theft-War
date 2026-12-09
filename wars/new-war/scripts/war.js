window.ITW_WARS = window.ITW_WARS || {};
window.ITW_WARS['new-war'] = {
  base: 'wars/new-war/',
  async load() {
    const read = (p) => fetch(this.base + p).then((r) => {
      if (!r.ok) throw Error('Missing ' + p);
      return r.json();
    });
    const [meta, missions, npcs, dialogue] = await Promise.all([
      read('war.json'),
      read('data/missions.json'),
      read('data/npcs.json'),
      read('data/dialogue.json'),
    ]);
    return { meta, missions, npcs, dialogue };
  },
};
