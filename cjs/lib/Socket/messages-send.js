var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var messages_send_exports = {};
__export(messages_send_exports, {
  makeMessagesSocket: () => makeMessagesSocket,
  messageAckKey: () => messageAckKey,
  newsletterAckKey: () => newsletterAckKey
});
module.exports = __toCommonJS(messages_send_exports);
var import_node_cache = __toESM(require("@cacheable/node-cache"));
var import_boom = require("@hapi/boom");
var import_crypto = require("crypto");
var import_fs = require("fs");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_Defaults = require("../Defaults/index.js");
var import_Types = require("../Types/index.js");
var import_MessageAssociation = require("../Types/MessageAssociation.js");
var import_Utils = require("../Utils/index.js");
var import_group_history = require("../Utils/group-history.js");
var import_interactive_messages = require("../Utils/interactive-messages.js");
var import_link_preview = require("../Utils/link-preview.js");
var import_make_mutex = require("../Utils/make-mutex.js");
var import_messages_media = require("../Utils/messages-media.js");
var import_newsletter_media = require("../Utils/newsletter-media.js");
var import_reporting_utils = require("../Utils/reporting-utils.js");
var import_tc_token_utils = require("../Utils/tc-token-utils.js");
var import_WABinary = require("../WABinary/index.js");
var import_WAUSync = require("../WAUSync/index.js");
var import_newsletter = require("./newsletter.js");
const { AssociationType } = import_protococktail.proto.MessageAssociation;
const NEWSLETTER_MEDIA_TYPES = /* @__PURE__ */ new Set([
  "audio",
  "collection",
  "document",
  "gif",
  "image",
  "ptt",
  "ptv",
  "sticker",
  "url",
  "vcard",
  "video"
]);
const newsletterAssociationTypes = {
  [AssociationType.MEDIA_POLL]: "media_poll",
  [AssociationType.HD_IMAGE_DUAL_UPLOAD]: "hd_image_dual_upload",
  [AssociationType.HD_VIDEO_DUAL_UPLOAD]: "hd_video_dual_upload",
  [AssociationType.HEVC_VIDEO_DUAL_UPLOAD]: "hevc_video_dual_upload"
};
const HIDDEN_SECRET_ENC_TYPES = /* @__PURE__ */ new Set([
  import_protococktail.proto.Message.SecretEncryptedMessage.SecretEncType.EVENT_EDIT,
  import_protococktail.proto.Message.SecretEncryptedMessage.SecretEncType.MESSAGE_EDIT
]);
const HIDDEN_PROTOCOL_TYPES = /* @__PURE__ */ new Set([
  import_protococktail.proto.Message.ProtocolMessage.Type.EPHEMERAL_SYNC_RESPONSE,
  import_protococktail.proto.Message.ProtocolMessage.Type.REQUEST_WELCOME_MESSAGE,
  import_protococktail.proto.Message.ProtocolMessage.Type.GROUP_MEMBER_LABEL_CHANGE
]);
const shouldHideDecryptFail = (message) => {
  const content = (0, import_Utils.normalizeMessageContent)(message);
  if (!content) {
    return false;
  }
  const protocol = content.protocolMessage;
  return !!(content.reactionMessage || content.encReactionMessage || content.pollUpdateMessage?.vote || content.keepInChatMessage || content.editedMessage || content.pinInChatMessage || content.botInvokeMessage?.message?.protocolMessage?.type === import_protococktail.proto.Message.ProtocolMessage.Type.REQUEST_WELCOME_MESSAGE || content.encEventResponseMessage || typeof content.secretEncryptedMessage?.secretEncType === "number" && HIDDEN_SECRET_ENC_TYPES.has(content.secretEncryptedMessage.secretEncType) || content.messageHistoryNotice || content.statusNotificationMessage || protocol && (protocol.editedMessage || typeof protocol.type === "number" && HIDDEN_PROTOCOL_TYPES.has(protocol.type)));
};
const isViewOnceMedia = (message) => {
  const inner = message.ephemeralMessage?.message ?? message;
  const wrapped = (inner.viewOnceMessage || inner.viewOnceMessageV2 || inner.viewOnceMessageV2Extension)?.message;
  return !!(wrapped?.imageMessage || wrapped?.videoMessage || wrapped?.ptvMessage || wrapped?.audioMessage);
};
const MAX_ENC_MEDIA_TYPE_DEPTH = 10;
const getEncMediaType = (message, depth = 0) => {
  if (!message || depth > MAX_ENC_MEDIA_TYPE_DEPTH) {
    return void 0;
  }
  const wrapped = message.deviceSentMessage || message.ephemeralMessage || message.groupMentionedMessage || message.viewOnceMessageV2Extension || message.viewOnceMessage || message.viewOnceMessageV2 || message.documentWithCaptionMessage || message.spoilerMessage || message.botInvokeMessage || message.associatedChildMessage || message.pollCreationOptionImageMessage;
  if (wrapped) {
    return getEncMediaType(wrapped.message, depth + 1);
  }
  if (message.imageMessage)
    return "image";
  if (message.instantImageMessage)
    return "instant_image";
  if (message.instantVideoMessage)
    return "instant_video";
  if (message.stickerMessage)
    return "sticker";
  if (message.stickerPackMessage || message.audioStickerPackMessage)
    return "sticker_pack";
  if (message.lottieStickerMessage || message.audioStickerMessage)
    return "sticker";
  if (message.locationMessage)
    return message.locationMessage.isLive ? "livelocation" : "location";
  if (message.liveLocationMessage)
    return "livelocation";
  if (message.contactMessage)
    return "vcard";
  if (message.contactsArrayMessage)
    return "contact_array";
  if (message.documentMessage)
    return "document";
  if (message.audioMessage)
    return message.audioMessage.ptt ? "ptt" : "audio";
  if (message.videoMessage)
    return message.videoMessage.gifPlayback ? "gif" : "video";
  if (message.ptvMessage)
    return "ptv";
  if (message.buttonsResponseMessage)
    return "buttons_response";
  if (message.listMessage)
    return "list";
  if (message.listResponseMessage)
    return "list_response";
  if (message.orderMessage)
    return "order";
  if (message.productMessage)
    return "product";
  if (message.groupInviteMessage || message.eventInviteMessage)
    return "url";
  if (message.interactiveResponseMessage)
    return "native_flow_response";
  if (message.messageHistoryBundle)
    return "group_history";
  if (message.musicMessage)
    return "music";
  if (message.albumMessage)
    return "collection";
  const container = message.questionMessage || message.questionReplyMessage || message.newsletterAdminProfileMessage;
  return container ? getEncMediaType(container.message, depth + 1) : void 0;
};
const getNewsletterMediaPayload = (message) => {
  const key = (0, import_Utils.getContentType)(message);
  const payload = key && message[key];
  return payload && typeof payload === "object" ? payload : void 0;
};
const associateMessage = (message, associationType, parentKey, isNewsletterMutation, jid) => {
  const edit = message.message?.protocolMessage;
  const attachToEdit = associationType !== AssociationType.MEDIA_ALBUM && (isNewsletterMutation || associationType === AssociationType.MEDIA_POLL && !!edit?.editedMessage);
  const child = attachToEdit ? edit?.editedMessage : message.message;
  if (!child)
    return;
  const { messageContextInfo, ...payload } = child;
  const childContext = {
    ...messageContextInfo,
    messageAssociation: { associationType, parentMessageKey: parentKey }
  };
  if (associationType === AssociationType.MEDIA_POLL) {
    const wrapped = { pollCreationOptionImageMessage: { message: payload }, messageContextInfo: childContext };
    if (attachToEdit && edit) {
      edit.editedMessage = wrapped;
    } else {
      message.message = wrapped;
    }
  } else if (associationType === AssociationType.HD_IMAGE_DUAL_UPLOAD && !(0, import_WABinary.isJidNewsletter)(jid)) {
    message.message = { associatedChildMessage: { message: payload }, messageContextInfo: childContext };
  } else {
    child.messageContextInfo = childContext;
  }
};
const newsletterAckKey = (jid, id) => JSON.stringify([jid, id]);
const messageAckKey = (jid, id) => newsletterAckKey((0, import_WABinary.isJidNewsletter)(jid) ? jid : (0, import_WABinary.jidNormalizedUser)(jid), id);
const makeMessagesSocket = (config, pendingMessageAcks = /* @__PURE__ */ new Map(), newsletterServerIds) => {
  const { logger, linkPreviewImageThumbnailWidth, generateHighQualityLinkPreview, options: httpRequestOptions, patchMessageBeforeSending, cachedGroupMetadata, enableRecentMessageCache, recentMessageCache, maxMsgRetryCount } = config;
  const sock = (0, import_newsletter.makeNewsletterSocket)(config);
  const { ev, authState, messageMutex, signalRepository, upsertMessage, query, fetchPrivacySettings, sendNode, groupMetadata, groupToggleEphemeral, registerSocketEndHandler, registerConnectionEndHandler, refreshMediaConn, getMediaHost, messageSecretStore } = sock;
  const getLIDForPN = signalRepository.lidMapping.getLIDForPN.bind(signalRepository.lidMapping);
  const userDevicesCache = config.userDevicesCache || new import_node_cache.default({
    stdTTL: import_Defaults.DEFAULT_CACHE_TTLS.USER_DEVICES,
    // 5 minutes
    useClones: false
  });
  const devicesMutex = (0, import_make_mutex.makeMutex)();
  const messageRetryManager = enableRecentMessageCache ? new import_Utils.MessageRetryManager(logger, maxMsgRetryCount, recentMessageCache) : null;
  const encryptionMutex = (0, import_make_mutex.makeKeyedMutex)();
  const groupRelayMutex = (0, import_make_mutex.makeKeyedMutex)();
  const sendReceipt = async (jid, participant, messageIds, type, receiptClass) => {
    if (!messageIds || messageIds.length === 0) {
      throw new import_boom.Boom("missing ids in receipt");
    }
    const node = {
      tag: "receipt",
      attrs: {
        id: messageIds[0]
      }
    };
    if (receiptClass) {
      node.attrs.class = receiptClass;
    }
    const isReadReceipt = type === "read" || type === "read-self";
    if (isReadReceipt) {
      node.attrs.t = (0, import_Utils.unixTimestampSeconds)().toString();
    }
    if (type === "sender" && ((0, import_WABinary.isPnUser)(jid) || (0, import_WABinary.isLidUser)(jid))) {
      node.attrs.recipient = jid;
      node.attrs.to = participant;
    } else {
      node.attrs.to = jid;
      if (participant) {
        node.attrs.participant = participant;
      }
    }
    if (type) {
      node.attrs.type = type;
    }
    if (receiptClass) {
      node.attrs.class = receiptClass;
    }
    const remainingMessageIds = messageIds.slice(1);
    if (remainingMessageIds.length) {
      node.content = [
        {
          tag: "list",
          attrs: {},
          content: remainingMessageIds.map((id) => ({
            tag: "item",
            attrs: { id }
          }))
        }
      ];
    }
    logger.debug({ attrs: node.attrs, messageIds }, "sending receipt for messages");
    await sendNode(node);
  };
  const sendReceipts = async (keys, type) => {
    const recps = (0, import_Utils.aggregateMessageKeysNotFromMe)(keys);
    for (const { jid, participant, messageIds } of recps) {
      await sendReceipt(jid, participant, messageIds, type);
    }
  };
  const readMessages = async (keys) => {
    const privacySettings = await fetchPrivacySettings();
    const readType = privacySettings.readreceipts === "all" ? "read" : "read-self";
    await sendReceipts(keys, readType);
  };
  const resolveGroupDirectRecipients = (receivers, participants) => {
    const result = /* @__PURE__ */ new Set();
    for (const receiver of receivers) {
      const participant = participants.find((p) => (0, import_WABinary.areJidsSameUser)(p.id, receiver) || !!p.lid && (0, import_WABinary.areJidsSameUser)(p.lid, receiver) || !!p.phoneNumber && (0, import_WABinary.areJidsSameUser)(p.phoneNumber, receiver));
      if (participant) {
        result.add((0, import_WABinary.jidNormalizedUser)(participant.id));
      }
    }
    return [...result];
  };
  const getUSyncDevices = async (jids, useCache, ignoreZeroDevices) => {
    const deviceResults = [];
    if (!useCache) {
      logger.debug("not using cache for devices");
    }
    const toFetch = [];
    const jidsWithUser = jids.map((jid) => {
      const decoded = (0, import_WABinary.jidDecode)(jid);
      const user = decoded?.user;
      const device = decoded?.device;
      const isExplicitDevice = typeof device === "number" && device >= 0;
      if (isExplicitDevice && user) {
        deviceResults.push({
          user,
          device,
          jid
        });
        return null;
      }
      jid = (0, import_WABinary.jidNormalizedUser)(jid);
      return { jid, user };
    }).filter((jid) => jid !== null);
    let mgetDevices;
    if (useCache && userDevicesCache.mget) {
      const usersToFetch = jidsWithUser.map((j) => j?.user).filter(Boolean);
      mgetDevices = await userDevicesCache.mget(usersToFetch);
    }
    for (const { jid, user } of jidsWithUser) {
      if (useCache) {
        const devices = mgetDevices?.[user] || (userDevicesCache.mget ? void 0 : await userDevicesCache.get(user));
        if (devices) {
          const devicesWithJid = devices.map((d) => ({
            ...d,
            jid: (0, import_WABinary.jidEncode)(d.user, d.server, d.device)
          }));
          deviceResults.push(...devicesWithJid);
          logger.trace({ user }, "using cache for devices");
        } else {
          toFetch.push(jid);
        }
      } else {
        toFetch.push(jid);
      }
    }
    if (!toFetch.length) {
      return deviceResults;
    }
    const requestedLidUsers = /* @__PURE__ */ new Set();
    for (const jid of toFetch) {
      if ((0, import_WABinary.isLidUser)(jid) || (0, import_WABinary.isHostedLidUser)(jid)) {
        const user = (0, import_WABinary.jidDecode)(jid)?.user;
        if (user)
          requestedLidUsers.add(user);
      }
    }
    const query2 = new import_WAUSync.USyncQuery().withContext("message").withDeviceProtocol().withLIDProtocol();
    for (const jid of toFetch) {
      query2.withUser(new import_WAUSync.USyncUser().withId(jid));
    }
    const result = await sock.executeUSyncQuery(query2);
    if (result) {
      const lidResults = result.list.filter((a) => !!a.lid);
      if (lidResults.length > 0) {
        logger.trace("Storing LID maps from device call");
        const pairs = lidResults.map((a) => ({ lid: a.lid, pn: a.id }));
        const byPn = pairs.map(({ lid, pn }) => (0, import_WABinary.isLidUser)(lid) || (0, import_WABinary.isHostedLidUser)(lid) ? { lid, pn } : { lid: pn, pn: lid });
        const knownLidUserByPnUser = /* @__PURE__ */ new Map();
        const existing = await signalRepository.lidMapping.getLIDsForPNs(byPn.map((p) => p.pn), { useUSync: false });
        for (const { pn, lid } of existing || []) {
          const pnUser = (0, import_WABinary.jidDecode)(pn)?.user;
          const lidUser = (0, import_WABinary.jidDecode)(lid)?.user;
          if (pnUser && lidUser)
            knownLidUserByPnUser.set(pnUser, lidUser);
        }
        await signalRepository.lidMapping.storeLIDPNMappings(pairs);
        const newLids = [];
        const knownLids = [];
        for (const [i, { lid, pn }] of byPn.entries()) {
          const pnUser = (0, import_WABinary.jidDecode)(pn)?.user;
          const lidUser = (0, import_WABinary.jidDecode)(lid)?.user;
          if (pnUser && lidUser && knownLidUserByPnUser.get(pnUser) === lidUser) {
            knownLids.push(pairs[i].lid);
          } else {
            newLids.push(pairs[i].lid);
          }
        }
        if (newLids.length) {
          try {
            await assertSessions(newLids, true);
          } catch (err) {
            logger.warn({ err, count: newLids.length }, "failed to assert sessions for newly mapped LIDs");
          }
        }
        if (knownLids.length) {
          try {
            await assertSessions(knownLids);
          } catch (err) {
            logger.warn({ err, count: knownLids.length }, "failed to assert sessions for known LIDs");
          }
        }
      }
      const extracted = (0, import_Utils.extractDeviceJids)(result?.list, authState.creds.me.id, authState.creds.me.lid, ignoreZeroDevices);
      const deviceMap = {};
      for (const item of extracted) {
        deviceMap[item.user] = deviceMap[item.user] || [];
        deviceMap[item.user]?.push(item);
      }
      for (const [user, userDevices] of Object.entries(deviceMap)) {
        const isLidUser2 = requestedLidUsers.has(user);
        for (const item of userDevices) {
          const finalJid = isLidUser2 ? (0, import_WABinary.jidEncode)(user, item.server, item.device) : (0, import_WABinary.jidEncode)(item.user, item.server, item.device);
          deviceResults.push({
            ...item,
            jid: finalJid
          });
          logger.debug({
            user: item.user,
            device: item.device,
            finalJid,
            usedLid: isLidUser2
          }, "Processed device with LID priority");
        }
      }
      await devicesMutex.mutex(async () => {
        if (userDevicesCache.mset) {
          await userDevicesCache.mset(Object.entries(deviceMap).map(([key, value]) => ({ key, value })));
        } else {
          for (const key in deviceMap) {
            if (deviceMap[key])
              await userDevicesCache.set(key, deviceMap[key]);
          }
        }
      });
      const userDeviceUpdates = {};
      for (const [userId, devices] of Object.entries(deviceMap)) {
        if (devices && devices.length > 0) {
          userDeviceUpdates[userId] = devices.map((d) => d.device?.toString() || "0");
        }
      }
      if (Object.keys(userDeviceUpdates).length > 0) {
        try {
          await authState.keys.set({ "device-list": userDeviceUpdates });
          logger.debug({ userCount: Object.keys(userDeviceUpdates).length }, "stored user device lists for bulk migration");
        } catch (error) {
          logger.warn({ error }, "failed to store user device lists");
        }
      }
    }
    return deviceResults;
  };
  const updateMemberLabel = (jid, memberLabel) => {
    return relayMessage(jid, {
      protocolMessage: {
        type: import_protococktail.proto.Message.ProtocolMessage.Type.GROUP_MEMBER_LABEL_CHANGE,
        memberLabel: {
          label: memberLabel?.slice(0, 30),
          labelTimestamp: (0, import_Utils.unixTimestampSeconds)()
        }
      }
    }, {
      additionalNodes: [
        {
          tag: "meta",
          attrs: {
            tag_reason: "user_update",
            appdata: "member_tag"
          },
          content: void 0
        }
      ]
    });
  };
  const assertSessions = async (jids, force) => {
    let didFetchNewSession = false;
    const uniqueJids = [...new Set(jids)];
    const jidsRequiringFetch = [];
    logger.debug({ jids }, "assertSessions call with jids");
    for (const jid of uniqueJids) {
      if (!force) {
        const sessionValidation = await signalRepository.validateSession(jid);
        if (sessionValidation.exists) {
          continue;
        }
      }
      jidsRequiringFetch.push(jid);
    }
    if (jidsRequiringFetch.length) {
      const wireJids = [
        ...jidsRequiringFetch.filter((jid) => !!(0, import_WABinary.isLidUser)(jid) || !!(0, import_WABinary.isHostedLidUser)(jid)),
        ...(await signalRepository.lidMapping.getLIDsForPNs(jidsRequiringFetch.filter((jid) => !!(0, import_WABinary.isPnUser)(jid) || !!(0, import_WABinary.isHostedPnUser)(jid))) || []).map((a) => a.lid)
      ];
      logger.debug({ jidsRequiringFetch, wireJids }, "fetching sessions");
      const result = await query({
        tag: "iq",
        attrs: {
          xmlns: "encrypt",
          type: "get",
          to: import_WABinary.S_WHATSAPP_NET
        },
        content: [
          {
            tag: "key",
            attrs: {},
            content: wireJids.map((jid) => {
              const attrs = { jid };
              if (force)
                attrs.reason = "identity";
              return { tag: "user", attrs };
            })
          }
        ]
      });
      await (0, import_Utils.parseAndInjectE2ESessions)(result, signalRepository);
      didFetchNewSession = true;
    }
    return didFetchNewSession;
  };
  const assertSessionsForSend = async (jids) => {
    try {
      await assertSessions(jids);
      return void 0;
    } catch (err) {
      logger.warn({ err, count: jids.length }, "could not fetch every session, sending to the devices that have one");
      return err;
    }
  };
  const sendPeerDataOperationMessage = async (pdoMessage) => {
    if (!authState.creds.me?.id) {
      throw new import_boom.Boom("Not authenticated");
    }
    const protocolMessage = {
      protocolMessage: {
        peerDataOperationRequestMessage: pdoMessage,
        type: import_protococktail.proto.Message.ProtocolMessage.Type.PEER_DATA_OPERATION_REQUEST_MESSAGE
      }
    };
    const meJid = (0, import_WABinary.jidNormalizedUser)(authState.creds.me.id);
    const msgId = await relayMessage(meJid, protocolMessage, {
      additionalAttributes: {
        category: "peer",
        push_priority: "high_force"
      },
      additionalNodes: [
        {
          tag: "meta",
          attrs: { appdata: "default" }
        }
      ]
    });
    return msgId;
  };
  const isOwnDevice = (deviceJid) => {
    const meLid = authState.creds.me?.lid;
    return (0, import_WABinary.isLidUser)(deviceJid) || (0, import_WABinary.isHostedLidUser)(deviceJid) ? !!meLid && (0, import_WABinary.areJidsSameUser)(deviceJid, meLid) : (0, import_WABinary.areJidsSameUser)(deviceJid, authState.creds.me.id);
  };
  const createParticipantNodes = async (recipientJids, message, extraAttrs, dsmMessage, optional = false) => {
    if (!recipientJids.length) {
      return { nodes: [], shouldIncludeDeviceIdentity: false };
    }
    const patched = await patchMessageBeforeSending(message, recipientJids);
    const patchedMessages = Array.isArray(patched) ? patched.map((item) => {
      const { recipientJid, ...rest } = item;
      const legacy = item.message;
      return { recipientJid, message: legacy && typeof legacy === "object" ? legacy : rest };
    }) : recipientJids.map((jid) => ({ recipientJid: jid, message: patched }));
    let shouldIncludeDeviceIdentity = false;
    const meId = authState.creds.me.id;
    const meLid = authState.creds.me?.lid;
    const failures = [];
    const encryptionPromises = patchedMessages.map(async ({ recipientJid: jid, message: patchedMessage }) => {
      try {
        if (!jid)
          return null;
        let msgToEncrypt = patchedMessage;
        if (dsmMessage) {
          const isExactSenderDevice = jid === meId || meLid && jid === meLid;
          if (isOwnDevice(jid) && !isExactSenderDevice) {
            msgToEncrypt = dsmMessage;
            logger.debug({ jid }, "Using DSM for own device");
          }
        }
        const bytes = (0, import_Utils.encodeWAMessage)(msgToEncrypt);
        const mutexKey = jid;
        const node = await encryptionMutex.mutex(mutexKey, async () => {
          const { type, ciphertext } = await signalRepository.encryptMessage({ jid, data: bytes });
          if (type === "pkmsg") {
            shouldIncludeDeviceIdentity = true;
          }
          return {
            tag: "to",
            attrs: { jid },
            content: [
              {
                tag: "enc",
                attrs: { v: "2", type, ...extraAttrs || {} },
                content: ciphertext
              }
            ]
          };
        });
        return node;
      } catch (err) {
        failures.push({ jid, cause: err });
        logger.error({ jid, err }, "Failed to encrypt for recipient");
        return null;
      }
    });
    const nodes = (await Promise.all(encryptionPromises)).filter((node) => node !== null);
    if (nodes.length === 0 && !optional) {
      throw new import_boom.Boom("All encryptions failed", {
        statusCode: 500,
        data: {
          failed: failures.map((f) => ({ jid: f.jid, error: String(f.cause) })),
          firstCause: failures[0]?.cause ? String(failures[0].cause) : void 0
        }
      });
    }
    if (failures.length > 0) {
      logger.warn({
        succeededCount: nodes.length,
        failedCount: failures.length,
        failed: failures.map((f) => ({ jid: f.jid, error: String(f.cause) }))
      }, "createParticipantNodes: partial encryption failure");
    }
    return { nodes, shouldIncludeDeviceIdentity, failures };
  };
  const sendStatusMentionNotices = async (statusKey, targets) => {
    const userJid = authState.creds.me.id;
    const results = await Promise.allSettled(targets.map(async (target) => {
      const notice = (0, import_Utils.generateWAMessageFromContent)(target, (0, import_Utils.generateStatusMentionMessage)(statusKey, target), {
        userJid
      });
      await relayMessageInternal(target, notice.message, {
        messageId: notice.key.id,
        additionalNodes: [{ tag: "meta", attrs: (0, import_Utils.getStatusMentionMetaAttrs)(target) }]
      });
    }));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        logger.warn({ err: result.reason, target: targets[index], statusId: statusKey.id }, "failed to send status mention");
      }
    });
  };
  const relayMessageInternal = async (jid, message, { messageId: msgId, participant, additionalAttributes, additionalNodes, useUserDevicesCache, useCachedGroupMetadata, statusJidList, groupStatus, newsletterSubscriberOnly, newsletterMutation, newsletterMessage, groupDirectReceivers, awaitServerAck }) => {
    const meId = (0, import_Utils.assertMeId)(authState.creds);
    const meLid = authState.creds.me?.lid;
    const isRetryResend = Boolean(participant?.jid);
    let isGroupStatusSend = false;
    let shouldIncludeDeviceIdentity = isRetryResend;
    const statusJid = "status@broadcast";
    const { user, server } = (0, import_WABinary.jidDecode)(jid);
    const isGroup = server === "g.us";
    const isStatus = jid === statusJid;
    const isLid = server === "lid";
    const isNewsletter = server === "newsletter";
    const isGroupOrStatus = isGroup || isStatus;
    const finalJid = jid;
    msgId = msgId || (0, import_Utils.generateMessageIDV2)(meId);
    useUserDevicesCache = useUserDevicesCache !== false;
    useCachedGroupMetadata = useCachedGroupMetadata !== false && !isStatus;
    const participants = [];
    const destinationJid = !isStatus ? finalJid : statusJid;
    const binaryNodeContent = [];
    const devices = [];
    let reportingMessage;
    if (!isRetryResend) {
      messageSecretStore.remember({ remoteJid: destinationJid, fromMe: true, id: msgId }, message, (0, import_Utils.unixTimestampSeconds)());
    }
    const protocolMsg = (0, import_Utils.normalizeMessageContent)(message)?.protocolMessage;
    const revokedKey = !isRetryResend && protocolMsg?.type === import_protococktail.proto.Message.ProtocolMessage.Type.REVOKE && protocolMsg.key?.id ? protocolMsg.key : void 0;
    const meMsg = {
      deviceSentMessage: {
        destinationJid,
        message
      },
      messageContextInfo: message.messageContextInfo
    };
    const extraAttrs = {};
    let senderKeyMemoryUpdate;
    if (participant && !isGroup && !isStatus) {
      additionalAttributes = { ...additionalAttributes, device_fanout: "false" };
    }
    await (async () => {
      const associationType = message.messageContextInfo?.messageAssociation?.associationType;
      const trackParentAck = !isRetryResend && !additionalAttributes?.edit && !newsletterMutation;
      if (isNewsletter) {
        const originalPayload = getNewsletterMediaPayload((0, import_Utils.normalizeMessageContent)(message) ?? message);
        const patched = newsletterMutation === "revoke" ? {} : patchMessageBeforeSending ? await patchMessageBeforeSending(message, []) : message;
        const normalizedMessage = (0, import_Utils.normalizeMessageContent)(patched) ?? patched;
        const mediaType2 = newsletterMutation === "edit" && normalizedMessage.extendedTextMessage?.matchedText?.trim() ? "url" : normalizedMessage.ptvMessage ? "ptv" : getMediaType(normalizedMessage);
        const isMedia = NEWSLETTER_MEDIA_TYPES.has(mediaType2);
        const payload = getNewsletterMediaPayload(normalizedMessage);
        const entry = payload && import_newsletter_media.newsletterMediaHandles.get(payload) || originalPayload && import_newsletter_media.newsletterMediaHandles.get(originalPayload);
        const handle = entry && payload && (0, import_newsletter_media.isSameNewsletterUpload)(entry, payload) ? entry.handle : void 0;
        const pollCreation = normalizedMessage.pollCreationMessage ?? normalizedMessage.pollCreationMessageV2 ?? normalizedMessage.pollCreationMessageV3 ?? normalizedMessage.pollCreationMessageV5 ?? normalizedMessage.pollCreationMessageV6;
        const isPollResult = !!(normalizedMessage.pollResultSnapshotMessage || normalizedMessage.pollResultSnapshotMessageV3);
        const type = isMedia ? "media" : newsletterMutation ? "text" : pollCreation || isPollResult ? "poll" : getMessageType(patched);
        const meta = {};
        if (!newsletterMutation && pollCreation) {
          meta.polltype = "creation";
          meta.contenttype = pollCreation.pollContentType === import_protococktail.proto.Message.PollContentType.IMAGE ? "image" : "text";
        } else if (!newsletterMutation && isPollResult) {
          meta.polltype = "result_snapshot";
        }
        const associationType2 = patched.messageContextInfo?.messageAssociation?.associationType;
        const wireAssociation = typeof associationType2 === "number" ? newsletterAssociationTypes[associationType2] : void 0;
        if (!newsletterMutation && isMedia && wireAssociation) {
          meta.message_association_type = wireAssociation;
        }
        if (newsletterSubscriberOnly === true && (type === "text" || isMedia || pollCreation || isPollResult)) {
          meta.is_wamo_sub = "true";
        }
        if (Object.keys(meta).length) {
          binaryNodeContent.push({ tag: "meta", attrs: meta });
        }
        binaryNodeContent.push({
          tag: "plaintext",
          attrs: isMedia ? { mediatype: mediaType2 } : {},
          ...newsletterMutation === "revoke" ? {} : { content: (0, import_Utils.encodeNewsletterMessage)(patched) }
        });
        const stanza2 = {
          tag: "message",
          attrs: {
            to: jid,
            id: msgId,
            type,
            ...!newsletterMutation && isMedia && handle ? { media_id: handle } : {},
            ...newsletterMutation ? { edit: newsletterMutation === "edit" ? "3" : "8" } : {},
            ...additionalAttributes || {}
          },
          content: binaryNodeContent
        };
        logger.debug({ msgId }, `sending newsletter message to ${jid}`);
        const serverId = await sendWithAckTracking(stanza2, !!newsletterMutation, trackParentAck);
        if (serverId && newsletterMessage) {
          newsletterMessage.key.server_id = serverId;
          newsletterMessage.status = import_Types.WAMessageStatus.SERVER_ACK;
        }
        return;
      }
      const mediaType = getEncMediaType(message);
      if (associationType === AssociationType.HD_IMAGE_DUAL_UPLOAD) {
        binaryNodeContent.push({ tag: "meta", attrs: { message_association_type: "hd_image_dual_upload" } });
      }
      if (isViewOnceMedia(message)) {
        binaryNodeContent.push({ tag: "meta", attrs: { view_once: "true" } });
      }
      if (mediaType) {
        extraAttrs["mediatype"] = mediaType;
      }
      const nativeFlowResponseName = (0, import_Utils.normalizeMessageContent)(message)?.interactiveResponseMessage?.nativeFlowResponseMessage?.name;
      if (nativeFlowResponseName) {
        extraAttrs["native_flow_name"] = nativeFlowResponseName;
      }
      if (shouldHideDecryptFail(message)) {
        extraAttrs["decrypt-fail"] = "hide";
      }
      if (isGroupOrStatus && !isRetryResend) {
        const [groupData, senderKeyMap] = await Promise.all([
          (async () => {
            let groupData2 = !groupDirectReceivers && useCachedGroupMetadata && cachedGroupMetadata ? await cachedGroupMetadata(jid) : void 0;
            if (groupData2 && Array.isArray(groupData2?.participants)) {
              logger.trace({ jid, participants: groupData2.participants.length }, "using cached group metadata");
            } else if (!isStatus) {
              groupData2 = await groupMetadata(jid);
            }
            return groupData2;
          })(),
          (async () => {
            if (!participant && !isStatus) {
              const result = await authState.keys.get("sender-key-memory", [jid]);
              return { ...result[jid] || {} };
            }
            return {};
          })()
        ]);
        const participantsList = groupData ? groupData.participants.map((p) => p.id) : [];
        if (groupData?.ephemeralDuration && groupData.ephemeralDuration > 0) {
          additionalAttributes = {
            ...additionalAttributes,
            expiration: groupData.ephemeralDuration.toString()
          };
        }
        if (isStatus && statusJidList) {
          participantsList.push(...statusJidList);
        }
        if (isGroup) {
          additionalAttributes = {
            ...additionalAttributes,
            addressing_mode: groupData?.addressingMode || "lid"
          };
        }
        if (isGroup && groupDirectReceivers) {
          const groupAddressingMode = additionalAttributes?.["addressing_mode"] || "lid";
          const meForGroup = (0, import_WABinary.jidNormalizedUser)(groupAddressingMode === "lid" && meLid ? meLid : meId);
          const groupParticipants = groupData?.participants || [];
          const departed = groupDirectReceivers.filter((receiver) => !resolveGroupDirectRecipients([receiver], groupParticipants).length);
          if (departed.length) {
            throw new import_boom.Boom("some receivers are no longer participants of the group", {
              statusCode: 409,
              data: { receivers: departed }
            });
          }
          const recipients = resolveGroupDirectRecipients(groupDirectReceivers, groupParticipants);
          if (!recipients.length) {
            throw new import_boom.Boom("no receivers given for a group direct send", { statusCode: 400 });
          }
          const groupDevices = await getUSyncDevices([...recipients, meForGroup], !!useUserDevicesCache, false);
          const { user: mePnUser } = (0, import_WABinary.jidDecode)(meId);
          const meLidUser = meLid ? (0, import_WABinary.jidDecode)(meLid).user : void 0;
          const meRecipients = [];
          const otherRecipients = [];
          for (const device of groupDevices) {
            if (device.jid === meId || device.jid === meLid || (0, import_WABinary.isJidBot)(device.jid)) {
              continue;
            }
            if (device.user === mePnUser || device.user === meLidUser) {
              meRecipients.push(device.jid);
            } else {
              otherRecipients.push(device.jid);
            }
          }
          const sessionError = await assertSessionsForSend([...meRecipients, ...otherRecipients]);
          const [meResult, otherResult] = await Promise.all([
            // our other devices only get a copy, unless they are the destination
            createParticipantNodes(meRecipients, meMsg, extraAttrs, void 0, !!otherRecipients.length),
            createParticipantNodes(otherRecipients, message, extraAttrs)
          ]).catch((err) => {
            throw sessionError ?? err;
          });
          const deliveredUsers = new Set(otherResult.nodes.map((node) => (0, import_WABinary.jidDecode)(node.attrs.jid)?.user));
          const undelivered = recipients.filter((recipient) => {
            const recipientUser = (0, import_WABinary.jidDecode)(recipient)?.user;
            return recipientUser !== mePnUser && recipientUser !== meLidUser && !deliveredUsers.has(recipientUser);
          });
          if (undelivered.length) {
            throw new import_boom.Boom("could not encrypt the message for every receiver", {
              statusCode: 500,
              data: { receivers: undelivered }
            });
          }
          participants.push(...meResult.nodes, ...otherResult.nodes);
          shouldIncludeDeviceIdentity = shouldIncludeDeviceIdentity || meResult.shouldIncludeDeviceIdentity || otherResult.shouldIncludeDeviceIdentity;
          reportingMessage = void 0;
          binaryNodeContent.push({ tag: "enc", attrs: { v: "2", type: "skmsg", ...extraAttrs } });
        } else {
          const additionalDevices = await getUSyncDevices(participantsList, !!useUserDevicesCache, false);
          devices.push(...additionalDevices);
          const patched = await patchMessageBeforeSending(message);
          if (Array.isArray(patched)) {
            throw new import_boom.Boom("Per-jid patching is not supported in groups");
          }
          const bytes = (0, import_Utils.encodeWAMessage)(patched);
          reportingMessage = patched;
          const groupAddressingMode = additionalAttributes?.["addressing_mode"] || groupData?.addressingMode || "lid";
          const groupSenderIdentity = groupAddressingMode === "lid" && meLid ? meLid : meId;
          const { ciphertext, senderKeyDistributionMessage } = await signalRepository.encryptGroupMessage({
            group: destinationJid,
            data: bytes,
            meId: groupSenderIdentity
          });
          const senderKeyRecipients = [];
          const anyDeviceHasKey = devices.some((device) => !!senderKeyMap[device.jid]);
          for (const device of devices) {
            const deviceJid = device.jid;
            const hasKey = !!senderKeyMap[deviceJid];
            if ((!hasKey || !!participant) && !(0, import_WABinary.isHostedLidUser)(deviceJid) && !(0, import_WABinary.isHostedPnUser)(deviceJid) && device.device !== 99) {
              senderKeyRecipients.push(deviceJid);
              senderKeyMap[deviceJid] = true;
            }
          }
          if (senderKeyRecipients.length) {
            logger.debug({ senderKeyJids: senderKeyRecipients }, "sending new sender key");
            const senderKeyMsg = {
              senderKeyDistributionMessage: {
                axolotlSenderKeyDistributionMessage: senderKeyDistributionMessage,
                groupId: destinationJid
              }
            };
            const sessionError = await assertSessionsForSend(senderKeyRecipients);
            const result = await createParticipantNodes(senderKeyRecipients, senderKeyMsg, extraAttrs).catch((err) => {
              if (!anyDeviceHasKey) {
                throw sessionError ?? err;
              }
              logger.warn({ err, count: senderKeyRecipients.length }, "could not send the sender key to any new device");
              return { nodes: [], shouldIncludeDeviceIdentity: false };
            });
            shouldIncludeDeviceIdentity = shouldIncludeDeviceIdentity || result.shouldIncludeDeviceIdentity;
            participants.push(...result.nodes);
            senderKeyMemoryUpdate = result.nodes.length ? Object.fromEntries(result.nodes.map((node) => [node.attrs.jid, true])) : void 0;
          }
          binaryNodeContent.push({
            tag: "enc",
            attrs: { v: "2", type: "skmsg", ...extraAttrs },
            content: ciphertext
          });
        }
      } else {
        let ownId = meId;
        if (isLid && meLid) {
          ownId = meLid;
          logger.debug({ to: jid, ownId }, "Using LID identity for @lid conversation");
        } else {
          logger.debug({ to: jid, ownId }, "Using PN identity for @s.whatsapp.net conversation");
        }
        const { user: ownUser } = (0, import_WABinary.jidDecode)(ownId);
        if (!participant) {
          const patchedForReporting = await patchMessageBeforeSending(message, [jid]);
          reportingMessage = Array.isArray(patchedForReporting) ? patchedForReporting.find((item) => item.recipientJid === jid) || patchedForReporting[0] : patchedForReporting;
        }
        if (!isRetryResend) {
          const targetUserServer = isLid ? "lid" : "s.whatsapp.net";
          devices.push({
            user,
            device: 0,
            jid: (0, import_WABinary.jidEncode)(user, targetUserServer, 0)
            // rajeh, todo: this entire logic is convoluted and weird.
          });
          if (user !== ownUser) {
            const ownUserServer = isLid ? "lid" : "s.whatsapp.net";
            const ownUserForAddressing = isLid && meLid ? (0, import_WABinary.jidDecode)(meLid).user : (0, import_WABinary.jidDecode)(meId).user;
            devices.push({
              user: ownUserForAddressing,
              device: 0,
              jid: (0, import_WABinary.jidEncode)(ownUserForAddressing, ownUserServer, 0)
            });
          }
          if (additionalAttributes?.["category"] !== "peer") {
            devices.length = 0;
            const senderIdentity = isLid && meLid ? (0, import_WABinary.jidEncode)((0, import_WABinary.jidDecode)(meLid)?.user, "lid", void 0) : (0, import_WABinary.jidEncode)((0, import_WABinary.jidDecode)(meId)?.user, "s.whatsapp.net", void 0);
            const sessionDevices = await getUSyncDevices([senderIdentity, jid], true, false);
            devices.push(...sessionDevices);
            logger.debug({
              deviceCount: devices.length,
              devices: devices.map((d) => `${d.user}:${d.device}@${(0, import_WABinary.jidDecode)(d.jid)?.server}`)
            }, "Device enumeration complete with unified addressing");
          }
        }
        const allRecipients = [];
        const meRecipients = [];
        const otherRecipients = [];
        for (const { jid: jid2 } of devices) {
          const isExactSenderDevice = jid2 === meId || meLid && jid2 === meLid;
          if (isExactSenderDevice) {
            logger.debug({ jid: jid2, meId, meLid }, "Skipping exact sender device (whatsmeow pattern)");
            continue;
          }
          if (isOwnDevice(jid2)) {
            meRecipients.push(jid2);
          } else {
            otherRecipients.push(jid2);
          }
          allRecipients.push(jid2);
        }
        const sessionError = await assertSessionsForSend(allRecipients);
        const [{ nodes: meNodes, shouldIncludeDeviceIdentity: s1 }, { nodes: otherNodes, shouldIncludeDeviceIdentity: s2 }] = await Promise.all([
          // For own devices: use DSM if available (1:1 chats only).
          // They only get a copy, unless they are the destination.
          createParticipantNodes(meRecipients, meMsg || message, extraAttrs, void 0, !!otherRecipients.length),
          createParticipantNodes(otherRecipients, message, extraAttrs, meMsg)
        ]).catch((err) => {
          throw sessionError ?? err;
        });
        participants.push(...meNodes);
        participants.push(...otherNodes);
        if (meRecipients.length > 0 || otherRecipients.length > 0) {
          extraAttrs["phash"] = (0, import_Utils.generateParticipantHashV2)([...meRecipients, ...otherRecipients]);
        }
        shouldIncludeDeviceIdentity = shouldIncludeDeviceIdentity || s1 || s2;
      }
      if (isRetryResend) {
        const isMe = isOwnDevice(participant.jid);
        let messageToSend = message;
        if (isGroupOrStatus) {
          let groupSenderIdentity;
          if (meLid && await signalRepository.hasSenderKey({ group: destinationJid, meId: meLid })) {
            groupSenderIdentity = meLid;
          } else if (await signalRepository.hasSenderKey({ group: destinationJid, meId })) {
            groupSenderIdentity = meId;
          }
          if (groupSenderIdentity) {
            try {
              const skdm = await signalRepository.getSenderKeyDistributionMessage({
                group: destinationJid,
                meId: groupSenderIdentity
              });
              messageToSend = {
                ...message,
                senderKeyDistributionMessage: {
                  groupId: destinationJid,
                  axolotlSenderKeyDistributionMessage: skdm
                }
              };
            } catch (err) {
              logger.warn({ err, jid: destinationJid }, "failed to build SKDM for retry, sending without it");
            }
          }
        }
        const encodedMessageToSend = isMe ? (0, import_Utils.encodeWAMessage)({
          deviceSentMessage: {
            destinationJid,
            message: messageToSend
          }
        }) : (0, import_Utils.encodeWAMessage)(messageToSend);
        await assertSessions([participant.jid]);
        const { type, ciphertext: encryptedContent } = await signalRepository.encryptMessage({
          data: encodedMessageToSend,
          jid: participant.jid
        });
        binaryNodeContent.push({
          tag: "enc",
          attrs: {
            v: "2",
            type,
            count: participant.count.toString(),
            // the same enc attributes as the first send; phash describes a fan-out, not this resend
            ...extraAttrs["mediatype"] ? { mediatype: extraAttrs["mediatype"] } : {},
            ...extraAttrs["decrypt-fail"] ? { "decrypt-fail": extraAttrs["decrypt-fail"] } : {}
          },
          content: encryptedContent
        });
      }
      if (participants.length) {
        if (additionalAttributes?.["category"] === "peer") {
          const peerNode = participants[0]?.content?.[0];
          if (peerNode) {
            binaryNodeContent.push(peerNode);
          }
        } else {
          binaryNodeContent.push({
            tag: "participants",
            attrs: {},
            content: participants
          });
        }
      }
      const stanza = {
        tag: "message",
        attrs: {
          id: msgId,
          to: destinationJid,
          type: getMessageType(message),
          ...additionalAttributes || {}
        },
        content: binaryNodeContent
      };
      if (participant) {
        if ((0, import_WABinary.isJidGroup)(destinationJid)) {
          stanza.attrs.to = destinationJid;
          stanza.attrs.participant = participant.jid;
        } else if (isOwnDevice(participant.jid)) {
          stanza.attrs.to = participant.jid;
          stanza.attrs.recipient = destinationJid;
        } else {
          stanza.attrs.to = participant.jid;
        }
      } else {
        stanza.attrs.to = destinationJid;
      }
      if (shouldIncludeDeviceIdentity) {
        ;
        stanza.content.push({
          tag: "device-identity",
          attrs: {},
          content: (0, import_Utils.encodeSignedDeviceIdentity)(authState.creds.account, true)
        });
        logger.debug({ jid }, "adding device identity");
      }
      if (!isNewsletter && !isRetryResend && reportingMessage?.messageContextInfo?.messageSecret && (0, import_reporting_utils.shouldIncludeReportingToken)(reportingMessage)) {
        try {
          const encoded = (0, import_Utils.encodeWAMessage)(reportingMessage);
          const reportingKey = {
            id: msgId,
            fromMe: true,
            remoteJid: destinationJid,
            participant: participant?.jid
          };
          const reportingNode = await (0, import_reporting_utils.getMessageReportingToken)(encoded, reportingMessage, reportingKey);
          if (reportingNode) {
            ;
            stanza.content.push(reportingNode);
            logger.trace({ jid }, "added reporting token to message");
          }
        } catch (error) {
          logger.warn({ jid, trace: error?.stack }, "failed to attach reporting token");
        }
      }
      const isPeerMessage = additionalAttributes?.["category"] === "peer";
      const is1on1Send = !isGroup && !isRetryResend && !isStatus && !isNewsletter && !isPeerMessage;
      const tcTokenJid = is1on1Send ? await (0, import_tc_token_utils.resolveTcTokenJid)(destinationJid, getLIDForPN) : destinationJid;
      const contactTcTokenData = is1on1Send ? await authState.keys.get("tctoken", [tcTokenJid]) : {};
      const existingTokenEntry = contactTcTokenData[tcTokenJid];
      let tcTokenBuffer = existingTokenEntry?.token;
      if (tcTokenBuffer?.length && (0, import_tc_token_utils.isTcTokenExpired)(existingTokenEntry?.timestamp)) {
        logger.debug({ jid: destinationJid, timestamp: existingTokenEntry?.timestamp }, "tctoken expired, clearing");
        tcTokenBuffer = void 0;
        const cleared = existingTokenEntry?.senderTimestamp !== void 0 ? { token: Buffer.alloc(0), senderTimestamp: existingTokenEntry.senderTimestamp } : null;
        try {
          await authState.keys.set({ tctoken: { [tcTokenJid]: cleared } });
        } catch (err) {
          logger.debug({ jid: destinationJid, err: err?.message }, "failed to persist tctoken expiry cleanup");
        }
      }
      if (tcTokenBuffer?.length && sock.serverProps.privacyTokenOn1to1) {
        ;
        stanza.content.push({
          tag: "tctoken",
          attrs: {},
          content: tcTokenBuffer
        });
      }
      if (additionalNodes && additionalNodes.length > 0) {
        ;
        stanza.content.push(...additionalNodes);
      }
      isGroupStatusSend = isGroup && (!!groupStatus || (0, import_Utils.hasGroupStatusWrapper)(message));
      if (isGroupStatusSend) {
        const content = stanza.content;
        const meta = content.find((node) => node.tag === "meta");
        if (meta) {
          meta.attrs.is_group_status = "true";
        } else {
          content.push({ tag: "meta", attrs: { is_group_status: "true" } });
        }
      }
      logger.debug({ msgId }, `sending message to ${participants.length} devices`);
      if (trackParentAck) {
        await sendWithAckTracking(stanza, !!awaitServerAck, true);
      } else {
        await sendNode(stanza);
      }
      if (senderKeyMemoryUpdate) {
        try {
          await authState.keys.transaction(async () => {
            const current = await authState.keys.get("sender-key-memory", [jid]);
            await authState.keys.set({
              "sender-key-memory": { [jid]: { ...current[jid], ...senderKeyMemoryUpdate } }
            });
          }, `sender-key-memory:${jid}`);
        } catch (err) {
          logger.warn({ msgId, err }, "message sent but sender-key delivery markers could not be saved");
        }
      }
      if (is1on1Send && !(0, import_Utils.normalizeMessageContent)(message)?.protocolMessage) {
        void (0, import_tc_token_utils.issueTcTokenIfNeeded)(tcTokenSocket, destinationJid, logger);
      }
      if (messageRetryManager && !participant) {
        messageRetryManager.addRecentMessage(destinationJid, msgId, message, { groupStatus: isGroupStatusSend });
      }
      if (revokedKey?.id) {
        void messageSecretStore.forget([{ ...revokedKey, remoteJid: destinationJid }]);
        messageRetryManager?.deleteRecentMessage(destinationJid, revokedKey.id);
      }
    })();
    return msgId;
  };
  const relayMessage = (jid, message, options) => {
    if ((0, import_WABinary.isJidGroup)(jid) || (0, import_WABinary.isJidStatusBroadcast)(jid)) {
      return groupRelayMutex.mutex(jid, () => relayMessageInternal(jid, message, options));
    }
    return relayMessageInternal(jid, message, options);
  };
  const resetGroupSenderKeyMemory = (jid) => groupRelayMutex.mutex(jid, () => authState.keys.transaction(async () => authState.keys.set({ "sender-key-memory": { [jid]: null } }), `sender-key-memory:${jid}`));
  const ackTimeout = config.defaultQueryTimeoutMs;
  const ackRetention = 2 * (ackTimeout || 6e4);
  const waitForAck = async (entry) => {
    if (!ackTimeout) {
      entry.cancelExpiry?.();
    }
    entry.waiters = (entry.waiters ?? 0) + 1;
    let ack;
    try {
      ack = await (0, import_Utils.promiseTimeout)(ackTimeout, (resolve) => {
        void entry.result.then(resolve);
      });
    } finally {
      entry.waiters--;
      if (!entry.waiters && entry.expired) {
        entry.finish();
      }
    }
    if (ack instanceof import_boom.Boom) {
      throw ack;
    }
    (0, import_WABinary.assertNodeErrorFree)(ack);
    if (ack.attrs.error) {
      throw new import_boom.Boom("Server rejected the message", { statusCode: Number(ack.attrs.error) || 502 });
    }
  };
  const sendWithAckTracking = async (stanza, mutation, trackParentAck) => {
    const jid = stanza.attrs.to;
    const key = messageAckKey(jid, stanza.attrs.id);
    const isNewsletter = (0, import_WABinary.isJidNewsletter)(jid);
    const pending = pendingMessageAcks.get(key);
    if (mutation && pending && !pending.mutation) {
      await waitForAck(pending);
    }
    if (pendingMessageAcks.has(key)) {
      if (!isNewsletter) {
        await sendNode(stanza);
        return;
      }
      throw new import_boom.Boom("A channel operation is already awaiting acknowledgement for this message", { statusCode: 409 });
    }
    if (isNewsletter && !mutation) {
      newsletterServerIds?.delete(key);
    }
    let response;
    let settled = false;
    let finish;
    const result = new Promise((resolve) => {
      finish = (ack) => {
        if (settled)
          return;
        settled = true;
        response = ack;
        clearTimeout(expiry);
        if (pendingMessageAcks.get(key) === entry) {
          pendingMessageAcks.delete(key);
        }
        resolve(ack ?? new import_boom.Boom(isNewsletter ? "Timed out waiting for a channel acknowledgement" : "Timed out waiting for a message acknowledgement", {
          statusCode: import_Types.DisconnectReason.timedOut
        }));
      };
    });
    const expire = () => {
      if (entry.waiters) {
        entry.expired = true;
      } else {
        finish();
      }
    };
    const expiry = trackParentAck && !ackTimeout ? void 0 : setTimeout(expire, ackRetention);
    expiry?.unref();
    const entry = { mutation, result, finish, cancelExpiry: () => clearTimeout(expiry) };
    pendingMessageAcks.set(key, entry);
    try {
      const sending = sendNode(stanza);
      await (mutation ? Promise.all([sending, waitForAck(entry)]) : sending);
    } catch (err) {
      const retainMutation = mutation && err instanceof import_boom.Boom && err.output.statusCode === import_Types.DisconnectReason.timedOut;
      if (!retainMutation && pendingMessageAcks.get(key) === entry) {
        finish();
      }
      throw err;
    }
    if (response && !(response instanceof import_boom.Boom) && !response.attrs.error && !(0, import_WABinary.getBinaryNodeChild)(response, "error")) {
      return response.attrs.server_id;
    }
  };
  const getMessageType = (message) => {
    const normalizedMessage = (0, import_Utils.normalizeMessageContent)(message);
    if (!normalizedMessage)
      return "text";
    if (normalizedMessage.reactionMessage || normalizedMessage.encReactionMessage) {
      return "reaction";
    }
    if (normalizedMessage.pollCreationMessage || normalizedMessage.pollCreationMessageV2 || normalizedMessage.pollCreationMessageV3 || normalizedMessage.pollCreationMessageV5 || normalizedMessage.pollCreationMessageV6 || normalizedMessage.pollUpdateMessage) {
      return "poll";
    }
    if (normalizedMessage.eventMessage) {
      return "event";
    }
    if (getMediaType(normalizedMessage) !== "") {
      return "media";
    }
    return "text";
  };
  const getMediaType = (message) => {
    if (message.albumMessage) {
      return "collection";
    } else if (message.imageMessage) {
      return "image";
    } else if (message.videoMessage) {
      return message.videoMessage.gifPlayback ? "gif" : "video";
    } else if (message.audioMessage) {
      return message.audioMessage.ptt ? "ptt" : "audio";
    } else if (message.contactMessage) {
      return "vcard";
    } else if (message.documentMessage) {
      return "document";
    } else if (message.contactsArrayMessage) {
      return "contact_array";
    } else if (message.liveLocationMessage) {
      return "livelocation";
    } else if (message.stickerMessage) {
      return "sticker";
    } else if (message.listMessage) {
      return "list";
    } else if (message.listResponseMessage) {
      return "list_response";
    } else if (message.buttonsResponseMessage) {
      return "buttons_response";
    } else if (message.orderMessage) {
      return "order";
    } else if (message.productMessage) {
      return "product";
    } else if (message.interactiveResponseMessage) {
      return "native_flow_response";
    } else if (message.groupInviteMessage) {
      return "url";
    } else if (message.messageHistoryBundle) {
      return "group_history";
    }
    return "";
  };
  const issuePrivacyTokens = async (jids, timestamp) => {
    const t = (timestamp ?? (0, import_Utils.unixTimestampSeconds)()).toString();
    const result = await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "set",
        xmlns: "privacy"
      },
      content: [
        {
          tag: "tokens",
          attrs: {},
          content: jids.map((jid) => ({
            tag: "token",
            attrs: {
              jid: (0, import_WABinary.jidNormalizedUser)(jid),
              t,
              type: "trusted_contact"
            }
          }))
        }
      ]
    });
    return result;
  };
  const tcTokenSocket = { authState, signalRepository, serverProps: sock.serverProps, issuePrivacyTokens };
  const waUploadToServer = (0, import_Utils.getWAUploadToServer)(config, refreshMediaConn);
  const waitForMsgMediaUpdate = (0, import_Utils.bindWaitForEvent)(ev, "messages.media-update");
  const clearMessageAcks = () => {
    const error = new import_boom.Boom("Connection Closed", { statusCode: import_Types.DisconnectReason.connectionClosed });
    for (const pending of pendingMessageAcks.values()) {
      pending.finish(error);
    }
  };
  registerConnectionEndHandler(clearMessageAcks);
  registerSocketEndHandler(() => {
    clearMessageAcks();
    if (!config.userDevicesCache && userDevicesCache.close) {
      userDevicesCache.close();
    }
    if (messageRetryManager) {
      messageRetryManager.clear();
    }
  });
  const emitOwnMessage = (fullMsg) => {
    if (config.emitOwnEvents) {
      process.nextTick(() => (0, import_Utils.runDetached)(() => (
        // Stage 10: keyed-mutex variant. The upsert is a
        // per-chat operation (appends to that chat's
        // history projection), so we acquire under the
        // outgoing chat's remoteJid — same key the
        // inbound receive path uses, ensuring upsertMessage
        // ordering stays consistent with any concurrent
        // inbound message for the same chat.
        messageMutex.mutex(fullMsg.key.remoteJid ?? "__no-chat__", () => upsertMessage(fullMsg, "append"))
      ), logger, { op: "emitOwnEvents.upsertMessage", msgId: fullMsg.key.id }));
    }
  };
  const sendGroupHistory = async (groupJid, receivers, messages, options = {}) => {
    if (!(0, import_WABinary.isJidGroup)(groupJid)) {
      throw new import_boom.Boom("group history can only be sent to a group", { statusCode: 400 });
    }
    if (!receivers.length) {
      throw new import_boom.Boom("no history receivers given", { statusCode: 400 });
    }
    const cachedMeta = cachedGroupMetadata ? await cachedGroupMetadata(groupJid) : void 0;
    const resolvesAll = (participants) => receivers.every((receiver) => resolveGroupDirectRecipients([receiver], participants).length > 0);
    const groupData = Array.isArray(cachedMeta?.participants) && resolvesAll(cachedMeta.participants) ? cachedMeta : await groupMetadata(groupJid);
    const historyReceivers = resolveGroupDirectRecipients(receivers, groupData?.participants || []);
    if (!historyReceivers.length) {
      throw new import_boom.Boom("none of the receivers is a participant of the group", { statusCode: 400 });
    }
    if (options.timeLimitSeconds !== void 0 && !(Number.isFinite(options.timeLimitSeconds) && options.timeLimitSeconds > 0)) {
      throw new import_boom.Boom("timeLimitSeconds must be a positive number", { statusCode: 400 });
    }
    const timeLimitSeconds = Math.min(options.timeLimitSeconds ?? import_group_history.GROUP_HISTORY_TIME_LIMIT_SECONDS, import_group_history.GROUP_HISTORY_TIME_LIMIT_SECONDS);
    const selectionNow = (0, import_Utils.unixTimestampSeconds)();
    const selected = (0, import_group_history.selectGroupHistoryMessages)(groupJid, messages, {
      now: selectionNow,
      limit: options.limit,
      timeLimitSeconds
    });
    if (!selected.length) {
      throw new import_boom.Boom("none of the messages can be shared as group history", { statusCode: 400 });
    }
    const pins = (0, import_group_history.selectOutOfWindowPinnedMessages)(groupJid, options.pinnedMessages || [], selected, {
      now: selectionNow,
      timeLimitSeconds
    });
    const bundledById = /* @__PURE__ */ new Map();
    for (const { key } of [...selected, ...pins]) {
      if (!key.id)
        continue;
      const sameId = bundledById.get(key.id);
      if (sameId)
        sameId.push(key);
      else
        bundledById.set(key.id, [key]);
    }
    const sameAuthor = (a, b) => a.fromMe || b.fromMe ? !!a.fromMe === !!b.fromMe : !!a.participant && (0, import_WABinary.areJidsSameUser)(a.participant, b.participant || void 0);
    const hasBundledParent = (parent) => {
      const candidates = parent?.id ? bundledById.get(parent.id) : void 0;
      if (!parent || !candidates)
        return false;
      if (parent.fromMe || parent.participant)
        return candidates.some((key) => sameAuthor(key, parent));
      return candidates.length === 1;
    };
    const comments = (options.commentMessages || []).filter((msg) => !!msg.key?.id && !!msg.key.remoteJid && (0, import_WABinary.jidNormalizedUser)(msg.key.remoteJid) === (0, import_WABinary.jidNormalizedUser)(groupJid) && !(0, import_group_history.isExpiredDisappearingMessage)(msg, selectionNow) && hasBundledParent(msg.commentMetadata?.commentParentKey));
    const theme = options.themeMessage?.key?.remoteJid && (0, import_WABinary.jidNormalizedUser)(options.themeMessage.key.remoteJid) === (0, import_WABinary.jidNormalizedUser)(groupJid) && !(0, import_group_history.isExpiredDisappearingMessage)(options.themeMessage, selectionNow) ? options.themeMessage : void 0;
    const pollLists = (0, import_group_history.buildPollAddOptionLists)(selected, options.pollAddOptionMessages || [], selectionNow);
    const recordCount = selected.length + pins.length + comments.length + (theme ? 1 : 0) + pollLists.reduce((total, list) => total + 1 + list.messages.length, 0);
    if (recordCount > import_group_history.GROUP_HISTORY_MAX_RECORDS) {
      throw new import_boom.Boom("group history bundle has too many records", { statusCode: 413 });
    }
    const encodedHistory = (0, import_group_history.encodeGroupHistory)({
      messages: selected.map(import_group_history.toGroupHistoryWebMessageInfo),
      ...pins.length ? { outOfWindowPinnedMessages: pins.map(import_group_history.toGroupHistoryWebMessageInfo) } : {},
      ...comments.length ? { commentMessages: comments.map(import_group_history.toGroupHistoryWebMessageInfo) } : {},
      ...theme ? { themeMessage: (0, import_group_history.toGroupHistoryWebMessageInfo)(theme) } : {},
      ...pollLists.length ? { uncountedAssociatedMessageLists: pollLists } : {}
    });
    if (encodedHistory.length > import_group_history.GROUP_HISTORY_MAX_INFLATED_BYTES) {
      throw new import_boom.Boom("group history bundle is too large", { statusCode: 413 });
    }
    const plaintext = (0, import_group_history.compressGroupHistory)(encodedHistory);
    if (plaintext.length + 26 > import_group_history.GROUP_HISTORY_MAX_DOWNLOAD_BYTES) {
      throw new import_boom.Boom("group history bundle is too large", { statusCode: 413 });
    }
    const { mediaKey, encFilePath, fileSha256, fileEncSha256 } = await (0, import_messages_media.encryptedStream)(plaintext, "group-history", {
      logger
    });
    let directPath;
    try {
      const uploadNow = (0, import_Utils.unixTimestampSeconds)();
      const bundledRecords = [
        ...selected,
        ...pins,
        ...comments,
        ...theme ? [theme] : [],
        ...pollLists.flatMap((list) => list.messages)
      ];
      if (bundledRecords.some((msg) => (0, import_group_history.isExpiredDisappearingMessage)(msg, uploadNow))) {
        throw new import_boom.Boom("a bundled message expired while the bundle was built", { statusCode: 409 });
      }
      ;
      ({ directPath } = await waUploadToServer(encFilePath, {
        mediaType: "group-history",
        fileEncSha256B64: fileEncSha256.toString("base64"),
        timeoutMs: options.mediaUploadTimeoutMs
      }));
    } finally {
      await import_fs.promises.unlink(encFilePath).catch(() => {
      });
    }
    if (!directPath) {
      throw new import_boom.Boom("group history upload returned no direct path", { statusCode: 502 });
    }
    const metadata = {
      historyReceivers,
      // the timestamp of the oldest bundled message
      oldestMessageTimestampInWindow: (0, import_Utils.toNumber)(selected[selected.length - 1].messageTimestamp),
      messageCount: selected.length
    };
    const userJid = authState.creds.me.id;
    const bundleSecret = (0, import_crypto.randomBytes)(32);
    const reportingNode = (0, import_group_history.buildGroupHistoryReportingNode)((0, import_group_history.generateGroupHistoryReportingTokens)(encodedHistory, bundleSecret, (0, import_WABinary.jidNormalizedUser)(authState.creds.me?.lid || userJid), groupJid));
    const bundle = (0, import_Utils.generateWAMessageFromContent)(groupJid, {
      messageHistoryBundle: {
        mimetype: import_group_history.GROUP_HISTORY_MIMETYPE,
        fileSha256,
        fileEncSha256,
        mediaKey,
        directPath,
        mediaKeyTimestamp: (0, import_Utils.unixTimestampSeconds)(),
        messageHistoryMetadata: metadata
      },
      messageContextInfo: { messageSecret: bundleSecret }
    }, { userJid });
    const sendNotice = options.sendNotice !== false;
    await relayMessageInternal(groupJid, bundle.message, {
      messageId: bundle.key.id,
      groupDirectReceivers: historyReceivers,
      additionalNodes: reportingNode ? [reportingNode] : void 0,
      awaitServerAck: sendNotice
    });
    if (sendNotice) {
      bundle.status = import_protococktail.proto.WebMessageInfo.Status.SERVER_ACK;
    }
    emitOwnMessage(bundle);
    const result = { bundle, sharedMessageKeys: selected.map((msg) => msg.key) };
    if (!sendNotice) {
      return result;
    }
    const notice = (0, import_Utils.generateWAMessageFromContent)(groupJid, { messageHistoryNotice: { messageHistoryMetadata: metadata } }, { userJid });
    try {
      await relayMessage(groupJid, notice.message, { messageId: notice.key.id });
    } catch (err) {
      logger.warn({ err, group: groupJid, bundle: bundle.key.id }, "failed to send the group history notice");
      result.noticeError = err instanceof Error ? err : new Error(String(err));
      return result;
    }
    emitOwnMessage(notice);
    result.notice = notice;
    return result;
  };
  const downloadMediaMessageWithHost = (...[message, type, options, ctx]) => (0, import_Utils.downloadMediaMessage)(message, type, { host: getMediaHost(), ...options }, ctx);
  const downloadContentFromMessageWithHost = (message, type, opts = {}) => (0, import_Utils.downloadContentFromMessage)(message, type, { host: getMediaHost(), ...opts });
  return {
    ...sock,
    userDevicesCache,
    devicesMutex,
    issuePrivacyTokens,
    assertSessions,
    relayMessage,
    sendGroupHistory,
    resetGroupSenderKeyMemory,
    sendReceipt,
    sendReceipts,
    readMessages,
    refreshMediaConn,
    // `getMediaHost` is already re-exported from the base socket via
    // the `...sock` spread above. Keeping the explicit re-export here
    // so the typed return shape from this layer is unchanged.
    getMediaHost,
    /** Build a media URL using the socket's current `media_conn` host. */
    getMediaUrl: (directPath) => (0, import_Utils.getUrlFromDirectPath)(directPath, getMediaHost()),
    /**
     * Download a media message via the per-socket `media_conn` host. Same
     * signature as the standalone utility; pass `options.host` to
     * override the auto-injected default.
     */
    downloadMediaMessage: downloadMediaMessageWithHost,
    /**
     * Lower-level helper if you already have a `DownloadableMessage`
     * (e.g. extracted from a quoted message). Auto-injects the
     * socket's `mediaHost`.
     */
    downloadContentFromMessage: downloadContentFromMessageWithHost,
    waUploadToServer,
    fetchPrivacySettings,
    sendPeerDataOperationMessage,
    createParticipantNodes,
    getUSyncDevices,
    messageRetryManager,
    updateMemberLabel,
    updateMediaMessage: async (message) => {
      const content = (0, import_Utils.assertMediaContent)(message.message);
      const mediaKey = content.mediaKey;
      const meId = authState.creds.me.id;
      const node = (0, import_Utils.encryptMediaRetryRequest)(message.key, mediaKey, meId);
      let error = void 0;
      await Promise.all([
        sendNode(node),
        waitForMsgMediaUpdate(async (update) => {
          const result = update.find((c) => c.key.id === message.key.id);
          if (result) {
            if (result.error) {
              error = result.error;
            } else {
              try {
                const media = (0, import_Utils.decryptMediaRetryData)(result.media, mediaKey, result.key.id);
                if (media.result !== import_protococktail.proto.MediaRetryNotification.ResultType.SUCCESS) {
                  const resultStr = import_protococktail.proto.MediaRetryNotification.ResultType[media.result];
                  throw new import_boom.Boom(`Media re-upload failed by device (${resultStr})`, {
                    data: media,
                    statusCode: (0, import_Utils.getStatusCodeForMediaRetry)(media.result) || 404
                  });
                }
                content.directPath = media.directPath;
                content.url = (0, import_Utils.getUrlFromDirectPath)(content.directPath, getMediaHost());
                logger.debug({ directPath: media.directPath, key: result.key }, "media update successful");
              } catch (err) {
                error = err;
              }
            }
            return true;
          }
        })
      ]);
      if (error) {
        throw error;
      }
      ev.emit("messages.update", [{ key: message.key, update: { message: message.message } }]);
      return message;
    },
    sendMessage: async (jid, content, options = {}) => {
      const userJid = authState.creds.me.id;
      if (typeof content === "object" && "disappearingMessagesInChat" in content && typeof content["disappearingMessagesInChat"] !== "undefined" && (0, import_WABinary.isJidGroup)(jid)) {
        const { disappearingMessagesInChat } = content;
        const value = typeof disappearingMessagesInChat === "boolean" ? disappearingMessagesInChat ? import_Defaults.WA_DEFAULT_EPHEMERAL : 0 : disappearingMessagesInChat;
        await groupToggleEphemeral(jid, value);
      } else {
        const isDeleteMsg = "delete" in content && !!content.delete;
        const isEditMsg = "edit" in content && !!content.edit;
        if (options.groupStatus && !(0, import_WABinary.isJidGroup)(jid)) {
          throw new import_boom.Boom("Group statuses can only be sent to a group", { statusCode: 400 });
        }
        const statusMentions = [...new Set(options.statusMentions ?? [])];
        if (statusMentions.length) {
          if (!(0, import_WABinary.isJidStatusBroadcast)(jid)) {
            throw new import_boom.Boom("Status mentions can only be sent with a status@broadcast status", { statusCode: 400 });
          }
          const invalid = statusMentions.filter((target) => !(0, import_WABinary.isJidGroup)(target) && !(0, import_WABinary.isPnUser)(target) && !(0, import_WABinary.isLidUser)(target));
          if (invalid.length) {
            throw new import_boom.Boom(`Status mentions must be user or group JIDs: ${invalid.join(", ")}`, { statusCode: 400 });
          }
          if (statusMentions.length > import_Utils.MAX_STATUS_MENTIONS) {
            throw new import_boom.Boom(`A status can mention at most ${import_Utils.MAX_STATUS_MENTIONS} users or groups`, {
              statusCode: 400
            });
          }
        }
        const association = "association" in content ? content.association : void 0;
        const albumParentKey = "albumParentKey" in content ? content.albumParentKey : void 0;
        if (association && albumParentKey) {
          throw new import_boom.Boom("Use either association or albumParentKey", { statusCode: 400 });
        }
        const parent = association?.parent;
        const parentKey = parent ? "key" in parent ? parent.key : parent : albumParentKey;
        let associationType;
        if (association) {
          const { type } = association;
          const isImage = "image" in content;
          const isVideo = "video" in content;
          const expectedContent = type === "HD" ? !isImage && !isVideo && "image or video" : type.endsWith("_VIDEO_DUAL_UPLOAD") ? !isVideo && "video" : (type === "MEDIA_POLL" || type.endsWith("_IMAGE_DUAL_UPLOAD")) && !isImage && "image";
          if (expectedContent) {
            throw new import_boom.Boom(`Association type ${type} requires ${expectedContent} content`, { statusCode: 400 });
          }
          const name = type === "HD" ? isImage ? "HD_IMAGE_DUAL_UPLOAD" : "HD_VIDEO_DUAL_UPLOAD" : type;
          if (!Object.prototype.hasOwnProperty.call(import_MessageAssociation.messageAssociationTypes, name)) {
            throw new import_boom.Boom(`Unknown association type ${type}`, { statusCode: 400 });
          }
          associationType = import_MessageAssociation.messageAssociationTypes[name];
          if ((associationType === AssociationType.HD_IMAGE_DUAL_UPLOAD || associationType === AssociationType.HD_VIDEO_DUAL_UPLOAD || associationType === AssociationType.HEVC_VIDEO_DUAL_UPLOAD) && (isEditMsg || "viewOnce" in content && content.viewOnce || options.broadcast || (0, import_WABinary.isJidBroadcast)(jid) || "video" in content && (content.ptv || content.gifPlayback))) {
            throw new import_boom.Boom(`Association type ${type} requires a regular ${isImage ? "image" : "video"}`, {
              statusCode: 400
            });
          }
        }
        const newsletterTarget = (0, import_WABinary.isJidNewsletter)(jid) ? isDeleteMsg ? content.delete : isEditMsg ? content.edit : void 0 : void 0;
        const targetJid = newsletterTarget?.remoteJid;
        if (typeof targetJid === "string" && (0, import_WABinary.jidNormalizedUser)(targetJid) !== (0, import_WABinary.jidNormalizedUser)(jid)) {
          throw new import_boom.Boom("Channel mutation key must match the destination channel", { statusCode: 400 });
        }
        const newsletterTargetId = newsletterTarget?.id;
        if (newsletterTarget && !newsletterTargetId) {
          throw new import_boom.Boom("Channel edits and deletes require the original message ID", { statusCode: 400 });
        }
        if (newsletterTargetId && isDeleteMsg && !newsletterTarget?.server_id && !newsletterServerIds?.get(newsletterAckKey(jid, newsletterTargetId))) {
          throw new import_boom.Boom("Channel deletes require the original server ID (server_id). Wait for the ACK or use the key from messages.update.", { statusCode: 400 });
        }
        const generationOptions = {
          logger,
          userJid,
          getUrlInfo: (text) => (0, import_link_preview.getUrlInfo)(text, {
            thumbnailWidth: linkPreviewImageThumbnailWidth,
            fetchOpts: {
              timeout: 3e3,
              ...httpRequestOptions || {}
            },
            logger,
            uploadImage: generateHighQualityLinkPreview ? waUploadToServer : void 0
          }),
          //TODO: CACHE
          getProfilePicUrl: sock.profilePictureUrl,
          getCallLink: sock.createCallLink,
          upload: waUploadToServer,
          mediaCache: config.mediaCache,
          options: config.options,
          messageId: (0, import_Utils.generateMessageIDV2)(sock.user?.id),
          ...options
        };
        if (!albumParentKey && associationType !== AssociationType.MEDIA_ALBUM && parentKey?.id && parentKey.fromMe !== false) {
          const pending = pendingMessageAcks.get(messageAckKey(parentKey.remoteJid ?? jid, parentKey.id));
          if (pending && !pending.mutation) {
            await waitForAck(pending);
          }
        }
        const fullMsg = await (0, import_Utils.generateWAMessage)(jid, content, generationOptions);
        if (associationType !== void 0 && parentKey) {
          associateMessage(fullMsg, associationType, parentKey, !!newsletterTargetId, jid);
        }
        const isEventMsg = "event" in content && !!content.event;
        const isPinMsg = "pin" in content && !!content.pin;
        const isPollMessage = "poll" in content && !!content.poll;
        const additionalAttributes = {};
        const additionalNodes = [];
        if (newsletterTargetId) {
          await relayMessageInternal(jid, isDeleteMsg ? {} : fullMsg.message.protocolMessage.editedMessage, {
            messageId: newsletterTargetId,
            newsletterSubscriberOnly: options.newsletterSubscriberOnly,
            newsletterMutation: isDeleteMsg ? "revoke" : "edit"
          });
          emitOwnMessage(fullMsg);
          return fullMsg;
        } else if (isDeleteMsg) {
          if ((0, import_WABinary.isJidGroup)(content.delete?.remoteJid) && !content.delete?.fromMe) {
            additionalAttributes.edit = "8";
          } else {
            additionalAttributes.edit = "7";
          }
        } else if (isEditMsg) {
          additionalAttributes.edit = "1";
        } else if (isPinMsg) {
          additionalAttributes.edit = "2";
        } else if (isPollMessage) {
          additionalNodes.push({
            tag: "meta",
            attrs: {
              polltype: "creation"
            }
          });
        } else if (isEventMsg) {
          additionalNodes.push({
            tag: "meta",
            attrs: {
              event_type: "creation"
            }
          });
        }
        const bizNode = (0, import_interactive_messages.getBizNodeForMessage)(fullMsg.message);
        if (bizNode) {
          additionalNodes.push(bizNode);
        }
        if (statusMentions.length) {
          additionalNodes.push({
            tag: "meta",
            attrs: {},
            content: [
              {
                tag: "mentioned_users",
                attrs: {},
                content: statusMentions.map((target) => ({ tag: "to", attrs: { jid: target } }))
              }
            ]
          });
        }
        await relayMessageInternal(jid, fullMsg.message, {
          messageId: fullMsg.key.id,
          useCachedGroupMetadata: options.useCachedGroupMetadata,
          newsletterSubscriberOnly: options.newsletterSubscriberOnly,
          additionalAttributes,
          statusJidList: options.statusJidList,
          groupStatus: options.groupStatus,
          additionalNodes,
          newsletterMessage: fullMsg
        });
        emitOwnMessage(fullMsg);
        if (statusMentions.length) {
          await sendStatusMentionNotices(fullMsg.key, statusMentions);
        }
        return fullMsg;
      }
    }
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeMessagesSocket,
  messageAckKey,
  newsletterAckKey
});
