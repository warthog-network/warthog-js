/**
 * Validate a 64-character lowercase asset hash.
 * @param {string} hash
 * @returns {boolean}
 */
export function isValidAssetHash(hash) {
    const clean = (hash || '').trim().toLowerCase().replace(/^0x/i, '');
    return clean.length === 64 && /^[0-9a-f]+$/.test(clean);
}