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
var business_graphql_exports = {};
__export(business_graphql_exports, {
  FACEBOOK_GRAPHQL_ENDPOINT: () => FACEBOOK_GRAPHQL_ENDPOINT,
  isFacebookGraphQLAuthError: () => isFacebookGraphQLAuthError,
  makeAccessTokenRequest: () => makeAccessTokenRequest,
  makeBusinessGraphQLClient: () => makeBusinessGraphQLClient,
  makeSilentNonceRequest: () => makeSilentNonceRequest,
  parseAccessTokenResponse: () => parseAccessTokenResponse
});
module.exports = __toCommonJS(business_graphql_exports);
var import_boom = require("@hapi/boom");
var import_Defaults = require("../Defaults/index.js");
var import_WABinary = require("../WABinary/index.js");
const FACEBOOK_GRAPHQL_ENDPOINT = "https://graph.facebook.com/graphql";
const NONCE_TIMEOUT_MS = 3e4;
const INVALID_ACCESS_TOKEN = 190;
const GENERIC_FAILURE = 400;
const isFacebookGraphQLAuthError = (error) => {
  if (!(error instanceof import_boom.Boom) || !error.data) {
    return false;
  }
  const { httpStatus, errors } = error.data;
  if (httpStatus === 401 || httpStatus === 403) {
    return true;
  }
  return !!errors?.some((err) => err.code === INVALID_ACCESS_TOKEN || err.code === GENERIC_FAILURE);
};
const makeSilentNonceRequest = () => ({
  tag: "iq",
  attrs: { to: import_WABinary.S_WHATSAPP_NET, type: "get", xmlns: "fb:thrift_iq", smax_id: "118" }
});
const makeAccessTokenRequest = (nonce) => ({
  tag: "iq",
  attrs: { to: import_WABinary.S_WHATSAPP_NET, type: "get", xmlns: "fb:thrift_iq", smax_id: "104" },
  content: [{ tag: "parameters", attrs: {}, content: [{ tag: "code", attrs: {}, content: nonce }] }]
});
const nodeText = (node) => {
  const content = node?.content;
  if (typeof content === "string") {
    return content;
  }
  return content instanceof Uint8Array ? Buffer.from(content).toString("utf-8") : void 0;
};
const parseAccessTokenResponse = (node) => {
  const token = nodeText((0, import_WABinary.getBinaryNodeChild)(node, "access_token"));
  const actorId = (0, import_WABinary.getBinaryNodeChild)(node, "business_person")?.attrs.id;
  if (!token || !actorId) {
    throw new import_boom.Boom("Business access token response is missing access_token or business_person", { statusCode: 500 });
  }
  return { token, actorId };
};
const makeBusinessGraphQLClient = ({ query, ws, getMeId, logger, config }) => {
  let cachedToken;
  let pendingToken;
  let nonceWaiter;
  ws.on("CB:notification,type:business,wa_ad_account_nonce", (node) => {
    const nonce = nodeText((0, import_WABinary.getBinaryNodeChild)(node, "wa_ad_account_nonce"));
    if (!nonce) {
      return;
    }
    if (!nonceWaiter) {
      logger.debug("received a business token nonce without asking for it");
      return;
    }
    nonceWaiter(nonce);
    nonceWaiter = void 0;
  });
  const fetchNonce = async () => {
    let timer;
    const pushed = new Promise((resolve, reject) => {
      nonceWaiter = resolve;
      timer = setTimeout(() => reject(new import_boom.Boom("Timed out waiting for the business token nonce", { statusCode: 408 })), NONCE_TIMEOUT_MS);
    });
    pushed.catch(() => {
    });
    try {
      const result = await query(makeSilentNonceRequest());
      const status = (0, import_WABinary.getBinaryNodeChild)(result, "result")?.attrs.status;
      if (status === "RecoveryRequired") {
        throw new import_boom.Boom("Business access token recovery is required on the primary device", {
          statusCode: 403,
          data: { email: (0, import_WABinary.getBinaryNodeChild)(result, "result")?.attrs.email }
        });
      }
      if (status !== "Success") {
        throw new import_boom.Boom("Unexpected business nonce response", { statusCode: 500, data: result });
      }
      return await pushed;
    } finally {
      clearTimeout(timer);
      nonceWaiter = void 0;
    }
  };
  const acquireToken = async () => {
    for (let attempt = 0; ; attempt++) {
      const nonce = await fetchNonce();
      try {
        return parseAccessTokenResponse(await query(makeAccessTokenRequest(nonce)));
      } catch (error) {
        if (attempt === 0 && error instanceof import_boom.Boom && error.data === 432) {
          logger.debug("business token nonce rejected, requesting a new one");
          continue;
        }
        throw error;
      }
    }
  };
  const getAccessToken = async () => {
    if (cachedToken) {
      return cachedToken;
    }
    pendingToken ?? (pendingToken = acquireToken().then((token) => {
      cachedToken = token;
      return token;
    }).finally(() => {
      pendingToken = void 0;
    }));
    return pendingToken;
  };
  const invalidateAccessToken = (token) => {
    if (cachedToken?.token === token.token) {
      cachedToken = void 0;
    }
  };
  const sendGraphQL = async (docId, accessToken, variables) => {
    const headers = {
      Accept: "application/json",
      "Content-Type": "application/json",
      Origin: import_Defaults.DEFAULT_ORIGIN,
      Referer: `${import_Defaults.DEFAULT_ORIGIN}/`
    };
    const device = (0, import_WABinary.jidDecode)(getMeId())?.device;
    if (device) {
      headers["X-WA-Device-ID"] = String(device);
    }
    const agent = config.fetchAgent;
    const response = await fetch(FACEBOOK_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({ access_token: accessToken, doc_id: docId, variables, locale: "en_US" }),
      dispatcher: config.options?.dispatcher ?? (typeof agent?.dispatch === "function" ? agent : void 0),
      signal: AbortSignal.timeout(6e4)
    });
    let body;
    try {
      body = await response.json();
    } catch {
      body = void 0;
    }
    const errors = [...body?.errors ?? [], ...body?.error ? [body.error] : []];
    if (!response.ok || errors.length) {
      const message = errors.map((err) => err.message || `code ${err.code}`).join(", ") || response.statusText;
      throw new import_boom.Boom(`GraphQL server error: ${message}`, {
        statusCode: response.status >= 400 ? response.status : 400,
        data: { httpStatus: response.status, errors }
      });
    }
    if (body?.data === void 0 || body.data === null) {
      throw new import_boom.Boom("GraphQL response is missing data", { statusCode: 500, data: body });
    }
    return body.data;
  };
  const executeCatalogMutation = async (docId, input) => {
    for (let attempt = 0; ; attempt++) {
      const token = await getAccessToken();
      try {
        return await sendGraphQL(docId, token.token, { input: { ...input, actor_id: token.actorId } });
      } catch (error) {
        if (isFacebookGraphQLAuthError(error)) {
          invalidateAccessToken(token);
          if (attempt === 0) {
            logger.debug({ docId }, "business access token rejected, fetching a new one");
            continue;
          }
        }
        throw error;
      }
    }
  };
  return { getAccessToken, invalidateAccessToken, executeCatalogMutation };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  FACEBOOK_GRAPHQL_ENDPOINT,
  isFacebookGraphQLAuthError,
  makeAccessTokenRequest,
  makeBusinessGraphQLClient,
  makeSilentNonceRequest,
  parseAccessTokenResponse
});
