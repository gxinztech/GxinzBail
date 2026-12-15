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
var make_mutex_exports = {};
__export(make_mutex_exports, {
  makeKeyedMutex: () => makeKeyedMutex,
  makeMutex: () => makeMutex
});
module.exports = __toCommonJS(make_mutex_exports);
var import_async_mutex = require("async-mutex");
const makeMutex = () => {
  const mutex = new import_async_mutex.Mutex();
  return {
    mutex(code) {
      return mutex.runExclusive(code);
    }
  };
};
let warnedUnkeyed = false;
const makeKeyedMutex = () => {
  const tails = /* @__PURE__ */ new Map();
  let exclusiveTail;
  const runKeyed = async (key, task) => {
    const previous = tails.get(key);
    const gate = exclusiveTail;
    let release;
    const tail = new Promise((resolve) => {
      release = resolve;
    });
    tails.set(key, tail);
    try {
      await previous;
      await gate;
      return await task();
    } finally {
      if (tails.get(key) === tail)
        tails.delete(key);
      release();
    }
  };
  const runExclusive = async (task) => {
    const earlier = [...tails.values(), exclusiveTail];
    let release;
    const tail = new Promise((resolve) => {
      release = resolve;
    });
    exclusiveTail = tail;
    try {
      await Promise.all(earlier);
      return await task();
    } finally {
      if (exclusiveTail === tail)
        exclusiveTail = void 0;
      release();
    }
  };
  return {
    mutex(keyOrTask, task) {
      if (typeof keyOrTask === "function") {
        if (!warnedUnkeyed) {
          warnedUnkeyed = true;
          process.emitWarning("Calling a keyed mutex (sock.messageMutex, receiptMutex, appStatePatchMutex) without a key is deprecated. It now locks every key at once; pass a key, e.g. mutex(jid, task), or use exclusive(task) to wait for every key.", { type: "DeprecationWarning", code: "BAILEYS_UNKEYED_MUTEX" });
        }
        return runExclusive(keyOrTask);
      }
      return runKeyed(keyOrTask, task);
    },
    exclusive: runExclusive
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeKeyedMutex,
  makeMutex
});
