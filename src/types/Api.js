import { TransactionContext } from './TransactionContext.js';
import { NonceId } from './NonceId.js';
import { RoundedFee } from './Funds.js';

/**
 * Known Warthog network nodes.
 */
export const KNOWN_NODES = [
    'http://65.87.7.86:3001',
    'http://185.209.228.16:3001',
    'http://89.117.150.162:3001',
    'http://62.72.44.89:3001',
    'http://217.182.64.43:3001',
    'https://node.wartscan.io',
    'http://dev.node-s.com:3001',
];

/**
 * @typedef {typeof KNOWN_NODES[number]} NodeUrl
 */

/**
 * @typedef {{success: true, data: T}} ApiSuccess<T>
 * @typedef {{success: false, code: number, error: string}} ApiError
 * @typedef {ApiSuccess<T> | ApiError} ApiResult<T>
 */

export class WarthogApi {
    /**
     * @param {string} baseUrl
     */
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
    }

    /**
     * @private
     * @template T
     * @param {string} path
     * @param {Object} [options]
     * @returns {Promise<ApiResult<T>>}
     */
    async request(path, options = {}) {
        let url = `${this.baseUrl}${path}`;

        if (options.queryParams) {
            const params = new URLSearchParams();
            for (const [key, value] of Object.entries(options.queryParams)) {
                params.append(key, String(value));
            }
            url += `?${params.toString()}`;
        }

        const replacer = (_key, value) => {
            if (typeof value === 'bigint') {
                return Number(value);
            }
            return value;
        };

        const body = options.body ? JSON.stringify(options.body, replacer) : undefined;

        const response = await fetch(url, {
            method: options.method || 'GET',
            headers: { 'Content-Type': 'application/json' },
            body,
        });

        const text = await response.text();
        const json = JSON.parse(text);

        if (json.code !== 0) {
            return {
                success: false,
                code: json.code,
                error: json.error || 'Unknown error',
            };
        }

        return { success: true, data: json.data };
    }

    /**
     * Get current chain head pin.
     * @returns {Promise<ApiResult<{pinHash: string, pinHeight: number}>>}
     */
    async getChainHead() {
        return this.request('/chain/head');
    }

    /**
     * Submit a signed tx.
     * @param {import('./TransactionContext.js').TransactionJson} tx
     */
    async submitTransaction(tx) {
        return this.request('/transaction/add', {
            method: 'POST',
            body: tx,
        });
    }

    /**
     * Create a context by fetching current pin.
     * @param {RoundedFee} fee
     * @param {NonceId} nonceId
     * @returns {Promise<TransactionContext>}
     */
    async createTransactionContext(fee, nonceId) {
        const headResult = await this.getChainHead();
        if (!headResult.success) {
            throw new Error(headResult.error);
        }
        const { pinHash, pinHeight } = headResult.data;
        return new TransactionContext({ pinHash, pinHeight }, fee, nonceId);
    }
}
