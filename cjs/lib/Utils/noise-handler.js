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
var noise_handler_exports = {};
__export(noise_handler_exports, {
  __testOnly_ivForCounter: () => __testOnly_ivForCounter,
  makeNoiseHandler: () => makeNoiseHandler,
  verifyNoiseCertificateChain: () => verifyNoiseCertificateChain
});
module.exports = __toCommonJS(noise_handler_exports);
var import_boom = require("@hapi/boom");
var import_async_mutex = require("async-mutex");
var import_baileys_core = require("baileys-core");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_Defaults = require("../Defaults/index.js");
var import_WABinary = require("../WABinary/index.js");
var import_crypto = require("./crypto.js");
const IV_LENGTH = 12;
const __testOnly_ivForCounter = (counter) => {
  const iv = new Uint8Array(IV_LENGTH);
  new DataView(iv.buffer).setUint32(8, counter);
  return iv;
};
const invalidCertificate = (message) => new import_boom.Boom(message, { statusCode: 400 });
const parseNoiseCertificate = (cert, name) => {
  if (!cert?.details?.length || !cert?.signature?.length) {
    throw invalidCertificate(`invalid noise ${name} certificate`);
  }
  let details;
  try {
    details = import_protococktail.proto.CertChain.NoiseCertificate.Details.decode(cert.details);
  } catch {
    throw invalidCertificate(`invalid noise ${name} certificate details`);
  }
  const { serial, issuerSerial, key } = details;
  if (serial === null || serial === void 0) {
    throw invalidCertificate(`noise ${name} certificate is missing its serial`);
  }
  if (issuerSerial === null || issuerSerial === void 0) {
    throw invalidCertificate(`noise ${name} certificate is missing its issuer serial`);
  }
  if (!key?.length) {
    throw invalidCertificate(`noise ${name} certificate is missing its key`);
  }
  return { serial, issuerSerial, key, details: cert.details, signature: cert.signature };
};
const verifyNoiseCertificateChain = (certChain, serverStaticKey, root = { publicKey: import_Defaults.WA_CERT_DETAILS.PUBLIC_KEY, serial: import_Defaults.WA_CERT_DETAILS.SERIAL }) => {
  let decoded;
  try {
    decoded = import_protococktail.proto.CertChain.decode(certChain);
  } catch {
    throw invalidCertificate("invalid noise certificate chain");
  }
  const intermediate = parseNoiseCertificate(decoded.intermediate, "intermediate");
  if (intermediate.issuerSerial !== (root.serial ?? 0)) {
    throw invalidCertificate("noise intermediate certificate was not issued by the root");
  }
  if (!import_crypto.Curve.verify(Buffer.from(root.publicKey), intermediate.details, intermediate.signature)) {
    throw invalidCertificate("noise intermediate certificate signature invalid");
  }
  const leaf = parseNoiseCertificate(decoded.leaf, "leaf");
  if (leaf.issuerSerial !== intermediate.serial) {
    throw invalidCertificate("noise leaf certificate was not issued by the intermediate");
  }
  if (!import_crypto.Curve.verify(intermediate.key, leaf.details, leaf.signature)) {
    throw invalidCertificate("noise certificate signature invalid");
  }
  if (!Buffer.from(leaf.key).equals(Buffer.from(serverStaticKey))) {
    throw invalidCertificate("noise leaf certificate key does not match the server static key");
  }
};
const runNoise = (operation) => {
  try {
    return operation();
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
};
const makeNoiseHandler = ({ keyPair: { private: privateKey, public: publicKey }, NOISE_HEADER, logger, routingInfo, certificateRoot }) => {
  logger = logger.child({ class: "ns" });
  const session = runNoise(() => new import_baileys_core.NoiseSession(publicKey, NOISE_HEADER, routingInfo));
  const decodeFrameMutex = new import_async_mutex.Mutex();
  let waitingForClientFinish = false;
  let pendingOnFrame;
  const authenticate = (data) => session.authenticate(data);
  const encrypt = (data) => runNoise(() => session.encrypt(data));
  const decrypt = (data) => runNoise(() => session.decrypt(data));
  const mixIntoKey = (data) => runNoise(() => session.mixIntoKey(data));
  const drainFrames = async (onFrame) => {
    let rawFrame = runNoise(() => session.nextFrameRaw());
    while (rawFrame) {
      const frame = session.isFinished ? await (0, import_WABinary.decodeBinaryNode)(Buffer.from(rawFrame)) : rawFrame;
      if (logger.level === "trace") {
        logger.trace({ msg: frame instanceof Uint8Array ? void 0 : frame.attrs.id }, "recv frame");
      }
      onFrame(frame);
      rawFrame = runNoise(() => session.nextFrameRaw());
    }
  };
  return {
    encrypt,
    decrypt,
    authenticate,
    mixIntoKey,
    finishInit: () => decodeFrameMutex.runExclusive(async () => {
      runNoise(() => session.finishInit());
      waitingForClientFinish = false;
      logger.trace("Noise handler transitioned to Transport state");
      const onFrame = pendingOnFrame;
      pendingOnFrame = void 0;
      if (onFrame)
        await drainFrames(onFrame);
    }),
    processHandshake: ({ serverHello }, noiseKey) => {
      if (!serverHello?.ephemeral?.length || !serverHello.static?.length || !serverHello.payload?.length) {
        throw new import_boom.Boom("invalid noise server hello", { statusCode: 400 });
      }
      authenticate(serverHello.ephemeral);
      mixIntoKey(import_crypto.Curve.sharedKey(privateKey, serverHello.ephemeral));
      const serverStaticKey = decrypt(serverHello.static);
      mixIntoKey(import_crypto.Curve.sharedKey(privateKey, serverStaticKey));
      const certificate = decrypt(serverHello.payload);
      verifyNoiseCertificateChain(certificate, serverStaticKey, certificateRoot);
      const encryptedKey = encrypt(noiseKey.public);
      mixIntoKey(import_crypto.Curve.sharedKey(noiseKey.private, serverHello.ephemeral));
      waitingForClientFinish = true;
      return encryptedKey;
    },
    encodeFrame: (data) => runNoise(() => Buffer.from(session.encodeFrameRaw(data))),
    /**
     * @param onFrame - Callback with the signature `(frame: Uint8Array | BinaryNode) => void`.
     * It receives raw bytes during the handshake and a decoded {@link BinaryNode} in transport mode.
     */
    decodeFrame: (data, onFrame) => decodeFrameMutex.runExclusive(async () => {
      runNoise(() => session.feedFrames(data));
      if (waitingForClientFinish) {
        pendingOnFrame = onFrame;
        return;
      }
      await drainFrames(onFrame);
    })
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  __testOnly_ivForCounter,
  makeNoiseHandler,
  verifyNoiseCertificateChain
});
