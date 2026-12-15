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
var group_history_exports = {};
__export(group_history_exports, {
  GROUP_HISTORY_BUNDLE_TIME_LIMIT_SECONDS: () => GROUP_HISTORY_BUNDLE_TIME_LIMIT_SECONDS,
  GROUP_HISTORY_MAX_DOWNLOAD_BYTES: () => GROUP_HISTORY_MAX_DOWNLOAD_BYTES,
  GROUP_HISTORY_MAX_INFLATED_BYTES: () => GROUP_HISTORY_MAX_INFLATED_BYTES,
  GROUP_HISTORY_MAX_RECORDS: () => GROUP_HISTORY_MAX_RECORDS,
  GROUP_HISTORY_MESSAGE_COUNT_LIMIT: () => GROUP_HISTORY_MESSAGE_COUNT_LIMIT,
  GROUP_HISTORY_MIMETYPE: () => GROUP_HISTORY_MIMETYPE,
  GROUP_HISTORY_PIN_LIMIT: () => GROUP_HISTORY_PIN_LIMIT,
  GROUP_HISTORY_RECEIVER_TIME_LIMIT_SECONDS: () => GROUP_HISTORY_RECEIVER_TIME_LIMIT_SECONDS,
  GROUP_HISTORY_TIME_LIMIT_SECONDS: () => GROUP_HISTORY_TIME_LIMIT_SECONDS,
  buildGroupHistoryReportingNode: () => buildGroupHistoryReportingNode,
  buildPollAddOptionLists: () => buildPollAddOptionLists,
  compressGroupHistory: () => compressGroupHistory,
  decodeGroupHistory: () => decodeGroupHistory,
  decodePollAddOptionMessage: () => decodePollAddOptionMessage,
  decompressGroupHistory: () => decompressGroupHistory,
  downloadGroupHistoryBundle: () => downloadGroupHistoryBundle,
  encodeGroupHistory: () => encodeGroupHistory,
  encodePollAddOptionMessage: () => encodePollAddOptionMessage,
  generateGroupHistoryReportingTokens: () => generateGroupHistoryReportingTokens,
  isExpiredDisappearingMessage: () => isExpiredDisappearingMessage,
  isGroupHistoryReceiver: () => isGroupHistoryReceiver,
  isGroupHistoryShareableMessage: () => isGroupHistoryShareableMessage,
  processGroupHistoryBundle: () => processGroupHistoryBundle,
  selectGroupHistoryMessages: () => selectGroupHistoryMessages,
  selectOutOfWindowPinnedMessages: () => selectOutOfWindowPinnedMessages,
  toGroupHistoryWebMessageInfo: () => toGroupHistoryWebMessageInfo,
  validateMessageHistoryBundle: () => validateMessageHistoryBundle,
  validateMessageHistoryMetadata: () => validateMessageHistoryMetadata
});
module.exports = __toCommonJS(group_history_exports);
var import_boom = require("@hapi/boom");
var import_crypto = require("crypto");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_zlib = require("zlib");
var import_WABinary = require("../WABinary/index.js");
var import_generics = require("./generics.js");
var import_group_status = require("./group-status.js");
var import_message_secret_store = require("./message-secret-store.js");
var import_messages = require("./messages.js");
var import_messages_media = require("./messages-media.js");
var import_proto_wire = require("./proto-wire.js");
var import_reporting_utils = require("./reporting-utils.js");
const GROUP_HISTORY_MIMETYPE = "application/protobuf";
const GROUP_HISTORY_MESSAGE_COUNT_LIMIT = 100;
const GROUP_HISTORY_TIME_LIMIT_SECONDS = 30 * 24 * 60 * 60;
const GROUP_HISTORY_RECEIVER_TIME_LIMIT_SECONDS = 45 * 24 * 60 * 60;
const GROUP_HISTORY_BUNDLE_TIME_LIMIT_SECONDS = 14 * 24 * 60 * 60;
const GROUP_HISTORY_MAX_DOWNLOAD_BYTES = 16 * 1024 * 1024;
const GROUP_HISTORY_MAX_RECORDS = 5e3;
const GROUP_HISTORY_MAX_INFLATED_BYTES = 64 * 1024 * 1024;
const POLL_ADD_OPTION_ASSOCIATION = 20;
const POLL_ADD_OPTION_MESSAGE_FIELD = 121;
const encodePollAddOptionMessage = ({ pollCreationMessageKey, addOption, metadata }) => {
  const parts = [];
  if (pollCreationMessageKey) {
    parts.push((0, import_proto_wire.bytesField)(1, import_protococktail.proto.MessageKey.encode(pollCreationMessageKey).finish()));
  }
  if (addOption) {
    const option = [];
    if (addOption.optionName !== void 0)
      option.push((0, import_proto_wire.stringField)(1, addOption.optionName));
    if (addOption.optionHash !== void 0)
      option.push((0, import_proto_wire.stringField)(2, addOption.optionHash));
    if (addOption.optionDatetime !== void 0)
      option.push((0, import_proto_wire.varintField)(3, addOption.optionDatetime));
    parts.push((0, import_proto_wire.bytesField)(2, Buffer.concat(option)));
  }
  if (metadata) {
    const meta = [];
    if (metadata.pollNameHash)
      meta.push((0, import_proto_wire.bytesField)(1, metadata.pollNameHash));
    if (metadata.lastEditStanzaId !== void 0)
      meta.push((0, import_proto_wire.stringField)(2, metadata.lastEditStanzaId));
    parts.push((0, import_proto_wire.bytesField)(3, Buffer.concat(meta)));
  }
  return Buffer.concat(parts);
};
const decodePollAddOptionMessage = (bytes) => {
  const result = {};
  for (const { field, value } of (0, import_proto_wire.readFields)(bytes)) {
    if (!(value instanceof Uint8Array))
      continue;
    if (field === 1) {
      result.pollCreationMessageKey = import_protococktail.proto.MessageKey.decode(value);
    } else if (field === 2) {
      result.addOption = {};
      for (const inner of (0, import_proto_wire.readFields)(value)) {
        if (inner.field === 1 && inner.value instanceof Uint8Array) {
          result.addOption.optionName = Buffer.from(inner.value).toString("utf8");
        } else if (inner.field === 2 && inner.value instanceof Uint8Array) {
          result.addOption.optionHash = Buffer.from(inner.value).toString("utf8");
        } else if (inner.field === 3 && typeof inner.value === "number") {
          result.addOption.optionDatetime = inner.value;
        }
      }
    } else if (field === 3) {
      result.metadata = {};
      for (const inner of (0, import_proto_wire.readFields)(value)) {
        if (inner.field === 1 && inner.value instanceof Uint8Array) {
          result.metadata.pollNameHash = Buffer.from(inner.value);
        } else if (inner.field === 2 && inner.value instanceof Uint8Array) {
          result.metadata.lastEditStanzaId = Buffer.from(inner.value).toString("utf8");
        }
      }
    }
  }
  return result;
};
const readPollAddOption = (webMessageInfo) => {
  for (const { field, value } of (0, import_proto_wire.readFields)(webMessageInfo)) {
    if (field !== 2 || !(value instanceof Uint8Array))
      continue;
    for (const inner of (0, import_proto_wire.readFields)(value)) {
      if (inner.field === POLL_ADD_OPTION_MESSAGE_FIELD && inner.value instanceof Uint8Array) {
        return decodePollAddOptionMessage(inner.value);
      }
    }
  }
  return void 0;
};
const decodeGroupHistoryMessage = (bytes) => {
  const msg = import_protococktail.proto.WebMessageInfo.decode(bytes);
  const pollAddOption = readPollAddOption(bytes);
  if (pollAddOption) {
    msg.pollAddOption = pollAddOption;
  }
  return msg;
};
const encodeWebMessageInfo = (msg) => {
  if (!msg.pollAddOption) {
    return import_protococktail.proto.WebMessageInfo.encode(msg).finish();
  }
  const { message, pollAddOption, ...rest } = msg;
  const messageBytes = Buffer.concat([
    message ? import_protococktail.proto.Message.encode(message).finish() : Buffer.alloc(0),
    (0, import_proto_wire.bytesField)(POLL_ADD_OPTION_MESSAGE_FIELD, encodePollAddOptionMessage(pollAddOption))
  ]);
  return Buffer.concat([import_protococktail.proto.WebMessageInfo.encode(rest).finish(), (0, import_proto_wire.bytesField)(2, messageBytes)]);
};
const encodeGroupHistory = (history) => {
  const parts = [];
  for (const msg of history.messages) {
    parts.push((0, import_proto_wire.bytesField)(1, encodeWebMessageInfo(msg)));
  }
  for (const list of history.uncountedAssociatedMessageLists || []) {
    const inner = list.messages.map((msg) => (0, import_proto_wire.bytesField)(1, encodeWebMessageInfo(msg)));
    if (list.parentMessage) {
      inner.push((0, import_proto_wire.bytesField)(2, import_protococktail.proto.MessageKey.encode(list.parentMessage).finish()));
    }
    if (typeof list.associationType === "number") {
      inner.push((0, import_proto_wire.varintField)(3, list.associationType));
    }
    parts.push((0, import_proto_wire.bytesField)(2, Buffer.concat(inner)));
  }
  for (const msg of history.commentMessages || []) {
    parts.push((0, import_proto_wire.bytesField)(3, encodeWebMessageInfo(msg)));
  }
  for (const msg of history.outOfWindowPinnedMessages || []) {
    parts.push((0, import_proto_wire.bytesField)(4, encodeWebMessageInfo(msg)));
  }
  if (history.themeMessage) {
    parts.push((0, import_proto_wire.bytesField)(5, encodeWebMessageInfo(history.themeMessage)));
  }
  return Buffer.concat(parts);
};
const decodeGroupHistory = (bytes) => {
  const history = { messages: [] };
  let records = 0;
  const countRecord = () => {
    if (++records > GROUP_HISTORY_MAX_RECORDS) {
      throw new import_boom.Boom("group history bundle has too many records", { statusCode: 413 });
    }
  };
  for (const { field, value } of (0, import_proto_wire.readFields)(bytes)) {
    if (!(value instanceof Uint8Array)) {
      continue;
    }
    if (field >= 1 && field <= 5) {
      countRecord();
    }
    switch (field) {
      case 1:
        history.messages.push(decodeGroupHistoryMessage(value));
        break;
      case 2: {
        const list = { messages: [] };
        for (const inner of (0, import_proto_wire.readFields)(value)) {
          if (inner.field === 1 && inner.value instanceof Uint8Array) {
            countRecord();
            list.messages.push(decodeGroupHistoryMessage(inner.value));
          } else if (inner.field === 2 && inner.value instanceof Uint8Array) {
            list.parentMessage = import_protococktail.proto.MessageKey.decode(inner.value);
          } else if (inner.field === 3 && typeof inner.value === "number") {
            list.associationType = inner.value;
          }
        }
        ;
        (history.uncountedAssociatedMessageLists ?? (history.uncountedAssociatedMessageLists = [])).push(list);
        break;
      }
      case 3:
        ;
        (history.commentMessages ?? (history.commentMessages = [])).push(decodeGroupHistoryMessage(value));
        break;
      case 4:
        ;
        (history.outOfWindowPinnedMessages ?? (history.outOfWindowPinnedMessages = [])).push(decodeGroupHistoryMessage(value));
        break;
      case 5:
        history.themeMessage = decodeGroupHistoryMessage(value);
        break;
    }
  }
  return history;
};
const compressGroupHistory = (bytes) => (0, import_zlib.deflateSync)(bytes);
const decompressGroupHistory = (bytes, maxOutputLength = GROUP_HISTORY_MAX_INFLATED_BYTES) => {
  try {
    return (0, import_zlib.inflateSync)(bytes, { maxOutputLength });
  } catch (err) {
    if (err.code === "ERR_BUFFER_TOO_LARGE") {
      throw new import_boom.Boom("group history bundle inflates beyond the size limit", { statusCode: 413 });
    }
    throw err;
  }
};
const isExpiredDisappearingMessage = (msg, now) => {
  if (msg.keepInChat?.keepType === import_protococktail.proto.KeepType.KEEP_FOR_ALL) {
    return false;
  }
  const duration = msg.ephemeralDuration || (0, import_message_secret_store.getEphemeralExpiration)(msg.message);
  const start = (0, import_generics.toNumber)(msg.ephemeralStartTimestamp) || (0, import_generics.toNumber)(msg.messageTimestamp);
  return !!duration && !!start && start + duration <= now;
};
const isViewOnceContent = (message) => {
  if (!message)
    return false;
  if (message.viewOnceMessage || message.viewOnceMessageV2 || message.viewOnceMessageV2Extension)
    return true;
  const inner = message.ephemeralMessage?.message || message.documentWithCaptionMessage?.message || message.editedMessage?.message || message.deviceSentMessage?.message;
  if (inner && isViewOnceContent(inner))
    return true;
  const content = (0, import_messages.normalizeMessageContent)(message);
  return !!(content?.imageMessage?.viewOnce || content?.videoMessage?.viewOnce || content?.audioMessage?.viewOnce);
};
const isGroupHistoryShareableMessage = (msg) => {
  if (msg.messageStubType === import_protococktail.proto.WebMessageInfo.StubType.REVOKE) {
    return true;
  }
  if (msg.statusKind || (0, import_group_status.isGroupStatusMessage)(msg)) {
    return false;
  }
  if (isViewOnceContent(msg.message)) {
    return false;
  }
  const content = (0, import_messages.normalizeMessageContent)(msg.message);
  if (!content) {
    return false;
  }
  return !!(content.conversation || content.extendedTextMessage || content.imageMessage || content.audioMessage || content.ptvMessage || content.videoMessage || content.contactMessage || content.contactsArrayMessage || content.locationMessage || content.documentMessage || content.stickerMessage || content.groupInviteMessage || content.pollCreationMessage || content.pollCreationMessageV2 || content.pollCreationMessageV3 || content.pollCreationMessageV5 || content.pollCreationMessageV6 || content.pollUpdateMessage || content.eventMessage || content.encEventResponseMessage || content.albumMessage);
};
const selectGroupHistoryMessages = (groupJid, messages, { now = Math.floor(Date.now() / 1e3), limit = GROUP_HISTORY_MESSAGE_COUNT_LIMIT, timeLimitSeconds = GROUP_HISTORY_TIME_LIMIT_SECONDS } = {}) => {
  const group = (0, import_WABinary.jidNormalizedUser)(groupJid);
  const oldest = now - timeLimitSeconds;
  const seen = /* @__PURE__ */ new Set();
  return messages.filter((msg) => {
    const id = msg.key?.id;
    if (!id || !msg.key.remoteJid || (0, import_WABinary.jidNormalizedUser)(msg.key.remoteJid) !== group) {
      return false;
    }
    const t = (0, import_generics.toNumber)(msg.messageTimestamp);
    if (!t || t < oldest || t > now) {
      return false;
    }
    if (msg.status === import_protococktail.proto.WebMessageInfo.Status.ERROR) {
      return false;
    }
    if (isExpiredDisappearingMessage(msg, now)) {
      return false;
    }
    if (!isGroupHistoryShareableMessage(msg)) {
      return false;
    }
    const dedupeKey = `${id}:${msg.key.participant || ""}:${msg.key.fromMe ? 1 : 0}`;
    if (seen.has(dedupeKey)) {
      return false;
    }
    seen.add(dedupeKey);
    return true;
  }).sort((a, b) => (0, import_generics.toNumber)(b.messageTimestamp) - (0, import_generics.toNumber)(a.messageTimestamp)).slice(0, Math.max(0, Math.min(limit, GROUP_HISTORY_MESSAGE_COUNT_LIMIT)));
};
const GROUP_HISTORY_PIN_LIMIT = 1;
const selectOutOfWindowPinnedMessages = (groupJid, pinned, inWindow, { now = Math.floor(Date.now() / 1e3), timeLimitSeconds = GROUP_HISTORY_TIME_LIMIT_SECONDS, limit = GROUP_HISTORY_PIN_LIMIT } = {}) => {
  const group = (0, import_WABinary.jidNormalizedUser)(groupJid);
  const identity = (key) => `${key.id}:${key.fromMe ? "me" : (0, import_WABinary.jidNormalizedUser)(key.participant || "")}`;
  const inWindowKeys = new Set(inWindow.map((msg) => identity(msg.key)));
  const oldest = now - timeLimitSeconds;
  return pinned.slice(0, limit).filter((msg) => {
    if (!msg.key?.id || inWindowKeys.has(identity(msg.key)) || !msg.key.remoteJid)
      return false;
    if ((0, import_WABinary.jidNormalizedUser)(msg.key.remoteJid) !== group)
      return false;
    const t = (0, import_generics.toNumber)(msg.messageTimestamp);
    if (!t || t >= oldest)
      return false;
    if (isExpiredDisappearingMessage(msg, now))
      return false;
    const content = (0, import_messages.normalizeMessageContent)(msg.message);
    const isMedia = !!(content?.imageMessage || content?.videoMessage || content?.audioMessage || content?.ptvMessage || content?.documentMessage || content?.stickerMessage);
    return !isMedia && isGroupHistoryShareableMessage(msg);
  });
};
const buildPollAddOptionLists = (shared, pollAddOptions, now = Math.floor(Date.now() / 1e3)) => {
  const sharedById = /* @__PURE__ */ new Map();
  for (const { key, message, participant } of shared) {
    const content = (0, import_messages.normalizeMessageContent)(message);
    const isPoll = !!(content?.pollCreationMessage || content?.pollCreationMessageV2 || content?.pollCreationMessageV3 || content?.pollCreationMessageV5 || content?.pollCreationMessageV6);
    if (!key.id || !isPoll)
      continue;
    const author = key.fromMe ? void 0 : key.participant || participant || void 0;
    const wireKey = {
      remoteJid: key.remoteJid,
      fromMe: !!key.fromMe,
      id: key.id,
      ...author ? { participant: author } : {}
    };
    const sameId = sharedById.get(key.id);
    if (sameId)
      sameId.push(wireKey);
    else
      sharedById.set(key.id, [wireKey]);
  }
  const findParent = (child, parent) => {
    const candidates = (sharedById.get(parent.id) || []).filter((key) => !!key.remoteJid && !!child.key.remoteJid && (0, import_WABinary.areJidsSameUser)(key.remoteJid, child.key.remoteJid));
    const sameAuthor = (key) => key.fromMe || parent.fromMe ? !!key.fromMe === !!parent.fromMe : !!parent.participant && (0, import_WABinary.areJidsSameUser)(key.participant || void 0, parent.participant);
    if (parent.fromMe || parent.participant)
      return candidates.find(sameAuthor);
    return candidates.length === 1 ? candidates[0] : void 0;
  };
  const lists = /* @__PURE__ */ new Map();
  for (const msg of pollAddOptions) {
    const parent = msg.message?.messageContextInfo?.messageAssociation?.parentMessageKey;
    if (!msg.pollAddOption || !parent?.id || isExpiredDisappearingMessage(msg, now)) {
      continue;
    }
    const poll = findParent(msg, parent);
    if (!poll) {
      continue;
    }
    const listKey = `${poll.id}:${poll.fromMe ? "me" : poll.participant || ""}`;
    let list = lists.get(listKey);
    if (!list) {
      list = {
        messages: [],
        parentMessage: poll,
        associationType: POLL_ADD_OPTION_ASSOCIATION
      };
      lists.set(listKey, list);
    }
    list.messages.push({ ...toGroupHistoryWebMessageInfo(msg), pollAddOption: msg.pollAddOption });
  }
  return [...lists.values()];
};
const toGroupHistoryWebMessageInfo = (msg) => {
  const participant = msg.key.fromMe ? void 0 : msg.key.participant || msg.participant || void 0;
  const info = {
    key: {
      remoteJid: msg.key.remoteJid,
      fromMe: !!msg.key.fromMe,
      id: msg.key.id,
      ...participant ? { participant } : {}
    },
    message: msg.message,
    messageTimestamp: msg.messageTimestamp,
    status: import_protococktail.proto.WebMessageInfo.Status.PENDING,
    ...participant ? { participant } : {}
  };
  const optional = [
    "ephemeralStartTimestamp",
    "ephemeralDuration",
    "revokeMessageTimestamp",
    "reactions",
    "pollUpdates",
    "pinInChat",
    "eventResponses",
    "keepInChat",
    "messageSecret",
    "commentMetadata"
  ];
  for (const field of optional) {
    const value = msg[field];
    if (value !== void 0 && value !== null && !(Array.isArray(value) && !value.length)) {
      ;
      info[field] = value;
    }
  }
  if (msg.messageStubType === import_protococktail.proto.WebMessageInfo.StubType.REVOKE) {
    info.messageStubType = msg.messageStubType;
  }
  return info;
};
const validateMessageHistoryBundle = (bundle) => {
  const fail = (reason) => {
    throw new import_boom.Boom(`invalid message history bundle: ${reason}`, { statusCode: 400 });
  };
  if (bundle.mimetype !== GROUP_HISTORY_MIMETYPE)
    fail("mimetype");
  if (bundle.fileSha256?.length !== 32)
    fail("fileSha256");
  if (bundle.mediaKey?.length !== 32)
    fail("mediaKey");
  if (bundle.fileEncSha256?.length !== 32)
    fail("fileEncSha256");
  validateMessageHistoryMetadata(bundle.messageHistoryMetadata);
};
const validateMessageHistoryMetadata = (metadata) => {
  if (!metadata) {
    throw new import_boom.Boom("invalid message history: missing metadata", { statusCode: 400 });
  }
  if (!metadata.historyReceivers?.length) {
    throw new import_boom.Boom("invalid message history: no historyReceivers", { statusCode: 400 });
  }
  if (metadata.oldestMessageTimestampInWindow === null || metadata.oldestMessageTimestampInWindow === void 0) {
    throw new import_boom.Boom("invalid message history: missing oldest message timestamp", { statusCode: 400 });
  }
  if (!((0, import_generics.toNumber)(metadata.messageCount) > 0)) {
    throw new import_boom.Boom("invalid message history: messageCount must be positive", { statusCode: 400 });
  }
};
const isGroupHistoryReceiver = (metadata, meIds) => !!metadata?.historyReceivers?.some((jid) => meIds.some((me) => !!me && (0, import_WABinary.areJidsSameUser)(jid, me)));
const downloadGroupHistoryBundle = async (bundle, opts = {}) => {
  validateMessageHistoryBundle(bundle);
  const stream = await (0, import_messages_media.downloadContentFromMessage)(bundle, "group-history", opts);
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > GROUP_HISTORY_MAX_DOWNLOAD_BYTES) {
      stream.destroy();
      throw new import_boom.Boom("group history bundle exceeds the download size limit", { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  const compressed = Buffer.concat(chunks);
  const digest = (0, import_crypto.createHash)("sha256").update(compressed).digest();
  if (!digest.equals(Buffer.from(bundle.fileSha256))) {
    throw new import_boom.Boom("group history bundle fileSha256 mismatch", { statusCode: 400 });
  }
  return decodeGroupHistory(decompressGroupHistory(compressed));
};
const processGroupHistoryBundle = (bundleMessage, history, { meId, meLid, now = Math.floor(Date.now() / 1e3) }) => {
  const groupJid = bundleMessage.key.remoteJid;
  if (!groupJid || !(0, import_WABinary.isJidGroup)(groupJid)) {
    throw new import_boom.Boom("group history bundle is not from a group", { statusCode: 400 });
  }
  const bundleSender = bundleMessage.key.participant || bundleMessage.participant;
  if (!bundleSender) {
    throw new import_boom.Boom("group history bundle has no sender", { statusCode: 400 });
  }
  const bundleKey = {
    remoteJid: groupJid,
    fromMe: !!bundleMessage.key.fromMe,
    id: bundleMessage.key.id,
    participant: bundleSender
  };
  const isMe = (jid) => (0, import_WABinary.areJidsSameUser)(jid, meId) || !!meLid && (0, import_WABinary.areJidsSameUser)(jid, meLid);
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  const all = [
    ...history.messages.map((m) => ({ m, skipAgeCheck: false })),
    ...(history.outOfWindowPinnedMessages || []).map((m) => ({ m, skipAgeCheck: true })),
    // WA Web does not read these two yet; they are imported like the other messages
    ...(history.commentMessages || []).map((m) => ({ m, skipAgeCheck: false })),
    ...history.themeMessage ? [{ m: history.themeMessage, skipAgeCheck: true }] : [],
    // WAWebGroupHistoryBundleProcessor reads only the poll add-option lists of uncountedAssociatedMessageLists
    ...(history.uncountedAssociatedMessageLists || []).filter((list) => Number(list.associationType) === POLL_ADD_OPTION_ASSOCIATION).flatMap((list) => list.messages.filter((m) => !!m.pollAddOption).map((m) => ({ m, skipAgeCheck: false, listParent: list.parentMessage })))
  ];
  const translateKey = (key, participant) => {
    if (!key.id)
      return void 0;
    if (key.fromMe)
      return { remoteJid: groupJid, fromMe: false, id: key.id, participant: bundleSender };
    if (!participant)
      return void 0;
    return { remoteJid: groupJid, fromMe: isMe(participant), id: key.id, participant };
  };
  const translateEmbeddedKey = (key) => translateKey(key, key.participant || void 0) || key;
  const importedById = /* @__PURE__ */ new Map();
  for (const { m, skipAgeCheck, listParent } of all) {
    const id = m.key?.id;
    if (!id) {
      continue;
    }
    let fromMe;
    let participant;
    if (m.key?.fromMe) {
      fromMe = false;
      participant = bundleSender;
    } else {
      participant = m.key?.participant || m.participant || void 0;
      if (!participant) {
        continue;
      }
      fromMe = isMe(participant);
    }
    const t = (0, import_generics.toNumber)(m.messageTimestamp);
    if (isExpiredDisappearingMessage(m, now)) {
      continue;
    }
    if (!skipAgeCheck && (!(t > 0) || t + 2 * GROUP_HISTORY_RECEIVER_TIME_LIMIT_SECONDS < now)) {
      continue;
    }
    const dedupeKey = `${id}:${participant}`;
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);
    const msg = m;
    const association = msg.message?.messageContextInfo?.messageAssociation;
    const parentKey = association?.parentMessageKey ? translateKey(association.parentMessageKey, m.key?.fromMe ? bundleSender : participant) : void 0;
    if (association && parentKey) {
      association.parentMessageKey = parentKey;
    }
    const author = m.key?.fromMe ? bundleSender : participant;
    const pollAddOption = m.pollAddOption;
    const rawPollKey = pollAddOption?.pollCreationMessageKey;
    const pollKey = rawPollKey ? rawPollKey.participant || rawPollKey.fromMe ? translateKey(rawPollKey, rawPollKey.participant || void 0) : listParent && listParent.id === rawPollKey.id ? translateKey(listParent, listParent.participant || author) : translateKey(rawPollKey, author) : void 0;
    if (pollAddOption && pollKey) {
      pollAddOption.pollCreationMessageKey = pollKey;
    }
    const rawCommentParent = msg.commentMetadata?.commentParentKey;
    const commentParentKey = rawCommentParent ? rawCommentParent.participant || rawCommentParent.fromMe ? translateKey(rawCommentParent, rawCommentParent.participant || void 0) : (
      // an ID-only parent is the bundled message with that ID, when exactly one has it
      (rawCommentParent.id && importedById.get(rawCommentParent.id)?.length === 1 ? importedById.get(rawCommentParent.id)[0] : void 0) || translateKey(rawCommentParent, author)
    ) : void 0;
    if (msg.commentMetadata && commentParentKey) {
      msg.commentMetadata.commentParentKey = commentParentKey;
    }
    for (const update of msg.pollUpdates || []) {
      if (update.pollUpdateMessageKey) {
        update.pollUpdateMessageKey = translateEmbeddedKey(update.pollUpdateMessageKey);
      }
    }
    for (const reaction of msg.reactions || []) {
      if (reaction.key) {
        reaction.key = translateEmbeddedKey(reaction.key);
      }
    }
    for (const response of msg.eventResponses || []) {
      if (response.eventResponseMessageKey) {
        response.eventResponseMessageKey = translateEmbeddedKey(response.eventResponseMessageKey);
      }
    }
    if (msg.pinInChat?.key) {
      msg.pinInChat.key = translateEmbeddedKey(msg.pinInChat.key);
    }
    const content = (0, import_messages.normalizeMessageContent)(msg.message);
    if (content?.pollUpdateMessage?.pollCreationMessageKey) {
      content.pollUpdateMessage.pollCreationMessageKey = translateEmbeddedKey(content.pollUpdateMessage.pollCreationMessageKey);
    }
    if (content?.encEventResponseMessage?.eventCreationMessageKey) {
      content.encEventResponseMessage.eventCreationMessageKey = translateEmbeddedKey(content.encEventResponseMessage.eventCreationMessageKey);
    }
    msg.key = { remoteJid: groupJid, fromMe, id, participant };
    const sameId = importedById.get(id);
    if (sameId)
      sameId.push(msg.key);
    else
      importedById.set(id, [msg.key]);
    msg.participant = participant;
    msg.status = fromMe ? import_protococktail.proto.WebMessageInfo.Status.SERVER_ACK : import_protococktail.proto.WebMessageInfo.Status.READ;
    msg.groupHistoryIndividualMessageInfo = {
      bundleMessageKey: bundleKey,
      editedAfterReceivedAsHistory: false
    };
    result.push(msg);
  }
  return result.sort((a, b) => (0, import_generics.toNumber)(b.messageTimestamp) - (0, import_generics.toNumber)(a.messageTimestamp));
};
const GROUP_HISTORY_REPORTING_TOKEN_VERSION = 2;
const listBundledMessageBytes = (encodedHistory) => {
  const result = [];
  const comments = [];
  const pins = [];
  const lists = [];
  for (const { field, value } of (0, import_proto_wire.readFields)(encodedHistory)) {
    if (!(value instanceof Uint8Array))
      continue;
    if (field === 1)
      result.push(value);
    else if (field === 2) {
      for (const inner of (0, import_proto_wire.readFields)(value)) {
        if (inner.field === 1 && inner.value instanceof Uint8Array)
          lists.push(inner.value);
      }
    } else if (field === 3)
      comments.push(value);
    else if (field === 4)
      pins.push(value);
  }
  return [...result, ...lists, ...comments, ...pins];
};
const generateGroupHistoryReportingTokens = (encodedHistory, bundleMessageSecret, senderJid, groupJid) => {
  const tokens = [];
  for (const infoBytes of listBundledMessageBytes(encodedHistory)) {
    let stanzaId;
    let messageBytes;
    for (const { field, value } of (0, import_proto_wire.readFields)(infoBytes)) {
      if (field === 1 && value instanceof Uint8Array) {
        stanzaId = import_protococktail.proto.MessageKey.decode(value).id || void 0;
      } else if (field === 2 && value instanceof Uint8Array) {
        messageBytes = value;
      }
    }
    if (!stanzaId) {
      continue;
    }
    const content = messageBytes ? (0, import_reporting_utils.getReportingTokenContent)(messageBytes) : null;
    if (!content) {
      tokens.push({ stanzaId });
      continue;
    }
    const key = (0, import_reporting_utils.getReportingTokenKey)(bundleMessageSecret, stanzaId, senderJid, groupJid);
    tokens.push({
      stanzaId,
      reportingToken: (0, import_crypto.createHmac)("sha256", key).update(content).digest().subarray(0, 16),
      version: GROUP_HISTORY_REPORTING_TOKEN_VERSION
    });
  }
  return tokens;
};
const buildGroupHistoryReportingNode = (tokens) => {
  if (!tokens.length) {
    return void 0;
  }
  return {
    tag: "reporting",
    attrs: {},
    content: tokens.map(({ stanzaId, reportingToken, version }) => ({
      tag: "message",
      attrs: { id: stanzaId },
      ...reportingToken && version ? { content: [{ tag: "reporting_token", attrs: { v: String(version) }, content: reportingToken }] } : {}
    }))
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GROUP_HISTORY_BUNDLE_TIME_LIMIT_SECONDS,
  GROUP_HISTORY_MAX_DOWNLOAD_BYTES,
  GROUP_HISTORY_MAX_INFLATED_BYTES,
  GROUP_HISTORY_MAX_RECORDS,
  GROUP_HISTORY_MESSAGE_COUNT_LIMIT,
  GROUP_HISTORY_MIMETYPE,
  GROUP_HISTORY_PIN_LIMIT,
  GROUP_HISTORY_RECEIVER_TIME_LIMIT_SECONDS,
  GROUP_HISTORY_TIME_LIMIT_SECONDS,
  buildGroupHistoryReportingNode,
  buildPollAddOptionLists,
  compressGroupHistory,
  decodeGroupHistory,
  decodePollAddOptionMessage,
  decompressGroupHistory,
  downloadGroupHistoryBundle,
  encodeGroupHistory,
  encodePollAddOptionMessage,
  generateGroupHistoryReportingTokens,
  isExpiredDisappearingMessage,
  isGroupHistoryReceiver,
  isGroupHistoryShareableMessage,
  processGroupHistoryBundle,
  selectGroupHistoryMessages,
  selectOutOfWindowPinnedMessages,
  toGroupHistoryWebMessageInfo,
  validateMessageHistoryBundle,
  validateMessageHistoryMetadata
});
