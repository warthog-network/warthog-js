import { ethers } from "ethers";

/**
 * Normalize a secp256k1 public key to 33-byte compressed hex (no 0x prefix).
 * Accepts compressed (66 hex) or uncompressed (130 hex, 04 prefix) input.
 * @param {string} publicKeyHex
 * @returns {string | null}
 */
export function normalizePublicKeyHex(publicKeyHex) {
    if (!publicKeyHex) {
        return null;
    }

    let pk = publicKeyHex.startsWith("0x") ? publicKeyHex.slice(2) : publicKeyHex;

    if (pk.length === 130 && pk.startsWith("04")) {
        const x = pk.slice(2, 66);
        const y = pk.slice(66);
        const yLast = parseInt(y.slice(-2), 16);
        const prefix = yLast % 2 === 0 ? "02" : "03";
        pk = prefix + x;
    }

    if (pk.length !== 66 || (!pk.startsWith("02") && !pk.startsWith("03"))) {
        return null;
    }

    return pk;
}

/**
 * Derive a 48-char Warthog address hex from a public key (compressed or uncompressed).
 * @param {string} publicKeyHex
 * @returns {string | null}
 */
export function addressHexFromPublicKey(publicKeyHex) {
    const pk = normalizePublicKeyHex(publicKeyHex);
    if (!pk) {
        return null;
    }

    const publicKeyBuffer = Buffer.from(pk, "hex");
    const sha256Hex = ethers.sha256(publicKeyBuffer);
    const sha256Hash = Buffer.from(sha256Hex.slice(2), "hex");
    const ripemd160Hex = ethers.ripemd160(sha256Hash);
    const ripemd160Hash = Buffer.from(ripemd160Hex.slice(2), "hex");
    const checksumHex = ethers.sha256(ripemd160Hash);
    const checksum = Buffer.from(checksumHex.slice(2), "hex").slice(0, 4);
    const addressBuffer = Buffer.concat([ripemd160Hash, checksum]);

    return addressBuffer.toString("hex");
}