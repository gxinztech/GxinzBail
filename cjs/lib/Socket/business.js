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
var business_exports = {};
__export(business_exports, {
  makeBusinessSocket: () => makeBusinessSocket
});
module.exports = __toCommonJS(business_exports);
var import_boom = require("@hapi/boom");
var import_Types = require("../Types/index.js");
var import_Utils = require("../Utils/index.js");
var import_business = require("../Utils/business.js");
var import_WABinary = require("../WABinary/index.js");
var import_business_graphql = require("./business-graphql.js");
var import_messages_recv = require("./messages-recv.js");
var import_mex = require("./mex.js");
const makeBusinessSocket = (config) => {
  const sock = (0, import_messages_recv.makeMessagesRecvSocket)(config);
  const { authState, query, waUploadToServer, generateMessageTag, ws } = sock;
  const updateBussinesProfile = async (args) => {
    const node = [];
    const simpleFields = ["address", "email", "description"];
    node.push(...simpleFields.filter((key) => args[key] !== void 0 && args[key] !== null).map((key) => ({
      tag: key,
      attrs: {},
      content: args[key]
    })));
    if (args.websites !== void 0) {
      node.push(...args.websites.map((website) => ({
        tag: "website",
        attrs: {},
        content: website
      })));
    }
    if (args.hours !== void 0) {
      node.push({
        tag: "business_hours",
        attrs: { timezone: args.hours.timezone },
        content: args.hours.days.map((dayConfig) => {
          const base = {
            tag: "business_hours_config",
            attrs: {
              day_of_week: dayConfig.day,
              mode: dayConfig.mode
            }
          };
          if (dayConfig.mode === "specific_hours") {
            return {
              ...base,
              attrs: {
                ...base.attrs,
                open_time: dayConfig.openTimeInMinutes,
                close_time: dayConfig.closeTimeInMinutes
              }
            };
          }
          return base;
        })
      });
    }
    const result = await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "set",
        xmlns: "w:biz"
      },
      content: [
        {
          tag: "business_profile",
          attrs: {
            v: "3",
            mutation_type: "delta"
          },
          content: node
        }
      ]
    });
    return result;
  };
  const updateCoverPhoto = async (photo) => {
    const { fileSha256, filePath } = await (0, import_Utils.getRawMediaUploadData)(photo, "biz-cover-photo");
    const fileSha256B64 = fileSha256.toString("base64");
    const { meta_hmac, fbid, ts } = await waUploadToServer(filePath, {
      fileEncSha256B64: fileSha256B64,
      mediaType: "biz-cover-photo"
    });
    await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "set",
        xmlns: "w:biz"
      },
      content: [
        {
          tag: "business_profile",
          attrs: {
            v: "3",
            mutation_type: "delta"
          },
          content: [
            {
              tag: "cover_photo",
              attrs: { id: String(fbid), op: "update", token: meta_hmac, ts: String(ts) }
            }
          ]
        }
      ]
    });
    return fbid;
  };
  const removeCoverPhoto = async (id) => {
    return await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "set",
        xmlns: "w:biz"
      },
      content: [
        {
          tag: "business_profile",
          attrs: {
            v: "3",
            mutation_type: "delta"
          },
          content: [
            {
              tag: "cover_photo",
              attrs: { op: "delete", id }
            }
          ]
        }
      ]
    });
  };
  const catalogJid = (jid) => (0, import_WABinary.jidNormalizedUser)(jid || authState.creds.me?.lid || authState.creds.me?.id);
  const getCatalog = async ({ jid, limit, cursor }) => {
    const response = await (0, import_mex.executeWMexQuery)({
      request: {
        product_catalog: {
          jid: catalogJid(jid),
          allow_shop_source: "ALLOWSHOPSOURCE_TRUE",
          width: "100",
          height: "100",
          limit: String(limit || 10),
          ...cursor ? { after: cursor } : {}
        }
      }
    }, import_Types.QueryIds.CATALOG, import_Types.XWAPaths.xwa_product_catalog_get_product_catalog, query, generateMessageTag);
    return (0, import_business.parseCatalogGraphQL)(response);
  };
  const getCollections = async (jid, limit = 51) => {
    const response = await (0, import_mex.executeWMexQuery)({
      request: {
        collections: {
          biz_jid: catalogJid(jid),
          collection_limit: String(limit),
          item_limit: String(limit),
          width: "100",
          height: "100"
        }
      }
    }, import_Types.QueryIds.CATALOG_COLLECTIONS, import_Types.XWAPaths.xwa_product_catalog_get_collections, query, generateMessageTag);
    return (0, import_business.parseCollectionsGraphQL)(response);
  };
  const getOrderDetails = async (orderId, tokenBase64) => {
    const result = await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "get",
        xmlns: "fb:thrift_iq",
        smax_id: "5"
      },
      content: [
        {
          tag: "order",
          attrs: {
            op: "get",
            id: orderId
          },
          content: [
            {
              tag: "image_dimensions",
              attrs: {},
              content: [
                {
                  tag: "width",
                  attrs: {},
                  content: Buffer.from("100")
                },
                {
                  tag: "height",
                  attrs: {},
                  content: Buffer.from("100")
                }
              ]
            },
            {
              tag: "token",
              attrs: {},
              content: Buffer.from(tokenBase64)
            }
          ]
        }
      ]
    });
    return (0, import_business.parseOrderDetailsNode)(result);
  };
  const businessGraphQL = (0, import_business_graphql.makeBusinessGraphQLClient)({
    query,
    ws,
    getMeId: () => authState.creds.me?.id,
    logger: config.logger,
    config
  });
  const productImageDimensions = { width: 100, height: 100 };
  const parseProductMutation = (product, root) => {
    if (!product?.id) {
      throw new import_boom.Boom(`Unexpected ${root} response, product is missing`, { statusCode: 500 });
    }
    return (0, import_business.parseProductGraphQL)(product);
  };
  const productUpdate = async (productId, update) => {
    update = await (0, import_business.uploadingNecessaryImagesOfProduct)(update, waUploadToServer);
    const response = await businessGraphQL.executeCatalogMutation(import_Types.QueryIds.CATALOG_EDIT_PRODUCT, {
      product: {
        biz_jid: catalogJid(),
        product_id: productId,
        ...productImageDimensions,
        product_info: (0, import_business.toProductGraphQLInput)(update)
      }
    });
    return parseProductMutation(response.xfb_whatsapp_catalog_edit_product?.product, "xfb_whatsapp_catalog_edit_product");
  };
  const productCreate = async (create) => {
    create.isHidden = !!create.isHidden;
    create = await (0, import_business.uploadingNecessaryImagesOfProduct)(create, waUploadToServer);
    const response = await businessGraphQL.executeCatalogMutation(import_Types.QueryIds.CATALOG_ADD_PRODUCT, {
      product: {
        biz_jid: catalogJid(),
        ...productImageDimensions,
        product_info: (0, import_business.toProductGraphQLInput)(create)
      }
    });
    return parseProductMutation(response.xfb_whatsapp_catalog_add_product?.product, "xfb_whatsapp_catalog_add_product");
  };
  const productDelete = async (productIds) => {
    const response = await businessGraphQL.executeCatalogMutation(import_Types.QueryIds.CATALOG_DELETE_PRODUCT, { biz_jid: catalogJid(), product_ids: productIds });
    const deleted = response.xfb_whatsapp_catalog_delete_product?.deleted_count;
    if (typeof deleted !== "number") {
      throw new import_boom.Boom("Unexpected xfb_whatsapp_catalog_delete_product response, deleted_count is missing", {
        statusCode: 500
      });
    }
    return { deleted };
  };
  return {
    ...sock,
    logger: config.logger,
    getOrderDetails,
    getCatalog,
    getCollections,
    productCreate,
    productDelete,
    productUpdate,
    updateBussinesProfile,
    updateCoverPhoto,
    removeCoverPhoto
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeBusinessSocket
});
