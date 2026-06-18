import { ethers, SigningKey } from "ethers";
import { Address } from "../types/Address.js";

/**
 * EIP-191 personal_sign message digest (ethers-compatible).
 * @param {string | Uint8Array} message
 * @returns {string} 32-byte keccak256 hex with 0x prefix
 */
export function hashMessage(message) {
    return ethers.hashMessage(message);
}

/**
 * Sign an EIP-191 message with a Warthog account.
 * Returns ethers serialized signature (0x + r + s + v).
 * @param {{ privateKeyHex: string }} account
 * @param {string | Uint8Array} message
 * @returns {string}
 */
export function signMessage(account, message) {
    const digest = hashMessage(message);
    const signingKey = new SigningKey(`0x${account.privateKeyHex}`);
    return signingKey.sign(digest).serialized;
}

/**
 * Recover the Warthog address that signed an EIP-191 message.
 * @param {string | Uint8Array} message
 * @param {string} signature - ethers serialized signature
 * @returns {Address | null}
 */
export function verifyMessageToAddress(message, signature) {
    try {
        const digest = hashMessage(message);
        const recoveredPub = SigningKey.recoverPublicKey(digest, signature);
        return Address.fromPublicKeyHex(recoveredPub);
    } catch {
        return null;
    }
}

/**
 * Verify that a signature proves control of the expected Warthog address.
 * @param {string | Uint8Array} message
 * @param {string} signature
 * @param {string} expectedAddressHex - 40- or 48-char hex
 * @returns {boolean}
 */
export function verifyMessageForAddress(message, signature, expectedAddressHex) {
    const recovered = verifyMessageToAddress(message, signature);
    if (!recovered) {
        return false;
    }

    const expected = expectedAddressHex.toLowerCase().replace(/^0x/i, "");
    const recoveredRaw = recovered.hex.toLowerCase();

    if (expected.length === 48) {
        return recoveredRaw === expected;
    }

    if (expected.length === 40) {
        return recoveredRaw.startsWith(expected);
    }

    return false;
}