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
var app_state_exports = {};
__export(app_state_exports, {
  applyAppStatePage: () => applyAppStatePage
});
module.exports = __toCommonJS(app_state_exports);
var import_boom = require("@hapi/boom");
var import_baileys_core = require("baileys-core");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_chat_utils = require("./chat-utils.js");
var import_generics = require("./generics.js");
var import_group_history_toggle = require("./group-history-toggle.js");
const reconcileBatch = (batch, indexValueMap) => {
  for (const indexMac of batch.removedMacs()) {
    delete indexValueMap[Buffer.from(indexMac).toString("base64")];
  }
  const addedMacs = batch.addedMacs();
  for (const [index, valueMac] of addedMacs) {
    indexValueMap[index] = { valueMac };
  }
  return { version: Number(batch.version), hash: Buffer.from(batch.hash), indexValueMap };
};
const applyAppStatePage = async (name, page, initial, getKeys, options, host, verification, minimumVersion = initial.version) => {
  const keyIds = /* @__PURE__ */ new Set();
  const addKey = (keyId) => {
    if (keyId?.id?.length)
      keyIds.add(Buffer.from(keyId.id).toString("base64"));
  };
  if (page.snapshot) {
    if (verification.snapshot)
      addKey(page.snapshot.keyId);
    for (const record of page.snapshot.records ?? [])
      addKey(record.keyId);
  }
  const patches = await Promise.all(page.patches.map(async (patch) => {
    const mutations2 = patch.externalMutations ? [
      ...patch.mutations ?? [],
      ...(await (0, import_chat_utils.downloadExternalPatch)(patch.externalMutations, options, host)).mutations
    ] : patch.mutations ?? [];
    for (const mutation of mutations2)
      addKey(mutation.record?.keyId);
    if (verification.patch)
      addKey(patch.keyId);
    return { ...patch, mutations: mutations2 };
  }));
  const ids = [...keyIds];
  const storedKeys = ids.length ? await getKeys(ids) : {};
  const keys = /* @__PURE__ */ new Map();
  for (const id of ids) {
    const bytes = storedKeys[id]?.keyData;
    if (bytes?.length)
      keys.set(id, bytes);
  }
  const mutations = /* @__PURE__ */ Object.create(null);
  const assignments = [];
  let state = { ...initial, indexValueMap: { ...initial.indexValueMap } };
  let historicalAssignments = 0;
  const readActions = (batch, fresh, records) => {
    if (!fresh && name !== "regular")
      return;
    const actions = batch.actions();
    for (const [position, bytes] of actions.entries()) {
      const syncAction = (0, import_group_history_toggle.decodeSyncActionData)(bytes);
      const index = Buffer.from(syncAction.index ?? []).toString();
      const parts = JSON.parse(index);
      if (name === "regular" && (parts[0] === "deviceAgent" || parts[0] === "agentChatAssignment")) {
        if (records && records.length !== actions.length)
          throw new import_boom.Boom("Ambiguous app-state mutation order");
        const operation = records?.[position]?.operation ?? import_protococktail.proto.SyncdMutation.SyncdOperation.SET;
        assignments.push({ syncAction, index: parts, operation });
        if (!fresh)
          historicalAssignments++;
      } else if (fresh) {
        mutations[index] = { syncAction, index: parts };
      }
    }
  };
  const readBatch = (version, process, records) => {
    try {
      const batch = process();
      try {
        const next = reconcileBatch(batch, records ? state.indexValueMap : {});
        readActions(batch, next.version > minimumVersion, records);
        state = next;
      } finally {
        batch.free();
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AppStateKeyNotFound") {
        throw new import_boom.Boom("app-state sync key is missing", { data: { isMissingKey: true } });
      }
      if (error instanceof Error && error.name === "LTHashMismatchError") {
        throw new import_chat_utils.LTHashMismatchError(name, version);
      }
      throw error;
    }
  };
  if (page.snapshot) {
    const snapshot = page.snapshot;
    readBatch((0, import_generics.toNumber)(snapshot.version?.version), () => (0, import_baileys_core.processAppStateSnapshot)(name, import_protococktail.proto.SyncdSnapshot.encode(snapshot).finish(), keys, verification.snapshot));
  }
  for (const patch of patches) {
    const previousMacs = /* @__PURE__ */ new Map();
    for (const mutation of patch.mutations) {
      const index = mutation.record?.index?.blob;
      if (!index)
        continue;
      const id = Buffer.from(index).toString("base64");
      const value = state.indexValueMap[id]?.valueMac;
      if (value)
        previousMacs.set(id, value);
    }
    readBatch(
      (0, import_generics.toNumber)(patch.version?.version),
      () => (0, import_baileys_core.processAppStatePatch)(name, import_protococktail.proto.SyncdPatch.encode(patch).finish(), BigInt(state.version), state.hash, keys, previousMacs, verification.patch),
      // the processor skips mutations without a record, so it returns no action for them
      patch.mutations?.filter(({ record }) => record) ?? []
    );
  }
  return { state, mutations, assignments, historicalAssignments };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  applyAppStatePage
});
