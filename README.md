# warthog-js

A JavaScript library for the Warthog cryptocurrency.

Pure JS port of the primitives from warthog-ts. Provides types and helpers for addresses, funds, prices, accounts, HD wallets, transaction building/signing, and node API communication.

## Get Started

See [AGENTS.md](./AGENTS.md) for full API reference and examples.

### Installation

```bash
npm install warthog-js ethers
```

For browser usage (Astro, Vite, webpack, etc.) you will typically need Buffer + crypto polyfills provided by your bundler (see crypto-browserify, buffer, etc.).

## Core Exports

All classes and helpers from warthog-ts are available:

- Account, HDWallet
- Address, NonceId
- Funds, Wart, Liquidity, TokenPrecision, ParsedFunds, RoundedFee, CompactFee
- Price
- TransactionContext
- WarthogApi, KNOWN_NODES

Usage example:

```js
import {
  Account,
  Address,
  Wart,
  RoundedFee,
  NonceId,
  WarthogApi,
  encodeLimitPrice,
  serializeForApi,
} from 'warthog-js';

const account = Account.fromPrivateKeyHex('...');
const recipient = Address.fromHex('...'); // null if invalid
const api = new WarthogApi('https://node...', { proxyUrl: '/api/proxy' }); // proxyUrl for browser CORS
const feeRes = await api.getMinFee();
const fee = RoundedFee.fromE8(BigInt(feeRes.data.minFee.E8), true);
const ctx = await api.createTransactionContext(fee, NonceId.fromNumber(0));
const tx = ctx.transferWart(account, recipient, Wart.parse('0.1'));
await api.submitTransaction(tx); // bigints auto-serialized for JSON

// Limit price encoding (6-char hex for DEX orders)
const limitHex = encodeLimitPrice('1.25', 8, { ceil: false });
```

This library is designed so that projects like wartbunker (the reference JS wallet) can replace all their inline binary construction, address derivation, and signing logic with clean, tested calls.

## Platform Support

- Node.js
- Browsers (with Buffer polyfill)
- Works great with Astro/React/Vite when you configure the necessary shims for the consumer app.

## Development

```bash
npm install
npm test
npm run example
```

## Credits / Relation to warthog-ts

This is the JS sibling of warthog-ts. Logic is kept in sync. The wartbunker project served as the primary consumer/example driving the exact function implementations and ensuring end-to-end parity for real transactions (wart transfer, asset ops, DEX limit orders, liquidity, etc).

## Browser / Bundler Notes

warthog-js uses `Buffer` (via ethers + internal) and Node `crypto` in TransactionContext/Account paths. 

When using in browser bundles (Astro, Vite, webpack, Netlify functions etc.):
- Your *consuming app* must provide shims (e.g. `crypto-browserify`, `buffer`, `stream-browserify` + a tiny vm shim for transitive asn1 in crypto-browserify).
- Use absolute paths for the aliases in Vite config (resolves reliably when warthog-js's nested node_modules/brorand does raw `require('crypto')` and source uses `import { createHash } from 'crypto'` + bare `Buffer`).
- Inject `globalThis.Buffer = (await import('buffer')).Buffer` and `global = globalThis` early (e.g. via <script type="module"> in your root layout) so bare Buffer refs in lib code resolve.
- See wartbunker's astro.config.mjs and src/layouts/Layout.astro + src/shims/ as the reference working integration (package.json also lists the three browserify pkgs).
- No changes needed in warthog-js itself; bunker now delegates wallet gen + all tx builders to it.

In Node: works out of the box (no extra config).
