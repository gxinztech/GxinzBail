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
var proto_wire_exports = {};
__export(proto_wire_exports, {
  bytesField: () => bytesField,
  encodeVarint: () => encodeVarint,
  readFields: () => readFields,
  stringField: () => stringField,
  varintField: () => varintField
});
module.exports = __toCommonJS(proto_wire_exports);
var import_boom = require("@hapi/boom");
const encodeVarint = (value) => {
  if (!Number.isFinite(value)) {
    throw new import_boom.Boom(`cannot encode ${value} as a protobuf varint`, { statusCode: 400 });
  }
  const bytes = [];
  let v = Math.max(0, Math.floor(value));
  while (v > 127) {
    bytes.push(v % 128 | 128);
    v = Math.floor(v / 128);
  }
  bytes.push(v);
  return Buffer.from(bytes);
};
const stringField = (field, value) => bytesField(field, Buffer.from(value, "utf8"));
const bytesField = (field, data) => Buffer.concat([encodeVarint(field << 3 | 2), encodeVarint(data.length), data]);
const varintField = (field, value) => Buffer.concat([encodeVarint(field << 3), encodeVarint(value)]);
function* readFields(buf) {
  let pos = 0;
  const readVarint = () => {
    let result = 0;
    let shift = 0;
    for (; ; ) {
      if (pos >= buf.length) {
        throw new import_boom.Boom("truncated varint in protobuf data", { statusCode: 400 });
      }
      const byte = buf[pos++];
      result += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) {
        return result;
      }
      shift += 7;
      if (shift > 63) {
        throw new import_boom.Boom("invalid varint in protobuf data", { statusCode: 400 });
      }
    }
  };
  const skip = (length) => {
    if (pos + length > buf.length) {
      throw new import_boom.Boom("truncated field in protobuf data", { statusCode: 400 });
    }
    pos += length;
  };
  while (pos < buf.length) {
    const key = readVarint();
    const field = Math.floor(key / 8);
    const wireType = key & 7;
    switch (wireType) {
      case 0:
        yield { field, wireType, value: readVarint() };
        break;
      case 1:
        skip(8);
        break;
      case 2: {
        const length = readVarint();
        if (pos + length > buf.length) {
          throw new import_boom.Boom("truncated field in protobuf data", { statusCode: 400 });
        }
        yield { field, wireType, value: buf.subarray(pos, pos + length) };
        pos += length;
        break;
      }
      case 5:
        skip(4);
        break;
      default:
        throw new import_boom.Boom(`unsupported wire type ${wireType} in protobuf data`, { statusCode: 400 });
    }
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  bytesField,
  encodeVarint,
  readFields,
  stringField,
  varintField
});
