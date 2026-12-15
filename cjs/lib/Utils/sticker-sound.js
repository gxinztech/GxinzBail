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
var sticker_sound_exports = {};
__export(sticker_sound_exports, {
  canCarryStickerSound: () => canCarryStickerSound,
  readStickerSound: () => readStickerSound,
  wrapSoundSticker: () => wrapSoundSticker
});
module.exports = __toCommonJS(sticker_sound_exports);
var import_boom = require("@hapi/boom");
var import_WABinary = require("../WABinary/index.js");
var import_messages_media = require("./messages-media.js");
const MAX_STICKER_SOUND_BYTES = 1e6;
const MAX_STICKER_SOUND_SECONDS = 30;
const canCarryStickerSound = (jid) => !jid || !((0, import_WABinary.isJidNewsletter)(jid) || (0, import_WABinary.isJidStatusBroadcast)(jid) || (0, import_WABinary.isJidBot)(jid) || (0, import_WABinary.isJidMetaAI)(jid));
const detectSoundMimetype = (sound) => {
  if (sound.toString("latin1", 0, 4) === "OggS" && sound.subarray(0, 512).includes("OpusHead")) {
    return "audio/ogg; codecs=opus";
  }
  if (sound.toString("latin1", 4, 8) === "ftyp") {
    return "audio/mp4";
  }
};
const readStickerSound = async (sound, opts) => {
  const { stream } = await (0, import_messages_media.getStream)(sound, opts);
  const chunks = [];
  let length = 0;
  for await (const chunk of stream) {
    length += chunk.length;
    if (length > MAX_STICKER_SOUND_BYTES) {
      throw new import_boom.Boom("Sticker sound must not be larger than 1 MB", { statusCode: 400 });
    }
    chunks.push(Buffer.from(chunk));
  }
  const audio = Buffer.concat(chunks);
  const mimetype = detectSoundMimetype(audio);
  if (!mimetype) {
    throw new import_boom.Boom("Sticker sound must be Ogg Opus or MP4/M4A audio", { statusCode: 400 });
  }
  const duration = await (0, import_messages_media.getAudioDuration)(audio);
  if (!duration || duration > MAX_STICKER_SOUND_SECONDS) {
    throw new import_boom.Boom(`Sticker sound must be readable and at most ${MAX_STICKER_SOUND_SECONDS} seconds long`, {
      statusCode: 400,
      data: { duration }
    });
  }
  return { audio, mimetype, seconds: Math.ceil(duration) };
};
const wrapSoundSticker = (content) => {
  const { stickerMessage, ...rest } = content;
  return stickerMessage?.audioMessage ? { ...rest, audioStickerMessage: { message: { stickerMessage } } } : content;
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  canCarryStickerSound,
  readStickerSound,
  wrapSoundSticker
});
