/**
 * Prepare a signed transaction object for JSON POST to the node API.
 * Converts bigint fields to numbers (node expects JSON numbers, not bigint strings).
 * @param {Record<string, unknown>} tx
 * @returns {Record<string, unknown>}
 */
export function serializeForApi(tx) {
    const serialized = { ...tx };
    for (const key of Object.keys(serialized)) {
        if (typeof serialized[key] === 'bigint') {
            serialized[key] = Number(serialized[key]);
        }
    }
    return serialized;
}