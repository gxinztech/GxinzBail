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
var use_sqlite_auth_state_exports = {};
__export(use_sqlite_auth_state_exports, {
  useSqliteAuthState: () => useSqliteAuthState
});
module.exports = __toCommonJS(use_sqlite_auth_state_exports);
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_auth_utils = require("./auth-utils.js");
var import_generics = require("./generics.js");
async function loadBetterSqlite3() {
  try {
    const mod = await import("better-sqlite3");
    return mod.default ?? mod;
  } catch (err) {
    const helpful = new Error("`better-sqlite3` is required for `useSqliteAuthState`. Install it as a peer dependency: `npm install better-sqlite3` (or `yarn add better-sqlite3`).");
    helpful.cause = err;
    throw helpful;
  }
}
const CREDS_ROW_KEY = "__creds__";
const CREATE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS creds (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS signal_keys (
  type TEXT NOT NULL,
  id TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (type, id)
);
CREATE INDEX IF NOT EXISTS signal_keys_type_idx ON signal_keys(type);
`;
async function useSqliteAuthState(opts) {
  let db;
  const ownsDb = !opts.database;
  try {
    if (opts.database) {
      db = opts.database;
    } else {
      const Database = await loadBetterSqlite3();
      db = new Database(opts.dbPath);
    }
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
    db.exec(CREATE_SCHEMA_SQL);
    const stmts = {
      credsSelect: db.prepare("SELECT value FROM creds WHERE key = ?"),
      credsUpsert: db.prepare("INSERT INTO creds (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"),
      keySelect: db.prepare("SELECT value FROM signal_keys WHERE type = ? AND id = ?"),
      keyUpsert: db.prepare("INSERT INTO signal_keys (type, id, value) VALUES (?, ?, ?) ON CONFLICT(type, id) DO UPDATE SET value = excluded.value"),
      keyDelete: db.prepare("DELETE FROM signal_keys WHERE type = ? AND id = ?"),
      keyListIds: db.prepare("SELECT id FROM signal_keys WHERE type = ?"),
      keyList: db.prepare("SELECT id, value FROM signal_keys WHERE type = ?"),
      clearKeys: db.prepare("DELETE FROM signal_keys")
    };
    const loadCreds = () => {
      const row = stmts.credsSelect.get(CREDS_ROW_KEY);
      if (!row)
        return (0, import_auth_utils.initAuthCreds)();
      return JSON.parse(row.value, import_generics.BufferJSON.reviver);
    };
    const persistCreds = (creds2) => {
      stmts.credsUpsert.run(CREDS_ROW_KEY, JSON.stringify(creds2, import_generics.BufferJSON.replacer));
    };
    const creds = loadCreds();
    const applySetTx = db.transaction((data) => {
      for (const category in data) {
        const type = category;
        const bucket = data[type];
        if (!bucket)
          continue;
        for (const id in bucket) {
          const value = bucket[id];
          if (value === null) {
            stmts.keyDelete.run(type, id);
          } else {
            stmts.keyUpsert.run(type, id, JSON.stringify(value, import_generics.BufferJSON.replacer));
          }
        }
      }
    });
    const handle = db;
    return {
      state: {
        creds,
        keys: {
          get: async (type, ids) => {
            const out = {};
            for (const id of ids) {
              const row = stmts.keySelect.get(type, id);
              if (!row)
                continue;
              let value = JSON.parse(row.value, import_generics.BufferJSON.reviver);
              if (type === "app-state-sync-key" && value) {
                value = import_protococktail.proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              out[id] = value;
            }
            return out;
          },
          set: async (data) => {
            applySetTx.immediate(data);
          },
          clear: async () => {
            stmts.clearKeys.run();
          },
          list: async function* (type) {
            for (const row of stmts.keyList.iterate(type)) {
              let value = JSON.parse(row.value, import_generics.BufferJSON.reviver);
              if (type === "app-state-sync-key" && value) {
                value = import_protococktail.proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              yield [row.id, value];
            }
          },
          listIds: async function* (type) {
            for (const row of stmts.keyListIds.iterate(type)) {
              yield row.id;
            }
          }
        }
      },
      saveCreds: async () => {
        persistCreds(creds);
      },
      close: () => {
        handle.close();
      }
    };
  } catch (err) {
    if (ownsDb && db) {
      try {
        db.close();
      } catch {
      }
    }
    throw err;
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  useSqliteAuthState
});
