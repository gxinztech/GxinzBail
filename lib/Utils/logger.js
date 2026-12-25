import P from 'pino';
// diam secara bawaan; nyalakan dengan logger sendiri atau env GXINZ_LOG_LEVEL=info
const LEVEL = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];
const dipilih = String(process.env.GXINZ_LOG_LEVEL ?? '').toLowerCase();
export default P({ level: LEVEL.includes(dipilih) ? dipilih : 'silent', timestamp: () => `,"time":"${new Date().toJSON()}"` });
