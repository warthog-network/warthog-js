import { ethers } from "ethers";

/**
 * Generate a BIP-39 mnemonic phrase.
 * @param {12 | 24} [wordCount=12]
 * @returns {string}
 */
export function generateMnemonic(wordCount = 12) {
    const strength = Number(wordCount) === 24 ? 256 : 128;
    const entropy = ethers.randomBytes(strength / 8);
    return ethers.Mnemonic.fromEntropy(entropy).phrase;
}