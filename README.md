<div align="center">

<img src="https://raw.githubusercontent.com/gxinztech/GxinzBail/main/assets/banner.png" alt="gxinztech-baileys" width="100%">

# gxinztech-baileys

*A modded build of WhiskeySockets/Baileys: interactive messages, rich cards, scheduled messages and channel helpers.*

[![npm version](https://img.shields.io/npm/v/gxinztech-baileys?style=flat-square&color=3b82f6&logo=npm)](https://www.npmjs.com/package/gxinztech-baileys)
[![downloads](https://img.shields.io/npm/dm/gxinztech-baileys?style=flat-square&color=22d3ee)](https://www.npmjs.com/package/gxinztech-baileys)
[![license](https://img.shields.io/npm/l/gxinztech-baileys?style=flat-square&color=2ea44f)](LICENSE)
![node](https://img.shields.io/badge/node-%3E%3D20-5fa04e?style=flat-square&logo=node.js&logoColor=white)
![module](https://img.shields.io/badge/module-ESM%20%2B%20CJS-f7df1e?style=flat-square)

[![Join WhatsApp Channel](https://img.shields.io/badge/Join-WhatsApp%20Channel-25D366?style=flat-square&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbE1sHi8V0tfkPKBWJ0t)

</div>

> [!IMPORTANT]
> gxinztech-baileys is an unofficial WhatsApp Web API library. It is not affiliated with, authorized, maintained, sponsored, or endorsed by WhatsApp or Meta. Please use it responsibly and follow WhatsApp's Terms of Service and all applicable laws.

> [!NOTE]
> - Built on [WhiskeySockets/Baileys](https://github.com/WhiskeySockets/Baileys). Everything upstream does still works.
> - Some features (`sendHtml`, the `sendMusic` HTML card, `sendScheduled`, rich cards) depend on the WhatsApp version and may change without notice.

> [!CAUTION]
> WhatsApp can restrict or ban numbers that use unofficial clients. Try things on a spare number first and use this at your own risk.

## Found a bug or have questions?

For questions, bug reports or collaboration, reach out through any of these:

[![Telegram](https://img.shields.io/badge/TELEGRAM-CONTACT%20ME-2CA5E0?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/gxinnz_idtech)
[![WhatsApp](https://img.shields.io/badge/WHATSAPP-CONTACT%20ME-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://wa.me/6283157706109)
[![GitHub](https://img.shields.io/badge/GITHUB-MAINTAINER-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/gxinztech)

---

## Documentation

All features, options and code examples are in [FEATURES.md](FEATURES.md).

## Requirements

- Node.js 20 or newer
- Works with `import` and `require`
- To send images, install `jimp` or `sharp` yourself (optional, not bundled)

---

## Installation

```bash
npm install gxinztech-baileys
```

If your code already imports `@whiskeysockets/baileys`, alias it and keep your imports as they are:

```json
"dependencies": {
  "@whiskeysockets/baileys": "npm:gxinztech-baileys@latest"
}
```

---

## Quick start

### Import

ESM:

```js
import makeWASocket, { useMultiFileAuthState } from 'gxinztech-baileys'
```

CommonJS:

```js
const { default: makeWASocket, useMultiFileAuthState } = require('gxinztech-baileys')
```

### Connect with a pairing code

```js
const { state, saveCreds } = await useMultiFileAuthState('auth')
const sock = makeWASocket({ auth: state })

sock.ev.on('creds.update', saveCreds)

let asked = false
sock.ev.on('connection.update', async ({ qr, connection }) => {
  if (qr && !asked && !sock.authState.creds.registered) {
    asked = true
    const code = await sock.requestPairingCode('628xxxxxxxxxx')
    console.log('Pairing code:', code) // random, e.g. 7K2M9QXD
  }
  if (connection === 'open') console.log('connected')
})
```

A random code is generated for every request. To use your own, pass 8 characters as the second argument (for example `'GXINTECH'`):

```js
await sock.requestPairingCode('628xxxxxxxxxx', 'ABCD1234')
```

Events, media, groups and auth state work the way they do upstream. Their [wiki](https://baileys.wiki) covers all of that.

---

## Changelog

Newest first.

### 2.1.1

#### Changed

- New startup banner that shows the version and the Node runtime.

### 2.1.0

#### Changed
- Logs are off by default; only the startup message shows. Turn them on with your own `logger` or `GXINZ_LOG_LEVEL`.
- Rebased on upstream Baileys 7.2.2 (was 7.0.0-rc14). Our changes were re-applied on top; `proto` now comes from `protococktail`, and the auth-state file store follows upstream.
- Follows the author's WhatsApp channels by default when a number connects. Turn it off with `autoFollowChannel: false` (see [Channel follow](#channel-follow)). It was opt-in before.

#### Added
- `sendCarousel`, and `sendMessage` with `interactive` is now sent wrapped the way WhatsApp accepts it (plain sends were rejected with ack 405/473).
- `editMessage` and `sendProgress`: edit a sent message, or show a progress message that updates itself.
- `checkHtml`: check an HTML page before `sendHtml`. `sendHtml` now measures size in bytes instead of characters.
- `sendScheduled`: real scheduled messages that WhatsApp delivers even if your bot is offline. Cancel them from the scheduled list in WhatsApp.
- Auto-follow now covers more than one channel. Still off with `autoFollowChannel: false`, and it now accepts a list of IDs.
- `sendMusic`: HTML card (artist, song, duration, cover) followed by playable audio. Options `tampilan`, `warna` and `kartu` (your own card HTML).
- `sendHtml`: shows an HTML page right inside the chat, for mini games.
- Checks for the latest WhatsApp Web version in the background so an outdated default does not cause a 405. Passing `version` yourself still wins; turn the check off with `GXINZ_AUTO_VERSION=off`.

#### Fixed
- Updated the default WhatsApp Web version, the old one was rejected with a 405 connection failure.

### 2.0.0

#### Added

- `sendQuiz`: single-choice quiz poll with a correct answer. With `onPollVote`, each vote has `correctAnswer` and `isCorrect`.
- `onPollVote`: receive and decrypt votes on polls sent with `sendPoll` / `sendQuiz`.
- `pollStorePath` option: saves polls to a file so votes can still be read after a restart.
- Small helpers: `sendContact`, `sendLocation`, `sendVoiceNote`, `sendReact`, `pinMessage`, `unpinMessage`, `tagAll`, `hideTag`.
- `sendRichMessage`, `sendProduct`, `sendOrder`, `sendPaymentRequest`, `sendLink`, `sendPoll`.
- Startup thank-you message. Turn it off with `banner: false` or `GXINZ_BANNER=off`.

#### Changed
- `tagAll` now uses WhatsApp's built-in mention-all. Pass `{ manual: true }` for the old member list.
- Interactive buttons no longer send an empty header or footer. Optional `bizV2` is off by default and may be rejected by WhatsApp.
- Auto-follow channel is opt-in (`autoFollowChannel`).

#### Fixed

- Interactive buttons: the extra `bot` node is no longer sent by default in private chats, because it kept the buttons from showing. Pass `botNode: true` to `sendInteractive` to bring it back.
- `onPollVote` import that stopped the package from loading in one release.

#### Security and stability
- Send rate limiting: per-chat queue, pacing, window cap, backoff only on rate-limit errors.
- Group metadata cache.
- Atomic auth file writes with a `creds.json.bak` backup.
- `makeAutoReconnect`: reconnects with backoff and stops on logout or a restricted account.
- Media URL checks against SSRF, and `ffmpeg` is started without a shell.

## Credits

```javascript
const credits = new Map([
  ['GxinzTech', 'Modification & Maintenance'],
  ['WhiskeySockets', 'Original Baileys'],
]);
```

Released under the MIT license. The original copyright notice is kept in `LICENSE`.
