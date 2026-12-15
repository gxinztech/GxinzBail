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
var wa_web_version_exports = {};
__export(wa_web_version_exports, {
  requestWaWebVersion: () => requestWaWebVersion
});
module.exports = __toCommonJS(wa_web_version_exports);
async function requestWaWebVersion(options = {}) {
  const defaultHeaders = {
    "sec-fetch-site": "none",
    "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  };
  const headers = new Headers(defaultHeaders);
  new Headers(options.headers).forEach((value, key) => headers.set(key, value));
  const response = await fetch("https://web.whatsapp.com/sw.js", {
    ...options,
    method: "GET",
    headers
  });
  if (!response.ok) {
    return { response };
  }
  const regex = /\\?"client_revision\\?":\s*(\d+)/;
  const revision = (await response.text()).match(regex)?.[1];
  return { response, version: revision ? [2, 3e3, +revision] : void 0 };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  requestWaWebVersion
});
