import { createHash } from 'crypto';
import { Account } from './Account.js';
import { Address } from './Address.js';
import { NonceId } from './NonceId.js';
import { Price } from './Price.js';
import { Funds, Liquidity, RoundedFee, TokenPrecision, Wart } from './Funds.js';

const UINT32_BE_BYTES = 4;
const UINT64_BE_BYTES = 8;

/**
 * @typedef {Object} ChainPin
 * @property {string} pinHash
 * @property {number} pinHeight
 */

/**
 * JSON representation of a signed transaction for submission.
 * @typedef {Object & Record<string, unknown>} TransactionJson
 * @property {string} type
 */

/**
 * Transaction builder for creating and signing Warthog transactions.
 * All properties can be mutated as needed between transactions (change nonce each time).
 */
export class TransactionContext {
    /**
     * @param {ChainPin} chainPin
     * @param {RoundedFee} fee
     * @param {NonceId} nonceId
     */
    constructor(chainPin, fee, nonceId) {
        this.chainPin = chainPin;
        this.fee = fee;
        this.nonceId = nonceId;
    }

    /**
     * WART native token transfer.
     * @param {Account} account
     * @param {Address} toAddr
     * @param {Wart} wart
     * @returns {TransactionJson}
     */
    transferWart(account, toAddr, wart) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            addressToBytes(toAddr.hex),
            uint64BE(wart.E8),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'wartTransfer',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            toAddr: toAddr.hex,
            wartE8: wart.E8,
            signature65: sig.signature,
        };
    }

    /**
     * Asset transfer.
     * @param {Account} account
     * @param {string} assetHash
     * @param {Address} toAddr
     * @param {Funds} amount
     * @returns {TransactionJson}
     */
    transferAsset(account, assetHash, toAddr, amount) {
        return this.tokenTransferInternal(account, assetHash, false, toAddr, amount.amount);
    }

    /**
     * Liquidity token transfer.
     * @param {Account} account
     * @param {string} assetHash
     * @param {Address} toAddr
     * @param {Liquidity} units
     * @returns {TransactionJson}
     */
    transferLiquidity(account, assetHash, toAddr, units) {
        return this.tokenTransferInternal(account, assetHash, true, toAddr, units.E8);
    }

    /**
     * @private
     */
    tokenTransferInternal(account, assetHash, isLiquidity, toAddr, amountE8) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            hashToBytes(assetHash),
            Buffer.from([isLiquidity ? 1 : 0]),
            addressToBytes(toAddr.hex),
            uint64BE(amountE8),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'tokenTransfer',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            assetHash,
            isLiquidity,
            toAddr: toAddr.hex,
            amountU64: amountE8,
            signature65: sig.signature,
        };
    }

    /**
     * Limit buy (WART for tokens).
     * @param {Account} account
     * @param {string} assetHash
     * @param {Wart} wartAmount
     * @param {Price} limit
     * @returns {TransactionJson}
     */
    buy(account, assetHash, wartAmount, limit) {
        return this.limitSwapInternal(account, assetHash, true, wartAmount.E8, limit);
    }

    /**
     * Limit sell (tokens for WART).
     * @param {Account} account
     * @param {string} assetHash
     * @param {Funds} tokenAmount
     * @param {Price} limit
     * @returns {TransactionJson}
     */
    sell(account, assetHash, tokenAmount, limit) {
        return this.limitSwapInternal(account, assetHash, false, tokenAmount.amount, limit);
    }

    /**
     * @private
     */
    limitSwapInternal(account, assetHash, isBuy, amountE8, limit) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            hashToBytes(assetHash),
            Buffer.from([isBuy ? 1 : 0]),
            uint64BE(amountE8),
            Buffer.from(limit.toHex(), 'hex'),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'limitSwap',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            assetHash,
            isBuy,
            amountU64: amountE8,
            limit: limit.toHex(),
            signature65: sig.signature,
        };
    }

    /**
     * Deposit liquidity.
     * @param {Account} account
     * @param {string} assetHash
     * @param {Funds} tokenAmount
     * @param {Wart} wart
     * @returns {TransactionJson}
     */
    depositLiquidity(account, assetHash, tokenAmount, wart) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            hashToBytes(assetHash),
            uint64BE(tokenAmount.amount),
            uint64BE(wart.E8),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'liquidityDeposit',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            assetHash,
            amountU64: tokenAmount.amount,
            wartE8: wart.E8,
            signature65: sig.signature,
        };
    }

    /**
     * Withdraw liquidity.
     * @param {Account} account
     * @param {string} assetHash
     * @param {Liquidity} units
     * @returns {TransactionJson}
     */
    withdrawLiquidity(account, assetHash, units) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            hashToBytes(assetHash),
            uint64BE(units.E8),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'liquidityWithdrawal',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            assetHash,
            amountE8: units.E8,
            signature65: sig.signature,
        };
    }

    /**
     * Cancel a previous transaction (e.g. limit order).
     * @param {Account} account
     * @param {number} cancelHeight
     * @param {number} cancelNonceId
     * @returns {TransactionJson}
     */
    cancelTransaction(account, cancelHeight, cancelNonceId) {
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            uint32BE(cancelHeight),
            uint32BE(cancelNonceId),
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'cancelation',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            cancelHeight,
            cancelNonceId,
            signature65: sig.signature,
        };
    }

    /**
     * Create a new asset.
     * @param {Account} account
     * @param {Funds} totalSupply
     * @param {TokenPrecision} precision
     * @param {string} name - max 5 ASCII chars
     * @returns {TransactionJson}
     */
    createAssets(account, totalSupply, precision, name) {
        const nameBuffer = Buffer.alloc(5);
        nameBuffer.write(name, 'ascii');
        const binary = Buffer.concat([
            hashToBytes(this.chainPin.pinHash),
            uint32BE(this.chainPin.pinHeight),
            uint32BE(this.nonceId.value),
            Buffer.alloc(3),
            uint64BE(this.fee.E8),
            uint64BE(totalSupply.amount),
            Buffer.from([precision.precision]),
            nameBuffer,
        ]);
        const hash = createHash('sha256').update(binary).digest('hex');
        const sig = account.sign(hash);

        return {
            type: 'assetCreation',
            pinHeight: this.chainPin.pinHeight,
            nonceId: this.nonceId.value,
            feeE8: this.fee.E8,
            supplyU64: totalSupply.amount,
            precision: precision.precision,
            name,
            signature65: sig.signature,
        };
    }
}

function uint32BE(value) {
    const buf = Buffer.alloc(UINT32_BE_BYTES);
    buf.writeUInt32BE(value, 0);
    return buf;
}

function uint64BE(value) {
    const buf = Buffer.alloc(UINT64_BE_BYTES);
    buf.writeBigUInt64BE(value, 0);
    return buf;
}

function addressToBytes(address) {
    return Buffer.from(address.slice(0, 40), 'hex');
}

function hashToBytes(hash) {
    return Buffer.from(hash, 'hex');
}
