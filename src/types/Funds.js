export const MAX_U64 = 0xffffffffffffffffn;

/**
 * Represents token decimal precision (number of decimal places).
 * Valid range: 0-18. WART uses 8 decimal places.
 */
export class TokenPrecision {
    /** Pre-configured WART precision (8 decimals) */
    static WART = new TokenPrecision(8);
    /** Pre-configured Liquidity precision (8 decimals) */
    static LIQUIDITY = new TokenPrecision(8);

    /**
     * Create a TokenPrecision instance.
     * @param {number} precision - Number of decimal places (0-18)
     * @throws Error if precision is out of range
     */
    constructor(precision) {
        if (precision < 0 || precision > 18) {
            throw new Error("Invalid precision");
        }
        this.precision = precision;
    }
}

/**
 * Represents a parsed decimal string as a 64-bit integer with decimal place info.
 * Used internally for parsing currency strings.
 */
export class ParsedFunds {
    /**
     * @param {bigint} val
     * @param {number} decimalPlaces
     */
    constructor(val, decimalPlaces) {
        this.val = val;
        this.decimalPlaces = decimalPlaces;
    }

    /**
     * Parse a decimal string into a ParsedFunds.
     * @param {string} s - Decimal string (e.g., "123.45")
     * @returns {ParsedFunds | null}
     */
    static parse(s) {
        const MAX_DIGITS = 20;

        let str = "";
        let digitsAfterDot = 0;
        let dotFound = false;

        for (const char of s) {
            if (char >= "0" && char <= "9") {
                if (str.length >= MAX_DIGITS) {
                    return null;
                }
                str += char;
                if (dotFound) {
                    digitsAfterDot++;
                }
            } else if (char === ".") {
                if (dotFound) {
                    return null;
                }
                dotFound = true;
            } else {
                return null;
            }
        }

        if (str.length === 0) {
            return null;
        }

        const val = BigInt(str);

        if (val > MAX_U64) {
            return null;
        }

        return new ParsedFunds(val, digitsAfterDot);
    }
}

/**
 * Convert ParsedFunds to a value at the given precision.
 * @param {ParsedFunds} fd
 * @param {number} precision
 * @returns {bigint | null}
 */
function valueFrom(fd, precision) {
    if (fd.decimalPlaces > precision) {
        return null;
    }

    const zeros = precision - fd.decimalPlaces;
    let value = fd.val;

    for (let i = 0; i < zeros; i++) {
        if (MAX_U64 / 10n < value) {
            return null;
        }
        value *= 10n;
    }

    return value;
}

/**
 * Represents token amounts with specific precision.
 */
export class Funds {
    constructor(amount) {
        this.amount = amount;
    }

    /**
     * Parse a decimal string to Funds.
     * @param {string} string - Decimal string (e.g., "123.45")
     * @param {TokenPrecision} digits - Token precision
     * @returns {Funds | null}
     */
    static parse(string, digits) {
        const fd = ParsedFunds.parse(string);
        if (fd === null) return null;
        return Funds.fromParsedFunds(fd, digits);
    }

    /**
     * Convert ParsedFunds to Funds at given precision.
     * @param {ParsedFunds} fd
     * @param {TokenPrecision} digits
     * @returns {Funds | null}
     */
    static fromParsedFunds(fd, digits) {
        const value = valueFrom(fd, digits.precision);
        if (value === null) return null;
        return new Funds(value);
    }
}

/**
 * Represents Warthog's native token (WART) with 8 decimal places.
 */
export class Wart {
    /**
     * @param {bigint} E8 - Amount in E8 (1 WART = 100,000,000 E8)
     */
    constructor(E8) {
        this.E8 = E8;
    }

    /**
     * Parse a decimal string to Wart.
     * @param {string} string - Decimal string (e.g., "1.5")
     * @returns {Wart | null}
     */
    static parse(string) {
        const fd = ParsedFunds.parse(string);
        if (fd === null) return null;
        return Wart.fromParsedFunds(fd);
    }

    /**
     * Convert ParsedFunds to Wart.
     * @param {ParsedFunds} fd
     * @returns {Wart | null}
     */
    static fromParsedFunds(fd) {
        const value = valueFrom(fd, TokenPrecision.WART.precision);
        if (value === null) return null;
        return new Wart(value);
    }

    /**
     * Create Wart from E8 value.
     * @param {bigint} E8
     * @returns {Wart | null}
     */
    static fromE8(E8) {
        if (E8 > MAX_U64) {
            return null;
        }
        return new Wart(E8);
    }

    /**
     * Convert to rounded fee.
     * @param {boolean} ceil
     * @returns {RoundedFee}
     */
    roundedFee(ceil) {
        return RoundedFee.fromWart(this, ceil);
    }
}

/**
 * Represents liquidity pool tokens with 8 decimal places.
 * Used for liquidity deposit/withdrawal transactions.
 */
export class Liquidity {
    /**
     * @param {bigint} E8
     */
    constructor(E8) {
        this.E8 = E8;
    }

    /**
     * Parse a decimal string to Liquidity.
     * @param {string} string
     * @returns {Liquidity | null}
     */
    static parse(string) {
        const fd = ParsedFunds.parse(string);
        if (fd === null) return null;
        return Liquidity.fromParsedFunds(fd);
    }

    /**
     * Convert ParsedFunds to Liquidity.
     * @param {ParsedFunds} fd
     * @returns {Liquidity | null}
     */
    static fromParsedFunds(fd) {
        const value = valueFrom(fd, TokenPrecision.LIQUIDITY.precision);
        if (value === null) return null;
        return new Liquidity(value);
    }

    /**
     * Create Liquidity from E8 value.
     * @param {bigint} E8
     * @returns {Liquidity | null}
     */
    static fromE8(E8) {
        if (E8 > MAX_U64) {
            return null;
        }
        return new Liquidity(E8);
    }
}

/**
 * Transaction fee in rounded WART format.
 */
export class RoundedFee {
    constructor(E8) {
        this.E8 = E8;
    }

    /**
     * Create RoundedFee from Wart.
     * @param {Wart} wart
     * @param {boolean} ceil
     * @returns {RoundedFee}
     */
    static fromWart(wart, ceil) {
        const compactFee = CompactFee.fromWart(wart, ceil);
        const roundedWart = compactFee.toWart();
        return new RoundedFee(roundedWart.E8);
    }

    /**
     * Create RoundedFee from E8 value.
     * @param {bigint} E8
     * @param {boolean} ceil
     * @returns {RoundedFee | null}
     */
    static fromE8(E8, ceil) {
        const wart = Wart.fromE8(E8);
        if (wart === null) return null;
        return RoundedFee.fromWart(wart, ceil);
    }

    /**
     * Get minimum possible fee (0.00000001 WART = 1 E8).
     * @returns {RoundedFee}
     */
    static min() {
        return RoundedFee.fromE8(0n, false);
    }

    /**
     * Convert to Wart.
     * @returns {Wart}
     */
    toWart() {
        return Wart.fromE8(this.E8);
    }
}

/**
 * Warthog's internal 16-bit compact fee representation.
 * Note: This is NOT used in transaction submission API - use RoundedFee instead.
 */
export class CompactFee {
    constructor(exponent, mantissa) {
        this.exponent = exponent;
        this.mantissa = mantissa;
    }

    /**
     * Create CompactFee from Wart amount.
     * @param {Wart} wart
     * @param {boolean} ceil
     * @returns {CompactFee}
     */
    static fromWart(wart, ceil) {
        if (wart.E8 === 0n) {
            // ignore ceil and return smallest fee which corresponds to
            // 0.00000001 WART
            return new CompactFee(0, 0);
        }
        let e = 10;
        const threshold = 0x07FFn;
        let e8 = wart.E8;
        let exact = true;
        while (e8 > threshold) {
            e += 1;
            if (ceil && ((e8 & 1n) !== 0n)) {
                exact = false;
            }
            e8 >>= 1n;
        }
        if (ceil && exact === false) {
            e8 += 1n;
            if (e8 > threshold) {
                e8 >>= 1n;
                e += 1;
                if (e > 53)
                    return new CompactFee(15, 1023);
            }
        }
        while (e8 < 0x0400n) {
            e -= 1;
            e8 <<= 1n;
        }
        return new CompactFee(e, Number(e8 - 0x0400n));
    }

    /**
     * Convert CompactFee to Wart.
     * @returns {Wart}
     */
    toWart() {
        if (this.exponent < 10) {
            return Wart.fromE8(BigInt(1024 + this.mantissa) >> BigInt(10 - this.exponent));
        } else {
            return Wart.fromE8(BigInt(1024 + this.mantissa) << BigInt(this.exponent - 10));
        }
    }
}
