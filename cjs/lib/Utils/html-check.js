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
var html_check_exports = {};
__export(html_check_exports, {
  HTML_BATAS_BYTE: () => HTML_BATAS_BYTE,
  checkHtml: () => checkHtml
});
module.exports = __toCommonJS(html_check_exports);
const HTML_BATAS_BYTE = 6e5;
const bersihkan = (html) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/data:[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]*;base64,[A-Za-z0-9+/=]+/gi, "data:");
const adaPenjaga = (s) => /document\.(hidden|visibilityState)|visibilitychange|IntersectionObserver|cancelAnimationFrame|clearInterval/.test(s);
const checkHtml = (html) => {
  if (typeof html !== "string") {
    throw new TypeError("checkHtml butuh string HTML");
  }
  const bytes = Buffer.byteLength(html, "utf-8");
  const s = bersihkan(html);
  const problems = [];
  const warnings = [];
  if (bytes > HTML_BATAS_BYTE) {
    problems.push("Ukuran " + Math.round(bytes / 1024) + " KB melewati batas " + Math.round(HTML_BATAS_BYTE / 1024) + " KB. Pesan terlalu besar dibuang diam-diam oleh WhatsApp penerima");
  }
  const luar = s.match(/\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//gi);
  if (luar) {
    problems.push(luar.length + " sumber dari luar (http/https). Halaman jalan tanpa jaringan, jadi tidak akan termuat. Pakai data: URI");
  }
  if (/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new\s+EventSource/.test(s)) {
    problems.push("Memakai fetch/XHR/sendBeacon/EventSource. Menurut pengamatan, ini tidak jalan di halaman kartu");
  }
  if (/new\s+WebSocket/.test(s) && !/wss:\/\//.test(s)) {
    problems.push("WebSocket selain wss://. Halaman bukan secure context");
  }
  const simpan = ["localStorage", "sessionStorage", "indexedDB", "document.cookie", "caches"].filter((a) => s.includes(a));
  if (simpan.length) {
    problems.push(simpan.join(", ") + " akan error (SecurityError) di halaman kartu");
  }
  if (/crypto\.subtle/.test(s)) {
    problems.push("crypto.subtle butuh secure context, halaman kartu bukan");
  }
  if ((/requestAnimationFrame/.test(s) || /setInterval\s*\(/.test(s)) && !adaPenjaga(s)) {
    warnings.push("Ada animasi/timer tanpa penjaga document.hidden. Boros baterai saat chat di-scroll");
  }
  if (/aspect-ratio\s*:/i.test(s)) {
    warnings.push("aspect-ratio bikin tinggi kartu bergantung lebar, kartu bisa bergetar");
  }
  const media = [...html.matchAll(/data:[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]*;base64,([A-Za-z0-9+/=]+)/gi)];
  const tertanam = media.reduce((n, m) => n + m[1].length, 0);
  if (media.length && tertanam > bytes * 0.6) {
    warnings.push(Math.round(tertanam / 1024) + " KB isi halaman adalah media tertanam. Kecilkan sebelum kena batas ukuran");
  }
  return { ok: problems.length === 0, bytes, problems, warnings };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  HTML_BATAS_BYTE,
  checkHtml
});
