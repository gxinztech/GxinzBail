// Pesan terjadwal: dienkripsi dengan kunci acak, kuncinya dititip ke server lewat node meta.
// Server WhatsApp yang membuka dan mengirimnya pada waktunya.
import { createCipheriv, randomBytes, randomUUID } from 'node:crypto';
import * as WA from '../../WAProto/index.js';

const proto = WA.proto ?? WA.default?.proto ?? WA.default;

// batas dalam detik, sesuai klien WhatsApp Web
const JENDELA = {
    chat: { min: 600, max: 1209600 },
    saluran: { min: 600, max: 2592000 }
};

export const hitungWaktuJadwal = (jid, opsi = {}) => {
    const { at, delay } = opsi;
    const sekarang = Math.floor(Date.now() / 1000);
    let detik;
    if (at !== undefined) {
        const ms = at instanceof Date ? at.getTime() : Number(at);
        detik = Math.floor(ms / 1000);
    } else if (delay !== undefined) {
        detik = sekarang + Number(delay);
    } else {
        throw new Error('Isi at (Date atau milidetik) atau delay (detik)');
    }
    if (!Number.isFinite(detik)) {
        throw new Error('Waktu jadwal tidak valid');
    }
    const batas = String(jid).endsWith('@newsletter') ? JENDELA.saluran : JENDELA.chat;
    // klien membulatkan "sekarang" ke bawah per menit
    if (detik - Math.floor(sekarang / 60) * 60 < batas.min || detik - sekarang > batas.max) {
        throw new Error('Waktu jadwal di luar batas: minimal 10 menit, maksimal ' + (batas === JENDELA.saluran ? '30' : '14') + ' hari dari sekarang');
    }
    return detik;
};

export const bungkusJadwal = (pesan, detik) => {
    const kunci = randomBytes(32);
    const iv = randomBytes(12);
    const mentah = proto.Message.encode(proto.Message.fromObject(pesan)).finish();
    const c = createCipheriv('aes-256-gcm', kunci, iv);
    const isi = Buffer.concat([c.update(Buffer.from(mentah)), c.final()]);
    // auth tag 16 byte ditempel di belakang payload
    const encPayload = Buffer.concat([isi, c.getAuthTag()]);
    const revealKeyId = randomUUID();
    return {
        revealKeyId,
        message: {
            conditionalRevealMessage: {
                conditionalRevealMessageType: proto.Message.ConditionalRevealMessage.ConditionalRevealMessageType.SCHEDULED_MESSAGE,
                encPayload,
                encIv: iv,
                revealKeyId
            }
        },
        meta: {
            tag: 'meta',
            attrs: { type: 'scheduled_message', st: String(detik) },
            content: [{ tag: 'key', attrs: { rkid: revealKeyId }, content: kunci }]
        }
    };
};
