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
     * @param {string} baseUrl - Node base URL (e.g. https://warthognode.duckdns.org)
     * @param {{ proxyUrl?: string | null }} [options]
     *   proxyUrl - Browser CORS proxy prefix (e.g. '/api/proxy'). When set, requests go through
     *   `${proxyUrl}?nodeBase=<baseUrl>&nodePath=<path>` instead of direct fetch to the node.
     */
    constructor(baseUrl, { proxyUrl = null } = {}) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.proxyUrl = proxyUrl;
    }

    /**
     * @private
     * @template T
     * @param {string} path
     * @param {Object} [options]
     * @returns {Promise<ApiResult<T>>}
     */
    async request(path, options = {}) {
        let nodePath = path.replace(/^\//, '');

        if (options.queryParams) {
            const params = new URLSearchParams();
            for (const [key, value] of Object.entries(options.queryParams)) {
                params.append(key, String(value));
            }
            const qs = params.toString();
            if (qs) {
                nodePath = `${nodePath}?${qs}`;
            }
        }

        let url = this.proxyUrl
            ? `${this.proxyUrl}?nodeBase=${encodeURIComponent(this.baseUrl)}&nodePath=${encodeURIComponent(nodePath)}`
            : `${this.baseUrl}/${nodePath}`;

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
     * Get the current minimum transaction fee.
     * @returns {Promise<ApiResult<{ minFee: { E8: number | bigint } }>>}
     */
    async getMinFee() {
        return this.request('/transaction/minfee');
    }

    /**
     * Search assets by name/hash prefix.
     * @param {string} namePrefix
     * @param {string} [hashPrefix]
     */
    async searchAssets(namePrefix, hashPrefix) {
        const queryParams = { namePrefix };
        if (hashPrefix) {
            queryParams.hashPrefix = hashPrefix;
        }
        return this.request('/asset/complete', { queryParams });
    }

    /**
     * Look up a single asset by 64-char hash.
     * @param {string} assetHash
     */
    async lookupAsset(assetHash) {
        const hash = assetHash.replace(/^0x/i, '').toLowerCase();
        return this.request(`/asset/lookup/${hash}`);
    }

    /**
     * Get DEX market/pool info for an asset.
     * @param {string} assetHash
     */
    async getDexMarket(assetHash) {
        const hash = assetHash.replace(/^0x/i, '').toLowerCase();
        return this.request(`/dex/market/${hash}`);
    }

    /**
     * Get mainnet account balance (WART + nonce).
     * @param {string} address
     */
    async getAccountBalance(address) {
        return this.request(`/account/${address}/balance`);
    }

    /**
     * Get testnet-style WART balance (includes accountId).
     * @param {string} address
     */
    async getAccountWartBalance(address) {
        return this.request(`/account/${address}/wart_balance`);
    }

    /**
     * Get an account's balance for a specific asset.
     * @param {string} address
     * @param {string} assetHash
     */
    async getAccountAssetBalance(address, assetHash) {
        const hash = assetHash.replace(/^0x/i, '').toLowerCase();
        return this.request(`/account/${address}/balance/asset:${hash}`);
    }

    /**
     * List all open limit orders for an account.
     * @param {string} address
     */
    async getOpenOrders(address) {
        return this.request(`/account/${address}/open_orders`);
    }

    /**
     * List open limit orders for one asset.
     * @param {string} address
     * @param {string} assetHash
     */
    async getOpenOrdersForAsset(address, assetHash) {
        const hash = assetHash.replace(/^0x/i, '').toLowerCase();
        return this.request(`/account/${address}/open_orders/${hash}`);
    }

    /**
     * Get pending mempool transactions for an account.
     * @param {string} address
     */
    async getAccountMempool(address) {
        return this.request(`/account/${address}/mempool`);
    }

    /**
     * Paginated account transaction history.
     * @param {string} address
     * @param {number | string} [beforeTxIndex=4294967295] - cursor; use max uint32 for newest page
     */
    async getAccountHistory(address, beforeTxIndex = 4294967295) {
        return this.request(`/account/${address}/history/${beforeTxIndex}`);
    }

    /**
     * Fetch a block by height (for timestamps and full tx bodies).
     * @param {number | string} height
     */
    async getBlock(height) {
        return this.request(`/chain/block/${height}`);
    }

    /**
     * Generic node GET by path (with optional query string), e.g. `account/richlist/wart`.
     * @param {string} path
     */
    async getNodePath(path) {
        return this.request(path.startsWith('/') ? path : `/${path}`);
    }

    /**
     * Trigger fake mine on local/test nodes (debug endpoint).
     * @param {string} address
     */
    async fakeMine(address) {
        return this.request(`/debug/fakemine/${address}`);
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
        const { pinHash, pinHeight } = normalizeChainPin(headResult.data);
        return new TransactionContext({ pinHash, pinHeight }, fee, nonceId);
    }
}

/**
 * Normalize chain head payloads from different node API shapes.
 * @param {Record<string, unknown>} data
 * @returns {{ pinHash: string, pinHeight: number }}
 */
export function normalizeChainPin(data) {
    const head = /** @type {Record<string, unknown>} */ (data?.chainHead ?? data ?? {});
    const pinHash = /** @type {string | undefined} */ (head.pinHash);
    const pinHeight = /** @type {number | undefined} */ (
        head.pinHeight ?? head.height
    );

    if (!pinHash || pinHeight == null) {
        throw new Error('Chain head response missing pinHash or pinHeight');
    }

    return { pinHash, pinHeight };
}
