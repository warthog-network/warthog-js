// Basic example mirroring the TS one. Assumes a local node or will demonstrate construction.
import {
    Account,
    Address,
    WarthogApi,
    TransactionContext,
    NonceId,
    Price,
    Funds,
    Liquidity,
    RoundedFee,
    TokenPrecision,
    Wart
} from '../index.js';

const account = Account.fromRandom();

console.log('Private Key:', account.privateKeyHex);
console.log('Public Key:', account.publicKeyHex);
console.log('Address:', account.address.hex);

const existingAccount = Account.fromPrivateKeyHex(
    '966a71a98bb5d13e9116c0dffa3f1a7877e45c6f563897b96cfd5c59bf0803e0'
);

console.log('Loaded Address:', existingAccount.address.hex);

const api = new WarthogApi('http://127.0.0.1:3100');

async function submit(txJson) {
    const label = txJson.type;
    console.log('Would submit', label, 'payload:', JSON.stringify(txJson, (k, v) => typeof v === 'bigint' ? v.toString() : v, 2));
    // In real use: const result = await api.submitTransaction(txJson);
}

async function runExamples() {
    // Manual context for demo (no network call)
    const pin = { pinHash: '0000000000000000000000000000000000000000000000000000000000000000', pinHeight: 12345 };
    const context = new TransactionContext(pin, RoundedFee.min(), NonceId.fromNumber(0));

    // WART transfer construction demo
    context.nonceId = NonceId.fromNumber(1);
    await submit(
        context.transferWart(
            existingAccount,
            Address.fromHex('0000000000000000000000000000000000000000de47c9b2'),
            Wart.fromE8(100000000n)
        )
    );

    // Asset transfer
    context.nonceId = NonceId.fromNumber(2);
    await submit(
        context.transferAsset(
            existingAccount,
            'f45b113119c7f7c000234f1090d5d181ab60b8b24526f1edd2f563aa1ca329f2',
            Address.fromHex('0000000000000000000000000000000000000000de47c9b2'),
            Funds.parse('1000', TokenPrecision.WART)
        )
    );

    // More tx types can be added similarly...

    console.log('Example constructions completed (no real submit).');
}

runExamples().catch(console.error);
