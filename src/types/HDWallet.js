import { ethers } from "ethers";
import { Account } from "./Account.js";

/**
 * BIP-44 hierarchical deterministic wallet for Warthog.
 * Uses derivation path m/44'/2070'/0 for Warthog accounts.
 */
export class HDWallet {
    /**
     * @param {import('ethers').HDNodeWallet} rootNode
     */
    constructor(rootNode) {
        this.rootNode = rootNode;
    }

    /**
     * Create an HDWallet from a BIP-39 mnemonic phrase.
     * @param {string} mnemonic
     * @param {{ hardened?: boolean }} [options]
     * @returns {HDWallet}
     */
    static fromMnemonic(mnemonic, { hardened = false } = {}) {
        if (hardened) {
            const rootNode = ethers.HDNodeWallet.fromPhrase(
                mnemonic,
                "",
                "m/44'/2070'/0'",
            );
            return new HDWallet(rootNode.derivePath('0/0'));
        }

        const rootNode = ethers.HDNodeWallet.fromPhrase(
            mnemonic,
            "",
            "m/44'/2070'/0",
        );
        return new HDWallet(rootNode);
    }

    /**
     * Derive an account at a specific index.
     * Uses path m/44'/2070'/0/{index}.
     * @param {number} index
     * @returns {Account}
     */
    deriveAccountAtIndex(index) {
        return this.deriveAccountFromPath(`0/${index}`);
    }

    /**
     * Derive an account from a custom BIP-44 path.
     * @param {string} path - e.g. "0/0" or "1/5"
     * @returns {Account}
     */
    deriveAccountFromPath(path) {
        const childNode = this.rootNode.derivePath(path);
        const privateKeyHex = childNode.privateKey.slice(2);
        return Account.fromPrivateKeyHex(privateKeyHex);
    }
}
