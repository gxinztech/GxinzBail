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
var tc_token_utils_exports = {};
__export(tc_token_utils_exports, {
  TC_TOKEN_INDEX_KEY: () => TC_TOKEN_INDEX_KEY,
  buildMergedTcTokenIndexWrite: () => buildMergedTcTokenIndexWrite,
  buildTcTokenFromJid: () => buildTcTokenFromJid,
  commitTcTokenWithIndex: () => commitTcTokenWithIndex,
  isTcTokenExpired: () => isTcTokenExpired,
  issueTcTokenIfNeeded: () => issueTcTokenIfNeeded,
  readTcToken: () => readTcToken,
  readTcTokenIndex: () => readTcTokenIndex,
  resolveIssuanceJid: () => resolveIssuanceJid,
  resolveTcTokenJid: () => resolveTcTokenJid,
  shouldSendNewTcToken: () => shouldSendNewTcToken,
  storeTcTokensFromIqResult: () => storeTcTokensFromIqResult
});
module.exports = __toCommonJS(tc_token_utils_exports);
var import_WABinary = require("../WABinary/index.js");
var import_generics = require("./generics.js");
const BOT_PHONE_REGEX = /^1313555\d{4}$|^131655500\d{2}$/;
function isRegularUser(jid) {
  const user = (0, import_WABinary.jidDecode)(jid)?.user;
  if (!jid || !user)
    return false;
  if (user === "0")
    return false;
  if (BOT_PHONE_REGEX.test(user))
    return false;
  if ((0, import_WABinary.isJidMetaAI)(jid))
    return false;
  return !!((0, import_WABinary.isPnUser)(jid) || (0, import_WABinary.isLidUser)(jid) || (0, import_WABinary.isHostedPnUser)(jid) || (0, import_WABinary.isHostedLidUser)(jid) || jid.endsWith("@c.us"));
}
const TC_TOKEN_BUCKET_DURATION = 604800;
const TC_TOKEN_NUM_BUCKETS = 4;
const TC_TOKEN_INDEX_KEY = "__index";
async function readTcTokenIndex(keys) {
  const data = await keys.get("tctoken", [TC_TOKEN_INDEX_KEY]);
  const entry = data[TC_TOKEN_INDEX_KEY];
  if (!entry?.token?.length)
    return [];
  try {
    const parsed = JSON.parse(Buffer.from(entry.token).toString());
    if (!Array.isArray(parsed))
      return [];
    return parsed.filter((j) => typeof j === "string" && j.length > 0 && j !== TC_TOKEN_INDEX_KEY);
  } catch {
    return [];
  }
}
async function buildMergedTcTokenIndexWrite(keys, addedJids) {
  const persisted = await readTcTokenIndex(keys);
  const merged = new Set(persisted);
  for (const jid of addedJids) {
    if (jid && jid !== TC_TOKEN_INDEX_KEY)
      merged.add(jid);
  }
  return {
    [TC_TOKEN_INDEX_KEY]: { token: Buffer.from(JSON.stringify([...merged])) }
  };
}
async function commitTcTokenWithIndex(keys, addedJids, extraWrites) {
  const recordIds = [TC_TOKEN_INDEX_KEY, ...Object.keys(extraWrites ?? {})];
  await keys.transactWith({ records: recordIds.map((id) => ({ type: "tctoken", id })) }, async () => {
    const persisted = await readTcTokenIndex(keys);
    const merged = new Set(persisted);
    for (const jid of addedJids) {
      if (jid && jid !== TC_TOKEN_INDEX_KEY)
        merged.add(jid);
    }
    await keys.set({
      tctoken: {
        ...extraWrites ?? {},
        [TC_TOKEN_INDEX_KEY]: { token: Buffer.from(JSON.stringify([...merged])) }
      }
    });
  });
}
function isTcTokenExpired(timestamp) {
  if (timestamp === null || timestamp === void 0)
    return true;
  const ts = typeof timestamp === "string" ? parseInt(timestamp) : timestamp;
  if (isNaN(ts))
    return true;
  const now = Math.floor(Date.now() / 1e3);
  const currentBucket = Math.floor(now / TC_TOKEN_BUCKET_DURATION);
  const cutoffBucket = currentBucket - (TC_TOKEN_NUM_BUCKETS - 1);
  const cutoffTimestamp = cutoffBucket * TC_TOKEN_BUCKET_DURATION;
  return ts < cutoffTimestamp;
}
function shouldSendNewTcToken(senderTimestamp) {
  if (senderTimestamp === void 0)
    return true;
  const now = Math.floor(Date.now() / 1e3);
  const currentBucket = Math.floor(now / TC_TOKEN_BUCKET_DURATION);
  const senderBucket = Math.floor(senderTimestamp / TC_TOKEN_BUCKET_DURATION);
  return currentBucket > senderBucket;
}
async function resolveTcTokenJid(jid, getLIDForPN) {
  if ((0, import_WABinary.isLidUser)(jid))
    return jid;
  const lid = await getLIDForPN(jid);
  return lid ?? jid;
}
async function resolveIssuanceJid(jid, issueToLid, getLIDForPN, getPNForLID) {
  if (issueToLid) {
    if ((0, import_WABinary.isLidUser)(jid))
      return jid;
    const lid = await getLIDForPN(jid);
    return lid ?? jid;
  }
  if (!(0, import_WABinary.isLidUser)(jid))
    return jid;
  if (getPNForLID) {
    const pn = await getPNForLID(jid);
    return pn ?? jid;
  }
  return jid;
}
async function buildTcTokenFromJid({ authState, jid, baseContent = [], getLIDForPN }) {
  try {
    const storageJid = await resolveTcTokenJid(jid, getLIDForPN);
    const tcTokenData = await authState.keys.get("tctoken", [storageJid]);
    const entry = tcTokenData?.[storageJid];
    const tcTokenBuffer = entry?.token;
    const timestamp = entry?.timestamp;
    if (!tcTokenBuffer?.length || timestamp === void 0 || isTcTokenExpired(timestamp)) {
      if (tcTokenBuffer) {
        const cleared = entry?.senderTimestamp !== void 0 ? { token: Buffer.alloc(0), senderTimestamp: entry.senderTimestamp } : null;
        await authState.keys.set({ tctoken: { [storageJid]: cleared } });
      }
      return baseContent.length > 0 ? baseContent : void 0;
    }
    baseContent.push({
      tag: "tctoken",
      attrs: { t: String(timestamp) },
      content: tcTokenBuffer
    });
    return baseContent;
  } catch (error) {
    return baseContent.length > 0 ? baseContent : void 0;
  }
}
async function storeTcTokensFromIqResult({ result, fallbackJid, keys, getLIDForPN, onNewJidStored }) {
  const tokensNode = (0, import_WABinary.getBinaryNodeChild)(result, "tokens");
  if (!tokensNode)
    return;
  const tokenNodes = (0, import_WABinary.getBinaryNodeChildren)(tokensNode, "token");
  for (const tokenNode of tokenNodes) {
    if (tokenNode.attrs.type !== "trusted_contact" || !(tokenNode.content instanceof Uint8Array)) {
      continue;
    }
    const rawJid = (0, import_WABinary.jidNormalizedUser)(fallbackJid || tokenNode.attrs.jid);
    if (!isRegularUser(rawJid))
      continue;
    const storageJid = await resolveTcTokenJid(rawJid, getLIDForPN);
    const existingTcData = await keys.get("tctoken", [storageJid]);
    const existingEntry = existingTcData[storageJid];
    const existingTs = existingEntry?.timestamp ? Number(existingEntry.timestamp) : 0;
    const incomingTs = tokenNode.attrs.t ? Number(tokenNode.attrs.t) : 0;
    if (!incomingTs)
      continue;
    if (existingTs > 0 && existingTs > incomingTs)
      continue;
    await keys.set({
      tctoken: {
        [storageJid]: {
          ...existingEntry,
          token: Buffer.from(tokenNode.content),
          timestamp: tokenNode.attrs.t
        }
      }
    });
    onNewJidStored?.(storageJid);
  }
}
const inFlightIssuances = /* @__PURE__ */ new WeakMap();
async function readTcToken(sock, jid, logger) {
  try {
    const { lidMapping } = sock.signalRepository;
    const storageJid = await resolveTcTokenJid((0, import_WABinary.jidNormalizedUser)(jid), lidMapping.getLIDForPN.bind(lidMapping));
    const { [storageJid]: entry } = await sock.authState.keys.get("tctoken", [storageJid]);
    if (entry?.token?.length && !isTcTokenExpired(entry.timestamp)) {
      return entry.token;
    }
  } catch (err) {
    logger?.debug({ err, jid }, "failed to read tctoken");
  }
}
async function issueTcTokenIfNeeded(sock, jid, logger) {
  try {
    const userJid = (0, import_WABinary.jidNormalizedUser)(jid);
    if (!isRegularUser(userJid))
      return;
    const { keys } = sock.authState;
    const { lidMapping } = sock.signalRepository;
    const getLIDForPN = lidMapping.getLIDForPN.bind(lidMapping);
    const storageJid = await resolveTcTokenJid(userJid, getLIDForPN);
    let inFlight = inFlightIssuances.get(keys);
    if (!inFlight) {
      inFlight = /* @__PURE__ */ new Set();
      inFlightIssuances.set(keys, inFlight);
    }
    if (inFlight.has(storageJid))
      return;
    inFlight.add(storageJid);
    try {
      const { [storageJid]: entry } = await keys.get("tctoken", [storageJid]);
      if (!shouldSendNewTcToken(entry?.senderTimestamp))
        return;
      const issueTimestamp = (0, import_generics.unixTimestampSeconds)();
      const issueJid = await resolveIssuanceJid(userJid, sock.serverProps.lidTrustedTokenIssueToLid, getLIDForPN, lidMapping.getPNForLID.bind(lidMapping));
      const result = await sock.issuePrivacyTokens([issueJid], issueTimestamp);
      await storeTcTokensFromIqResult({ result, fallbackJid: storageJid, keys, getLIDForPN });
      await keys.transactWith({
        records: [
          { type: "tctoken", id: storageJid },
          { type: "tctoken", id: TC_TOKEN_INDEX_KEY }
        ]
      }, async () => {
        const { [storageJid]: currentEntry } = await keys.get("tctoken", [storageJid]);
        await commitTcTokenWithIndex(keys, [storageJid], {
          [storageJid]: {
            token: Buffer.alloc(0),
            ...currentEntry,
            senderTimestamp: issueTimestamp
          }
        });
      });
    } finally {
      inFlight.delete(storageJid);
    }
  } catch (err) {
    logger?.debug({ err }, "tctoken issuance failed");
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  TC_TOKEN_INDEX_KEY,
  buildMergedTcTokenIndexWrite,
  buildTcTokenFromJid,
  commitTcTokenWithIndex,
  isTcTokenExpired,
  issueTcTokenIfNeeded,
  readTcToken,
  readTcTokenIndex,
  resolveIssuanceJid,
  resolveTcTokenJid,
  shouldSendNewTcToken,
  storeTcTokensFromIqResult
});
