import pkg from "elliptic";
import { ethers } from "ethers";
import { Address } from "./Address.js";

const { ec: EC } = pkg;
const ecInstance = new EC("secp256k1");

/**
 * 65-byte ECDSA signature components.
 * @typedef {Object} Signature65
 * @property {string} r
 * @property {string} s
 * @property {number} recid
 * @property {string} signature - 130 char hex r+s+recid
 */

/**
 * Wallet account for signing transactions on the Warthog network.
 * Uses secp256k1 elliptic curve for key management.
 */
export class Account {
    /**
     * @param {string} privateKeyHex
     * @param {string} publicKeyHex
     * @param {import('./Address.js').Address} address
     */
    constructor(privateKeyHex, publicKeyHex, address) {
        this.privateKeyHex = privateKeyHex;
        this.publicKeyHex = publicKeyHex;
        this.address = address;
    }

    /**
     * Generate a new random account with a fresh private key.
     * @returns {Account}
     */
    static fromRandom() {
        const keyPair = ecInstance.genKeyPair();
        return Account.fromKeyPair(keyPair);
    }

    /**
     * Load an account from an existing private key.
     * @param {string} hex - Private key as 64-character hex string
     * @returns {Account}
     */
    static fromPrivateKeyHex(hex) {
        const keyPair = ecInstance.keyFromPrivate(hex, "hex");
        return Account.fromKeyPair(keyPair);
    }

    /**
     * @param {import('elliptic').ec.KeyPair} keyPair
     * @returns {Account}
     */
    static fromKeyPair(keyPair) {
        let privateKeyHex = keyPair.getPrivate().toString("hex");
        while (privateKeyHex.length < 64) {
            privateKeyHex = "0" + privateKeyHex;
        }

        const publicKeyHex = keyPair.getPublic().encodeCompressed("hex");

        const publicKeyBuffer = Buffer.from(publicKeyHex, "hex");
        const sha256Hex = ethers.sha256(publicKeyBuffer);
        const sha256Hash = Buffer.from(sha256Hex.slice(2), "hex");
        const ripemd160Hex = ethers.ripemd160(sha256Hash);
        const ripemd160Hash = Buffer.from(ripemd160Hex.slice(2), "hex");
        const checksumHex = ethers.sha256(ripemd160Hash);
        const checksum = Buffer.from(checksumHex.slice(2), "hex").slice(0, 4);
        const addressBuffer = Buffer.concat([ripemd160Hash, checksum]);
        const addressHex = addressBuffer.toString("hex");

        return new Account(privateKeyHex, publicKeyHex, Address.fromHex(addressHex));
    }

    /**
     * Sign a hash for Warthog transaction
     * @param {string} hash - 32-byte hex string to sign
     * @returns {Signature65}
     */
    sign(hash) {
        const keyPair = ecInstance.keyFromPrivate(this.privateKeyHex, "hex");
        const signature = ecInstance.sign(Buffer.from(hash, "hex"), keyPair, { canonical: true });

        const r = signature.r.toString(16).padStart(64, "0");
        const s = signature.s.toString(16).padStart(64, "0");
        const recid = signature.recoveryParam ?? 0;

        return {
            r,
            s,
            recid,
            signature: r + s + recid.toString(16).padStart(2, "0"),
        };
    }
}
