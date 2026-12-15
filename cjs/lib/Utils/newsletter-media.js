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
var newsletter_media_exports = {};
__export(newsletter_media_exports, {
  isSameNewsletterUpload: () => isSameNewsletterUpload,
  newsletterMediaHandles: () => newsletterMediaHandles,
  registerNewsletterMediaHandle: () => registerNewsletterMediaHandle
});
module.exports = __toCommonJS(newsletter_media_exports);
const newsletterMediaHandles = /* @__PURE__ */ new WeakMap();
const uploadPaths = (payload) => ({
  directPath: "directPath" in payload ? payload.directPath : void 0,
  url: "url" in payload ? payload.url : void 0
});
const registerNewsletterMediaHandle = (payload, handle) => {
  newsletterMediaHandles.set(payload, { handle, ...uploadPaths(payload) });
};
const isSameNewsletterUpload = (entry, payload) => {
  const { directPath, url } = uploadPaths(payload);
  return !!(entry.directPath || entry.url) && (entry.directPath ?? void 0) === (directPath ?? void 0) && (entry.url ?? void 0) === (url ?? void 0);
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  isSameNewsletterUpload,
  newsletterMediaHandles,
  registerNewsletterMediaHandle
});
