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
var reconnect_exports = {};
__export(reconnect_exports, {
  defaultReconnectPolicy: () => defaultReconnectPolicy
});
module.exports = __toCommonJS(reconnect_exports);
var import_Types = require("../Types/index.js");
const FATAL_STATUS_CODES = /* @__PURE__ */ new Set([
  import_Types.DisconnectReason.loggedOut,
  import_Types.DisconnectReason.forbidden,
  import_Types.DisconnectReason.connectionReplaced,
  import_Types.DisconnectReason.multideviceMismatch
]);
const MAX_BACKOFF_MS = 3e4;
const defaultReconnectPolicy = ({ statusCode, initiatedBy, attempt, isLoggedIn }) => {
  if (statusCode === import_Types.DisconnectReason.restartRequired) {
    return 0;
  }
  if (initiatedBy === "local" || statusCode !== void 0 && FATAL_STATUS_CODES.has(statusCode)) {
    return false;
  }
  if (!isLoggedIn) {
    return false;
  }
  const backoff = Math.min(MAX_BACKOFF_MS, 1e3 * 2 ** Math.min(Math.max(attempt - 1, 0), 5));
  return backoff + Math.floor(Math.random() * 250);
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  defaultReconnectPolicy
});
