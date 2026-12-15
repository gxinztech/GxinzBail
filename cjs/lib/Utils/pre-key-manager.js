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
var pre_key_manager_exports = {};
__export(pre_key_manager_exports, {
  PreKeyManager: () => PreKeyManager
});
module.exports = __toCommonJS(pre_key_manager_exports);
class PreKeyManager {
  constructor(store, logger) {
    this.store = store;
    this.logger = logger;
  }
  /**
   * In-transaction processing: apply updates to the in-memory cache &
   * mutation set, and route deletions through {@link processDeletions}.
   * Caller holds the outer transaction lock.
   */
  async processOperations(data, keyType, transactionCache, mutations, isInTransaction) {
    const keyData = data[keyType];
    if (!keyData)
      return;
    const cacheBucket = transactionCache[keyType] ?? {};
    const mutationsBucket = mutations[keyType] ?? {};
    transactionCache[keyType] = cacheBucket;
    mutations[keyType] = mutationsBucket;
    const deletions = [];
    const updates = {};
    for (const keyId in keyData) {
      const value = keyData[keyId];
      if (value === null) {
        deletions.push(keyId);
      } else if (value !== void 0) {
        updates[keyId] = value;
      }
    }
    if (Object.keys(updates).length > 0) {
      Object.assign(cacheBucket, updates);
      Object.assign(mutationsBucket, updates);
    }
    if (deletions.length > 0) {
      await this.processDeletions(keyType, deletions, transactionCache, mutations, isInTransaction);
    }
  }
  /**
   * Non-transactional pre-deletion validation: drop deletions from `data`
   * whose targets don't exist in the store. Mutates `data` in place. The
   * caller is expected to hold a lock that spans this validation read *and*
   * the subsequent durable write — otherwise a concurrent writer can flip
   * the existence state between our read and the caller's write (H2).
   */
  async validateDeletions(data, keyType) {
    const keyData = data[keyType];
    if (!keyData)
      return;
    const deletionIds = Object.keys(keyData).filter((id) => keyData[id] === null);
    if (deletionIds.length === 0)
      return;
    const existingKeys = await this.store.get(keyType, deletionIds);
    for (const keyId of deletionIds) {
      if (!existingKeys[keyId]) {
        this.logger.warn({ keyType, keyId }, "skipping deletion of non-existent record");
        delete data[keyType][keyId];
      }
    }
  }
  async processDeletions(keyType, ids, transactionCache, mutations, isInTransaction) {
    const cacheBucket = transactionCache[keyType];
    const mutationsBucket = mutations[keyType];
    if (isInTransaction) {
      for (const keyId of ids) {
        if (cacheBucket?.[keyId]) {
          cacheBucket[keyId] = null;
          if (mutationsBucket)
            mutationsBucket[keyId] = null;
        } else {
          this.logger.warn({ keyType, keyId }, "skipping deletion of non-existent record (in transaction)");
        }
      }
    } else {
      const existingKeys = await this.store.get(keyType, ids);
      for (const keyId of ids) {
        if (existingKeys[keyId]) {
          if (cacheBucket)
            cacheBucket[keyId] = null;
          if (mutationsBucket)
            mutationsBucket[keyId] = null;
        } else {
          this.logger.warn({ keyType, keyId }, "skipping deletion of non-existent record");
        }
      }
    }
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  PreKeyManager
});
