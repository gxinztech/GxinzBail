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
var group_history_toggle_exports = {};
__export(group_history_toggle_exports, {
  GROUP_HISTORY_TOGGLE_ACTION: () => GROUP_HISTORY_TOGGLE_ACTION,
  GroupHistoryToggleMode: () => GroupHistoryToggleMode,
  decodeSyncActionData: () => decodeSyncActionData,
  encodeSyncActionData: () => encodeSyncActionData
});
module.exports = __toCommonJS(group_history_toggle_exports);
var import_protococktail = require("../../vendor/protococktail.cjs");
const GROUP_HISTORY_TOGGLE_ACTION = "group_history_toggle";
const GroupHistoryToggleMode = {
  UNKNOWN: 0,
  ON: 1,
  OFF: 2
};
const decodeSyncActionData = (bytes) => import_protococktail.proto.SyncActionData.decode(bytes);
const encodeSyncActionData = (data) => import_protococktail.proto.SyncActionData.encode(data).finish();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GROUP_HISTORY_TOGGLE_ACTION,
  GroupHistoryToggleMode,
  decodeSyncActionData,
  encodeSyncActionData
});
