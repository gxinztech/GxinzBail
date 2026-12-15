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
var migrate_auth_state_exports = {};
__export(migrate_auth_state_exports, {
  migrateAuthState: () => migrateAuthState
});
module.exports = __toCommonJS(migrate_auth_state_exports);
const ALL_TYPES = [
  "pre-key",
  "session",
  "sender-key",
  "sender-key-memory",
  "app-state-sync-key",
  "app-state-sync-version",
  "lid-mapping",
  "device-list",
  "tctoken",
  "identity-key",
  "message-secret"
];
const allTypesCovered = true;
void allTypesCovered;
async function migrateAuthState({ from, to, batchSize = 100, skipExisting = true, logger, verify = true }) {
  if (!from.keys.list) {
    throw new Error("migrateAuthState: source store does not implement `list(type)`. Upgrade the source adapter or supply the records manually.");
  }
  const result = {
    creds: { copied: false },
    counts: {},
    verified: false,
    warnings: []
  };
  Object.assign(to.creds, from.creds);
  result.creds.copied = true;
  logger?.info("migrateAuthState: creds copied");
  function buildSetPayload(type, batch) {
    const payload = {};
    payload[type] = batch;
    return payload;
  }
  for (const type of ALL_TYPES) {
    let batch = {};
    let batchCount = 0;
    let total = 0;
    const flush = async () => {
      if (batchCount === 0)
        return;
      await to.keys.set(buildSetPayload(type, batch));
      total += batchCount;
      batch = {};
      batchCount = 0;
    };
    let existingIds = null;
    if (skipExisting && to.keys.listIds) {
      existingIds = /* @__PURE__ */ new Set();
      try {
        for await (const id of to.keys.listIds(type))
          existingIds.add(id);
      } catch (e) {
        result.warnings.push(`failed to enumerate existing destination ids for ${type}: ${String(e)}`);
        existingIds = null;
      }
    }
    try {
      for await (const [id, value] of from.keys.list(type)) {
        if (existingIds?.has(id))
          continue;
        batch[id] = value;
        batchCount++;
        if (batchCount >= batchSize) {
          await flush();
        }
      }
    } catch (e) {
      result.warnings.push(`failed to enumerate source records for ${type}: ${String(e)}`);
    }
    await flush();
    result.counts[type] = total;
    logger?.info({ type, count: total }, "migrateAuthState: copied type");
  }
  if (verify) {
    const verifyOk = await verifyMigration(from, to, logger, result.warnings);
    result.verified = verifyOk;
  }
  logger?.info({ counts: result.counts, verified: result.verified, warnings: result.warnings.length }, "migrateAuthState: done");
  return result;
}
async function verifyMigration(from, to, logger, warnings) {
  if (!from.keys.listIds && !from.keys.list)
    return false;
  if (!to.keys.listIds && !to.keys.list)
    return false;
  let ok = true;
  for (const type of ALL_TYPES) {
    const fromIds = await collectIds(from, type);
    const toIds = await collectIds(to, type);
    if (fromIds === null || toIds === null) {
      warnings.push(`verification skipped for ${type}: unable to enumerate one side`);
      ok = false;
      continue;
    }
    for (const id of fromIds) {
      if (!toIds.has(id)) {
        warnings.push(`destination missing ${type}:${id}`);
        ok = false;
      }
    }
    for (const id of toIds) {
      if (!fromIds.has(id)) {
        warnings.push(`destination has unexpected ${type}:${id}`);
        ok = false;
      }
    }
  }
  logger?.info({ ok }, "migrateAuthState: verification complete");
  return ok;
}
async function collectIds(state, type) {
  const out = /* @__PURE__ */ new Set();
  try {
    if (state.keys.listIds) {
      for await (const id of state.keys.listIds(type))
        out.add(id);
    } else if (state.keys.list) {
      for await (const [id] of state.keys.list(type))
        out.add(id);
    } else {
      return null;
    }
    return out;
  } catch {
    return null;
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  migrateAuthState
});
