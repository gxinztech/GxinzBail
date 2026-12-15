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
var auth_utils_exports = {};
__export(auth_utils_exports, {
  addTransactionCapability: () => addTransactionCapability,
  assertMeId: () => assertMeId,
  initAuthCreds: () => initAuthCreds,
  makeCacheableSignalKeyStore: () => makeCacheableSignalKeyStore
});
module.exports = __toCommonJS(auth_utils_exports);
var import_boom = require("@hapi/boom");
var import_async_hooks = require("async_hooks");
var import_crypto = require("crypto");
var import_lru_cache = require("lru-cache");
var import_Defaults = require("../Defaults/index.js");
var import_crypto2 = require("./crypto.js");
var import_generics = require("./generics.js");
var import_lock_manager = require("./lock-manager.js");
var import_pre_key_manager = require("./pre-key-manager.js");
const LEGACY_NAMESPACE = "__legacy__";
const lockKeyForRef = (namespace, id) => `${namespace}\0${id}`;
const lockKeyForRecord = (r) => lockKeyForRef(r.type, r.id);
function makeCacheableSignalKeyStore(store, logger, _cache) {
  const lruCache = new import_lru_cache.LRUCache({
    ttl: import_Defaults.DEFAULT_CACHE_TTLS.SIGNAL_STORE * 1e3,
    ttlAutopurge: true
  });
  const cache = _cache ?? {
    get: (key) => lruCache.get(key),
    set: (key, value) => void lruCache.set(key, value),
    del: (key) => void lruCache.delete(key),
    flushAll: () => lruCache.clear()
  };
  const cacheLocks = (0, import_lock_manager.makeLockManager)();
  function getUniqueId(type, id) {
    return `${type}.${id}`;
  }
  return {
    async get(type, ids) {
      const data = {};
      const idsToFetch = [];
      await Promise.all(ids.map((id) => cacheLocks.withLock({ namespace: type, id }, async () => {
        const item = await cache.get(getUniqueId(type, id));
        if (typeof item !== "undefined" && item !== null) {
          data[id] = item;
        } else {
          idsToFetch.push(id);
        }
      })));
      if (idsToFetch.length) {
        logger?.trace({ items: idsToFetch.length }, "loading from store");
        const fetched = await store.get(type, idsToFetch);
        await Promise.all(idsToFetch.map((id) => cacheLocks.withLock({ namespace: type, id }, async () => {
          const current = await cache.get(getUniqueId(type, id));
          if (typeof current !== "undefined") {
            if (current !== null)
              data[id] = current;
            return;
          }
          const item = fetched[id];
          if (item !== null && item !== void 0) {
            data[id] = item;
            await cache.set(getUniqueId(type, id), item);
          }
        })));
      }
      return data;
    },
    async set(data) {
      const refs = [];
      for (const type in data) {
        for (const id in data[type]) {
          refs.push({ namespace: type, id });
        }
      }
      await cacheLocks.withLocks(refs, async () => {
        await store.set(data);
        let updated = 0;
        for (const type in data) {
          for (const id in data[type]) {
            const value = data[type][id];
            if (value === null || value === void 0) {
              await cache.del(getUniqueId(type, id));
            } else {
              await cache.set(getUniqueId(type, id), value);
            }
            updated += 1;
          }
        }
        logger?.trace({ keys: updated }, "updated cache after durable write");
      });
    },
    async clear() {
      await cache.flushAll();
      await store.clear?.();
    },
    // Enumeration cannot be satisfied from the sparse in-memory cache — pass through.
    // A long-running enumeration must not block point reads/writes for the
    // duration of a full-store walk.
    ...store.list ? {
      list: (type) => store.list(type)
    } : {},
    ...store.listIds ? {
      listIds: (type) => store.listIds(type)
    } : {}
  };
}
const sharedTxStorage = new import_async_hooks.AsyncLocalStorage();
const addTransactionCapability = (state, logger, { maxCommitRetries, delayBetweenTriesMs }) => {
  const owner = {};
  const txStorage = {
    getStore: () => sharedTxStorage.getStore()?.get(owner),
    run: (ctx, work) => {
      const contexts = new Map(sharedTxStorage.getStore());
      contexts.set(owner, ctx);
      return sharedTxStorage.run(contexts, work);
    }
  };
  const locks = (0, import_lock_manager.makeLockManager)();
  const preKeyManager = new import_pre_key_manager.PreKeyManager(state, logger);
  function isInTransaction() {
    return !!txStorage.getStore();
  }
  async function commitWithRetry(mutations) {
    if (Object.keys(mutations).length === 0) {
      logger.trace("no mutations in transaction");
      return;
    }
    logger.trace("committing transaction");
    for (let attempt = 0; attempt < maxCommitRetries; attempt++) {
      try {
        await state.set(mutations);
        logger.trace({ mutationCount: Object.keys(mutations).length }, "committed transaction");
        return;
      } catch (error) {
        const retriesLeft = maxCommitRetries - attempt - 1;
        logger.warn(`failed to commit mutations, retries left=${retriesLeft}`);
        if (retriesLeft === 0) {
          throw error;
        }
        await (0, import_generics.delay)(delayBetweenTriesMs);
      }
    }
  }
  return {
    get: async (type, ids) => {
      const ctx = txStorage.getStore();
      if (!ctx) {
        return state.get(type, ids);
      }
      const cached = ctx.cache[type] || {};
      const missing = ids.filter((id) => !(id in cached));
      if (missing.length > 0) {
        ctx.dbQueries++;
        logger.trace({ type, count: missing.length }, "fetching missing keys in transaction");
        const fetched = await locks.withLock({ namespace: "__type__", id: type }, () => state.get(type, missing));
        ctx.cache[type] = ctx.cache[type] || {};
        Object.assign(ctx.cache[type], fetched);
      }
      const result = {};
      for (const id of ids) {
        const value = ctx.cache[type]?.[id];
        if (value !== void 0 && value !== null) {
          result[id] = value;
        }
      }
      return result;
    },
    set: async (data) => {
      const ctx = txStorage.getStore();
      if (!ctx) {
        const types = Object.keys(data);
        const lockRefs = [];
        for (const type of types) {
          const bucket = data[type];
          if (!bucket)
            continue;
          for (const id of Object.keys(bucket)) {
            lockRefs.push({ namespace: type, id });
          }
        }
        await locks.withLocks(lockRefs, async () => {
          if ("pre-key" in data) {
            await preKeyManager.validateDeletions(data, "pre-key");
          }
          let hasAny = false;
          for (const t of types) {
            const bucket = data[t];
            if (bucket && Object.keys(bucket).length > 0) {
              hasAny = true;
              break;
            }
          }
          if (hasAny) {
            await state.set(data);
          }
        });
        return;
      }
      if (ctx.sealed) {
        logger.warn({ types: Object.keys(data) }, "transaction context is sealed; ignoring detached write (M5 guard)");
        return;
      }
      logger.trace({ types: Object.keys(data) }, "caching in transaction");
      for (const key_ in data) {
        const key = key_;
        ctx.cache[key] = ctx.cache[key] || {};
        ctx.mutations[key] = ctx.mutations[key] || {};
        if (key === "pre-key") {
          await preKeyManager.processOperations(data, key, ctx.cache, ctx.mutations, true);
        } else {
          Object.assign(ctx.cache[key], data[key]);
          Object.assign(ctx.mutations[key], data[key]);
        }
      }
    },
    isInTransaction,
    transaction: async (work, key) => {
      const lockKey = lockKeyForRef(LEGACY_NAMESPACE, key);
      const existing = txStorage.getStore();
      if (existing?.heldLocks.has(lockKey)) {
        logger.trace({ key }, "reusing held legacy lock");
        return work();
      }
      return locks.withLock({ namespace: LEGACY_NAMESPACE, id: key }, async () => {
        if (existing) {
          existing.heldLocks.add(lockKey);
          try {
            return await work();
          } finally {
            existing.heldLocks.delete(lockKey);
          }
        }
        const ctx = {
          cache: {},
          mutations: {},
          dbQueries: 0,
          heldLocks: /* @__PURE__ */ new Set([lockKey]),
          sealed: false
        };
        logger.trace("entering transaction");
        try {
          const result = await txStorage.run(ctx, work);
          ctx.sealed = true;
          await commitWithRetry(ctx.mutations);
          logger.trace({ dbQueries: ctx.dbQueries }, "transaction completed");
          return result;
        } catch (err) {
          ctx.sealed = true;
          logger.error({ err }, "transaction failed, rolling back");
          throw err;
        }
      });
    },
    transactWith: async (scope, work) => {
      const existing = txStorage.getStore();
      const needsAcquire = scope.records.filter((r) => !existing?.heldLocks.has(lockKeyForRecord(r)));
      const newLockKeys = needsAcquire.map(lockKeyForRecord);
      const lockRefs = needsAcquire.map((r) => ({ namespace: r.type, id: r.id }));
      return locks.withLocks(lockRefs, async () => {
        if (existing) {
          for (const k of newLockKeys)
            existing.heldLocks.add(k);
          try {
            return await work();
          } finally {
            for (const k of newLockKeys)
              existing.heldLocks.delete(k);
          }
        }
        const ctx = {
          cache: {},
          mutations: {},
          dbQueries: 0,
          heldLocks: new Set(newLockKeys),
          sealed: false
        };
        logger.trace({ records: scope.records.length }, "entering transactWith");
        try {
          const result = await txStorage.run(ctx, work);
          ctx.sealed = true;
          await commitWithRetry(ctx.mutations);
          logger.trace({ dbQueries: ctx.dbQueries }, "transactWith completed");
          return result;
        } catch (err) {
          ctx.sealed = true;
          logger.error({ err }, "transactWith failed, rolling back");
          throw err;
        }
      });
    },
    // Enumeration pass-throughs (Stage 1 type lift). Transactions over `list`
    // would require a holistic snapshot the cache layer can't provide — these
    // reads bypass the per-key tx cache by design. Stage 5's adapters
    // implement these; pre-existing user stores without `list` simply omit
    // these methods (they're optional on the interface).
    ...state.list ? {
      list: (type) => state.list(type)
    } : {},
    ...state.listIds ? {
      listIds: (type) => state.listIds(type)
    } : {}
  };
};
const assertMeId = (creds) => {
  const id = creds.me?.id;
  if (!id) {
    throw new import_boom.Boom("Cannot proceed: socket is not authenticated yet (creds.me.id is missing)", { statusCode: 401 });
  }
  return id;
};
const initAuthCreds = () => {
  const identityKey = import_crypto2.Curve.generateKeyPair();
  return {
    noiseKey: import_crypto2.Curve.generateKeyPair(),
    pairingEphemeralKeyPair: import_crypto2.Curve.generateKeyPair(),
    signedIdentityKey: identityKey,
    signedPreKey: (0, import_crypto2.signedKeyPair)(identityKey, 1),
    registrationId: (0, import_generics.generateRegistrationId)(),
    advSecretKey: (0, import_crypto.randomBytes)(32).toString("base64"),
    processedHistoryMessages: [],
    nextPreKeyId: 1,
    firstUnuploadedPreKeyId: 1,
    accountSyncCounter: 0,
    accountSettings: {
      unarchiveChats: false
    },
    registered: false,
    pairingCode: void 0,
    lastPropHash: void 0,
    routingInfo: void 0,
    additionalData: void 0
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  addTransactionCapability,
  assertMeId,
  initAuthCreds,
  makeCacheableSignalKeyStore
});
