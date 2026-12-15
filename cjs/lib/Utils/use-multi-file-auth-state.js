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
var use_multi_file_auth_state_exports = {};
__export(use_multi_file_auth_state_exports, {
  AuthFileCorruptError: () => AuthFileCorruptError,
  useMultiFileAuthState: () => useMultiFileAuthState
});
module.exports = __toCommonJS(use_multi_file_auth_state_exports);
var import_async_mutex = require("async-mutex");
var import_promises = require("fs/promises");
var import_path = require("path");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_auth_utils = require("./auth-utils.js");
var import_generics = require("./generics.js");
class AuthFileCorruptError extends Error {
  constructor(path, cause) {
    super(`Auth file is corrupt or unreadable: ${path}`);
    this.name = "AuthFileCorruptError";
    this.path = path;
    this.cause = cause;
  }
}
const fileLocks = /* @__PURE__ */ new Map();
const acquireFileLock = async (path) => {
  let entry = fileLocks.get(path);
  if (!entry) {
    entry = { mutex: new import_async_mutex.Mutex(), refCount: 0 };
    fileLocks.set(path, entry);
  }
  entry.refCount++;
  const release = await entry.mutex.acquire();
  return () => {
    release();
    entry.refCount--;
    if (entry.refCount === 0 && fileLocks.get(path) === entry) {
      fileLocks.delete(path);
    }
  };
};
const TYPES_WITH_PREFIX_COLLISIONS = ["sender-key", "sender-key-memory"];
const fixFileName = (file) => file?.replace(/\//g, "__")?.replace(/\\/g, "__")?.replace(/:/g, "-");
const useMultiFileAuthState = async (folder) => {
  const errorCode = (error) => {
    if (typeof error === "object" && error !== null && "code" in error) {
      const code = error.code;
      return typeof code === "string" ? code : void 0;
    }
    return void 0;
  };
  const tryReadAndParse = async (path) => {
    let raw;
    try {
      raw = await (0, import_promises.readFile)(path, { encoding: "utf-8" });
    } catch (error) {
      if (errorCode(error) === "ENOENT")
        return { kind: "missing" };
      throw error;
    }
    try {
      return { kind: "ok", value: JSON.parse(raw, import_generics.BufferJSON.reviver) };
    } catch (error) {
      return { kind: "corrupt", cause: error };
    }
  };
  const writeData = async (data, file) => {
    const filePath = (0, import_path.join)(folder, fixFileName(file));
    const tmpPath = `${filePath}.tmp`;
    const bakPath = `${filePath}.bak`;
    const release = await acquireFileLock(filePath);
    try {
      await (0, import_promises.writeFile)(tmpPath, JSON.stringify(data, import_generics.BufferJSON.replacer), { mode: 384 });
      await (0, import_promises.rename)(filePath, bakPath).catch((err) => {
        if (errorCode(err) !== "ENOENT")
          throw err;
      });
      await (0, import_promises.rename)(tmpPath, filePath);
    } finally {
      release();
    }
  };
  const unlinkIgnoreMissing = async (path) => {
    try {
      await (0, import_promises.unlink)(path);
    } catch (err) {
      if (errorCode(err) !== "ENOENT")
        throw err;
    }
  };
  const readData = async (file) => {
    const filePath = (0, import_path.join)(folder, fixFileName(file));
    const bakPath = `${filePath}.bak`;
    const release = await acquireFileLock(filePath);
    try {
      const primary = await tryReadAndParse(filePath);
      if (primary.kind === "ok")
        return primary.value;
      if (primary.kind === "missing") {
        const backup2 = await tryReadAndParse(bakPath);
        if (backup2.kind === "ok")
          return backup2.value;
        if (backup2.kind === "missing")
          return null;
        throw new AuthFileCorruptError(bakPath, backup2.cause);
      }
      const backup = await tryReadAndParse(bakPath);
      if (backup.kind === "ok")
        return backup.value;
      throw new AuthFileCorruptError(filePath, primary.cause);
    } finally {
      release();
    }
  };
  const removeData = async (file) => {
    const filePath = (0, import_path.join)(folder, fixFileName(file));
    const tmpPath = `${filePath}.tmp`;
    const bakPath = `${filePath}.bak`;
    const release = await acquireFileLock(filePath);
    try {
      await Promise.all([unlinkIgnoreMissing(filePath), unlinkIgnoreMissing(tmpPath), unlinkIgnoreMissing(bakPath)]);
    } finally {
      release();
    }
  };
  const folderInfo = await (0, import_promises.stat)(folder).catch(() => {
  });
  if (folderInfo) {
    if (!folderInfo.isDirectory()) {
      throw new Error(`found something that is not a directory at ${folder}, either delete it or specify a different location`);
    }
  } else {
    await (0, import_promises.mkdir)(folder, { recursive: true });
  }
  const creds = await readData("creds.json") || (0, import_auth_utils.initAuthCreds)();
  function decodeIdForType(type, encodedId) {
    if (type === "sender-key") {
      return encodedId.replace(/--/g, "::");
    }
    if (type === "app-state-sync-key") {
      return encodedId.replace(/__/g, "/");
    }
    return encodedId;
  }
  async function* iterateType(type) {
    const entries = await (0, import_promises.readdir)(folder);
    const prefix = `${fixFileName(type)}-`;
    const longerPrefixes = TYPES_WITH_PREFIX_COLLISIONS.filter((other) => other !== type && other.startsWith(`${type}-`)).map((other) => `${fixFileName(other)}-`);
    for (const filename of entries) {
      if (!filename.startsWith(prefix) || !filename.endsWith(".json"))
        continue;
      if (longerPrefixes.some((p) => filename.startsWith(p)))
        continue;
      if (filename.endsWith(".tmp") || filename.endsWith(".bak"))
        continue;
      const encodedId = filename.slice(prefix.length, -".json".length);
      yield { id: decodeIdForType(type, encodedId), filename };
    }
  }
  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(ids.map(async (id) => {
            let value = await readData(`${type}-${id}.json`);
            if (type === "app-state-sync-key" && value) {
              value = import_protococktail.proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            if (value !== null && value !== void 0) {
              data[id] = value;
            }
          }));
          return data;
        },
        set: async (data) => {
          const writes = [];
          const deletions = [];
          for (const category in data) {
            const type = category;
            for (const id in data[type]) {
              const value = data[type][id];
              const file = `${type}-${id}.json`;
              if (value) {
                writes.push({ file, value });
              } else {
                deletions.push(file);
              }
            }
          }
          for (const w of writes) {
            await writeData(w.value, w.file);
          }
          await Promise.all(deletions.map((file) => removeData(file)));
        },
        clear: async () => {
          const entries = await (0, import_promises.readdir)(folder).catch(() => []);
          await Promise.all(entries.filter((f) => f !== "creds.json" && (f.endsWith(".json") || f.endsWith(".json.tmp") || f.endsWith(".json.bak"))).map((f) => unlinkIgnoreMissing((0, import_path.join)(folder, f))));
        },
        list: async function* (type) {
          for await (const entry of iterateType(type)) {
            let value = await readData(entry.filename);
            if (type === "app-state-sync-key" && value) {
              value = import_protococktail.proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            if (value !== null && value !== void 0) {
              yield [entry.id, value];
            }
          }
        },
        listIds: async function* (type) {
          for await (const entry of iterateType(type)) {
            yield entry.id;
          }
        }
      }
    },
    saveCreds: async () => {
      return writeData(creds, "creds.json");
    }
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AuthFileCorruptError,
  useMultiFileAuthState
});
