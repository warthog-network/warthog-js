import { ethers } from "ethers";
import { addressHexFromPublicKey } from "../util/addressDerivation.js";

/**
 * Warthog address with SHA-256 checksum validation.
 * Addresses are 20 bytes (40 hex chars) with a 4-byte checksum (8 hex chars),
 * totaling 48 hex characters.
 */
export class Address {
    constructor(hex) {
        this.hex = hex;
    }

    /**
     * Parse and validate a 48-character hex address with checksum.
     * @param {string} hex - 48-character hex string (20 bytes payload + 4 bytes checksum)
     * @returns {Address | null}
     */
    static fromHex(hex) {
        if (hex.length !== 48) {
            return null;
        }

        const addressBuffer = Buffer.from(hex, "hex");
        if (addressBuffer.length !== 24) {
            return null;
        }

        const payload = addressBuffer.slice(0, 20);
        const checksum = addressBuffer.slice(20, 24);

        const expectedChecksumHex = ethers.sha256(payload);
        const expectedChecksum = Buffer.from(expectedChecksumHex.slice(2), "hex").slice(0, 4);

        if (!checksum.equals(expectedChecksum)) {
            return null;
        }

        return new Address(hex);
    }

    /**
     * Create address from raw 40-character hex (20 bytes).
     * Computes and appends SHA-256 checksum.
     * @param {string} raw - 40-character hex string (20 bytes, no checksum)
     * @returns {Address | null}
     */
    static fromRaw(raw) {
        if (raw.length !== 40) {
            return null;
        }

        const rawBuffer = Buffer.from(raw, "hex");
        if (rawBuffer.length !== 20) {
            return null;
        }

        const checksumHex = ethers.sha256(rawBuffer);
        const checksum = Buffer.from(checksumHex.slice(2), "hex").slice(0, 4);
        const addressBuffer = Buffer.concat([rawBuffer, checksum]);

        return new Address(addressBuffer.toString("hex"));
    }

    static validate(address) {
        return Address.fromHex(address) !== null;
    }

    /**
     * Derive a Warthog address from a secp256k1 public key (compressed or uncompressed hex).
     * @param {string} publicKeyHex
     * @returns {Address | null}
     */
    static fromPublicKeyHex(publicKeyHex) {
        const hex = addressHexFromPublicKey(publicKeyHex);
        if (!hex) {
            return null;
        }
        return Address.fromHex(hex);
    }
}
