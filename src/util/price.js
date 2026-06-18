import { Price } from '../types/Price.js';
import { TokenPrecision } from '../types/Funds.js';

/**
 * Encode a human-readable limit price to the 6-char hex the node expects.
 * @param {string|number} priceStr
 * @param {number} [decimals=8]
 * @param {{ ceil?: boolean }} [options]
 * @returns {string}
 */
export function encodeLimitPrice(priceStr, decimals = 8, { ceil = false } = {}) {
    const normalized = String(priceStr).trim().replace(',', '.');
    const price = parseFloat(normalized);
    if (!Number.isFinite(price) || price <= 0) {
        throw new Error('Please enter a valid price greater than 0');
    }

    const precisionValue = Math.min(Math.max(parseInt(String(decimals), 10) || 8, 0), 18);
    const prec = new TokenPrecision(precisionValue);

    const encoded = Price.fromNumberPrecision(price, prec, ceil);
    if (!encoded) {
        throw new Error('Price is out of encodable range');
    }

    const hex = encoded.toHex();
    if (hex.length !== 6) {
        throw new Error('Invalid encoded price length');
    }

    return hex;
}