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
var constants_exports = {};
__export(constants_exports, {
  DOUBLE_BYTE_TOKENS: () => DOUBLE_BYTE_TOKENS,
  SINGLE_BYTE_TOKENS: () => SINGLE_BYTE_TOKENS,
  TAGS: () => TAGS,
  TOKEN_MAP: () => TOKEN_MAP
});
module.exports = __toCommonJS(constants_exports);
var import_binary = require("../../vendor/protococktail-binary.cjs");
const TAGS = {
  LIST_EMPTY: 0,
  DICTIONARY_0: 236,
  DICTIONARY_1: 237,
  DICTIONARY_2: 238,
  DICTIONARY_3: 239,
  INTEROP_JID: 245,
  FB_JID: 246,
  AD_JID: 247,
  LIST_8: 248,
  LIST_16: 249,
  JID_PAIR: 250,
  HEX_8: 251,
  BINARY_8: 252,
  BINARY_20: 253,
  BINARY_32: 254,
  NIBBLE_8: 255,
  PACKED_MAX: 127
};
const DOUBLE_BYTE_TOKENS = import_binary.doubleByteTokens;
const SINGLE_BYTE_TOKENS = ["", ...import_binary.singleByteTokens];
const TOKEN_MAP = {};
for (const [i, SINGLE_BYTE_TOKEN] of SINGLE_BYTE_TOKENS.entries()) {
  TOKEN_MAP[SINGLE_BYTE_TOKEN] = { index: i };
}
for (const [i, DOUBLE_BYTE_TOKEN] of DOUBLE_BYTE_TOKENS.entries()) {
  for (const [j, element] of DOUBLE_BYTE_TOKEN.entries()) {
    TOKEN_MAP[element] = { dict: i, index: j };
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DOUBLE_BYTE_TOKENS,
  SINGLE_BYTE_TOKENS,
  TAGS,
  TOKEN_MAP
});
