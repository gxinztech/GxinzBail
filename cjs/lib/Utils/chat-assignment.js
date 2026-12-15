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
var chat_assignment_exports = {};
__export(chat_assignment_exports, {
  agentIdOf: () => agentIdOf,
  alternateChat: () => alternateChat,
  applyAssignments: () => applyAssignments,
  assignedAgent: () => assignedAgent,
  assignedChats: () => assignedChats,
  chatJid: () => chatJid,
  describeAgent: () => describeAgent,
  emitAssignmentUpdate: () => emitAssignmentUpdate,
  missingAfterSnapshot: () => missingAfterSnapshot,
  parseAssignment: () => parseAssignment
});
module.exports = __toCommonJS(chat_assignment_exports);
var import_boom = require("@hapi/boom");
var import_protococktail = require("../../vendor/protococktail.cjs");
var import_WABinary = require("../WABinary/index.js");
const agentIdOf = (agent) => {
  const id = typeof agent === "string" ? agent : agent?.id;
  if (!id?.trim())
    throw new import_boom.Boom("Missing business agent ID", { statusCode: 400 });
  return id;
};
const chatJid = (jid) => {
  if (!/^[^@\s]+@[^@\s]+$/.test(jid) || !(0, import_WABinary.jidDecode)(jid)?.user)
    return void 0;
  return (0, import_WABinary.jidNormalizedUser)(jid);
};
const alternateChat = async (jid, mapping) => {
  let alternate = null;
  if ((0, import_WABinary.isPnUser)(jid))
    alternate = await mapping.getLIDForPN(jid, { useUSync: false });
  else if ((0, import_WABinary.isLidUser)(jid))
    alternate = await mapping.getPNForLID(jid);
  return alternate && (0, import_WABinary.jidNormalizedUser)(alternate);
};
const currentEntry = async (order, jid, mapping) => {
  const alternate = await alternateChat(jid, mapping);
  return alternate && order.indexOf(alternate) > order.indexOf(jid) ? alternate : jid;
};
const assignedAgent = async (chats, jid, mapping) => chats[await currentEntry(Object.keys(chats), jid, mapping)];
const assignedChats = async (chats, agentId, mapping) => {
  const order = Object.keys(chats);
  const current = [];
  for (const jid of order) {
    if (chats[jid] === agentId && await currentEntry(order, jid, mapping) === jid)
      current.push(jid);
  }
  return current;
};
const describeAgent = (agent, me) => {
  const own = (0, import_WABinary.jidDecode)(me?.id);
  return {
    ...agent,
    name: agent.deviceId === 0 ? me?.name || me?.verifiedName || agent.name : agent.name,
    isMe: !!own && (own.device ?? 0) === agent.deviceId
  };
};
const parseAssignment = (mutation, me) => {
  const { index, operation, syncAction: { value } } = mutation;
  const [verb, id] = index;
  if (index.length !== 2 || typeof id !== "string" || !id)
    return;
  const removed = operation === import_protococktail.proto.SyncdMutation.SyncdOperation.REMOVE;
  if (verb === "deviceAgent") {
    const action = value?.agentAction;
    if (!removed && !action)
      return;
    const deviceId = action && Object.prototype.hasOwnProperty.call(action, "deviceId") ? action.deviceId ?? -1 : -1;
    return { ...describeAgent({ id, name: action?.name ?? "", deviceId, deleted: !!action?.isDeleted }, me), removed };
  }
  if (verb === "agentChatAssignment" && !removed && value?.chatAssignment) {
    const jid = chatJid(id);
    if (jid)
      return { jid, agentId: value.chatAssignment.deviceAgentId ?? "" };
  }
};
const emitAssignmentUpdate = (ev, update) => {
  if ("jid" in update)
    ev.emit("chat-assignment.update", update);
  else
    ev.emit("agent.update", update);
};
const missingAfterSnapshot = async (previous, next, updates, mapping, me) => {
  const missing = [];
  if (!next)
    return missing;
  const agents = new Set(next.agents.map(({ id }) => id));
  const reported = new Set(updates.map((update) => "jid" in update ? update.jid : update.id));
  for (const [jid, agentId] of Object.entries(previous?.chats ?? {})) {
    if (!agentId || next.chats[jid] || reported.has(jid))
      continue;
    const alternate = await alternateChat(jid, mapping).catch(() => null);
    if (!alternate || !next.chats[alternate] && !reported.has(alternate))
      missing.push({ jid, agentId: "" });
  }
  for (const agent of previous?.agents ?? []) {
    if (!agents.has(agent.id) && !reported.has(agent.id))
      missing.push({ ...describeAgent(agent, me), removed: true });
  }
  return missing;
};
const applyAssignments = async (previous, mutations, mapping, me, historical = 0) => {
  const agents = new Map(previous?.agents.map((agent) => [agent.id, agent]));
  const chats = { ...previous?.chats };
  const updates = [];
  for (const [position, mutation] of mutations.entries()) {
    const fresh = position >= historical;
    const update = parseAssignment(mutation, me);
    if (!update)
      continue;
    if ("jid" in update) {
      const { jid, agentId } = update;
      const alternate = await alternateChat(jid, mapping);
      if (alternate)
        delete chats[alternate];
      delete chats[jid];
      if (agentId || !alternate && ((0, import_WABinary.isPnUser)(jid) || (0, import_WABinary.isLidUser)(jid)))
        chats[jid] = agentId;
      if (fresh && (!agentId || agents.has(agentId)))
        updates.push(update);
      continue;
    }
    const { id, name, deviceId, deleted, removed } = update;
    const old = agents.get(id);
    if (removed) {
      agents.delete(id);
      if (fresh)
        updates.push(old ? { ...describeAgent(old, me), removed } : update);
      continue;
    }
    agents.set(id, { id, name, deviceId, deleted });
    if (!fresh)
      continue;
    updates.push(update);
    if (!old) {
      for (const jid of await assignedChats(chats, id, mapping))
        updates.push({ jid, agentId: id });
    }
  }
  return { agents: [...agents.values()], chats, updates };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  agentIdOf,
  alternateChat,
  applyAssignments,
  assignedAgent,
  assignedChats,
  chatJid,
  describeAgent,
  emitAssignmentUpdate,
  missingAfterSnapshot,
  parseAssignment
});
