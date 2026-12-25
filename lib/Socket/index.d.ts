import type { SocketStatus, UserFacingSocketConfig } from '../Types/index.js';
type AlbumItem = {
    image?: any;
    video?: any;
    caption?: string;
};
type TombolInteraktif = {
    type: 'reply';
    text: string;
    id: string;
} | {
    type: 'url';
    text: string;
    url: string;
} | {
    type: 'copy';
    text: string;
    code: string;
} | {
    type: 'call';
    text: string;
    phone: string;
};
type OpsiInteraktif = {
    text: string;
    footer?: string;
    title?: string;
    buttons: TombolInteraktif[];
    /** pakai bentuk node <biz> yang lebih baru (opt-in) */
    bizV2?: boolean;
    /** kirim node "bot" (tidak dipakai secara bawaan, bisa membuat tombol tidak muncul) */
    botNode?: boolean;
};
declare const makeWASocket: (config: UserFacingSocketConfig) => {
    sendTable: (jid: string, title: string, header: string[], baris: string[][], opsi?: {
        atas?: string;
        bawah?: string;
        quoted?: any;
        rich?: boolean;
    }) => Promise<any>;
    sendList: (jid: string, title: string, item: [string, string][], opsi?: {
        atas?: string;
        bawah?: string;
        quoted?: any;
        rich?: boolean;
    }) => Promise<any>;
    sendCodeBlock: (jid: string, isi: string, opsi?: {
        atas?: string;
        bawah?: string;
        quoted?: any;
        rich?: boolean;
    } & {
        language?: string;
    }) => Promise<any>;
    /** Rich response gabungan dalam satu pesan: messageType 2 teks, 4 tabel, 5 kode. header dan footer jadi blok teks */
    sendRichMessage: (jid: string, submessages: any[], quoted?: any, opsi?: {
        header?: string;
        footer?: string;
    }) => Promise<any>;
    /** pending sends, active chats and how long sending is paused */
    getSendQueueStats: () => {
        pending: number;
        activeChats: number;
        pausedForMs: number;
    };
    /** pause all outgoing messages for `ms` milliseconds */
    pauseSending: (ms: number) => void | undefined;
    /** Kirim poll: 2 sampai 12 pilihan. selectableCount bawaan 1 (0 = boleh pilih semua) */
    sendPoll: (jid: string, name: string, values: string[], opsi?: {
        selectableCount?: number;
        quoted?: any;
    }) => Promise<any>;
    /** Kirim link dengan preview. url boleh string atau array. headerText dan footer ditambahkan ke teks */
    sendLink: (jid: string, teks: string, url: string | string[], opsi?: {
        headerText?: string;
        footer?: string;
        quoted?: any;
    }) => Promise<any>;
    /** Kirim permintaan pembayaran. amount dalam satuan mata uang (bukan x1000) */
    sendPaymentRequest: (jid: string, data: {
        amount: number;
        currency?: string;
        note?: string;
        expiresInSec?: number;
        from?: string;
    }, opsi?: {
        quoted?: any;
    }) => Promise<any>;
    /** Kirim pesan produk katalog. price dalam satuan mata uang (bukan x1000) */
    sendProduct: (jid: string, data: {
        id: string;
        title: string;
        description?: string;
        price: number;
        salePrice?: number;
        currency?: string;
        retailerId?: string;
        url?: string;
        image: any;
        businessOwnerJid?: string;
        body?: string;
        footer?: string;
    }, opsi?: {
        quoted?: any;
    }) => Promise<any>;
    /** Kirim pesan order. status: INQUIRY, ACCEPTED atau DECLINED. total dalam satuan mata uang */
    sendOrder: (jid: string, data: {
        orderId: string;
        itemCount?: number;
        status?: 'INQUIRY' | 'ACCEPTED' | 'DECLINED';
        message?: string;
        orderTitle?: string;
        sellerJid?: string;
        total: number;
        currency?: string;
        token?: string;
    }, opsi?: {
        quoted?: any;
    }) => Promise<any>;
    /** Terima suara poll. Poll harus dikirim lewat sendPoll di proses ini (atau getMessage mengembalikannya). Mengembalikan fungsi berhenti */
    onPollVote: (handler: (vote: {
        pollId: string;
        chat: string;
        title: string;
        voter: string;
        voterName?: string | null;
        selected: string[];
        correctAnswer?: string;
        isCorrect?: boolean;
        results: {
            name: string;
            count: number;
            voters: string[];
        }[];
        timestamp: number;
        key: any;
    }) => void | Promise<void>) => () => boolean;
    /** Kirim 1 sampai 20 kontak: { name, number, org? } atau array-nya */
    sendContact: (jid: string, kontak: {
        name: string;
        number: string;
        org?: string;
    } | {
        name: string;
        number: string;
        org?: string;
    }[], opsi?: {
        displayName?: string;
        quoted?: any;
    }) => Promise<any>;
    /** Kirim lokasi */
    sendLocation: (jid: string, lat: number, lon: number, opsi?: {
        name?: string;
        address?: string;
        quoted?: any;
    }) => Promise<any>;
    /** Kirim voice note. Bawaan audio/ogg; codecs=opus */
    sendVoiceNote: (jid: string, audio: any, opsi?: {
        mimetype?: string;
        quoted?: any;
    }) => Promise<any>;
    /** Reaksi emoji ke pesan. emoji kosong menghapus reaksi */
    sendReact: (jid: string, key: any, emoji?: string) => Promise<any>;
    /** Sematkan pesan. duration '24h' (bawaan), '7d' atau '30d' */
    pinMessage: (jid: string, key: any, opsi?: {
        duration?: '24h' | '7d' | '30d';
    }) => Promise<any>;
    /** Lepas sematan pesan */
    unpinMessage: (jid: string, key: any) => Promise<any>;
    /** Tag semua anggota pakai fitur @semua bawaan WhatsApp. label bawaan '@semua'; manual: true = daftar @nomor */
    tagAll: (jid: string, teks?: string, opsi?: {
        label?: string;
        manual?: boolean;
        quoted?: any;
    }) => Promise<any>;
    /** Tag semua anggota grup tanpa menampilkan daftar (hidetag) */
    hideTag: (jid: string, teks: string, opsi?: {
        quoted?: any;
    }) => Promise<any>;
    /** Kirim kuis poll bawaan WhatsApp. answer: teks pilihan benar atau nomor urut (mulai 0) */
    sendQuiz: (jid: string, soal: string, pilihan: string[], opsi: {
        answer: string | number;
        quoted?: any;
    }) => Promise<any>;
    /** Kirim halaman HTML yang tampil langsung di chat (mini game dll). Jalan di sisi penerima, tanpa jalur balik ke bot */
    sendHtml: (jid: string, html: string, opsi?: {
        title?: string;
        responseId?: string;
        botJid?: string;
    }) => Promise<string | undefined>;
    /** Kirim musik: audio yang bisa diputar + kartu cover/judul/artis. audio dan cover = Buffer, path, atau URL */
    sendMusic: (jid: string, opsi: {
        audio: Buffer | string;
        cover?: Buffer | string;
        title?: string;
        artist?: string;
        duration?: string;
        audioMime?: string;
        quoted?: any;
        besar?: boolean;
        /** 'html' (bawaan): kartu HTML + audio. 'gambar': cover gambar + audio. 'polos': audio saja */
        tampilan?: 'html' | 'gambar' | 'polos';
        /** Warna utama kartu HTML, contoh '#ff5599' */
        warna?: string;
        /** Buat kartu HTML sendiri. esc = fungsi untuk mengamankan teks sebelum masuk HTML */
        kartu?: (data: {
            title: string;
            artist: string;
            duration: string;
            cover?: Buffer;
        }, esc: (t: unknown) => string) => string | Promise<string>;
    }) => Promise<any>;
    /** Carousel geser kiri-kanan. Tiap kartu wajib punya image atau video dan minimal 1 tombol */
    sendCarousel: (jid: string, data: {
        body?: string;
        footer?: string;
        cards: ({
            image?: any;
            video?: any;
            title?: string;
            body?: string;
            footer?: string;
            buttons: any[];
        } | {
            header: any;
            body?: string;
            footer?: string;
            buttons: any[];
        })[];
        cardType?: number;
    }, opsi?: any) => Promise<any>;
    editMessage(jid: string, key: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }, text: string, opsi?: { skipRateLimit?: boolean; [k: string]: unknown }): Promise<unknown>;
    sendProgress(jid: string, text: string, opsi?: { skipRateLimit?: boolean; [k: string]: unknown }): Promise<{ key: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; update: (text: string) => Promise<unknown> }>;
    checkHtml(html: string): { ok: boolean; bytes: number; problems: string[]; warnings: string[] };
    sendScheduled(jid: string, content: Record<string, any>, opsi: { at?: Date | number; delay?: number; skipRateLimit?: boolean; [k: string]: unknown }): Promise<{ key: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; revealKeyId: string; scheduledAt: Date }>;
    cekIDSaluran: (link: string) => Promise<import("../Types/index.js").NewsletterMetadata | null>;
    sendAlbum: (jid: string, items: AlbumItem[], options?: any) => Promise<(import("../Types/index.js").WAMessage | undefined)[]>;
    sendInteractive: (jid: string, opsi: OpsiInteraktif, options?: any) => Promise<any>;
    communityMetadata: (jid: string) => Promise<import("../index.js").GroupMetadata>;
    communityCreate: (subject: string, body: string) => Promise<import("../index.js").GroupMetadata | null>;
    communityCreateGroup: (subject: string, participants: string[], parentCommunityJid: string) => Promise<import("../index.js").GroupMetadata | null>;
    communityLeave: (id: string) => Promise<void>;
    communityUpdateSubject: (jid: string, subject: string) => Promise<void>;
    communityLinkGroup: (groupJid: string, parentCommunityJid: string) => Promise<void>;
    communityUnlinkGroup: (groupJid: string, parentCommunityJid: string) => Promise<void>;
    communityFetchLinkedGroups: (jid: string) => Promise<{
        communityJid: string;
        isCommunity: boolean;
        linkedGroups: {
            id: string | undefined;
            subject: string;
            creation: number | undefined;
            owner: string | undefined;
            size: number | undefined;
        }[];
    }>;
    communityRequestParticipantsList: (jid: string) => Promise<{
        [key: string]: string;
    }[]>;
    communityRequestParticipantsUpdate: (jid: string, participants: string[], action: "approve" | "reject") => Promise<{
        status: string;
        jid: string | undefined;
    }[]>;
    communityParticipantsUpdate: (jid: string, participants: string[], action: import("../index.js").ParticipantAction) => Promise<{
        status: string;
        jid: string | undefined;
        content: import("../index.js").BinaryNode;
    }[]>;
    communityUpdateDescription: (jid: string, description?: string) => Promise<void>;
    communityInviteCode: (jid: string) => Promise<string | undefined>;
    communityRevokeInvite: (jid: string) => Promise<string | undefined>;
    communityAcceptInvite: (code: string) => Promise<string | undefined>;
    communityRevokeInviteV4: (communityJid: string, invitedJid: string) => Promise<boolean>;
    communityAcceptInviteV4: (key: string | import("../index.js").WAMessageKey, inviteMessage: import("protococktail").proto.Message.IGroupInviteMessage) => Promise<any>;
    communityGetInviteInfo: (code: string) => Promise<import("../index.js").GroupMetadata>;
    communityToggleEphemeral: (jid: string, ephemeralExpiration: number) => Promise<void>;
    communitySettingUpdate: (jid: string, setting: "announcement" | "not_announcement" | "locked" | "unlocked") => Promise<void>;
    communityMemberAddMode: (jid: string, mode: "admin_add" | "all_member_add") => Promise<void>;
    communityJoinApprovalMode: (jid: string, mode: "on" | "off") => Promise<void>;
    communityFetchAllParticipating: () => Promise<{
        [_: string]: import("../index.js").GroupMetadata;
    }>;
    logger: import("../Utils/logger.js").ILogger;
    getOrderDetails: (orderId: string, tokenBase64: string) => Promise<import("../index.js").OrderDetails>;
    getCatalog: ({ jid, limit, cursor }: import("../index.js").GetCatalogOptions) => Promise<{
        products: import("../index.js").Product[];
        nextPageCursor: string | undefined;
    }>;
    getCollections: (jid?: string, limit?: number) => Promise<{
        collections: import("../index.js").CatalogCollection[];
    }>;
    productCreate: (create: import("../index.js").ProductCreate) => Promise<import("../index.js").Product>;
    productDelete: (productIds: string[]) => Promise<{
        deleted: number;
    }>;
    productUpdate: (productId: string, update: import("../index.js").ProductUpdate) => Promise<import("../index.js").Product>;
    updateBussinesProfile: (args: import("../Types/Bussines.js").UpdateBussinesProfileProps) => Promise<any>;
    updateCoverPhoto: (photo: import("../index.js").WAMediaUpload) => Promise<number>;
    removeCoverPhoto: (id: string) => Promise<any>;
    sendMessageAck: (node: import("../index.js").BinaryNode, errorCode?: number) => Promise<void>;
    sendRetryRequest: (node: import("../index.js").BinaryNode, forceIncludeKeys?: boolean, statusSessionMode?: 0 | 2 | 1 | 3 | undefined, decodedStatusKind?: import("../index.js").WAMessage["statusKind"]) => Promise<void>;
    rejectCall: (callId: string, callFrom: string) => Promise<void>;
    setCallStanzaHandler: (handler: import("../index.js").CallStanzaHandler | undefined) => void;
    fetchMessageHistory: (count: number, oldestMsgKey: import("../index.js").WAMessageKey, oldestMsgTimestamp: number | import("long").default) => Promise<string>;
    requestPlaceholderResend: (messageKey: import("../index.js").WAMessageKey, msgData?: Partial<import("../index.js").WAMessage>) => Promise<string | undefined>;
    importGroupHistoryBundle: (message: import("../index.js").WAMessage) => Promise<import("../index.js").WAMessage[]>;
    messageRetryManager: import("../index.js").MessageRetryManager | null;
    userDevicesCache: import("../index.js").PossiblyExtendedCacheStore | import("@cacheable/node-cache").NodeCache<import("../index.js").JidWithDevice[]>;
    devicesMutex: {
        mutex<T>(code: () => Promise<T> | T): Promise<T>;
    };
    issuePrivacyTokens: (jids: string[], timestamp?: number) => Promise<any>;
    assertSessions: (jids: string[], force?: boolean) => Promise<boolean>;
    relayMessage: (jid: string, message: import("protococktail").proto.IMessage, options: import("../index.js").MessageRelayOptions) => Promise<string>;
    sendGroupHistory: (groupJid: string, receivers: string[], messages: import("../index.js").WAMessage[], options?: import("../index.js").SendGroupHistoryOptions) => Promise<import("../index.js").SendGroupHistoryResult>;
    resetGroupSenderKeyMemory: (jid: string) => Promise<void>;
    sendReceipt: (jid: string, participant: string | undefined, messageIds: string[], type: import("../index.js").MessageReceiptType, receiptClass?: "status") => Promise<void>;
    sendReceipts: (keys: import("../index.js").WAMessageKey[], type: import("../index.js").MessageReceiptType) => Promise<void>;
    readMessages: (keys: import("../index.js").WAMessageKey[]) => Promise<void>;
    refreshMediaConn: (forceGet?: boolean) => Promise<import("../index.js").MediaConnInfo>;
    getMediaHost: () => string;
    getMediaUrl: (directPath: string) => string;
    downloadMediaMessage: <Type extends "buffer" | "stream">(message: import("../index.js").WAMessage, type: Type, options: import("../index.js").MediaDownloadOptions, ctx?: {
        reuploadRequest: (msg: import("../index.js").WAMessage) => Promise<import("../index.js").WAMessage>;
        logger: import("../Utils/logger.js").ILogger;
    } | undefined) => Promise<Type extends "buffer" ? Buffer<ArrayBufferLike> : import("stream").Transform>;
    downloadContentFromMessage: ({ mediaKey, directPath, url }: import("../index.js").DownloadableMessage, type: import("../index.js").MediaType, opts?: import("../index.js").MediaDownloadOptions) => Promise<import("stream").Transform>;
    waUploadToServer: import("../index.js").WAMediaUploadFunction;
    fetchPrivacySettings: (force?: boolean) => Promise<{
        [_: string]: string;
    }>;
    sendPeerDataOperationMessage: (pdoMessage: import("protococktail").proto.Message.IPeerDataOperationRequestMessage) => Promise<string>;
    createParticipantNodes: (recipientJids: string[], message: import("protococktail").proto.IMessage, extraAttrs?: import("../index.js").BinaryNode["attrs"], dsmMessage?: import("protococktail").proto.IMessage, optional?: boolean) => Promise<{
        nodes: import("../index.js").BinaryNode[];
        shouldIncludeDeviceIdentity: boolean;
        failures?: undefined;
    } | {
        nodes: import("../index.js").BinaryNode[];
        shouldIncludeDeviceIdentity: boolean;
        failures: {
            jid: string;
            cause: unknown;
        }[];
    }>;
    getUSyncDevices: (jids: string[], useCache: boolean, ignoreZeroDevices: boolean) => Promise<(import("../index.js").JidWithDevice & {
        jid: string;
    })[]>;
    updateMemberLabel: (jid: string, memberLabel: string) => Promise<string>;
    updateMediaMessage: (message: import("../index.js").WAMessage) => Promise<import("../index.js").WAMessage>;
    sendMessage: (jid: string, content: import("../index.js").AnyMessageContent, options?: import("../index.js").MiscMessageGenerationOptions) => Promise<import("../index.js").WAMessage | undefined>;
    newsletterCreate: (name: string, description?: string) => Promise<import("../index.js").NewsletterMetadata>;
    newsletterUpdate: (jid: string, updates: import("../index.js").NewsletterUpdate) => Promise<unknown>;
    newsletterSubscribers: (jid: string) => Promise<{
        subscribers: number;
    }>;
    newsletterMetadata: (type: "invite" | "jid", key: string) => Promise<import("../index.js").NewsletterMetadata | null>;
    newsletterFollow: (jid: string) => Promise<unknown>;
    newsletterUnfollow: (jid: string) => Promise<unknown>;
    newsletterMute: (jid: string) => Promise<unknown>;
    newsletterUnmute: (jid: string) => Promise<unknown>;
    newsletterUpdateName: (jid: string, name: string) => Promise<unknown>;
    newsletterUpdateDescription: (jid: string, description: string) => Promise<unknown>;
    newsletterUpdatePicture: (jid: string, content: import("../index.js").WAMediaUpload) => Promise<unknown>;
    newsletterRemovePicture: (jid: string) => Promise<unknown>;
    newsletterReactMessage: (jid: string, serverId: string, reaction?: string) => Promise<void>;
    newsletterFetchMessages: (jid: string, count: number, since: number, after: number) => Promise<any>;
    subscribeNewsletterUpdates: (jid: string) => Promise<{
        duration: string;
    } | null>;
    newsletterAdminCount: (jid: string) => Promise<number>;
    newsletterChangeOwner: (jid: string, newOwnerJid: string) => Promise<void>;
    newsletterDemote: (jid: string, userJid: string) => Promise<void>;
    newsletterDelete: (jid: string) => Promise<void>;
    groupMetadata: (jid: string) => Promise<import("../index.js").GroupMetadata>;
    groupCreate: (subject: string, participants: string[], options?: import("../index.js").GroupCreateOptions) => Promise<import("../index.js").GroupMetadata>;
    groupLeave: (id: string) => Promise<void>;
    groupUpdateSubject: (jid: string, subject: string) => Promise<void>;
    groupRequestParticipantsList: (jid: string) => Promise<{
        [key: string]: string;
    }[]>;
    groupRequestParticipantsUpdate: (jid: string, participants: string[], action: "approve" | "reject") => Promise<{
        status: string;
        jid: string | undefined;
    }[]>;
    groupParticipantsUpdate: (jid: string, participants: string[], action: import("../index.js").ParticipantAction) => Promise<{
        content: import("../index.js").BinaryNode;
        phoneNumber?: string | undefined;
        status: string;
        jid: string | undefined;
    }[]>;
    groupUpdateDescription: (jid: string, description?: string) => Promise<void>;
    groupInviteCode: (jid: string) => Promise<string | undefined>;
    groupRevokeInvite: (jid: string) => Promise<string | undefined>;
    groupAcceptInvite: (code: string) => Promise<string | undefined>;
    groupRevokeInviteV4: (groupJid: string, invitedJid: string) => Promise<boolean>;
    groupAcceptInviteV4: (key: string | import("../index.js").WAMessageKey, inviteMessage: import("protococktail").proto.Message.IGroupInviteMessage) => Promise<any>;
    groupGetInviteInfo: (code: string) => Promise<import("../index.js").GroupMetadata>;
    groupToggleEphemeral: (jid: string, ephemeralExpiration: number) => Promise<void>;
    groupSettingUpdate: (jid: string, setting: "announcement" | "not_announcement" | "locked" | "unlocked") => Promise<void>;
    groupMemberAddMode: (jid: string, mode: "admin_add" | "all_member_add") => Promise<void>;
    groupMemberShareHistoryMode: (jid: string, mode: "admin_share" | "all_member_share") => Promise<void>;
    groupJoinApprovalMode: (jid: string, mode: "on" | "off") => Promise<void>;
    groupFetchAllParticipating: () => Promise<{
        [_: string]: import("../index.js").GroupMetadata;
    }>;
    serverProps: {
        privacyTokenOn1to1: boolean;
        profilePicPrivacyToken: boolean;
        lidTrustedTokenIssueToLid: boolean;
    };
    messageSecretStore: import("../index.js").MessageSecretStore;
    createCallLink: (type: "audio" | "video", event?: {
        startTime: number;
    }, timeoutMs?: number) => Promise<string | undefined>;
    getBotListV2: () => Promise<import("../index.js").BotListInfo[]>;
    messageMutex: import("../Utils/make-mutex.js").KeyedMutex;
    receiptMutex: import("../Utils/make-mutex.js").KeyedMutex;
    appStatePatchMutex: import("../Utils/make-mutex.js").KeyedMutex;
    notificationMutex: {
        mutex<T>(code: () => Promise<T> | T): Promise<T>;
    };
    upsertMessage: (msg: import("../index.js").WAMessage, type: import("../index.js").MessageUpsertType) => Promise<void>;
    appPatch: (patchCreate: import("../index.js").WAPatchCreate) => Promise<void>;
    sendPresenceUpdate: (type: import("../index.js").WAPresence, toJid?: string) => Promise<void>;
    presenceSubscribe: (toJid: string) => Promise<void>;
    profilePictureUrl: (jid: string, type?: "preview" | "image", timeoutMs?: number) => Promise<string | undefined>;
    fetchBlocklist: () => Promise<(string | undefined)[]>;
    fetchStatus: (...jids: string[]) => Promise<import("../index.js").USyncQueryResultList[] | undefined>;
    fetchDisappearingDuration: (...jids: string[]) => Promise<import("../index.js").USyncQueryResultList[] | undefined>;
    updateProfilePicture: (jid: string, content: import("../index.js").WAMediaUpload, dimensions?: {
        width: number;
        height: number;
    }) => Promise<void>;
    removeProfilePicture: (jid: string) => Promise<void>;
    updateProfileStatus: (status: string) => Promise<void>;
    updateProfileName: (name: string) => Promise<void>;
    updateBlockStatus: (jid: string, action: "block" | "unblock") => Promise<void>;
    updateDisableLinkPreviewsPrivacy: (isPreviewsDisabled: boolean) => Promise<void>;
    updateCallPrivacy: (value: import("../index.js").WAPrivacyCallValue) => Promise<void>;
    updateMessagesPrivacy: (value: import("../index.js").WAPrivacyMessagesValue) => Promise<void>;
    updateLastSeenPrivacy: (value: import("../index.js").WAPrivacyValue) => Promise<void>;
    updateOnlinePrivacy: (value: import("../index.js").WAPrivacyOnlineValue) => Promise<void>;
    updateProfilePicturePrivacy: (value: import("../index.js").WAPrivacyValue) => Promise<void>;
    updateStatusPrivacy: (value: import("../index.js").WAPrivacyValue) => Promise<void>;
    updateReadReceiptsPrivacy: (value: import("../index.js").WAReadReceiptsValue) => Promise<void>;
    updateGroupsAddPrivacy: (value: import("../index.js").WAPrivacyGroupAddValue) => Promise<void>;
    updateDefaultDisappearingMode: (duration: number) => Promise<void>;
    getBusinessProfile: (jid: string) => Promise<import("../index.js").WABusinessProfile | void>;
    resyncAppState: (collections: readonly ("critical_unblock_low" | "regular_high" | "regular_low" | "critical_block" | "regular")[], isInitialSync: boolean) => Promise<void>;
    chatModify: (mod: import("../index.js").ChatModification, jid: string) => Promise<void>;
    cleanDirtyBits: (type: "account_sync" | "groups", fromTimestamp?: number | string) => Promise<void>;
    addOrEditContact: (jid: string, contact: import("protococktail").proto.SyncActionValue.IContactAction) => Promise<void>;
    removeContact: (jid: string) => Promise<void>;
    placeholderResendCache: import("../index.js").CacheStore;
    getAgents: () => Promise<import("../index.js").BusinessAgent[]>;
    getChatAssignment: (jid: string) => Promise<import("../index.js").BusinessAgent | undefined>;
    getAssignedChats: (agent: string | import("../index.js").BusinessAgent) => Promise<string[]>;
    assignChat: (jid: string, agent: string | import("../index.js").BusinessAgent) => Promise<void>;
    unassignChat: (jid: string) => Promise<void>;
    addLabel: (jid: string, labels: import("../Types/Label.js").LabelActionBody) => Promise<void>;
    addChatLabel: (jid: string, labelId: string) => Promise<void>;
    removeChatLabel: (jid: string, labelId: string) => Promise<void>;
    addMessageLabel: (jid: string, messageId: string, labelId: string) => Promise<void>;
    removeMessageLabel: (jid: string, messageId: string, labelId: string) => Promise<void>;
    star: (jid: string, messages: {
        id: string;
        fromMe?: boolean;
    }[], star: boolean) => Promise<void>;
    addOrEditQuickReply: (quickReply: import("../Types/Bussines.js").QuickReplyAction) => Promise<void>;
    removeQuickReply: (timestamp: string) => Promise<void>;
    type: "md";
    ws: import("./Client/index.js").WebSocketClient;
    ev: import("../index.js").BaileysEventEmitter<import("../index.js").BaileysEventMap> & {
        process(handler: (events: Partial<import("../index.js").BaileysEventMap>) => void | Promise<void>): () => void;
        buffer(): void;
        createBufferedFunction<A extends any[], T>(work: (...args: A) => Promise<T>): (...args: A) => Promise<T>;
        flush(): boolean;
        isBuffering(): boolean;
        destroy(): void;
    };
    authState: {
        creds: import("../index.js").AuthenticationCreds;
        keys: import("../index.js").SignalKeyStoreWithRecordTransaction;
    };
    signalRepository: import("../index.js").SignalRepositoryWithLIDStore;
    user: import("../index.js").Contact | undefined;
    generateMessageTag: () => string;
    query: (node: import("../index.js").BinaryNode, timeoutMs?: number) => Promise<any>;
    waitForMessage: <T>(msgId: string, timeoutMs?: number | undefined) => Promise<T>;
    waitForSocketOpen: () => Promise<void>;
    sendRawMessage: (data: Uint8Array | Buffer) => Promise<void>;
    sendNode: (frame: import("../index.js").BinaryNode) => Promise<void>;
    logout: (msg?: string) => Promise<void>;
    end: (error: Error | undefined) => Promise<void>;
    connect: () => Promise<void>;
    disconnect: (error?: Error) => Promise<void>;
    destroy: (error?: Error) => Promise<void>;
    getStatus: () => SocketStatus;
    registerSocketEndHandler: (handler: (error: Error | undefined) => void | Promise<void>) => void;
    registerConnectionEndHandler: (handler: (error: Error | undefined) => void | Promise<void>) => void;
    onUnexpectedError: (err: Error | import("@hapi/boom").Boom, msg: string) => void;
    uploadPreKeys: (count?: number) => Promise<void>;
    uploadPreKeysToServerIfRequired: () => Promise<void>;
    digestKeyBundle: () => Promise<void>;
    rotateSignedPreKey: () => Promise<void>;
    requestPairingCode: (phoneNumber: string, customPairingCode?: string) => Promise<string>;
    updateServerTimeOffset: ({ attrs }: import("../index.js").BinaryNode) => void;
    sendUnifiedSession: () => Promise<void>;
    wamBuffer: import("../index.js").BinaryInfo;
    waitForConnectionUpdate: (check: (update: Partial<import("../index.js").ConnectionState>) => Promise<boolean | undefined>, timeoutMs?: number) => Promise<void>;
    sendWAMBuffer: (wamBuffer: Buffer) => Promise<any>;
    executeUSyncQuery: (usyncQuery: import("../index.js").USyncQuery) => Promise<import("../index.js").USyncQueryResult | undefined>;
    onWhatsApp: (...phoneNumber: string[]) => Promise<{
        jid: string;
        exists: boolean;
    }[] | undefined>;
    fetchAccountReachoutTimelock: () => Promise<import("../index.js").ReachoutTimelockState>;
    fetchNewChatMessageCap: () => Promise<import("../index.js").NewChatMessageCapInfo>;
} & {
    /** Where the socket is in its life: see `SocketStatus`. */
    readonly status: SocketStatus;
};
export default makeWASocket;
