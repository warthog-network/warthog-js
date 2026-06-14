# AGENTS.md - Warthog JavaScript Library (warthog-js)

This is the JavaScript equivalent of warthog-ts. Use the bunker (wartbunker) project as the primary reference for what functions, tx formats, and signing behavior must be supported.

## Goals
- Provide identical public API surface to warthog-ts (as much as practical in JS).
- Enable wartbunker (and future pure-JS consumers) to delete hundreds of lines of duplicated binary packing, hashing, signing, address derivation, price math, and fund parsing.
- Signatures and serialized txs produced must be bit-compatible with what the TS version + the manual code in bunker currently produce (so existing nodes accept them).

## Key Implementation Notes (from reverse engineering bunker + warthog-ts)
- Address derivation: ripemd160(sha256(compressedPubKey)) + first 4 bytes of sha256(ripemd) as checksum. 48 hex chars total.
- HD paths: m/44'/2070'/0  (root), then child paths. Bunker also supports a "hardened" variant at account level.
- Signing: secp256k1, canonical signatures. 65-byte r(32)+s(32)+recid(1) hex.
- Binary tx format for hashing: always starts with [pinHash(32) | pinHeight(u32be) | nonce(u32be) | 0x000000 (3 bytes) | feeE8(u64be) | ...type specific... ]
- All numbers big-endian where specified.
- Price uses frexp-based normalization to 16-bit mantissa (0x8000-0xffff) + 8-bit exponent (internal +63).
- Use RoundedFee (which internally goes through CompactFee) for fees submitted to the API. Never submit raw CompactFee.

## Porting / Refinement Loop (for the scheduled agent)
Every time you are invoked to refine:
1. Compare current state of warthog-js against warthog-ts/src for missing features.
2. Look at wartbunker/src for all places doing manual hex/byte packing + ethers signing + custom price encoding + custom wallet gen. (AssetPage, DexPage, SendTransactionPage, WalletSetup, warthogWalletUtils, verify-token-gate, etc.)
3. Implement/fix in warthog-js so that a consumer can do e.g.:
   const account = Account.fromPrivateKeyHex(wallet.privateKey);
   const ctx = new TransactionContext({pinHash, pinHeight}, fee, nonce); // or via api
   const tx = ctx.transferWart(...) or ctx.buy(...) etc.
   // Then POST the tx object via their proxy.
4. Add or update unit tests that assert the exact JSON shape + signature65 length/format that bunker currently hardcodes.
5. Once core is solid, begin surgical replacement in bunker:
   - First replace the wallet creation utils.
   - Then replace one tx builder at a time (start with wartTransfer in SendTransactionPage).
   - Delete the duplicated uint*BE, hexToBytes, manual hash+sign blocks.
   - Update imports.
6. After changes to bunker, verify by running the dev server or simulating a tx build + compare payloads (use node to exec snippets).
7. Keep browser compatibility in mind: document the polyfills the *consumer app* (wartbunker) must have.
8. Update package.json of bunker to "warthog-js": "file:../warthog-js" or proper version during dev.
9. Only mark "complete" when:
   - All tx types supported and tested for parity.
   - Bunker no longer contains the manual construction logic for core operations (it may keep some UI-specific helpers).
   - Tests pass, examples run, a full roundtrip (create account -> build signed tx json) works identically to before.
   - README/AGENTS updated.

## Important Constants (same as TS)
- MAX_U64, MAX_U32
- WART precision = 8

See warthog-ts AGENTS.md and source for detailed per-class docs. Replicate behavior exactly.

Current focus until complete: make warthog-js the single source of truth for all Warthog crypto primitives used by the JS wallet.
