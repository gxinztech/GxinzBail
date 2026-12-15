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
var message_secret_crypto_exports = {};
__export(message_secret_crypto_exports, {
  messageSecretCrypto: () => messageSecretCrypto,
  nodeMessageSecretCrypto: () => nodeMessageSecretCrypto,
  wasmMessageSecretCrypto: () => wasmMessageSecretCrypto
});
module.exports = __toCommonJS(message_secret_crypto_exports);
var bridge = __toESM(require("baileys-core"));
var import_crypto = require("crypto");
const GCM_IV_LENGTH = 12;
const GCM_TAG_LENGTH = 16;
const MESSAGE_SECRET_LENGTH = 32;
const BOT_MESSAGE_INFO = "Bot Message";
const AAD_USE_CASES = /* @__PURE__ */ new Set(["Poll Vote", "Event Response"]);
const assertSecret = (secret) => {
  if (secret.length !== MESSAGE_SECRET_LENGTH) {
    throw new Error(`invalid messageSecret size: expected ${MESSAGE_SECRET_LENGTH}, got ${secret.length}`);
  }
};
const assertEnvelope = (iv, payload) => {
  if (iv.length !== GCM_IV_LENGTH) {
    throw new Error(`invalid IV size: expected ${GCM_IV_LENGTH}, got ${iv.length}`);
  }
  if (payload.length < GCM_TAG_LENGTH) {
    throw new Error(`encrypted payload too short: need at least ${GCM_TAG_LENGTH} bytes, got ${payload.length}`);
  }
};
const hkdf32 = (ikm, info) => new Uint8Array((0, import_crypto.hkdfSync)("sha256", ikm, Buffer.alloc(32), Buffer.from(info), 32));
const gcmSeal = (key, iv, aad, plaintext) => {
  const cipher = (0, import_crypto.createCipheriv)("aes-256-gcm", key, iv);
  if (aad)
    cipher.setAAD(Buffer.from(aad));
  return new Uint8Array(Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]));
};
const gcmOpen = (key, iv, aad, payload) => {
  const decipher = (0, import_crypto.createDecipheriv)("aes-256-gcm", key, iv);
  decipher.setAuthTag(payload.subarray(payload.length - GCM_TAG_LENGTH));
  if (aad)
    decipher.setAAD(Buffer.from(aad));
  return new Uint8Array(Buffer.concat([decipher.update(payload.subarray(0, payload.length - GCM_TAG_LENGTH)), decipher.final()]));
};
const addonAad = (useCase, stanzaId, addonSender) => AAD_USE_CASES.has(useCase) ? `${stanzaId}\0${addonSender}` : "";
const nodeMessageSecretCrypto = {
  deriveAddonKey(messageSecret, stanzaId, originalSender, addonSender, useCase) {
    assertSecret(messageSecret);
    return hkdf32(messageSecret, stanzaId + originalSender + addonSender + useCase);
  },
  encryptAddon(plaintext, messageSecret, iv, stanzaId, { originalSender, addonSender }, useCase) {
    if (iv.length !== GCM_IV_LENGTH) {
      throw new Error(`invalid IV size: expected ${GCM_IV_LENGTH}, got ${iv.length}`);
    }
    const key = this.deriveAddonKey(messageSecret, stanzaId, originalSender, addonSender, useCase);
    return gcmSeal(key, iv, addonAad(useCase, stanzaId, addonSender), plaintext);
  },
  decryptAddon(encPayload, iv, messageSecret, stanzaId, candidates, useCase) {
    assertEnvelope(iv, encPayload);
    assertSecret(messageSecret);
    if (!candidates.length)
      throw new Error("no JID candidates supplied");
    for (const [index, { originalSender, addonSender }] of candidates.entries()) {
      const key = this.deriveAddonKey(messageSecret, stanzaId, originalSender, addonSender, useCase);
      try {
        return { plaintext: gcmOpen(key, iv, addonAad(useCase, stanzaId, addonSender), encPayload), index };
      } catch {
      }
    }
    throw new Error("GCM tag verification failed");
  },
  deriveBotMessageKey(messageSecret, { msgId, targetSender, botJid }) {
    assertSecret(messageSecret);
    return hkdf32(hkdf32(messageSecret, BOT_MESSAGE_INFO), msgId + targetSender + botJid);
  },
  encryptBotMessage(plaintext, messageSecret, iv, candidate) {
    if (iv.length !== GCM_IV_LENGTH) {
      throw new Error(`invalid IV size: expected ${GCM_IV_LENGTH}, got ${iv.length}`);
    }
    const key = this.deriveBotMessageKey(messageSecret, candidate);
    return gcmSeal(key, iv, `${candidate.msgId}\0${candidate.botJid}`, plaintext);
  },
  decryptBotMessage(encPayload, iv, messageSecret, candidates) {
    assertEnvelope(iv, encPayload);
    assertSecret(messageSecret);
    if (!candidates.length)
      throw new Error("no JID candidates supplied");
    for (const [index, candidate] of candidates.entries()) {
      const key = this.deriveBotMessageKey(messageSecret, candidate);
      try {
        return { plaintext: gcmOpen(key, iv, `${candidate.msgId}\0${candidate.botJid}`, encPayload), index };
      } catch {
      }
    }
    throw new Error("GCM tag verification failed");
  }
};
const takeResult = (result) => {
  try {
    return { plaintext: result.plaintext, index: result.index };
  } finally {
    result.free?.();
  }
};
const makeWasmMessageSecretCrypto = (wasm) => ({
  deriveAddonKey: (messageSecret, stanzaId, originalSender, addonSender, useCase) => wasm.deriveAddonKey(messageSecret, stanzaId, originalSender, addonSender, useCase),
  encryptAddon: (plaintext, messageSecret, iv, stanzaId, { originalSender, addonSender }, useCase) => wasm.encryptAddon(plaintext, messageSecret, iv, stanzaId, originalSender, addonSender, useCase),
  decryptAddon: (encPayload, iv, messageSecret, stanzaId, candidates, useCase) => takeResult(wasm.decryptAddonWithCandidates(encPayload, iv, messageSecret, stanzaId, useCase, candidates.map((c) => c.originalSender), candidates.map((c) => c.addonSender))),
  deriveBotMessageKey: (messageSecret, { msgId, targetSender, botJid }) => wasm.deriveBotMessageKey(messageSecret, msgId, targetSender, botJid),
  encryptBotMessage: (plaintext, messageSecret, iv, { msgId, targetSender, botJid }) => wasm.encryptBotMessage(plaintext, messageSecret, iv, msgId, targetSender, botJid),
  decryptBotMessage: (encPayload, iv, messageSecret, candidates) => takeResult(wasm.decryptBotMessageWithCandidates(encPayload, iv, messageSecret, candidates.map((c) => c.msgId), candidates.map((c) => c.targetSender), candidates.map((c) => c.botJid)))
});
const bridgeExports = bridge;
const hasBridgeMessageSecret = (exports2) => typeof exports2.deriveAddonKey === "function" && typeof exports2.encryptAddon === "function" && typeof exports2.decryptAddonWithCandidates === "function" && typeof exports2.deriveBotMessageKey === "function" && typeof exports2.encryptBotMessage === "function" && typeof exports2.decryptBotMessageWithCandidates === "function";
const wasmMessageSecretCrypto = hasBridgeMessageSecret(bridgeExports) ? makeWasmMessageSecretCrypto(bridgeExports) : void 0;
const messageSecretCrypto = wasmMessageSecretCrypto ?? nodeMessageSecretCrypto;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  messageSecretCrypto,
  nodeMessageSecretCrypto,
  wasmMessageSecretCrypto
});
