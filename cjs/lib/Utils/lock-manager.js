var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var lock_manager_exports = {};
__export(lock_manager_exports, {
  makeLockManager: () => makeLockManager
});
module.exports = __toCommonJS(lock_manager_exports);
var import_make_mutex = require("./make-mutex.js");
const refKey = (r) => `${r.namespace}\0${r.id}`;
const makeLockManager = () => {
  const km = (0, import_make_mutex.makeKeyedMutex)();
  const heldCounts = /* @__PURE__ */ new Map();
  const noteHeld = (key) => heldCounts.set(key, (heldCounts.get(key) ?? 0) + 1);
  const noteReleased = (key) => {
    const next = (heldCounts.get(key) ?? 1) - 1;
    if (next <= 0)
      heldCounts.delete(key);
    else
      heldCounts.set(key, next);
  };
  const withSingleLock = (key, work) => {
    return km.mutex(key, async () => {
      noteHeld(key);
      try {
        return await work();
      } finally {
        noteReleased(key);
      }
    });
  };
  return {
    withLock: (ref, work) => withSingleLock(refKey(ref), work),
    withLocks(refs, work) {
      if (refs.length === 0)
        return Promise.resolve().then(work);
      const keys = [...new Set(refs.map(refKey))].sort();
      const acquire = (i) => {
        const key = keys[i];
        return withSingleLock(key, i === keys.length - 1 ? work : () => acquire(i + 1));
      };
      return acquire(0);
    },
    isLocked(ref) {
      return heldCounts.has(refKey(ref));
    }
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeLockManager
});
