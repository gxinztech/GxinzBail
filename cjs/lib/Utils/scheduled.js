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
var scheduled_exports = {};
__export(scheduled_exports, {
  bungkusJadwal: () => bungkusJadwal,
  hitungWaktuJadwal: () => hitungWaktuJadwal
});
module.exports = __toCommonJS(scheduled_exports);
var import_node_crypto = require("node:crypto");
var WA = __toESM(require("../../WAProto/index.js"));
const proto = WA.proto ?? WA.default?.proto ?? WA.default;
const JENDELA = {
  chat: { min: 600, max: 1209600 },
  saluran: { min: 600, max: 2592e3 }
};
const hitungWaktuJadwal = (jid, opsi = {}) => {
  const { at, delay } = opsi;
  const sekarang = Math.floor(Date.now() / 1e3);
  let detik;
  if (at !== void 0) {
    const ms = at instanceof Date ? at.getTime() : Number(at);
    detik = Math.floor(ms / 1e3);
  } else if (delay !== void 0) {
    detik = sekarang + Number(delay);
  } else {
    throw new Error("Isi at (Date atau milidetik) atau delay (detik)");
  }
  if (!Number.isFinite(detik)) {
    throw new Error("Waktu jadwal tidak valid");
  }
  const batas = String(jid).endsWith("@newsletter") ? JENDELA.saluran : JENDELA.chat;
  if (detik - Math.floor(sekarang / 60) * 60 < batas.min || detik - sekarang > batas.max) {
    throw new Error("Waktu jadwal di luar batas: minimal 10 menit, maksimal " + (batas === JENDELA.saluran ? "30" : "14") + " hari dari sekarang");
  }
  return detik;
};
const bungkusJadwal = (pesan, detik) => {
  const kunci = (0, import_node_crypto.randomBytes)(32);
  const iv = (0, import_node_crypto.randomBytes)(12);
  const mentah = proto.Message.encode(proto.Message.fromObject(pesan)).finish();
  const c = (0, import_node_crypto.createCipheriv)("aes-256-gcm", kunci, iv);
  const isi = Buffer.concat([c.update(Buffer.from(mentah)), c.final()]);
  const encPayload = Buffer.concat([isi, c.getAuthTag()]);
  const revealKeyId = (0, import_node_crypto.randomUUID)();
  return {
    revealKeyId,
    message: {
      conditionalRevealMessage: {
        conditionalRevealMessageType: proto.Message.ConditionalRevealMessage.ConditionalRevealMessageType.SCHEDULED_MESSAGE,
        encPayload,
        encIv: iv,
        revealKeyId
      }
    },
    meta: {
      tag: "meta",
      attrs: { type: "scheduled_message", st: String(detik) },
      content: [{ tag: "key", attrs: { rkid: revealKeyId }, content: kunci }]
    }
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  bungkusJadwal,
  hitungWaktuJadwal
});
