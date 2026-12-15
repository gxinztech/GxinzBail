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
var legacy_crypto_exports = {};
__export(legacy_crypto_exports, {
  calculateMAC: () => calculateMAC,
  calculateSignature: () => calculateSignature,
  decrypt: () => decrypt,
  deriveSecrets: () => deriveSecrets,
  encrypt: () => encrypt,
  generateKeyPair: () => generateKeyPair,
  verifySignature: () => verifySignature,
  warnDeprecatedGroupModules: () => warnDeprecatedGroupModules
});
module.exports = __toCommonJS(legacy_crypto_exports);
var import_crypto = require("libsignal/crypto");
var import_curve = require("libsignal/curve");
const toBuffer = (bytes) => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
let warned = false;
const warnDeprecatedGroupModules = () => {
  if (warned)
    return;
  warned = true;
  process.emitWarning("baileys/lib/Signal/Group is deprecated and will be removed in the next major. Group encryption now runs in baileys-core; use the socket's signalRepository (encryptGroupMessage, decryptGroupMessage, processSenderKeyDistributionMessage) instead.", { type: "DeprecationWarning", code: "BAILEYS_SIGNAL_GROUP" });
};
warnDeprecatedGroupModules();
function encrypt(key, data, iv) {
  return toBuffer((0, import_crypto.aesCbcEncrypt)(key, data, iv));
}
function decrypt(key, data, iv) {
  return toBuffer((0, import_crypto.aesCbcDecrypt)(key, data, iv));
}
function calculateMAC(key, data) {
  return toBuffer((0, import_crypto.hmacSha256)(key, data));
}
function deriveSecrets(input, salt, info, chunks = 3) {
  if (chunks < 1 || chunks > 3)
    throw new Error("chunks must be between 1 and 3");
  return (0, import_crypto.deriveSecrets)(input, salt, info, chunks).map(toBuffer);
}
function generateKeyPair() {
  const pair = (0, import_curve.generateKeyPair)();
  return { pubKey: toBuffer(pair.public), privKey: toBuffer(pair.private) };
}
function calculateSignature(privKey, message) {
  return toBuffer((0, import_curve.calculateSignature)(privKey, message));
}
function verifySignature(pubKey, message, signature) {
  return (0, import_curve.verifySignature)(pubKey, message, signature);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  calculateMAC,
  calculateSignature,
  decrypt,
  deriveSecrets,
  encrypt,
  generateKeyPair,
  verifySignature,
  warnDeprecatedGroupModules
});
