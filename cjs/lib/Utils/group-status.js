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
var group_status_exports = {};
__export(group_status_exports, {
  MAX_STATUS_MENTIONS: () => MAX_STATUS_MENTIONS,
  generateStatusMentionMessage: () => generateStatusMentionMessage,
  getStatusMention: () => getStatusMention,
  getStatusMentionMetaAttrs: () => getStatusMentionMetaAttrs,
  hasGroupStatusWrapper: () => hasGroupStatusWrapper,
  isGroupStatusAddon: () => isGroupStatusAddon,
  isGroupStatusMessage: () => isGroupStatusMessage,
  isGroupStatusStanza: () => isGroupStatusStanza,
  wrapGroupStatusMessage: () => wrapGroupStatusMessage
});
module.exports = __toCommonJS(group_status_exports);
var import_boom = require("@hapi/boom");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_WABinary = require("../WABinary/index.js");
const MAX_STATUS_MENTIONS = 5;
const UNWRAPPED_GROUP_STATUS_KEYS = /* @__PURE__ */ new Set([
  "reactionMessage",
  "encReactionMessage",
  "protocolMessage",
  "pollUpdateMessage",
  "encCommentMessage",
  "commentMessage",
  "encEventResponseMessage",
  "secretEncryptedMessage",
  "keepInChatMessage",
  "pinInChatMessage",
  "senderKeyDistributionMessage",
  "groupStatusMessageV2",
  "groupStatusMessage"
]);
const FUTURE_PROOF_KEYS = /* @__PURE__ */ new Set([
  "ephemeralMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "documentWithCaptionMessage"
]);
const isGroupStatusAddon = (message) => Object.keys(message).some((key) => {
  const content = message[key];
  if (!content) {
    return false;
  }
  if (UNWRAPPED_GROUP_STATUS_KEYS.has(key)) {
    return true;
  }
  const inner = FUTURE_PROOF_KEYS.has(key) ? content.message : void 0;
  return !!inner && isGroupStatusAddon(inner);
});
const markGroupStatusContent = (message) => {
  for (const key of Object.keys(message)) {
    const content = message[key];
    if (key === "conversation" || !content || typeof content !== "object") {
      continue;
    }
    if (FUTURE_PROOF_KEYS.has(key)) {
      const wrapper = content;
      if (wrapper.message) {
        return { ...message, [key]: { ...wrapper, message: markGroupStatusContent(wrapper.message) } };
      }
      continue;
    }
    const withContext = content;
    return {
      ...message,
      [key]: { ...withContext, contextInfo: { ...withContext.contextInfo || {}, isGroupStatus: true } }
    };
  }
  return message;
};
const wrapGroupStatusMessage = (message) => {
  if (isGroupStatusAddon(message)) {
    return message;
  }
  const { messageContextInfo, ...rest } = message;
  let inner = rest;
  if (typeof inner.conversation === "string") {
    inner.extendedTextMessage = { text: inner.conversation };
    delete inner.conversation;
  }
  inner = markGroupStatusContent(inner);
  return {
    groupStatusMessageV2: { message: inner },
    ...messageContextInfo ? { messageContextInfo } : {}
  };
};
const hasGroupStatusWrapper = (message) => !!message?.groupStatusMessageV2?.message || !!message?.groupStatusMessage?.message;
const isGroupStatusStanza = (node) => {
  if (!(0, import_WABinary.isJidGroup)(node.attrs.from)) {
    return false;
  }
  return node.tag === "status" || (0, import_WABinary.getBinaryNodeChild)(node, "meta")?.attrs.is_group_status === "true";
};
const isGroupStatusMessage = (msg) => msg.isGroupStatus === true || hasGroupStatusWrapper(msg.message);
const generateStatusMentionMessage = (statusKey, target) => {
  if (!statusKey.id) {
    throw new import_boom.Boom("Status mention needs the status message ID", { statusCode: 400 });
  }
  const inner = {
    message: {
      protocolMessage: {
        key: { remoteJid: statusKey.remoteJid, fromMe: statusKey.fromMe, id: statusKey.id },
        type: import_protococktail.proto.Message.ProtocolMessage.Type.STATUS_MENTION_MESSAGE
      }
    }
  };
  return (0, import_WABinary.isJidGroup)(target) ? { groupStatusMentionMessage: inner } : { statusMentionMessage: inner };
};
const getStatusMentionMetaAttrs = (target) => (0, import_WABinary.isJidGroup)(target) ? { is_group_status_mention: "true" } : { is_status_mention: "true" };
const getStatusMention = (message) => {
  const group = message?.groupStatusMentionMessage?.message?.protocolMessage;
  const user = message?.statusMentionMessage?.message?.protocolMessage;
  const protocol = group || user;
  if (protocol?.type !== import_protococktail.proto.Message.ProtocolMessage.Type.STATUS_MENTION_MESSAGE) {
    return void 0;
  }
  return { statusId: protocol.key?.id ?? void 0, statusKey: protocol.key ?? void 0, isGroupMention: !!group };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MAX_STATUS_MENTIONS,
  generateStatusMentionMessage,
  getStatusMention,
  getStatusMentionMetaAttrs,
  hasGroupStatusWrapper,
  isGroupStatusAddon,
  isGroupStatusMessage,
  isGroupStatusStanza,
  wrapGroupStatusMessage
});
