/**
 * True when the node answered and rejected the query itself: no contract
 * at that address, a contract that isn't a pool (unknown query variant),
 * or a malformed address. Retrying can't change these, and they mean
 * "doesn't exist". Anything else (fetch failure, timeout, 429/5xx from a
 * public RPC) is treated as transient.
 */
export function isDefinitiveQueryError(err: unknown): boolean {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    return /Query failed with \(|no such contract|unknown variant|decoding bech32|invalid address/i.test(msg);
}
