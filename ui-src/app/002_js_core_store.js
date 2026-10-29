  // src/js/core/store.js
  var Store = class {
    constructor(bus, init) {
      this.bus = bus;
      this.s = { ...init };
    }
    get(k) {
      return this.s[k];
    }
    set(patch) {
      const ch = [];
      for (const [k, v] of Object.entries(patch)) if (this.s[k] !== v) {
        this.s[k] = v;
        ch.push(k);
      }
      if (!ch.length) return;
      this.bus.emit("state", { keys: ch });
      ch.forEach((k) => this.bus.emit("state:" + k, this.s[k]));
    }
  };

