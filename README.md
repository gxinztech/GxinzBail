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

## Features

| Feature | Description | Status |
|---------|-------------|--------|
| Pairing code | `requestPairingCode(number)` with a default or custom 8-character code | ✅ |
| Send rate limiter | Paces outgoing messages and retries on `rate-overlimit` | ✅ |
| Auto-reconnect | `makeAutoReconnect` with backoff, stops on logout or ban | ✅ |
| Hardened auth state | Atomic writes, `creds.json` backup, safe file names | ✅ |
| Interactive buttons | `sendInteractive` with reply, url, copy and call buttons | ✅ |
| Rich messages | `sendTable`, `sendList`, `sendCodeBlock`, `sendRichMessage` (display depends on the WhatsApp version) | ✅ |
| Message helpers | `sendPoll`, `sendLink`, `sendAlbum`, `sendProduct`, `sendOrder`, `sendPaymentRequest`, `sendHtml`, `sendMusic` | ✅ |
| Dual build | ESM (`import`) and CommonJS (`require`) | ✅ |

✅ confirmed working.

---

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

## Sending messages

### Text

```js
await sock.sendMessage(jid, { text: 'Hello!' })
```

### Buttons

Button types: `reply`, `url`, `copy`, `call`.

```js
await sock.sendInteractive(jid, {
  title: 'Menu',
  text: 'Pick one',
  footer: 'gxinztech',
  buttons: [
    { type: 'reply', text: 'Menu', id: '.menu' },
    { type: 'url', text: 'Website', url: 'https://example.com' },
    { type: 'copy', text: 'Copy code', code: 'GXINTECH' },
    { type: 'call', text: 'Call', phone: '628xxxxxxxxxx' }
  ]
})
```

A `reply` button sends its `id` back to your bot as a normal text message. Handling it is up to your own message listener.

#### More button types

You can also send the upstream form straight through `sendMessage`. It is wrapped the way WhatsApp accepts it, and it adds a list picker (`single_select`):

```js
await sock.sendMessage(jid, {
  interactive: {
    body: 'Pick one',
    footer: 'gxinztech',
    nativeFlow: {
      buttons: [{
        type: 'single_select',
        title: 'Menu',
        sections: [{ title: 'Main', rows: [{ id: '.ping', title: 'Ping', description: 'Check the bot' }] }]
      }]
    }
  }
})
```

Other types: `{ type: 'quick_reply', id, text }`, `{ type: 'cta_url', text, url }`, `{ type: 'cta_call', text, phoneNumber }`, `{ type: 'cta_copy', text, code }`. Quick replies only (up to 10) or the other types only (up to 3), never mixed. A `send_location` button was accepted by the server in our test but never showed up, so it is not supported.

When a user taps a button that answers back (such as a list row), your bot receives it as `interactiveResponseMessage.nativeFlowResponseMessage` with a `name` and a `paramsJson`.

### Album

Needs at least two items.

```js
await sock.sendAlbum(jid, [
  { image: { url: './one.jpg' }, caption: 'First' },
  { image: { url: './two.jpg' } },
  { video: { url: './clip.mp4' }, caption: 'Clip' }
])
```

### Poll

```js
await sock.sendPoll(jid, 'Pilih menu', ['Info', 'Bantuan', 'Keluar'])
await sock.sendPoll(jid, 'Boleh pilih banyak', ['A', 'B', 'C'], { selectableCount: 2 })
```

2 to 12 options, no duplicates. `selectableCount` defaults to 1, and `0` lets people pick every option. It goes through the same send queue as other messages.

### Poll votes

```js
const stop = sock.onPollVote(v => {
  console.log(v.voterName, 'voted', v.selected, 'on', v.title)
  console.log(v.results) // [{ name, count, voters }]
})
```

The library does not decrypt poll votes by itself, so this helper does it. It works for polls sent with `sendPoll` by the running bot (the last 500 are kept in memory). For polls from before a restart, return the original message from your `getMessage` and it will be used. `selected` is empty when someone removes their vote. To keep polls across restarts, pass `pollStorePath: './poll-store.json'` to `makeWASocket`: polls are saved to that file (title, options, key; not the votes) and loaded again at start.

### HTML message

```js
await sock.sendHtml(jid, '<h1 style="color:white">Halo</h1><button>TAP</button>', { title: 'Tap game' })
```

The page runs by itself inside the receiver's WhatsApp, so it can hold a whole mini game (canvas, buttons, score). It cannot send anything back to the bot. It depends on the WhatsApp version of the receiver and shows as a forwarded message.

Experimental: this is not an official WhatsApp feature. It wraps a rich response message, so WhatsApp can change it or stop showing it at any time. In our tests it shows in WhatsApp Business (tap the download button on the card), while regular WhatsApp no longer displays it. Check a page with `sock.checkHtml(html)` before sending.

### Music

```js
await sock.sendMusic(jid, { audio: './lagu.mp3', cover: './cover.jpg', title: 'Judul Lagu', artist: 'Nama Artis', duration: '3:45' })
```

By default (`tampilan: 'html'`) it sends an HTML card (artist, song, duration, and the cover if you pass one) followed by the playable audio. The card needs a WhatsApp that supports HTML messages, where it is not supported only a short text line shows. `tampilan: 'gambar'` sends the cover as an image (a generated one if you pass none) and the audio as a reply to it, `tampilan: 'polos'` sends the audio only. Use `warna: '#ff5599'` to change the accent colour, or pass `kartu: (data, esc) => '<html>...'` to build the card yourself (`data` has title, artist, duration and cover, use `esc` for any text you put in the HTML). `audio` and `cover` can be a Buffer, a file path or an http(s) URL. Keep the cover a small jpg (up to 500 KB). Without a cover, a simple one is generated for you (colour picked from the title). The `gambar` and `polos` looks use normal messages and work on any WhatsApp. The HTML card is experimental, with the same limits as `sendHtml`.

### Carousel

Swipeable cards. Each card needs an image or video and at least one button.

```js
await sock.sendCarousel(jid, {
  body: 'Pick a card',
  footer: 'Shop',
  cards: [
    { image: { url: 'https://example.com/a.jpg' }, title: 'Card 1', body: 'First', buttons: [{ type: 'cta_url', text: 'Open', url: 'https://example.com' }] },
    { image: buffer, title: 'Card 2', body: 'Second', buttons: [{ type: 'quick_reply', id: 'b', text: 'Pick' }] }
  ]
})
```

The upstream form `sock.sendMessage(jid, { interactive: { carousel: { cards } } })` works too. Interactive messages are sent wrapped the way WhatsApp accepts them; sent plainly they were rejected by the server (ack 405/473). The button rules of upstream still apply: quick replies only (up to 10) or other buttons only (up to 3), never mixed. Images need `jimp` or `sharp` installed.

### Edit and progress

Edit the text of a message your bot sent, or show a message that updates itself while a job runs. WhatsApp only allows editing your own messages, for about 15 minutes.

```js
// plain edit
const sent = await sock.sendMessage(jid, { text: 'Hello' })
await sock.editMessage(jid, sent.key, 'Hello, edited')

// progress message
const p = await sock.sendProgress(jid, '⏳ Searching...')
// ...do the work...
await p.update('✅ Done')
```

### HTML check

`sendHtml` now measures the page in bytes, and `checkHtml` lets you check a page before sending it. These rules come from what other developers observed in the WhatsApp card view, so treat them as hints, not guarantees.

```js
const r = sock.checkHtml(html)
// { ok, bytes, problems: [...], warnings: [...] }
if (!r.ok) console.log(r.problems)
```

It flags: a page over the size limit (WhatsApp drops big messages silently), remote resources and network calls (the page runs without network), storage APIs, and animation loops with nothing to stop them.

### Scheduled messages

Real scheduled messages: the message is sent encrypted right away and WhatsApp's server delivers it at the time you pick, so your bot can be offline by then.

```js
const job = await sock.sendScheduled(jid, { text: 'See you later' }, { delay: 3600 }) // seconds from now
// or: { at: new Date('2026-12-31T09:00:00+07:00') }
```

To cancel one, tap "View" on the "You scheduled a message" notice in the chat and cancel it from the scheduled list in WhatsApp.

Limits (set by WhatsApp): at least 10 minutes ahead, at most 14 days for chats and 30 days for channels, 30 scheduled messages per chat, one media per message.

Good to know: WhatsApp's server holds the key so it can open the message at the time. This is experimental: it works on some accounts only while WhatsApp rolls the feature out. The wire format was worked out with the help of the elaina-baileys documentation.

### Small helpers

```js
await sock.sendContact(jid, { name: 'Gxinz', number: '6281234567890' })
await sock.sendLocation(jid, -6.2, 106.816, { name: 'Jakarta' })
await sock.sendVoiceNote(jid, { url: './suara.ogg' })
await sock.sendReact(jid, m.key, '🔥')
await sock.pinMessage(jid, m.key, { duration: '7d' })
await sock.unpinMessage(jid, m.key)
await sock.tagAll(groupJid, 'Rapat sekarang!')   // uses WhatsApp's built-in @mention-all, sent as "@semua Rapat sekarang!"
await sock.hideTag(groupJid, 'Rapat sekarang!')  // only your text is visible
```

`tagAll` and `hideTag` work in groups only. `tagAll` uses WhatsApp's built-in mention-all, so no member numbers are listed. Change the word with `{ label: '@everyone' }`, or pass `{ manual: true }` to list every member as before. Voice notes play best as ogg opus, for other formats pass `mimetype`. Pin durations are `24h`, `7d` or `30d`. All of them go through the same send queue as other messages.

### Link

```js
await sock.sendLink(jid, 'Hasil upload:\n🔗 {{IE_0}}klik disini{{/IE_0}}', ['https://example.com'], {
  headerText: '📁 Uploader',
  footer: '✨ Selesai!',
  quoted
})
```

The preview card needs the `link-preview-js` package in your bot. `{{IE_n}}label{{/IE_n}}` becomes the label followed by the n-th URL. `citations` are not supported by the protocol and are ignored.

### Payment request

```js
await sock.sendPaymentRequest(jid, {
  amount: 50000,
  currency: 'IDR',
  note: 'Pembayaran order #123',
  expiresInSec: 3600
})
```

`amount` is in normal currency units. In groups, pass `from` with the JID of the person who should pay. WhatsApp shows the full payment card only in countries with WhatsApp Pay, elsewhere it may look like a plain message or not show at all.

### Product

```js
await sock.sendProduct(jid, {
  id: 'WH-001',
  title: 'Wireless Headphones',
  description: 'Headphone bluetooth kualitas tinggi',
  price: 299000,
  currency: 'IDR',
  retailerId: 'gxinztech-shop',
  url: 'https://example.com/product',
  image: { url: 'https://example.com/product.jpg' },
  body: 'Cek produk ini!',
  footer: 'GxinzTech Shop'
})
```

`price` is in normal currency units and `image` is required. The product message format has no buttons. How the card looks depends on the WhatsApp client and on whether the sender is a business account.

### Order

```js
await sock.sendOrder(jid, {
  orderId: 'ORDER123',
  itemCount: 3,
  status: 'ACCEPTED',
  message: 'Pesanan kamu sudah diterima!',
  orderTitle: 'Order #123',
  total: 150000,
  currency: 'IDR'
})
```

`status` is INQUIRY, ACCEPTED or DECLINED. `total` is in normal currency units. `sellerJid` defaults to your own number.

### Table

```js
await sock.sendTable(jid, 'Java vs JavaScript', ['Feature', 'Java', 'JS'], [
  ['Typing', 'Static', 'Dynamic'],
  ['Runs on', 'JVM', 'Everywhere']
])
```

### List

```js
await sock.sendList(jid, 'Bot info', [
  ['Name', 'Gxinz'],
  ['Version', '1.0.0']
])
```

### Code block

```js
await sock.sendCodeBlock(jid, 'console.log("hi")', { language: 'javascript' })
```

Options shared by the three helpers above: `atas` (text above), `bawah` (text below), `quoted` (message to reply to).

They send plain formatted text by default so they show up on any account. Pass `rich: true` to send WhatsApp's native rich response card instead. It is sent as a forwarded message, which is the form WhatsApp shows as a card, and code blocks get syntax colors.

---

## Channels

```js
// Look up a channel from its link (or just the code at the end)
const info = await sock.cekIDSaluran('https://whatsapp.com/channel/CODE')
console.log(info.id, info.name)

// Follow a channel
await sock.newsletterFollow('120363xxxxxxxxxx@newsletter')
```

### Combined rich response

```js
await sock.sendRichMessage(jid, [
  { messageType: 2, messageText: '📊 Perbandingan:' },
  { messageType: 4, tableMetadata: { title: 'Bahasa', rows: [
    { items: ['Bahasa', 'Use Case'], isHeading: true },
    { items: ['JavaScript', 'Web'] },
    { items: ['Python', 'AI/ML'] }
  ] } },
  { messageType: 5, codeMetadata: { codeLanguage: 'javascript', codeBlocks: 'console.log("Hello!")' } }
], quoted, { footer: '© GxinzTech' })
```

`messageType` is 2 (text), 4 (table) or 5 (code), as a number or a name. `codeBlocks` can be a plain string: it is split into keyword, string, number, comment and method parts with a simple highlighter, or you can pass your own blocks. `header` and `footer` are added as text blocks at the start and the end. Other message types are passed through untouched. WhatsApp decides whether to show this message type: on some WhatsApp versions it is delivered but not displayed.

### Startup message

On the first `makeWASocket` call of a process, a thank-you line is printed once to the console. Turn it off with `makeWASocket({ banner: false })` or by setting the environment variable `GXINZ_BANNER=off`.

### Logs

The library prints no logs by default, only the startup thank-you message. To see logs, pass your own logger (for example `logger: pino({ level: 'info' })`) or set the environment variable `GXINZ_LOG_LEVEL=info`.

### Auto-follow

By default, a number that connects through this library follows the author's WhatsApp channels. It runs once per run, and a failure is only logged, never thrown.

To turn it off:

```js
const sock = makeWASocket({ /* ... */ autoFollowChannel: false })
```

To follow your own channel instead, pass its ID (or a list of IDs) in `autoFollowChannel`.

## Stability and safety

### Rate limiting

Outgoing `sendMessage` / `relayMessage` calls (and the helpers built on them) go through a queue. One reply to an idle chat is sent immediately; bursts are spread out, order inside a chat is kept, and a WhatsApp `rate-overlimit` answer pauses sending for the whole account and retries with backoff.

```js
const sock = makeWASocket({
  auth: state,
  sendRateLimit: {            // every field is optional, these are the defaults
    globalMinDelayMs: 300,    // gap between any two sends
    perChatMinDelayMs: 1000,  // gap between two sends to the same chat
    jitterMs: 250,            // random extra delay
    maxPerWindow: 40,         // at most 40 sends ...
    windowMs: 30000,          // ... per 30 seconds
    maxQueueSize: 500,        // beyond this, sends are rejected instead of piling up
    maxRetries: 3
  }
})

await sock.sendMessage(jid, { text: 'urgent' }, { skipRateLimit: true }) // bypass once
sock.getSendQueueStats()   // { pending, activeChats, pausedForMs }
sock.pauseSending(60_000)  // stop all sending for a minute
```

Pass `sendRateLimit: false` to disable it. Group member lists are cached for 5 minutes (and dropped when the group changes), so sending to a group no longer asks the server for the member list every time. Pass your own `cachedGroupMetadata` to replace that cache.

### Staying logged in

`useMultiFileAuthState` writes through a temp file and renames it, keeps `creds.json.bak`, and restores from it if `creds.json` is ever missing or unreadable. Session files are `0600` and the folder `0700`.

`makeAutoReconnect` rebuilds the socket when the connection drops, and knows when not to:

```js
import makeWASocket, { makeAutoReconnect, useMultiFileAuthState } from 'gxinztech-baileys'
import { rm } from 'node:fs/promises'

const bot = makeAutoReconnect(async () => {
  const { state, saveCreds } = await useMultiFileAuthState('auth')
  const sock = makeWASocket({ auth: state })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('messages.upsert', handleMessages)
  return sock                                   // attach all your listeners here
}, {
  onLoggedOut: async () => {                    // 401: session is gone
    await rm('auth', { recursive: true, force: true })
    return true                                 // true = start again and pair a new session
  },
  onGiveUp: ({ reason }) => console.log('stopped:', reason) // banned, replaced, or too many failures
})
```

| Close reason | What happens |
|--------------|--------------|
| connection lost / timed out / 503 | reconnect with exponential backoff (1s up to 60s) |
| restart required (515, after pairing) | reconnect immediately |
| logged out (401) | no reconnect, `onLoggedOut` decides |
| forbidden (403), replaced (440), multi-device mismatch | no reconnect, `onGiveUp` |
| 10 failures in a row | `onGiveUp` |

Run one process per session folder. Two processes on the same session replace each other (440) and that is a common cause of being logged out.

### Other hardening

- Video thumbnails call `ffmpeg` without a shell, so a file name can no longer inject commands.
- Remote media and link-preview thumbnail images refuse localhost, private networks and cloud metadata addresses, also after redirects. (The link-preview page itself is fetched by `link-preview-js`, which this does not cover.) If you serve media from your own network, pass `options: { allowPrivateNetwork: true }` in the socket config.
- `syncFullHistory` and `markOnlineOnConnect` now default to `false`.
- If you pass user input as `{ image: { url } }`, validate it first: a path that is not `http(s)://` is read from the local disk.

---

## Notes

- Buttons and rich messages depend on the WhatsApp version and can stop working whenever WhatsApp changes things.
- The package ships prebuilt, `lib` for ESM and `cjs` for CommonJS, so there is no build step on install.

---

## Channel follow

By default, a number that connects through this library follows the author's WhatsApp channels. It runs once per run, and a failure is only logged, never thrown.

Turn it off:

```js
makeWASocket({ auth: state, autoFollowChannel: false })
```

Or follow a different channel:

```js
makeWASocket({ auth: state, autoFollowChannel: '120363000000000000@newsletter' })
```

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
