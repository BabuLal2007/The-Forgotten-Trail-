window.TFT = window.TFT || {};

window.TFT.AssetLoader = class AssetLoader {
  constructor() {
    this.images = new Map();
    this.failed = new Set();
    this.loadedCount = 0;
    this.totalCount = 0;
  }

  _resolveSrc(item) {
    const embedded = window.__EMBEDDED_ASSETS__;
    if (embedded && embedded[item.id]) {
      return embedded[item.id];
    }
    return item.path;
  }

  async preloadAll(onProgress) {
    const manifest = window.TFT.ASSET_MANIFEST;
    const items = manifest ? manifest.assets : [];
    this.totalCount = items.length;
    this.loadedCount = 0;

    // Prioritize backgrounds, Neera idle/walk, and Env 1-2 assets first
    const priorityIds = new Set([
      'bg_sky_aravalli_wide', 'bg_sky_aravalli_detail', 'bg_far_village_panoramic',
      'env_main_panoramic', 'env_ground_tile', 'neera_idle', 'neera_idle_01',
      'neera_sword_idle_01', 'neera_bow_shoot_01', 'arch_neera_house',
      'arch_banyan_tree', 'npc_devraj', 'npc_meera', 'prop_water_symbol_hero',
      'prop_collectible_symbol', 'prop_carved_symbol', 'fg_arch_frame'
    ]);

    const lateActsCategories = new Set(['bosses/sand_wraith', 'vfx/desert', 'enemies/desert_brute', 'enemies/sand_stalker']);
    const lateActIds = new Set([
      'bg_act2_sand_sky', 'bg_act3_emerald_sky', 'bg_act4_sunken_sky', 'bg_act5_last_gate',
      'arch_sunfire_citadel', 'arch_emerald_temple_roots', 'arch_drowned_palace', 'arch_ashen_throne_gate'
    ]);

    const critical = items.filter(i => priorityIds.has(i.id) || i.category === 'portraits' || i.category === 'characters/neera');
    const essentialRest = items.filter(i => !critical.includes(i) && !lateActsCategories.has(i.category) && !lateActIds.has(i.id));
    this._deferredItems = items.filter(i => !critical.includes(i) && !essentialRest.includes(i));

    const essentialTotal = critical.length + essentialRest.length;
    this.totalCount = essentialTotal;

    await this._loadBatch(critical, onProgress);
    await this._loadBatch(essentialRest, onProgress);
    return {
      loaded: this.loadedCount,
      failed: Array.from(this.failed)
    };
  }

  preloadRemaining() {
    if (this._bgPromise) return this._bgPromise;
    const deferred = this._deferredItems || [];
    if (deferred.length === 0) {
      this._bgPromise = Promise.resolve();
      return this._bgPromise;
    }
    this._bgPromise = this._loadBatch(deferred, null);
    return this._bgPromise;
  }

  async _loadBatch(list, onProgress) {
    const CONCURRENCY = 16;
    for (let i = 0; i < list.length; i += CONCURRENCY) {
      const slice = list.slice(i, i + CONCURRENCY);
      await Promise.all(slice.map(item => this._loadOne(item, onProgress)));
    }
  }

  _loadOne(item, onProgress) {
    if (this.images.has(item.id)) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      const src = this._resolveSrc(item);
      img.decoding = 'async';
      img.onload = () => {
        this.images.set(item.id, img);
        this.loadedCount++;
        if (onProgress) onProgress(this.loadedCount, this.totalCount, item.filename);
        resolve();
      };
      img.onerror = () => {
        this.failed.add(item.id);
        this.loadedCount++;
        if (onProgress) onProgress(this.loadedCount, this.totalCount, item.filename);
        resolve();
      };
      img.src = src;
    });
  }

  get(id) {
    return this.images.get(id) || null;
  }

  getCount() {
    return this.images.size;
  }
};
