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
var message_secret_store_exports = {};
__export(message_secret_store_exports, {
  MessageSecretStore: () => MessageSecretStore,
  getEphemeralExpiration: () => getEphemeralExpiration,
  getMessageSecretKeyId: () => getMessageSecretKeyId
});
module.exports = __toCommonJS(message_secret_store_exports);
var import_async_hooks = require("async_hooks");
var import_lru_cache = require("lru-cache");
var import_WABinary = require("../WABinary/index.js");
var import_generics = require("./generics.js");
var import_message_addon = require("./message-addon.js");
var import_messages = require("./messages.js");
const WRITE_CHUNK_SIZE = 500;
const RECENT_SECRETS_SIZE = 1024;
const RETRY_MIN_MS = 1e3;
const RETRY_MAX_MS = 6e4;
const STATUS_LIFETIME_S = 24 * 60 * 60;
const toPlainJid = (jid) => {
  const decoded = (0, import_WABinary.jidDecode)(jid);
  if (!decoded)
    return "";
  if ((0, import_WABinary.isHostedLidUser)(jid))
    return (0, import_WABinary.jidEncode)(decoded.user, "lid");
  if ((0, import_WABinary.isHostedPnUser)(jid))
    return (0, import_WABinary.jidEncode)(decoded.user, "s.whatsapp.net");
  return (0, import_WABinary.jidNormalizedUser)(jid);
};
const escapeIdPart = (part) => part.replace(/[%_:/\\<>"|?*\u0000-\u001f]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`);
const getEphemeralExpiration = (message) => {
  const content = (0, import_messages.normalizeMessageContent)(message);
  const type = content ? (0, import_messages.getContentType)(content) : void 0;
  const inner = type ? content[type] : void 0;
  return typeof inner === "object" ? inner?.contextInfo?.expiration || void 0 : void 0;
};
const getExpiry = (key, timestampS, ephemeralS) => {
  if (!timestampS)
    return void 0;
  if (key.remoteJid && (0, import_WABinary.isJidStatusBroadcast)(key.remoteJid))
    return timestampS + STATUS_LIFETIME_S;
  return ephemeralS ? timestampS + ephemeralS : void 0;
};
const getMessageSecretKeyId = (key, meId) => {
  if (!key.id || !key.remoteJid)
    return void 0;
  const chat = toPlainJid(key.remoteJid);
  const senderJid = key.fromMe ? meId : key.participant || key.remoteJid;
  const sender = senderJid ? toPlainJid(senderJid) : "";
  if (!chat || !sender)
    return void 0;
  return [chat, sender, key.id].map(escapeIdPart).join("_");
};
class MessageSecretStore {
  constructor(keys, getMeId, logger, lidMapping) {
    this.keys = keys;
    this.getMeId = getMeId;
    this.logger = logger;
    this.lidMapping = lidMapping;
    this.recent = new import_lru_cache.LRUCache({ max: RECENT_SECRETS_SIZE });
    this.pending = /* @__PURE__ */ new Map();
    this.inFlight = /* @__PURE__ */ new Map();
    this.failedDeletes = /* @__PURE__ */ new Set();
    this.deletes = 0;
    this.flushScheduled = false;
    this.retryDelayMs = RETRY_MIN_MS;
    this.closed = false;
    this.runDetached = import_async_hooks.AsyncLocalStorage.snapshot();
    this.writes = Promise.resolve();
    this.chatDeletes = /* @__PURE__ */ new Map();
  }
  /** Store the secret of one message, if it carries one. Never throws */
  remember(key, message, timestampS, ephemeralS = getEphemeralExpiration(message)) {
    try {
      if (!key.remoteJid || (0, import_WABinary.isJidNewsletter)(key.remoteJid))
        return;
      const secret = (0, import_message_addon.getMessageSecret)(message);
      if (secret?.length !== 32)
        return;
      const id = getMessageSecretKeyId(key, this.getMeId());
      if (!id)
        return;
      const existing = this.recent.get(id) ?? this.pending.get(id) ?? this.inFlight.get(id);
      const sameSecret = !!existing && Buffer.from(existing.secret).equals(secret);
      const record = { secret: Buffer.from(secret) };
      const ts = timestampS || (sameSecret ? existing.timestampS : void 0);
      if (ts)
        record.timestampS = ts;
      const expiresAtS = getExpiry(key, ts, ephemeralS) || (sameSecret ? existing.expiresAtS : void 0);
      if (expiresAtS)
        record.expiresAtS = expiresAtS;
      if (sameSecret && existing.timestampS === record.timestampS && existing.expiresAtS === record.expiresAtS)
        return;
      this.failedDeletes.delete(id);
      this.recent.set(id, record);
      this.pending.set(id, record);
      this.scheduleFlush();
    } catch (err) {
      this.logger?.warn({ err, key }, "failed to queue message secret");
    }
  }
  /** Store the secrets of received or synced messages. Never throws */
  rememberMessages(messages) {
    for (const msg of messages) {
      const ts = msg.messageTimestamp ? (0, import_generics.toNumber)(msg.messageTimestamp) : void 0;
      this.remember(msg.key, msg.message, ts || void 0, msg.ephemeralDuration || getEphemeralExpiration(msg.message));
    }
  }
  /** The stored parent for a message key, from memory or the key store. Never throws */
  async get(key) {
    try {
      const id = getMessageSecretKeyId(key, this.getMeId());
      if (!id)
        return void 0;
      if (this.failedDeletes.has(id))
        return void 0;
      let record = this.recent.get(id) ?? this.pending.get(id) ?? this.inFlight.get(id);
      if (!record) {
        const deletes = this.deletes;
        const { [id]: stored } = await this.keys.get("message-secret", [id]);
        record = this.recent.get(id) ?? this.pending.get(id);
        if (!record && deletes === this.deletes && stored) {
          record = stored;
          this.recent.set(id, stored);
        }
        if (!record)
          return void 0;
      }
      if (record.expiresAtS && record.expiresAtS <= (0, import_generics.unixTimestampSeconds)()) {
        this.drop([id]);
        return void 0;
      }
      const secret = (0, import_message_addon.toMessageSecretBytes)(record.secret);
      return secret?.length === 32 ? { messageSecret: secret, timestampS: record.timestampS } : void 0;
    } catch (err) {
      this.logger?.warn({ err, key }, "failed to read stored message secret");
      return void 0;
    }
  }
  /**
   * Write queued secrets to the key store now, and retry deletes that failed.
   * Secrets whose write failed stay queued, and a retry is scheduled with a
   * growing delay while anything is left. Never throws
   */
  flush() {
    return this.serial(async () => {
      if (this.failedDeletes.size) {
        try {
          await this.deleteNow([...this.failedDeletes]);
        } catch (err) {
          this.logger?.warn({ err }, "failed to retry message secret deletes");
        }
      }
      const failed = /* @__PURE__ */ new Map();
      const attempted = /* @__PURE__ */ new Map();
      try {
        while (this.pending.size) {
          const entries = [...this.pending];
          this.pending = /* @__PURE__ */ new Map();
          for (const [id, record] of entries) {
            this.inFlight.set(id, record);
            attempted.set(id, record);
          }
          for (let i = 0; i < entries.length; i += WRITE_CHUNK_SIZE) {
            const slice = entries.slice(i, i + WRITE_CHUNK_SIZE);
            if (!await this.write(slice))
              slice.forEach(([id, record]) => failed.set(id, record));
          }
        }
        for (const [id, record] of failed) {
          if (attempted.get(id) === record && !this.pending.has(id))
            this.pending.set(id, record);
        }
      } finally {
        this.inFlight.clear();
      }
      if (this.pending.size || this.failedDeletes.size) {
        this.scheduleRetry();
      } else {
        clearTimeout(this.retryTimer);
        this.retryTimer = void 0;
        this.retryDelayMs = RETRY_MIN_MS;
      }
    });
  }
  /** One key store write. Returns false when it failed */
  async write(records) {
    try {
      await this.keys.set({ "message-secret": Object.fromEntries(records) });
      return true;
    } catch (err) {
      this.logger?.warn({ err, count: records.length }, "failed to store message secrets");
      return false;
    }
  }
  /** Stop retrying failed writes, e.g. when the socket ends. Queued writes still go out with a flush */
  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.retryTimer = void 0;
  }
  /**
   * Delete the secrets of these messages, as WhatsApp Web does when a message
   * is revoked or deleted for me. Also deletes records stored under the
   * LID/PN alternate of the chat or sender. A group message key without a
   * participant deletes every sender's record with that id in the chat.
   * Never throws
   */
  forget(keys) {
    return this.runDetached(() => this.serial(async () => {
      try {
        const ids = /* @__PURE__ */ new Set();
        for (const key of keys) {
          for (const id of await this.idsOf(key))
            ids.add(id);
        }
        await this.deleteNow([...ids]);
      } catch (err) {
        this.logger?.warn({ err }, "failed to delete message secrets");
      }
    }));
  }
  /**
   * Delete the secrets of a chat, as WhatsApp Web does when a chat is cleared
   * or deleted. With `untilS`, only messages sent at or before that time are
   * affected, like the action's message range; records without a send time
   * are deleted too. Needs `listIds` on the key store to reach records that
   * are no longer in memory. Never throws
   */
  forgetChat(jid, untilS) {
    return this.runDetached(async () => {
      try {
        for (const chat of await this.forms(jid)) {
          const prefix = `${escapeIdPart(chat)}_`;
          const queued = this.chatDeletes.get(prefix);
          const whole = !untilS || this.chatDeletes.has(prefix) && queued === void 0;
          this.chatDeletes.set(prefix, whole ? void 0 : Math.max(queued ?? 0, untilS));
        }
      } catch (err) {
        this.logger?.warn({ err, jid }, "failed to queue message secret delete of chat");
      }
      this.chatDeleteRun ?? (this.chatDeleteRun = this.serial(() => this.deleteQueuedChats()));
      return this.chatDeleteRun;
    });
  }
  /**
   * Apply an app state mutation that deletes messages on WhatsApp: delete for
   * me, clear chat and delete chat. Other mutations are ignored. Never throws
   */
  applySyncAction({ syncAction, index }) {
    const action = syncAction?.value;
    const [type, jid, msgId, fromMe, participant] = index;
    if (!jid)
      return Promise.resolve();
    if (action?.deleteMessageForMeAction || type === "deleteMessageForMe") {
      if (!msgId)
        return Promise.resolve();
      return this.forget([
        {
          remoteJid: jid,
          id: msgId,
          fromMe: fromMe === "1",
          participant: participant && participant !== "0" ? participant : void 0
        }
      ]);
    }
    const range = action?.clearChatAction?.messageRange ?? action?.deleteChatAction?.messageRange;
    if (action?.clearChatAction || type === "clearChat" || action?.deleteChatAction || type === "deleteChat") {
      const bound = range?.lastMessageTimestamp || range?.lastSystemMessageTimestamp;
      const until = bound ? (0, import_generics.toNumber)(bound) : void 0;
      return this.forgetChat(jid, until || void 0);
    }
    return Promise.resolve();
  }
  async deleteQueuedChats() {
    const queued = this.chatDeletes;
    this.chatDeletes = /* @__PURE__ */ new Map();
    this.chatDeleteRun = void 0;
    try {
      const chatOf = (id) => id.slice(0, id.indexOf("_") + 1);
      const ids = await this.findIds((id) => queued.has(chatOf(id)));
      const bounded = ids.filter((id) => queued.get(chatOf(id)) !== void 0);
      const records = bounded.length ? await this.read(bounded) : {};
      await this.deleteNow(ids.filter((id) => {
        const untilS = queued.get(chatOf(id));
        const ts = records[id]?.timestampS;
        return untilS === void 0 || !ts || ts <= untilS;
      }));
    } catch (err) {
      this.logger?.warn({ err, chats: queued.size }, "failed to delete message secrets of chats");
    }
  }
  /** Record ids a message key may be stored under */
  async idsOf(key) {
    if (!key.id || !key.remoteJid)
      return [];
    const chats = await this.forms(key.remoteJid);
    const isGroup = (0, import_WABinary.isJidGroup)(key.remoteJid);
    if (isGroup && !key.fromMe && !key.participant) {
      const suffix = `_${escapeIdPart(key.id)}`;
      const prefixes = chats.map((chat) => `${escapeIdPart(chat)}_`);
      return this.findIds((id) => id.endsWith(suffix) && prefixes.some((p) => id.startsWith(p)));
    }
    const meId = this.getMeId();
    const senders = key.fromMe ? [meId] : await this.forms(key.participant || key.remoteJid);
    const ids = [];
    for (const chat of chats) {
      for (const sender of senders) {
        if (!isGroup && !key.fromMe && chat !== sender)
          continue;
        const id = getMessageSecretKeyId({ remoteJid: chat, participant: sender, fromMe: key.fromMe, id: key.id }, meId);
        if (id)
          ids.push(id);
      }
    }
    return ids;
  }
  /** Every form of a user or chat JID: itself and its LID/PN alternate, without device */
  async forms(jid) {
    const plain = toPlainJid(jid);
    if (!plain)
      return [];
    let alt;
    try {
      if ((0, import_WABinary.isLidUser)(plain))
        alt = await this.lidMapping?.getPNForLID(plain);
      else if ((0, import_WABinary.isPnUser)(plain))
        alt = await this.lidMapping?.getLIDForPN(plain);
    } catch (err) {
      this.logger?.debug({ err, jid }, "LID/PN lookup for message secret delete failed");
    }
    const altPlain = alt ? toPlainJid(alt) : "";
    return altPlain && altPlain !== plain ? [plain, altPlain] : [plain];
  }
  /** Ids in memory, queued or in the key store that match */
  async findIds(match) {
    const ids = /* @__PURE__ */ new Set();
    for (const id of this.recent.keys())
      if (match(id))
        ids.add(id);
    for (const id of this.pending.keys())
      if (match(id))
        ids.add(id);
    if (this.keys.listIds) {
      for await (const id of this.keys.listIds("message-secret"))
        if (match(id))
          ids.add(id);
    } else {
      this.logger?.debug("key store has no listIds, only message secrets in memory are deleted");
    }
    return [...ids];
  }
  async read(ids) {
    const out = {};
    for (let i = 0; i < ids.length; i += WRITE_CHUNK_SIZE) {
      const chunk = ids.slice(i, i + WRITE_CHUNK_SIZE);
      const stored = await this.keys.get("message-secret", chunk);
      for (const id of chunk)
        out[id] = this.pending.get(id) ?? stored[id] ?? this.recent.get(id);
    }
    return out;
  }
  /** Delete records now. Ids whose delete failed or was not attempted are kept for a retry */
  async deleteNow(ids) {
    if (!ids.length)
      return;
    this.deletes++;
    for (const id of ids) {
      this.recent.delete(id);
      this.pending.delete(id);
      this.inFlight.delete(id);
      this.failedDeletes.delete(id);
    }
    for (let i = 0; i < ids.length; i += WRITE_CHUNK_SIZE) {
      const chunk = Object.fromEntries(ids.slice(i, i + WRITE_CHUNK_SIZE).map((id) => [id, null]));
      try {
        await this.keys.set({ "message-secret": chunk });
      } catch (err) {
        for (const id of ids.slice(i)) {
          if (!this.recent.has(id) && !this.pending.has(id))
            this.failedDeletes.add(id);
        }
        this.scheduleRetry();
        throw err;
      }
    }
    this.logger?.debug({ count: ids.length }, "deleted message secrets");
  }
  /** Delete records in the background. Never throws */
  drop(ids) {
    this.deletes++;
    for (const id of ids) {
      this.recent.delete(id);
      this.pending.delete(id);
      this.inFlight.delete(id);
    }
    void this.runDetached(() => this.serial(() => (
      // an id stored again since the drop holds a newer record, which is kept
      this.deleteNow(ids.filter((id) => !this.recent.has(id) && !this.pending.has(id))).catch((err) => this.logger?.warn({ err }, "failed to delete expired message secrets"))
    )));
  }
  serial(task) {
    const run = this.writes.then(task, task);
    this.writes = run.then(() => void 0, () => void 0);
    return run;
  }
  scheduleRetry() {
    if (this.closed || this.retryTimer)
      return;
    const delay = this.retryDelayMs;
    this.retryDelayMs = Math.min(delay * 2, RETRY_MAX_MS);
    this.retryTimer = setTimeout(() => this.runDetached(() => {
      this.retryTimer = void 0;
      void this.flush();
    }), delay);
    this.retryTimer.unref?.();
  }
  scheduleFlush() {
    if (this.flushScheduled)
      return;
    this.flushScheduled = true;
    setImmediate(() => this.runDetached(() => {
      this.flushScheduled = false;
      void this.flush();
    }));
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MessageSecretStore,
  getEphemeralExpiration,
  getMessageSecretKeyId
});
