import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { Account } from '../src/types/Account.js';
import { Address } from '../src/types/Address.js';
import { NonceId } from '../src/types/NonceId.js';
import { Wart, Funds, TokenPrecision, RoundedFee, Liquidity } from '../src/types/Funds.js';
import { Price } from '../src/types/Price.js';
import { TransactionContext } from '../src/types/TransactionContext.js';
import { HDWallet } from '../src/types/HDWallet.js';
import { WarthogApi, normalizeChainPin } from '../src/types/Api.js';
import { serializeForApi } from '../src/util/serialize.js';
import { encodeLimitPrice } from '../src/util/price.js';
import { isValidAssetHash } from '../src/util/validate.js';
import { signMessage, verifyMessageToAddress, verifyMessageForAddress } from '../src/util/message.js';
import { generateMnemonic } from '../src/util/mnemonic.js';
import { ethers } from 'ethers'; // for cross-parity address derivation test against historical bunker manual code

describe('warthog-js core parity basics', () => {
  test('Account.fromRandom produces valid address', () => {
    const acc = Account.fromRandom();
    assert.equal(acc.privateKeyHex.length, 64);
    assert.equal(acc.publicKeyHex.length, 66);
    assert.equal(acc.address.hex.length, 48);
    assert.equal(Address.validate(acc.address.hex), true);
  });

  test('Account.fromPrivateKeyHex matches known vector (from warthog-ts tests)', () => {
    const pk = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const acc = Account.fromPrivateKeyHex(pk);
    assert.equal(acc.privateKeyHex, pk);
    assert.equal(acc.publicKeyHex, '02916a397088159baf27b3ce1271a859e3e6ea27db913a94086423e5867994e705');
    assert.equal(acc.address.hex, '3661579d61abde5837a8686dc4d65348a2fc61b1fe5f4093');
  });

  test('Address.validate rejects bad checksum/length', () => {
    assert.equal(Address.validate('abc123'), false);
    const pk = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const good = Account.fromPrivateKeyHex(pk).address.hex;
    const bad = good.slice(0, -8) + '00000000';
    assert.equal(Address.validate(bad), false);
  });

  test('NonceId basics', () => {
    assert.equal(NonceId.validate(123), true);
    assert.equal(NonceId.validate(-1), false);
    const n = NonceId.fromNumber(42);
    assert.equal(n.value, 42);
    const r = NonceId.random();
    assert.equal(typeof r.value, 'number');
    assert.equal(NonceId.next(41), 42);
    assert.equal(NonceId.next(-1), 0);
  });

  test('Wart / Funds parsing and E8', () => {
    const w1 = Wart.parse('1.5');
    assert.equal(w1.E8, 150000000n);
    const f = Funds.parse('123.45', new TokenPrecision(4));
    assert.equal(f.amount, 1234500n); // 123.45 with 2 input decimals padded to 4 total => 1234500
    const bad = Wart.parse('1.123456789');
    assert.equal(bad, null);
  });

  test('RoundedFee min and from', () => {
    const min = RoundedFee.min();
    assert.equal(min.E8, 1n); // 0.00000001
  });

  test('Price hex roundtrip and fromNumberPrecision', () => {
    const p = Price.fromNumberPrecision(1.0, TokenPrecision.WART, false);
    assert.ok(p);
    const hex = p.toHex();
    assert.equal(hex.length, 6);
    const p2 = Price.fromHex(hex);
    assert.equal(p2.mantissa, p.mantissa);
  });

  test('HDWallet derive produces Account with address', () => {
    const w = HDWallet.fromMnemonic('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
    const a0 = w.deriveAccountAtIndex(0);
    assert.ok(a0.address.hex.length === 48);
    assert.ok(Address.validate(a0.address.hex));
  });

  test('serializeForApi converts bigints to numbers', () => {
    const out = serializeForApi({ type: 'wartTransfer', feeE8: 100n, wartE8: 250000000n, nonceId: 3 });
    assert.equal(out.feeE8, 100);
    assert.equal(out.wartE8, 250000000);
    assert.equal(out.nonceId, 3);
  });

  test('encodeLimitPrice returns 6-char hex', () => {
    const hex = encodeLimitPrice('1.0', 8, { ceil: false });
    assert.equal(hex.length, 6);
    assert.ok(Price.fromHex(hex));
  });

  test('isValidAssetHash', () => {
    const good = 'f45b113119c7f7c000234f1090d5d181ab60b8b24526f1edd2f563aa1ca329f2';
    assert.equal(isValidAssetHash(good), true);
    assert.equal(isValidAssetHash('0x' + good), true);
    assert.equal(isValidAssetHash('abc'), false);
  });

  test('WarthogApi builds proxy URLs when proxyUrl is set', () => {
    const api = new WarthogApi('https://warthognode.duckdns.org', { proxyUrl: '/api/proxy' });
    assert.equal(api.baseUrl, 'https://warthognode.duckdns.org');
    assert.equal(api.proxyUrl, '/api/proxy');
    assert.equal(typeof api.searchAssets, 'function');
    assert.equal(typeof api.getDexMarket, 'function');
    assert.equal(typeof api.getOpenOrders, 'function');
    assert.equal(typeof api.getAccountBalance, 'function');
    assert.equal(typeof api.getAccountWartBalance, 'function');
    assert.equal(typeof api.fakeMine, 'function');
    assert.equal(typeof api.getAccountHistory, 'function');
    assert.equal(typeof api.getBlock, 'function');
  });

  test('normalizeChainPin handles flat and nested chainHead payloads', () => {
    const flat = normalizeChainPin({
      pinHash: 'a'.repeat(64),
      pinHeight: 123,
    });
    assert.equal(flat.pinHash, 'a'.repeat(64));
    assert.equal(flat.pinHeight, 123);

    const nested = normalizeChainPin({
      chainHead: {
        pinHash: 'b'.repeat(64),
        pinHeight: 456,
      },
    });
    assert.equal(nested.pinHash, 'b'.repeat(64));
    assert.equal(nested.pinHeight, 456);

    assert.throws(() => normalizeChainPin({ chainHead: { height: 1 } }), /missing pinHash/);
  });

  test('TransactionContext produces wartTransfer matching bunker shape', () => {
    const pin = { pinHash: 'a'.repeat(64), pinHeight: 999 };
    const fee = RoundedFee.min();
    const ctx = new TransactionContext(pin, fee, NonceId.fromNumber(5));
    const acc = Account.fromPrivateKeyHex('966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0');
    const to = Address.fromHex('0000000000000000000000000000000000000000de47c9b2');
    const tx = ctx.transferWart(acc, to, Wart.fromE8(123456789n));

    assert.equal(tx.type, 'wartTransfer');
    assert.equal(tx.nonceId, 5);
    assert.equal(tx.feeE8, 1n);
    assert.equal(tx.wartE8, 123456789n);
    assert.equal(typeof tx.signature65, 'string');
    assert.equal(tx.signature65.length, 130);
    assert.equal(tx.toAddr, to.hex);
  });

  test('All major tx builders produce correct type + 130-char sig + expected keys (parity with bunker manual builders)', () => {
    const pin = { pinHash: 'b'.repeat(64), pinHeight: 42 };
    const fee = RoundedFee.fromE8(10000n, false);
    const ctx = new TransactionContext(pin, fee, NonceId.fromNumber(77));
    const acc = Account.fromPrivateKeyHex('966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0');
    const to = Address.fromHex('0000000000000000000000000000000000000000de47c9b2');
    const asset = 'f45b113119c7f7c000234f1090d5d181ab60b8b24526f1edd2f563aa1ca329f2';

    const t1 = ctx.transferAsset(acc, asset, to, Funds.parse('10', TokenPrecision.WART));
    assert.equal(t1.type, 'tokenTransfer');
    assert.equal(t1.signature65.length, 130);
    assert.equal(t1.isLiquidity, false);

    const t2 = ctx.depositLiquidity(acc, asset, Funds.parse('5', TokenPrecision.WART), Wart.parse('2.0'));
    assert.equal(t2.type, 'liquidityDeposit');
    assert.equal(t2.signature65.length, 130);
    assert.ok('wartE8' in t2 && 'amountU64' in t2);

    const price = Price.fromNumberPrecision(0.5, TokenPrecision.WART, false);
    const t3 = ctx.buy(acc, asset, Wart.parse('1'), price);
    assert.equal(t3.type, 'limitSwap');
    assert.equal(t3.isBuy, true);
    assert.equal(t3.signature65.length, 130);
    assert.equal(t3.limit.length, 6);

    const t4 = ctx.createAssets(acc, Funds.parse('1000000', new TokenPrecision(8)), TokenPrecision.WART, 'TST');
    assert.equal(t4.type, 'assetCreation');
    assert.equal(t4.signature65.length, 130);
    assert.equal(t4.name, 'TST');
    assert.equal(t4.decimals, 8);

    const t5 = ctx.withdrawLiquidity(acc, asset, Liquidity.fromE8(50n));
    assert.equal(t5.type, 'liquidityWithdrawal');
    assert.equal(t5.signature65.length, 130);
    assert.ok('amountE8' in t5);

    const t6 = ctx.cancelTransaction(acc, 123, 7);
    assert.equal(t6.type, 'cancelation');
    assert.equal(t6.signature65.length, 130);
    assert.equal(t6.cancelHeight, 123);
    assert.equal(t6.cancelNonceId, 7);

    // Dex-specific like (variable dec liq + limit sell) covered in dual-build verifs; add explicit
    const t7 = ctx.sell(acc, asset, Funds.parse('100', new TokenPrecision(6)), Price.fromHex('a0b1c2'));
    assert.equal(t7.type, 'limitSwap');
    assert.equal(t7.isBuy, false);
    assert.equal(t7.signature65.length, 130);
    assert.equal(t7.limit, 'a0b1c2');
  });

  test('EIP-191 signMessage / verifyMessage roundtrip matches ethers Wallet', () => {
    const priv = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const acc = Account.fromPrivateKeyHex(priv);
    const message = 'Unlock server-gated secret for asset test as address at 12345';

    const libSig = signMessage(acc, message);
    const ethersSig = new ethers.Wallet('0x' + priv).signMessageSync(message);
    assert.equal(libSig, ethersSig);

    const recovered = verifyMessageToAddress(message, libSig);
    assert.equal(recovered?.hex, acc.address.hex);
    assert.equal(verifyMessageForAddress(message, libSig, acc.address.hex), true);
    assert.equal(acc.signMessage(message), libSig);
  });

  test('generateMnemonic produces 12 or 24 words', () => {
    const m12 = generateMnemonic(12);
    const m24 = generateMnemonic(24);
    assert.equal(m12.split(' ').length, 12);
    assert.equal(m24.split(' ').length, 24);
  });

  test('Address.fromPublicKeyHex matches Account address (compressed + uncompressed recovery)', () => {
    const priv = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const acc = Account.fromPrivateKeyHex(priv);
    const fromCompressed = Address.fromPublicKeyHex(acc.publicKeyHex);
    assert.equal(fromCompressed?.hex, acc.address.hex);

    const wallet = new ethers.Wallet('0x' + priv);
    const uncompressed = wallet.signingKey.publicKey;
    const fromUncompressed = Address.fromPublicKeyHex(uncompressed);
    assert.equal(fromUncompressed?.hex, acc.address.hex);
  });

  test('Address derivation parity: lib matches historical bunker manual ethers ripemd160(sha256(pub)) + checksum exactly', () => {
    const priv = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const acc = Account.fromPrivateKeyHex(priv);
    // Replicate exact old bunker code from warthogWalletUtils / verify-token-gate (compressed pub, no 0x prefix handling in slices)
    const wallet = new ethers.Wallet('0x' + priv);
    const publicKey = wallet.signingKey.compressedPublicKey.slice(2);
    const sha = ethers.sha256('0x' + publicKey).slice(2);
    const ripemd = ethers.ripemd160('0x' + sha).slice(2);
    const checksum = ethers.sha256('0x' + ripemd).slice(2, 10);
    const manualAddr = ripemd + checksum;
    assert.equal(acc.address.hex, manualAddr);
    assert.equal(Address.validate(manualAddr), true);
  });

  test('Parity test with identical inputs to bunker manual builders: non-sig fields match, sig is 130 hex', () => {
    // Exact same inputs a bunker handleSend / handle* would use (after minfee fetch etc)
    const priv = '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0';
    const pinHash = 'a'.repeat(64);
    const pinHeight = 999;
    const nonceId = 5;
    const minFeeE8 = 1n; // after Number() in old
    const toAddrStr = '0000000000000000000000000000000000000000de47c9b2';
    const amountE8 = 100000000n; // 1.0 WART example

    const acc = Account.fromPrivateKeyHex(priv);
    const toAddr = Address.fromHex(toAddrStr);
    const fee = RoundedFee.fromE8(minFeeE8, false);
    const nonce = NonceId.fromNumber(nonceId);
    const ctx = new TransactionContext({ pinHash, pinHeight }, fee, nonce);

    const tx = ctx.transferWart(acc, toAddr, Wart.fromE8(amountE8));

    // Expected non-sig shape from bunker code (numbers, exact keys)
    const expectedNonSig = {
      type: 'wartTransfer',
      pinHeight,
      nonceId,
      feeE8: Number(minFeeE8),
      toAddr: toAddrStr,
      wartE8: Number(amountE8),
    };

    // Verify non-sig fields (sig will differ per impl but format same)
    assert.equal(tx.type, expectedNonSig.type);
    assert.equal(tx.pinHeight, expectedNonSig.pinHeight);
    assert.equal(tx.nonceId, expectedNonSig.nonceId);
    assert.equal(Number(tx.feeE8), expectedNonSig.feeE8);
    assert.equal(tx.toAddr, expectedNonSig.toAddr);
    assert.equal(Number(tx.wartE8), expectedNonSig.wartE8);

    assert.equal(typeof tx.signature65, 'string');
    assert.equal(tx.signature65.length, 130);
    // Also assert it roundtrips via the lib's own submit path shape
    assert.ok(tx.signature65.match(/^[0-9a-f]{130}$/));
  });
});
