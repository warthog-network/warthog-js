const MAX_U32 = 0xFFFFFFFF; // 4294967295

/**
 * Transaction nonce (32-bit unsigned integer).
 * Every transaction requires a unique nonce to prevent replay attacks.
 */
export class NonceId {
    constructor(value) {
        this.value = value;
    }

    /**
     * Validate that a number is a valid 32-bit unsigned integer.
     * @param {number} value
     * @returns {boolean}
     */
    static validate(value) {
        return value >= 0 && value <= MAX_U32;
    }

    /**
     * Create a NonceId from a number.
     * @param {number} value - Nonce value (must be 32-bit unsigned integer)
     * @returns {NonceId | null}
     */
    static fromNumber(value) {
        if (!NonceId.validate(value)) {
            return null;
        }
        return new NonceId(value);
    }

    /**
     * Generate a random nonce.
     * @returns {NonceId}
     */
    static random() {
        return new NonceId(Math.floor(Math.random() * MAX_U32));
    }

    /**
     * Return the next nonce after the given value (current + 1).
     * @param {number} current
     * @returns {number}
     */
    static next(current) {
        const nonce = NonceId.fromNumber(Number(current));
        if (!nonce) {
            return 0;
        }
        const next = NonceId.fromNumber(nonce.value + 1);
        return next ? next.value : 0;
    }
}
