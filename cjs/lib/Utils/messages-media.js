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
var messages_media_exports = {};
__export(messages_media_exports, {
  DEF_MEDIA_HOST: () => DEF_MEDIA_HOST,
  decodeMediaRetryNode: () => decodeMediaRetryNode,
  decryptMediaRetryData: () => decryptMediaRetryData,
  downloadContentFromMessage: () => downloadContentFromMessage,
  downloadEncryptedContent: () => downloadEncryptedContent,
  encodeBase64EncodedStringForUpload: () => encodeBase64EncodedStringForUpload,
  encryptMediaRetryRequest: () => encryptMediaRetryRequest,
  encryptedStream: () => encryptedStream,
  extensionForMediaMessage: () => extensionForMediaMessage,
  extractImageThumb: () => extractImageThumb,
  generateProfilePicture: () => generateProfilePicture,
  generateThumbnail: () => generateThumbnail,
  getAudioDuration: () => getAudioDuration,
  getAudioWaveform: () => getAudioWaveform,
  getHttpStream: () => getHttpStream,
  getMediaKeys: () => getMediaKeys,
  getRawMediaUploadData: () => getRawMediaUploadData,
  getStatusCodeForMediaRetry: () => getStatusCodeForMediaRetry,
  getStream: () => getStream,
  getUrlFromDirectPath: () => getUrlFromDirectPath,
  getVideoMetadata: () => getVideoMetadata,
  getWAUploadToServer: () => getWAUploadToServer,
  hkdfInfoKey: () => hkdfInfoKey,
  isAnimatedWebp: () => isAnimatedWebp,
  isAnimatedWebpFile: () => isAnimatedWebpFile,
  isWhatsAppMediaHost: () => isWhatsAppMediaHost,
  mediaMessageSHA256B64: () => mediaMessageSHA256B64,
  toBuffer: () => toBuffer,
  toReadable: () => toReadable,
  uploadWithNodeHttp: () => uploadWithNodeHttp
});
module.exports = __toCommonJS(messages_media_exports);
var import_boom = require("@hapi/boom");
var import_child_process = require("child_process");
var Crypto = __toESM(require("crypto"));
var import_promises = require("dns/promises");
var import_events = require("events");
var import_fs = require("fs");
var import_net = require("net");
var import_os = require("os");
var import_path = require("path");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_stream = require("stream");
var import_url = require("url");
var import_Defaults = require("../Defaults/index.js");
var import_WABinary = require("../WABinary/index.js");
var import_audio_duration = require("./audio-duration.js");
var import_crypto = require("./crypto.js");
var import_generics = require("./generics.js");
var import_media_image = require("./media-image.js");
const getTmpFilesDirectory = () => (0, import_os.tmpdir)();
const hkdfInfoKey = (type) => {
  const override = import_Defaults.MEDIA_HKDF_INFO_OVERRIDES[type];
  if (override) {
    return override;
  }
  const hkdfInfo = import_Defaults.MEDIA_HKDF_KEY_MAPPING[type];
  return `WhatsApp ${hkdfInfo} Keys`;
};
const getRawMediaUploadData = async (media, mediaType, logger) => {
  const { stream } = await getStream(media);
  logger?.debug("got stream for raw upload");
  const hasher = Crypto.createHash("sha256");
  const filePath = (0, import_path.join)((0, import_os.tmpdir)(), mediaType + (0, import_generics.generateMessageIDV2)());
  const fileWriteStream = (0, import_fs.createWriteStream)(filePath);
  let fileLength = 0;
  try {
    for await (const data of stream) {
      fileLength += data.length;
      hasher.update(data);
      if (!fileWriteStream.write(data)) {
        await (0, import_events.once)(fileWriteStream, "drain");
      }
    }
    fileWriteStream.end();
    await (0, import_events.once)(fileWriteStream, "finish");
    stream.destroy();
    const fileSha256 = hasher.digest();
    logger?.debug("hashed data for raw upload");
    return {
      filePath,
      fileSha256,
      fileLength
    };
  } catch (error) {
    fileWriteStream.destroy();
    stream.destroy();
    try {
      await import_fs.promises.unlink(filePath);
    } catch {
    }
    throw error;
  }
};
async function getMediaKeys(buffer, mediaType) {
  if (!buffer) {
    throw new import_boom.Boom("Cannot derive from empty media key");
  }
  if (typeof buffer === "string") {
    buffer = Buffer.from(buffer.replace("data:;base64,", ""), "base64");
  }
  const expandedMediaKey = (0, import_crypto.hkdf)(buffer, 112, { info: hkdfInfoKey(mediaType) });
  return {
    iv: expandedMediaKey.slice(0, 16),
    cipherKey: expandedMediaKey.slice(16, 48),
    macKey: expandedMediaKey.slice(48, 80)
  };
}
const extractVideoThumb = async (path, destPath, time, size) => new Promise((resolve, reject) => {
  const args = ["-ss", String(time), "-i", String(path), "-y", "-vf", `scale=${Number(size.width)}:-1`, "-vframes", "1", "-f", "image2", destPath];
  (0, import_child_process.execFile)("ffmpeg", args, { timeout: 3e4, windowsHide: true }, (err) => {
    if (err) {
      reject(err);
    } else {
      resolve();
    }
  });
});
const WEBP_ANIMATION_HEADER_LENGTH = 21;
const isAnimatedWebp = (buffer) => buffer.length >= WEBP_ANIMATION_HEADER_LENGTH && buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP" && buffer.toString("latin1", 12, 16) === "VP8X" && (buffer[20] & 2) !== 0;
const isAnimatedWebpFile = async (filePath) => {
  const file = await import_fs.promises.open(filePath, "r");
  try {
    const header = Buffer.alloc(WEBP_ANIMATION_HEADER_LENGTH);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    return isAnimatedWebp(header.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
};
const extractImageThumb = async (bufferOrFilePath, width = 32) => {
  if (bufferOrFilePath instanceof import_stream.Readable) {
    bufferOrFilePath = await toBuffer(bufferOrFilePath);
  }
  const lib = await (0, import_media_image.getImageProcessingLibrary)();
  if ("sharp" in lib && typeof lib.sharp?.default === "function") {
    const img = lib.sharp.default(bufferOrFilePath);
    const dimensions = await img.metadata();
    const buffer = await img.resize(width).jpeg({ quality: 50 }).toBuffer();
    return {
      buffer,
      original: {
        width: dimensions.width,
        height: dimensions.height
      }
    };
  } else if ("jimp" in lib && typeof lib.jimp?.Jimp === "function") {
    const jimp = await lib.jimp.Jimp.read(bufferOrFilePath);
    const dimensions = {
      width: jimp.width,
      height: jimp.height
    };
    const buffer = await jimp.resize({ w: width, mode: lib.jimp.ResizeStrategy.BILINEAR }).getBuffer("image/jpeg", { quality: 50 });
    return {
      buffer,
      original: dimensions
    };
  } else {
    throw new import_boom.Boom("No image processing library available");
  }
};
const encodeBase64EncodedStringForUpload = (b64) => encodeURIComponent(b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/\=+$/, ""));
const generateProfilePicture = async (mediaUpload, dimensions) => {
  let buffer;
  const { width: w = 640, height: h = 640 } = dimensions || {};
  if (Buffer.isBuffer(mediaUpload)) {
    buffer = mediaUpload;
  } else {
    const { stream } = await getStream(mediaUpload);
    buffer = await toBuffer(stream);
  }
  const lib = await (0, import_media_image.getImageProcessingLibrary)();
  let img;
  if ("sharp" in lib && typeof lib.sharp?.default === "function") {
    img = lib.sharp.default(buffer).resize(w, h).jpeg({
      quality: 50
    }).toBuffer();
  } else if ("jimp" in lib && typeof lib.jimp?.Jimp === "function") {
    const jimp = await lib.jimp.Jimp.read(buffer);
    const min = Math.min(jimp.width, jimp.height);
    const cropped = jimp.crop({ x: 0, y: 0, w: min, h: min });
    img = cropped.resize({ w, h, mode: lib.jimp.ResizeStrategy.BILINEAR }).getBuffer("image/jpeg", { quality: 50 });
  } else {
    throw new import_boom.Boom("No image processing library available");
  }
  return {
    img: await img
  };
};
const mediaMessageSHA256B64 = (message) => {
  const media = Object.values(message)[0];
  return media?.fileSha256 && Buffer.from(media.fileSha256).toString("base64");
};
const MAX_AUDIO_STREAM_BYTES = 64 * 1024 * 1024;
const readAudioDurationSafely = async (source) => {
  try {
    return await (0, import_audio_duration.readAudioDuration)(source);
  } catch (error) {
    if (error instanceof RangeError) {
      return void 0;
    }
    throw error;
  }
};
async function getAudioDuration(buffer) {
  if (Buffer.isBuffer(buffer)) {
    return readAudioDurationSafely((0, import_audio_duration.bufferSource)(buffer));
  }
  if (typeof buffer === "string") {
    const file = await import_fs.promises.open(buffer, "r");
    try {
      return await readAudioDurationSafely(await (0, import_audio_duration.fileSource)(file));
    } finally {
      await file.close();
    }
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of buffer) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += data.length;
    if (length > MAX_AUDIO_STREAM_BYTES) {
      return void 0;
    }
    chunks.push(data);
  }
  return readAudioDurationSafely((0, import_audio_duration.bufferSource)(Buffer.concat(chunks)));
}
async function getAudioWaveform(buffer, logger) {
  try {
    const { default: decoder } = await import("audio-decode");
    let audioData;
    if (Buffer.isBuffer(buffer)) {
      audioData = buffer;
    } else if (typeof buffer === "string") {
      const rStream = (0, import_fs.createReadStream)(buffer);
      audioData = await toBuffer(rStream);
    } else {
      audioData = await toBuffer(buffer);
    }
    const decoded = await decoder(audioData);
    const rawData = typeof decoded?.getChannelData === "function" ? decoded.getChannelData(0) : decoded?.channelData?.[0];
    if (!rawData?.length) {
      throw new Error("decoded audio has no channel data");
    }
    const samples = 64;
    const blockSize = Math.floor(rawData.length / samples);
    const filteredData = [];
    for (let i = 0; i < samples; i++) {
      const blockStart = blockSize * i;
      let sum = 0;
      for (let j = 0; j < blockSize; j++) {
        sum = sum + Math.abs(rawData[blockStart + j]);
      }
      filteredData.push(sum / blockSize);
    }
    const multiplier = Math.pow(Math.max(...filteredData), -1);
    const normalizedData = filteredData.map((n) => n * multiplier);
    const waveform = new Uint8Array(normalizedData.map((n) => Math.floor(100 * n)));
    return waveform;
  } catch (e) {
    logger?.debug("Failed to generate waveform: " + e);
  }
}
const toReadable = (buffer) => {
  const readable = new import_stream.Readable({ read: () => {
  } });
  readable.push(buffer);
  readable.push(null);
  return readable;
};
const toBuffer = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  stream.destroy();
  return Buffer.concat(chunks);
};
const getStream = async (item, opts) => {
  if (Buffer.isBuffer(item)) {
    return { stream: toReadable(item), type: "buffer" };
  }
  if ("stream" in item) {
    return { stream: item.stream, type: "readable" };
  }
  const urlStr = item.url.toString();
  if (urlStr.startsWith("data:")) {
    const buffer = Buffer.from(urlStr.split(",")[1], "base64");
    return { stream: toReadable(buffer), type: "buffer" };
  }
  if (urlStr.startsWith("http://") || urlStr.startsWith("https://")) {
    return { stream: await getHttpStream(item.url, opts), type: "remote" };
  }
  return { stream: (0, import_fs.createReadStream)(item.url), type: "file" };
};
async function generateThumbnail(file, mediaType, options) {
  let thumbnail;
  let originalImageDimensions;
  if (mediaType === "image") {
    const { buffer, original } = await extractImageThumb(file);
    thumbnail = buffer.toString("base64");
    if (original.width && original.height) {
      originalImageDimensions = {
        width: original.width,
        height: original.height
      };
    }
  } else if (mediaType === "video") {
    const imgFilename = (0, import_path.join)(getTmpFilesDirectory(), (0, import_generics.generateMessageIDV2)() + ".jpg");
    try {
      await extractVideoThumb(file, imgFilename, "00:00:00", { width: 32, height: 32 });
      const buff = await import_fs.promises.readFile(imgFilename);
      thumbnail = buff.toString("base64");
      await import_fs.promises.unlink(imgFilename);
    } catch (err) {
      options.logger?.debug("could not generate video thumb: " + err);
    }
  }
  return {
    thumbnail,
    originalImageDimensions
  };
}
async function getVideoMetadata(filePath) {
  const file = await import_fs.promises.open(filePath, "r");
  try {
    const source = await (0, import_audio_duration.fileSource)(file);
    const budget = (0, import_audio_duration.newMp4BoxBudget)();
    const moov = (await (0, import_audio_duration.readMp4Boxes)(source, 0, source.size, budget)).find((box) => box.type === "moov");
    if (!moov) {
      return void 0;
    }
    const moovChildren = await (0, import_audio_duration.readMp4Boxes)(source, moov.start, moov.end, budget);
    const metadata = {};
    const mvhd = await (0, import_audio_duration.readMp4TimedHeader)(source, moovChildren.find((box) => box.type === "mvhd"));
    if (mvhd) {
      const seconds = Math.ceil(mvhd.duration / mvhd.timescale);
      if (seconds <= 4294967295) {
        metadata.seconds = seconds;
      }
    }
    for (const trak of moovChildren.filter((box) => box.type === "trak")) {
      const trakChildren = await (0, import_audio_duration.readMp4Boxes)(source, trak.start, trak.end, budget);
      const mdia = trakChildren.find((box) => box.type === "mdia");
      const hdlr = mdia && (await (0, import_audio_duration.readMp4Boxes)(source, mdia.start, mdia.end, budget)).find((box) => box.type === "hdlr");
      const tkhd = trakChildren.find((box) => box.type === "tkhd");
      if (!hdlr || !tkhd) {
        continue;
      }
      const handlerType = (await (0, import_audio_duration.readMp4BoxData)(source, hdlr, 12)).toString("latin1", 8, 12);
      if (handlerType !== "vide") {
        continue;
      }
      const data = await (0, import_audio_duration.readMp4BoxData)(source, tkhd, 96);
      const isV1 = data[0] === 1;
      const matrixOffset = isV1 ? 52 : 40;
      if (data[0] !== 0 && !isV1 || data.length < matrixOffset + 44) {
        continue;
      }
      const width = Math.round(data.readUInt32BE(matrixOffset + 36) / 65536);
      const height = Math.round(data.readUInt32BE(matrixOffset + 40) / 65536);
      if (!width || !height) {
        continue;
      }
      const isRotated = data.readInt32BE(matrixOffset) === 0 && data.readInt32BE(matrixOffset + 16) === 0;
      metadata.width = isRotated ? height : width;
      metadata.height = isRotated ? width : height;
      break;
    }
    return metadata.seconds || metadata.width ? metadata : void 0;
  } finally {
    await file.close();
  }
}
const isPrivateIPv4 = (ip) => {
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a === 100 && b >= 64 && b <= 127 || // carrier-grade NAT
  a === 169 && b === 254 || // link-local, termasuk metadata cloud 169.254.169.254
  a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 192 && b === 0 || a === 198 && (b === 18 || b === 19) || a >= 224;
};
const isPrivateAddress = (address) => {
  const ip = address.replace(/^\[|\]$/g, "").toLowerCase();
  const family = (0, import_net.isIP)(ip);
  if (family === 4) {
    return isPrivateIPv4(ip);
  }
  if (family === 6) {
    if (ip === "::" || ip === "::1") {
      return true;
    }
    const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) {
      return isPrivateIPv4(dotted[1]);
    }
    const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const hi = parseInt(hex[1], 16);
      const lo = parseInt(hex[2], 16);
      return isPrivateIPv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip) || ip.startsWith("ff");
  }
  return false;
};
const assertPublicUrl = async (url, hasDispatcher) => {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new import_boom.Boom(`Unsupported URL protocol ${url.protocol}`, { statusCode: 400, data: { url: url.toString() } });
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const blocked = () => new import_boom.Boom("Blocked request to a private network address", { statusCode: 400, data: { host } });
  if (host.toLowerCase() === "localhost" || host.toLowerCase().endsWith(".localhost")) {
    throw blocked();
  }
  if ((0, import_net.isIP)(host)) {
    if (isPrivateAddress(host)) {
      throw blocked();
    }
    return;
  }
  if (hasDispatcher) {
    return;
  }
  let addresses;
  try {
    addresses = await (0, import_promises.lookup)(host, { all: true, verbatim: true });
  } catch {
    return;
  }
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw blocked();
  }
};
const MAX_MEDIA_REDIRECTS = 5;
const getHttpStream = async (url, options = {}) => {
  const { isAllowedRedirect } = options;
  let current = new import_url.URL(url.toString());
  const initialOrigin = current.origin;
  let response;
  for (let redirects = 0; ; redirects++) {
    if (!options.allowPrivateNetwork) {
      await assertPublicUrl(current, !!options.dispatcher);
    }
    const headers = new Headers(options.headers);
    if (current.origin !== initialOrigin) {
      headers.delete("authorization");
      headers.delete("cookie");
      headers.delete("proxy-authorization");
    }
    response = await fetch(current.toString(), {
      dispatcher: options.dispatcher,
      method: "GET",
      headers,
      signal: options.signal,
      redirect: "manual"
    });
    const location = response.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
      break;
    }
    await response.body?.cancel();
    const next = new import_url.URL(location, current);
    if (redirects >= MAX_MEDIA_REDIRECTS || isAllowedRedirect && !isAllowedRedirect(next)) {
      throw new import_boom.Boom("Media redirect is not allowed", { statusCode: 400, data: { url: next.host } });
    }
    current = next;
  }
  if (!response.ok) {
    throw new import_boom.Boom(`Failed to fetch stream from ${url}`, { statusCode: response.status, data: { url } });
  }
  throw new import_boom.Boom(`Too many redirects fetching ${url}`, { statusCode: 400, data: { url } });
};
const encryptedStream = async (media, mediaType, { logger, saveOriginalFileIfRequired, opts } = {}) => {
  const { stream, type } = await getStream(media, opts);
  logger?.debug("fetched media stream");
  const mediaKey = Crypto.randomBytes(32);
  const { cipherKey, iv, macKey } = await getMediaKeys(mediaKey, mediaType);
  const encFilePath = (0, import_path.join)(getTmpFilesDirectory(), mediaType + (0, import_generics.generateMessageIDV2)() + "-enc");
  const encFileWriteStream = (0, import_fs.createWriteStream)(encFilePath);
  let originalFileStream;
  let originalFilePath;
  if (saveOriginalFileIfRequired) {
    originalFilePath = (0, import_path.join)(getTmpFilesDirectory(), mediaType + (0, import_generics.generateMessageIDV2)() + "-original");
    originalFileStream = (0, import_fs.createWriteStream)(originalFilePath);
  }
  let fileLength = 0;
  const aes = Crypto.createCipheriv("aes-256-cbc", cipherKey, iv);
  const hmac = Crypto.createHmac("sha256", macKey).update(iv);
  const sha256Plain = Crypto.createHash("sha256");
  const sha256Enc = Crypto.createHash("sha256");
  const onChunk = async (buff) => {
    sha256Enc.update(buff);
    hmac.update(buff);
    if (!encFileWriteStream.write(buff)) {
      await (0, import_events.once)(encFileWriteStream, "drain");
    }
  };
  try {
    for await (const data of stream) {
      fileLength += data.length;
      if (type === "remote" && opts?.maxContentLength && fileLength + data.length > opts.maxContentLength) {
        throw new import_boom.Boom(`content length exceeded when encrypting "${type}"`, {
          data: { media, type }
        });
      }
      if (originalFileStream) {
        if (!originalFileStream.write(data)) {
          await (0, import_events.once)(originalFileStream, "drain");
        }
      }
      sha256Plain.update(data);
      await onChunk(aes.update(data));
    }
    await onChunk(aes.final());
    const mac = hmac.digest().slice(0, 10);
    sha256Enc.update(mac);
    const fileSha256 = sha256Plain.digest();
    const fileEncSha256 = sha256Enc.digest();
    encFileWriteStream.write(mac);
    const encFinishPromise = (0, import_events.once)(encFileWriteStream, "finish");
    const originalFinishPromise = originalFileStream ? (0, import_events.once)(originalFileStream, "finish") : Promise.resolve();
    encFileWriteStream.end();
    originalFileStream?.end?.();
    stream.destroy();
    await encFinishPromise;
    await originalFinishPromise;
    logger?.debug("encrypted data successfully");
    return {
      mediaKey,
      originalFilePath,
      encFilePath,
      mac,
      fileEncSha256,
      fileSha256,
      fileLength
    };
  } catch (error) {
    encFileWriteStream.destroy();
    originalFileStream?.destroy?.();
    aes.destroy();
    hmac.destroy();
    sha256Plain.destroy();
    sha256Enc.destroy();
    stream.destroy();
    try {
      await import_fs.promises.unlink(encFilePath);
      if (originalFilePath) {
        await import_fs.promises.unlink(originalFilePath);
      }
    } catch (err) {
      logger?.error({ err }, "failed deleting tmp files");
    }
    throw error;
  }
};
const DEF_MEDIA_HOST = "mmg.whatsapp.net";
const AES_CHUNK_SIZE = 16;
const toSmallestChunkSize = (num) => {
  return Math.floor(num / AES_CHUNK_SIZE) * AES_CHUNK_SIZE;
};
const invalidMediaUrl = (message) => new import_boom.Boom(message, { statusCode: 400 });
const getUrlFromDirectPath = (directPath, host = DEF_MEDIA_HOST) => {
  if (typeof directPath !== "string" || !directPath.startsWith("/") || directPath.startsWith("//")) {
    throw invalidMediaUrl("Invalid media directPath");
  }
  const url = `https://${host}${directPath}`;
  let parsed;
  let expectedHost;
  try {
    parsed = new import_url.URL(url);
    expectedHost = new import_url.URL(`https://${host}`).host;
  } catch {
    throw invalidMediaUrl("Invalid media URL");
  }
  if (parsed.protocol !== "https:" || parsed.host !== expectedHost) {
    throw invalidMediaUrl("Invalid media URL");
  }
  return url;
};
const PLACEHOLDER_MEDIA_HOST = "a.whatsapp.net";
const MEDIA_HOST_DOMAIN = "whatsapp.net";
const isWhatsAppMediaHost = (host) => {
  const hostname = host.toLowerCase();
  return hostname !== PLACEHOLDER_MEDIA_HOST && hostname.endsWith(`.${MEDIA_HOST_DOMAIN}`);
};
const parseTrustedMediaUrl = (url, trustedHost) => {
  if (!url)
    return void 0;
  try {
    const parsed = new import_url.URL(url);
    if (parsed.protocol !== "https:" || parsed.port || parsed.username || parsed.password || !isWhatsAppMediaHost(parsed.hostname) && parsed.host !== trustedHost) {
      return void 0;
    }
    return parsed;
  } catch {
    return void 0;
  }
};
const downloadContentFromMessage = async ({ mediaKey, directPath, url }, type, opts = {}) => {
  const trustedUrl = parseTrustedMediaUrl(url, opts.host);
  let downloadUrl;
  if (directPath) {
    downloadUrl = getUrlFromDirectPath(directPath, opts.host ?? trustedUrl?.host);
  } else if (url) {
    if (!trustedUrl) {
      throw invalidMediaUrl("Media URL is not on a WhatsApp media host");
    }
    downloadUrl = trustedUrl.toString();
  }
  if (!downloadUrl) {
    throw invalidMediaUrl("No valid media URL or directPath present in message");
  }
  const keys = await getMediaKeys(mediaKey, type);
  return downloadEncryptedContent(downloadUrl, keys, opts);
};
const MEDIA_MAC_LENGTH = 10;
const downloadEncryptedContent = async (downloadUrl, { cipherKey, iv, macKey }, { startByte, endByte, options } = {}) => {
  let bytesFetched = 0;
  let startChunk = 0;
  let firstBlockIsIV = false;
  if (startByte) {
    const chunk = toSmallestChunkSize(startByte || 0);
    if (chunk) {
      startChunk = chunk - AES_CHUNK_SIZE;
      bytesFetched = chunk;
      firstBlockIsIV = true;
    }
  }
  const endChunk = endByte ? toSmallestChunkSize(endByte || 0) + AES_CHUNK_SIZE : void 0;
  const headersInit = options?.headers ? options.headers : void 0;
  const headers = {
    ...headersInit ? Array.isArray(headersInit) ? Object.fromEntries(headersInit) : headersInit : {},
    Origin: import_Defaults.DEFAULT_ORIGIN
  };
  if (startChunk || endChunk) {
    headers.Range = `bytes=${startChunk}-`;
    if (endChunk) {
      headers.Range += endChunk;
    }
  }
  const initialHost = new import_url.URL(downloadUrl).host;
  const fetched = await getHttpStream(downloadUrl, {
    ...options || {},
    headers,
    isAllowedRedirect: (next) => next.protocol === "https:" && !next.username && !next.password && (next.host === initialHost || !next.port && isWhatsAppMediaHost(next.hostname))
  });
  let remainingBytes = Buffer.from([]);
  let aes;
  const isPartial = Boolean(startByte || endByte || Object.keys(headers).some((name) => name.toLowerCase() === "range"));
  const hmac = !isPartial && macKey ? Crypto.createHmac("sha256", macKey).update(iv) : void 0;
  const pushBytes = (bytes, push) => {
    if (startByte || endByte) {
      const start = bytesFetched >= startByte ? void 0 : Math.max(startByte - bytesFetched, 0);
      const end = !endByte || bytesFetched + bytes.length < endByte ? void 0 : Math.max(endByte - bytesFetched, 0);
      push(bytes.slice(start, end));
      bytesFetched += bytes.length;
    } else {
      push(bytes);
    }
  };
  const output = new import_stream.Transform({
    transform(chunk, _, callback) {
      let data = remainingBytes.length ? Buffer.concat([remainingBytes, chunk]) : chunk;
      const reserved = hmac ? MEDIA_MAC_LENGTH : 0;
      const decryptLength = toSmallestChunkSize(Math.max(data.length - reserved, 0));
      remainingBytes = data.slice(decryptLength);
      data = data.slice(0, decryptLength);
      hmac?.update(data);
      if (!aes) {
        if (firstBlockIsIV && data.length < AES_CHUNK_SIZE) {
          callback();
          return;
        }
        let ivValue = iv;
        if (firstBlockIsIV) {
          ivValue = data.slice(0, AES_CHUNK_SIZE);
          data = data.slice(AES_CHUNK_SIZE);
        }
        aes = Crypto.createDecipheriv("aes-256-cbc", cipherKey, ivValue);
        if (endByte) {
          aes.setAutoPadding(false);
        }
      }
      try {
        pushBytes(aes.update(data), (b) => this.push(b));
        callback();
      } catch (error) {
        callback(error);
      }
    },
    final(callback) {
      try {
        if (hmac) {
          if (remainingBytes.length !== MEDIA_MAC_LENGTH) {
            throw new import_boom.Boom("Media file is truncated or malformed", { statusCode: 400 });
          }
          const expectedMac = hmac.digest().subarray(0, MEDIA_MAC_LENGTH);
          if (!Crypto.timingSafeEqual(expectedMac, remainingBytes)) {
            throw new import_boom.Boom("Media MAC mismatch", { statusCode: 400 });
          }
        }
        if (!aes) {
          throw new import_boom.Boom("Media file is empty", { statusCode: 400 });
        }
        pushBytes(aes.final(), (b) => this.push(b));
        callback();
      } catch (error) {
        callback(error);
      }
    }
  });
  (0, import_stream.pipeline)(fetched, output, () => {
  });
  return output;
};
function extensionForMediaMessage(message) {
  const getExtension = (mimetype) => mimetype.split(";")[0]?.split("/")[1];
  const type = Object.keys(message)[0];
  let extension;
  if (type === "locationMessage" || type === "liveLocationMessage" || type === "productMessage") {
    extension = ".jpeg";
  } else {
    const messageContent = message[type];
    extension = getExtension(messageContent.mimetype);
  }
  return extension;
}
const isNodeRuntime = () => {
  return typeof process !== "undefined" && process.versions?.node !== null && typeof process.versions.bun === "undefined" && typeof globalThis.Deno === "undefined";
};
const DEFAULT_UPLOAD_IDLE_TIMEOUT_MS = 6e4;
const uploadWithNodeHttp = async ({ url, filePath, headers, timeoutMs = DEFAULT_UPLOAD_IDLE_TIMEOUT_MS, agent }, redirectCount = 0) => {
  if (redirectCount > 5) {
    throw new Error("Too many redirects");
  }
  const parsedUrl = new import_url.URL(url);
  const httpModule = parsedUrl.protocol === "https:" ? await import("https") : await import("http");
  const fileStats = await import_fs.promises.stat(filePath);
  const fileSize = fileStats.size;
  return new Promise((resolve, reject) => {
    const req = httpModule.request({
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === "https:" ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: "POST",
      headers: {
        ...headers,
        "Content-Length": fileSize
      },
      agent,
      timeout: timeoutMs
    }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const newUrl = new import_url.URL(res.headers.location, url).toString();
        resolve(uploadWithNodeHttp({
          url: newUrl,
          filePath,
          headers,
          timeoutMs,
          agent
        }, redirectCount + 1));
        return;
      }
      let body = "";
      res.on("data", (chunk) => body += chunk);
      res.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          resolve(void 0);
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Upload timeout"));
    });
    const stream = (0, import_fs.createReadStream)(filePath);
    req.on("close", () => {
      if (!stream.readableEnded) {
        stream.destroy();
      }
    });
    stream.pipe(req);
    stream.on("error", (err) => {
      req.destroy();
      reject(err);
    });
  });
};
const uploadWithFetch = async ({ url, filePath, headers, timeoutMs, agent }) => {
  const nodeStream = (0, import_fs.createReadStream)(filePath);
  const webStream = import_stream.Readable.toWeb(nodeStream);
  const dispatcher = typeof agent?.dispatch === "function" ? agent : void 0;
  const response = await fetch(url, {
    ...dispatcher ? { dispatcher } : {},
    method: "POST",
    body: webStream,
    headers,
    duplex: "half",
    signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : void 0
  });
  try {
    return await response.json();
  } catch {
    return void 0;
  }
};
const uploadMedia = async (params, logger) => {
  if (isNodeRuntime()) {
    logger?.debug("Using Node.js https module for upload (avoids undici buffering bug)");
    return uploadWithNodeHttp(params);
  } else {
    logger?.debug("Using web-standard Fetch API for upload");
    return uploadWithFetch(params);
  }
};
const NEWSLETTER_MEDIA_PATHS = {
  audio: "/newsletter/newsletter-audio",
  gif: "/newsletter/newsletter-gif",
  image: "/newsletter/newsletter-image",
  ptt: "/newsletter/newsletter-ptt",
  ptv: "/newsletter/newsletter-ptv",
  sticker: "/newsletter/newsletter-sticker",
  video: "/newsletter/newsletter-video"
};
const NEWSLETTER_SERVER_THUMB_MEDIA_TYPES = /* @__PURE__ */ new Set(["image", "video"]);
const getWAUploadToServer = ({ customUploadHosts, fetchAgent, logger, options }, refreshMediaConn) => {
  return async (filePath, { mediaType, fileEncSha256B64, timeoutMs, newsletter }) => {
    let uploadInfo = await refreshMediaConn(false);
    let urls;
    const hosts = [...customUploadHosts, ...uploadInfo.hosts];
    const mediaPath = (newsletter ? NEWSLETTER_MEDIA_PATHS[mediaType] : void 0) ?? import_Defaults.MEDIA_PATH_MAP[mediaType];
    fileEncSha256B64 = encodeBase64EncodedStringForUpload(fileEncSha256B64);
    const customHeaders = (() => {
      const hdrs = options?.headers;
      if (!hdrs)
        return {};
      return Array.isArray(hdrs) ? Object.fromEntries(hdrs) : hdrs;
    })();
    const headers = {
      ...customHeaders,
      "Content-Type": "application/octet-stream",
      Origin: import_Defaults.DEFAULT_ORIGIN
    };
    for (const { hostname } of hosts) {
      logger.debug(`uploading to "${hostname}"`);
      const auth = encodeURIComponent(uploadInfo.auth);
      const serverThumb = newsletter && NEWSLETTER_SERVER_THUMB_MEDIA_TYPES.has(mediaType) ? "&server_thumb_gen=1" : "";
      const url = `https://${hostname}${mediaPath}/${fileEncSha256B64}?auth=${auth}&token=${fileEncSha256B64}${serverThumb}`;
      let result;
      try {
        result = await uploadMedia({
          url,
          filePath,
          headers,
          timeoutMs,
          agent: fetchAgent
        }, logger);
        if (result?.url || result?.direct_path) {
          urls = {
            mediaUrl: result.url,
            directPath: result.direct_path,
            meta_hmac: result.meta_hmac,
            fbid: result.fbid,
            ts: result.ts,
            ...typeof result.handle === "string" && result.handle ? { handle: result.handle } : {},
            ...result.thumbnail_info?.thumbnail_direct_path ? {
              thumbnailDirectPath: result.thumbnail_info.thumbnail_direct_path,
              thumbnailSha256: result.thumbnail_info.thumbnail_sha256
            } : {}
          };
          break;
        } else {
          uploadInfo = await refreshMediaConn(true);
          throw new Error(`upload failed, reason: ${JSON.stringify(result)}`);
        }
      } catch (error) {
        const isLast = hostname === hosts[uploadInfo.hosts.length - 1]?.hostname;
        logger.warn({ trace: error?.stack, uploadResult: result }, `Error in uploading to ${hostname} ${isLast ? "" : ", retrying..."}`);
      }
    }
    if (!urls) {
      throw new import_boom.Boom("Media upload failed on all hosts", { statusCode: 500 });
    }
    return urls;
  };
};
const getMediaRetryKey = (mediaKey) => {
  if (typeof mediaKey === "string") {
    mediaKey = Buffer.from(mediaKey.replace("data:;base64,", ""), "base64");
  }
  return (0, import_crypto.hkdf)(mediaKey, 32, { info: "WhatsApp Media Retry Notification" });
};
const encryptMediaRetryRequest = (key, mediaKey, meId) => {
  const recp = { stanzaId: key.id };
  const recpBuffer = import_protococktail.proto.ServerErrorReceipt.encode(recp).finish();
  const iv = Crypto.randomBytes(12);
  const retryKey = getMediaRetryKey(mediaKey);
  const ciphertext = (0, import_crypto.aesEncryptGCM)(recpBuffer, retryKey, iv, Buffer.from(key.id));
  const req = {
    tag: "receipt",
    attrs: {
      id: key.id,
      to: (0, import_WABinary.jidNormalizedUser)(meId),
      type: "server-error"
    },
    content: [
      // this encrypt node is actually pretty useless
      // the media is returned even without this node
      // keeping it here to maintain parity with WA Web
      {
        tag: "encrypt",
        attrs: {},
        content: [
          { tag: "enc_p", attrs: {}, content: ciphertext },
          { tag: "enc_iv", attrs: {}, content: iv }
        ]
      },
      {
        tag: "rmr",
        attrs: {
          jid: key.remoteJid,
          from_me: (!!key.fromMe).toString(),
          // @ts-ignore
          participant: key.participant || void 0
        }
      }
    ]
  };
  return req;
};
const decodeMediaRetryNode = (node) => {
  const rmrNode = (0, import_WABinary.getBinaryNodeChild)(node, "rmr");
  const event = {
    key: {
      id: node.attrs.id,
      remoteJid: rmrNode.attrs.jid,
      fromMe: rmrNode.attrs.from_me === "true",
      participant: rmrNode.attrs.participant
    }
  };
  const errorNode = (0, import_WABinary.getBinaryNodeChild)(node, "error");
  if (errorNode) {
    const errorCode = +errorNode.attrs.code;
    event.error = new import_boom.Boom(`Failed to re-upload media (${errorCode})`, {
      data: errorNode.attrs,
      statusCode: getStatusCodeForMediaRetry(errorCode)
    });
  } else {
    const encryptedInfoNode = (0, import_WABinary.getBinaryNodeChild)(node, "encrypt");
    const ciphertext = (0, import_WABinary.getBinaryNodeChildBuffer)(encryptedInfoNode, "enc_p");
    const iv = (0, import_WABinary.getBinaryNodeChildBuffer)(encryptedInfoNode, "enc_iv");
    if (ciphertext && iv) {
      event.media = { ciphertext, iv };
    } else {
      event.error = new import_boom.Boom("Failed to re-upload media (missing ciphertext)", { statusCode: 404 });
    }
  }
  return event;
};
const decryptMediaRetryData = ({ ciphertext, iv }, mediaKey, msgId) => {
  const retryKey = getMediaRetryKey(mediaKey);
  const plaintext = (0, import_crypto.aesDecryptGCM)(ciphertext, retryKey, iv, Buffer.from(msgId));
  return import_protococktail.proto.MediaRetryNotification.decode(plaintext);
};
const getStatusCodeForMediaRetry = (code) => (
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- the cast is required at runtime; eslint disagrees with tsc here
  MEDIA_RETRY_STATUS_MAP[code]
);
const MEDIA_RETRY_STATUS_MAP = {
  [import_protococktail.proto.MediaRetryNotification.ResultType.SUCCESS]: 200,
  [import_protococktail.proto.MediaRetryNotification.ResultType.DECRYPTION_ERROR]: 412,
  [import_protococktail.proto.MediaRetryNotification.ResultType.NOT_FOUND]: 404,
  [import_protococktail.proto.MediaRetryNotification.ResultType.GENERAL_ERROR]: 418
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DEF_MEDIA_HOST,
  decodeMediaRetryNode,
  decryptMediaRetryData,
  downloadContentFromMessage,
  downloadEncryptedContent,
  encodeBase64EncodedStringForUpload,
  encryptMediaRetryRequest,
  encryptedStream,
  extensionForMediaMessage,
  extractImageThumb,
  generateProfilePicture,
  generateThumbnail,
  getAudioDuration,
  getAudioWaveform,
  getHttpStream,
  getMediaKeys,
  getRawMediaUploadData,
  getStatusCodeForMediaRetry,
  getStream,
  getUrlFromDirectPath,
  getVideoMetadata,
  getWAUploadToServer,
  hkdfInfoKey,
  isAnimatedWebp,
  isAnimatedWebpFile,
  isWhatsAppMediaHost,
  mediaMessageSHA256B64,
  toBuffer,
  toReadable,
  uploadWithNodeHttp
});
