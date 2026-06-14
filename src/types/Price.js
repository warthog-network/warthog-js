const MIN_MANTISSA = 0x8000; // 0x8000 - minimum normalized mantissa (high bit set)
const MAX_MANTISSA = 0xFFFF; // 0xFFFF - maximum mantissa (16 bits)
const MAX_EXPONENT = 0xFF;   // 0xFF - maximum exponent (8 bits)

import { frexp } from '../util/frexp.js';
import { TokenPrecision } from './Funds.js';

/**
 * Represents a swap price in normalized mantissa/exponent format.
 * - Mantissa: 16 bits, must be in range [0x8000, 0xFFFF] (high bit set for normalization)
 * - Exponent: 8 bits, stored with offset +63 internally to map to range [0, 127]
 */
export class Price {
    constructor(mantissa, exponent) {
        this.mantissa = mantissa;
        this.exponent = exponent;
    }

    /**
     * Check if a mantissa is valid (normalized, high bit set).
     * @param {number} m
     * @returns {boolean}
     */
    static isMantissa(m) {
        return m >= MIN_MANTISSA && m <= MAX_MANTISSA;
    }

    /**
     * Check if an internal exponent representation is valid.
     * @param {number} e
     * @returns {boolean}
     */
    static isExponent(e) {
        return e >= 0 && e < 128;
    }

    /**
     * Get the maximum possible price.
     * @returns {Price}
     */
    static max() {
        return new Price(0xFFFF, 127);
    }

    exponentBase2() {
        return this.exponent - 63;
    }

    mantissaExponent2() {
        return this.exponentBase2() - 16;
    }

    /**
     * Convert price to raw double (without precision adjustment).
     * @returns {number}
     */
    toDoubleRaw() {
        return this.mantissa * Math.pow(2, this.mantissaExponent2());
    }

    /**
     * Convert price to double adjusted for token precision.
     * @param {TokenPrecision} prec
     * @returns {number}
     */
    toDoubleAdjusted(prec) {
        const b10e = this.base10_precision_exponent(prec);
        return this.toDoubleRaw() * Math.pow(10, -b10e);
    }

    base10_precision_exponent(prec) {
        return TokenPrecision.WART.precision - prec.precision;
    }

    /**
     * Create Price from raw mantissa and exponent values.
     * @param {number} mantissa
     * @param {number} exponent - Raw exponent before +63 adjustment (0-127)
     * @returns {Price | null}
     */
    static fromMantissaExponent(mantissa, exponent) {
        exponent += 63;
        if (!Price.isExponent(exponent) || !Price.isMantissa(mantissa)) {
            return null;
        }
        return new Price(mantissa, exponent);
    }

    /**
     * Create Price from a number and token precision.
     * @param {number} d
     * @param {TokenPrecision} basePrec
     * @param {boolean} [ceil=false]
     * @returns {Price | null}
     */
    static fromNumberPrecision(d, basePrec, ceil = false) {
        const adjusted = d * Math.pow(10, 8 - basePrec.precision);
        return Price.fromDoubleInternal(adjusted, ceil);
    }

    /**
     * Internal double factory.
     * @param {number} d
     * @param {boolean} [ceil=false]
     * @returns {Price | null}
     */
    static fromDoubleInternal(d, ceil = false) {
        if (d <= 0 || !Number.isFinite(d)) {
            return null;
        }

        const [mantissa, exponent] = frexp(d);
        let mantissa32 = Math.floor(mantissa * 65536);
        let exp = exponent;

        const exact = (mantissa * 65536) === mantissa32;

        if (ceil && !exact) {
            mantissa32 += 1;
            if (mantissa32 >= 65536) {
                mantissa32 >>= 1;
                exp += 1;
            }
        }
        return Price.fromMantissaExponent(mantissa32, exp);
    }

    /**
     * Convert price to 6-character hex string for transaction.
     * @returns {string}
     */
    toHex() {
        const mantissaHex = this.mantissa.toString(16).padStart(4, '0');
        const exponentHex = this.exponent.toString(16).padStart(2, '0');
        return mantissaHex + exponentHex;
    }

    /**
     * Parse price from 6-character hex string.
     * @param {string} hex
     * @returns {Price | null}
     */
    static fromHex(hex) {
        if (hex.length !== 6) {
            return null;
        }

        const parsed = parseInt(hex, 16);
        if (isNaN(parsed)) {
            return null;
        }

        const mantissa = parsed >> 8;
        const exponent = parsed & 0xFF;

        if (mantissa > MAX_MANTISSA || exponent > MAX_EXPONENT) {
            return null;
        }

        return new Price(mantissa, exponent);
    }
}
