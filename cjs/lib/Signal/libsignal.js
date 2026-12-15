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
var libsignal_exports = {};
__export(libsignal_exports, {
  makeLibSignalRepository: () => makeLibSignalRepository
});
module.exports = __toCommonJS(libsignal_exports);
var import_boom = require("@hapi/boom");
var import_baileys_core = require("baileys-core");
var import_libsignal = require("libsignal");
var import_session_format = require("libsignal/session-format");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_crypto = require("../Utils/crypto.js");
var import_decode_wa_message = require("../Utils/decode-wa-message.js");
var import_WABinary = require("../WABinary/index.js");
var import_lid_mapping = require("./lid-mapping.js");
async function resolveSignalAddressId(id, lidMapping) {
  if (!id.includes("."))
    return id;
  const [deviceId, device] = id.split(".");
  const [user, domainType_] = deviceId.split("_");
  const domainType = parseInt(domainType_ || "0");
  if (domainType === import_WABinary.WAJIDDomains.LID || domainType === import_WABinary.WAJIDDomains.HOSTED_LID)
    return id;
  const pnJid = `${user}${device !== "0" ? `:${device}` : ""}@${domainType === import_WABinary.WAJIDDomains.HOSTED ? "hosted" : "s.whatsapp.net"}`;
  const lidForPN = await lidMapping.getLIDForPN(pnJid);
  if (lidForPN) {
    return addressId(lidForPN);
  }
  return id;
}
const SENDER_KEY_GROUP_ID = /^(?:\d+(?:-\d+)?@g\.us|(?:status|\d+)@broadcast)$/;
function normalizeDecryptError(error) {
  if ((0, import_libsignal.isSignalError)(error, "DUPLICATE_MESSAGE")) {
    return new import_boom.Boom(import_decode_wa_message.MISSING_KEYS_ERROR_TEXT, { data: { cause: error.message } });
  }
  return error instanceof Error ? error : new Error(String(error));
}
function toStoredSession(session) {
  return (0, import_session_format.toStoredSession)(session);
}
function projectSessionForMigration(session, logger) {
  try {
    const projection = (0, import_baileys_core.projectLegacySessionRecordV1)(session);
    if (projection.status === "projected") {
      return toStoredSession({ record: projection.record, skippedKeyLimit: (0, import_baileys_core.readSessionSkippedKeyLimit)(session) });
    }
    logger.warn({ issue: projection.issue }, "moving existing native session to LID");
  } catch (error) {
    logger.warn({ err: error }, "moving existing native session to LID");
  }
  return session;
}
function makeLibSignalRepository(auth, logger, pnToLIDFunc) {
  if (!(0, import_baileys_core.hasLogger)()) {
    (0, import_baileys_core.setLogger)(logger);
  }
  const lidMapping = new import_lid_mapping.LIDMappingStore(auth.keys, logger, pnToLIDFunc);
  const loadSession = sessionLoader(auth, lidMapping);
  const resolveLIDSignalAddress = (id) => resolveSignalAddressId(id, lidMapping);
  const parsedKeys = auth.keys;
  let legacyPnDevices;
  const devicesFromSessionIds = (user) => {
    const listIds = auth.keys.listIds?.bind(auth.keys);
    if (!listIds)
      return Promise.resolve(void 0);
    legacyPnDevices ?? (legacyPnDevices = (async () => {
      const index = /* @__PURE__ */ new Map();
      for await (const id of listIds("session")) {
        const match = /^(\d+)\.(\d+)$/.exec(id);
        if (!match)
          continue;
        const [, pnUser, device] = match;
        const devices = index.get(pnUser);
        if (devices)
          devices.push(device);
        else
          index.set(pnUser, [device]);
      }
      return index;
    })().catch((error) => {
      legacyPnDevices = void 0;
      throw error;
    }));
    return legacyPnDevices.then((index) => index.get(user));
  };
  const sharedStore = signalStore(auth, parsedKeys);
  const store = scopedSignalStore(sharedStore, "default");
  const statusStore = scopedSignalStore(sharedStore, "status");
  const options = { logger };
  const wireAddress = async (jid) => (0, import_libsignal.parseAddress)(await resolveLIDSignalAddress(addressId(jid)));
  const decryptStatusHandshake = async (address, ciphertext) => {
    const id = (0, import_libsignal.addressToString)(address);
    const message = { type: "pkmsg", ciphertext };
    return statusStore.transaction([
      { type: "session", id },
      { type: "identity", id }
    ], async () => {
      try {
        return await (0, import_libsignal.decrypt)(statusStore, address, message, options);
      } catch (error) {
        if (!(0, import_libsignal.isSignalError)(error, "MISSING_PRE_KEY"))
          throw error;
        const [chat, status] = await Promise.all([store.loadSession(id), statusStore.loadSession(id)]);
        const chatBaseKey = currentBaseKey(chat);
        const handshakeBaseKey = preKeyMessageBaseKey(ciphertext);
        if (status || !chatBaseKey || !handshakeBaseKey || !sameBytes(chatBaseKey, handshakeBaseKey)) {
          throw error;
        }
        logger.debug({ address: id }, "decrypting status handshake with the matching chat session");
        return (0, import_libsignal.decrypt)(store, address, message, options);
      }
    });
  };
  const repository = {
    supportsStatusSessions: true,
    decryptGroupMessage({ group, authorJid, msg }) {
      return (0, import_libsignal.groupDecrypt)(store, group, jidToSignalProtocolAddress(authorJid), msg, options);
    },
    async processSenderKeyDistributionMessage({ item, authorJid }) {
      const { groupId, axolotlSenderKeyDistributionMessage: distribution } = item;
      if (!groupId) {
        throw new Error("Group ID is required for sender key distribution message");
      }
      if (!SENDER_KEY_GROUP_ID.test(groupId)) {
        throw new Error("Invalid group ID in sender key distribution message");
      }
      if (!distribution) {
        throw new Error("Sender key distribution message is required");
      }
      return (0, import_libsignal.processSenderKeyDistribution)(store, groupId, jidToSignalProtocolAddress(authorJid), distribution, options);
    },
    async decryptMessage({ jid, type, ciphertext, sessionScope }) {
      if (sessionScope !== void 0 && sessionScope !== "status") {
        throw new Error("Unsupported session scope");
      }
      const address = await wireAddress(jid);
      try {
        if (sessionScope === "status" && type === "pkmsg") {
          return await decryptStatusHandshake(address, ciphertext);
        }
        return await (0, import_libsignal.decrypt)(sessionScope === "status" ? statusStore : store, address, { type, ciphertext }, options);
      } catch (error) {
        throw normalizeDecryptError(error);
      }
    },
    async encryptMessage({ jid, data }) {
      const { type, ciphertext } = await (0, import_libsignal.encrypt)(store, await wireAddress(jid), data, options);
      return { type, ciphertext };
    },
    async encryptGroupMessage({ group, meId, data }) {
      return (0, import_libsignal.groupEncrypt)(store, group, jidToSignalProtocolAddress(meId), data, options);
    },
    async getSenderKeyDistributionMessage({ group, meId }) {
      return (0, import_libsignal.createSenderKeyDistribution)(store, group, jidToSignalProtocolAddress(meId), options);
    },
    async hasSenderKey({ group, meId }) {
      const senderName = (0, import_libsignal.senderKeyId)(group, jidToSignalProtocolAddress(meId));
      const { [senderName]: key } = await auth.keys.get("sender-key", [senderName]);
      return !!key;
    },
    async getSessionInfo(jid) {
      const addr = addressId(jid);
      const serialized = await loadSession(addr);
      if (!serialized) {
        return null;
      }
      try {
        const { currentSession } = import_protococktail.proto.RecordStructure.decode(serialized);
        const baseKey = currentSession?.aliceBaseKey;
        const registrationId = currentSession?.remoteRegistrationId;
        if (!baseKey?.length || typeof registrationId !== "number") {
          return null;
        }
        return { baseKey: new Uint8Array(baseKey), registrationId };
      } catch (error) {
        logger.debug({ jid, err: error }, "failed to decode session record for session info");
        return null;
      }
    },
    async injectE2ESession({ jid, session }) {
      logger.trace({ jid }, "injecting E2EE session");
      await (0, import_libsignal.processPreKeyBundle)(store, await wireAddress(jid), {
        registrationId: session.registrationId,
        identityKey: session.identityKey,
        preKey: session.preKey ? { keyId: session.preKey.keyId, publicKey: session.preKey.publicKey } : void 0,
        signedPreKey: {
          keyId: session.signedPreKey.keyId,
          publicKey: session.signedPreKey.publicKey,
          signature: session.signedPreKey.signature
        }
      }, options);
    },
    jidToSignalProtocolAddress(jid) {
      return addressId(jid);
    },
    // Optimized direct access to LID mapping store
    lidMapping,
    async validateSession(jid, sessionScope) {
      try {
        const serialized = await loadSession(addressId(jid), sessionScope === "status");
        if (!serialized) {
          return { exists: false, reason: "no session" };
        }
        const record = import_baileys_core.SessionRecord.deserialize(serialized);
        try {
          return record.haveOpenSession() ? { exists: true } : { exists: false, reason: "no open session" };
        } finally {
          record.free();
        }
      } catch (error) {
        return { exists: false, reason: "validation error" };
      }
    },
    async deleteSession(jids, sessionScope) {
      if (!jids.length)
        return;
      if (sessionScope !== void 0 && sessionScope !== "default" && sessionScope !== "status") {
        throw new Error("Unsupported session deletion scope");
      }
      const addresses = [];
      for (const jid of jids) {
        addresses.push(await wireAddress(jid));
      }
      if (sessionScope !== "status")
        await (0, import_libsignal.deleteSession)(store, addresses);
      if (sessionScope !== "default")
        await (0, import_libsignal.deleteSession)(statusStore, addresses);
    },
    close() {
      lidMapping.close();
    },
    async migrateSession(fromJid, toJid) {
      if (!fromJid || !(0, import_WABinary.isLidUser)(toJid) && !(0, import_WABinary.isHostedLidUser)(toJid))
        return { migrated: 0, skipped: 0, total: 0 };
      if (!(0, import_WABinary.isPnUser)(fromJid) && !(0, import_WABinary.isHostedPnUser)(fromJid))
        return { migrated: 0, skipped: 0, total: 1 };
      const pn = (0, import_WABinary.jidDecode)(fromJid);
      const lid = (0, import_WABinary.jidDecode)(toJid);
      const { [pn.user]: userDevices } = await parsedKeys.get("device-list", [pn.user]);
      const devices = new Set(userDevices ?? await devicesFromSessionIds(pn.user) ?? ["0"]);
      devices.add(String(pn.device ?? 0));
      const sessionIds = [];
      const routes = [];
      for (const device of devices) {
        const id = Number(device);
        if (!Number.isInteger(id) || id < 0 || id > 4294967295)
          continue;
        const plain = `${pn.user}.${device}`;
        const target = addressId((0, import_WABinary.jidEncode)(lid.user, id === 99 ? "hosted.lid" : "lid", id));
        const hosted = id === 99 ? `${pn.user}_${import_WABinary.WAJIDDomains.HOSTED}.${device}` : void 0;
        for (const row of [(rowId) => rowId, statusSessionId]) {
          const route = { plain: row(plain), hosted: hosted ? row(hosted) : void 0, target: row(target), device };
          routes.push(route);
          sessionIds.push(route.plain, route.target);
          if (route.hosted)
            sessionIds.push(route.hosted);
        }
      }
      const records = sessionIds.map((id) => ({ type: "session", id }));
      records.push({ type: "device-list", id: pn.user });
      return parsedKeys.transactWith({ records }, async () => {
        const sessions = await parsedKeys.get("session", sessionIds);
        const updates = {};
        const seenDevices = /* @__PURE__ */ new Set();
        const migratedDevices = /* @__PURE__ */ new Set();
        for (const { plain, hosted, target, device } of routes) {
          const plainSession = sessions[plain];
          const hostedSession = hosted ? sessions[hosted] : void 0;
          if (!plainSession && !hostedSession)
            continue;
          seenDevices.add(device);
          if (updates[target] || (0, import_session_format.hasOpenSession)(sessions[target]))
            continue;
          const source = hosted && (0, import_session_format.hasOpenSession)(hostedSession) ? hosted : plain;
          const session = sessions[source];
          if (!session || source === plain && !(0, import_session_format.hasOpenSession)(session))
            continue;
          updates[target] = (0, import_session_format.isLegacySessionRecord)(session) ? session : projectSessionForMigration(session, logger);
          updates[source] = null;
          migratedDevices.add(device);
        }
        const total = seenDevices.size;
        const migrated = migratedDevices.size;
        if (migrated)
          await parsedKeys.set({ session: updates });
        return { migrated, skipped: total - migrated, total };
      });
    }
  };
  return repository;
}
const jidToSignalProtocolAddress = (jid) => {
  const decoded = (0, import_WABinary.jidDecode)(jid);
  const { user, device, server, domainType } = decoded;
  if (!user) {
    throw new Error(`JID decoded but user is empty: "${jid}" -> user: "${user}", server: "${server}", device: ${device}`);
  }
  const signalUser = domainType !== import_WABinary.WAJIDDomains.WHATSAPP ? `${user}_${domainType}` : user;
  const finalDevice = device || 0;
  if (device === 99 && decoded.server !== "hosted" && decoded.server !== "hosted.lid") {
    throw new Error("Unexpected non-hosted device JID with device 99. This ID seems invalid. ID:" + jid);
  }
  return { name: signalUser, deviceId: finalDevice };
};
const addressId = (jid) => (0, import_libsignal.addressToString)(jidToSignalProtocolAddress(jid));
const normalizeStoredSenderKey = (stored) => {
  if (!Array.isArray(stored))
    return stored;
  const states = stored.map((state) => state && Array.isArray(state.senderMessageKeys) ? { ...state, senderMessageKeys: state.senderMessageKeys.filter((k) => k?.seed) } : state);
  return Buffer.from(JSON.stringify(states));
};
const STORE_TYPES = {
  session: "session",
  identity: "identity-key",
  "sender-key": "sender-key"
};
function signalStore({ creds }, keys) {
  return {
    getLocalIdentity: () => ({
      identityKeyPair: { public: creds.signedIdentityKey.public, private: creds.signedIdentityKey.private },
      registrationId: creds.registrationId
    }),
    loadSession: async (id) => {
      const { [id]: stored } = await keys.get("session", [id]);
      return stored;
    },
    loadIdentity: async (id) => {
      const { [id]: identity } = await keys.get("identity-key", [id]);
      return identity;
    },
    loadPreKey: async (id) => {
      const { [id]: stored } = await keys.get("pre-key", [String(id)]);
      return stored ? { public: stored.public, private: stored.private } : void 0;
    },
    loadSignedPreKey: (id) => {
      const { keyId, keyPair, signature } = creds.signedPreKey;
      return id === keyId ? { keyPair, signature } : void 0;
    },
    loadSenderKey: async (id) => {
      const { [id]: key } = await keys.get("sender-key", [id]);
      return key ? normalizeStoredSenderKey(key) : null;
    },
    transaction: (records, work) => keys.transactWith({ records: records.map(({ type, id }) => ({ type: STORE_TYPES[type], id })) }, work),
    commit: (writes) => {
      const update = {};
      if (writes.sessions)
        update.session = writes.sessions;
      if (writes.identities)
        update["identity-key"] = writes.identities;
      if (writes.preKeys)
        update["pre-key"] = writes.preKeys;
      if (writes.senderKeys)
        update["sender-key"] = writes.senderKeys;
      return keys.set(update);
    }
  };
}
const statusSessionId = (id) => `${id}_status`;
const sameBytes = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);
const withoutKeyType = (key) => key.length === 33 && key[0] === 5 ? key.subarray(1) : key;
function currentBaseKey(row) {
  try {
    if ((0, import_session_format.isLegacySessionRecord)(row)) {
      const open = Object.values(row._sessions ?? {}).find((entry) => entry?.indexInfo?.closed === -1);
      const baseKey = open?.indexInfo?.baseKey;
      return baseKey ? withoutKeyType(Buffer.from(baseKey, "base64")) : void 0;
    }
    if (row instanceof Uint8Array) {
      const baseKey = import_protococktail.proto.RecordStructure.decode(row).currentSession?.aliceBaseKey;
      return baseKey?.length ? withoutKeyType(baseKey) : void 0;
    }
  } catch {
  }
  return void 0;
}
function preKeyMessageBaseKey(ciphertext) {
  try {
    const baseKey = import_protococktail.proto.PreKeySignalMessage.decode(ciphertext.subarray(1)).baseKey;
    return baseKey?.length ? withoutKeyType(baseKey) : void 0;
  } catch {
    return void 0;
  }
}
function scopedSignalStore(base, scope) {
  const rowId = scope === "status" ? statusSessionId : (id) => id;
  const siblingId = scope === "status" ? (id) => id : statusSessionId;
  return {
    ...base,
    loadSession: (id) => base.loadSession(rowId(id)),
    transaction: (records, work) => base.transaction(records.flatMap((record) => record.type === "session" ? [
      { type: "session", id: record.id },
      { type: "session", id: statusSessionId(record.id) }
    ] : [record]), work),
    commit: async (writes) => {
      const sessions = {};
      for (const [id, session] of Object.entries(writes.sessions ?? {})) {
        sessions[rowId(id)] = session;
      }
      for (const [id, identity] of Object.entries(writes.identities ?? {})) {
        const previous = await base.loadIdentity(id);
        if (previous && !sameBytes(previous, identity) && !(siblingId(id) in sessions)) {
          sessions[siblingId(id)] = null;
        }
      }
      return base.commit(Object.keys(sessions).length ? { ...writes, sessions } : writes);
    }
  };
}
function sessionLoader({ creds, keys }, lidMapping) {
  return async (id, statusSession = false) => {
    try {
      const resolved = await resolveSignalAddressId(id, lidMapping);
      const wireJid = statusSession ? statusSessionId(resolved) : resolved;
      const { [wireJid]: sess } = await keys.get("session", [wireJid]);
      if (!sess) {
        return null;
      }
      if ((0, import_session_format.isLegacySessionRecord)(sess)) {
        if (!(0, import_session_format.hasOpenLegacySession)(sess)) {
          return null;
        }
        return (0, import_baileys_core.importLegacySessionRecordV1)((0, import_session_format.toTypedRecord)(sess), { identityKey: (0, import_crypto.generateSignalPubKey)(creds.signedIdentityKey.public), registrationId: creds.registrationId }, (0, import_session_format.legacySkippedKeyLimit)(sess));
      }
      return sess;
    } catch (e) {
      return null;
    }
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeLibSignalRepository
});
