import { isDefinitiveQueryError } from './queryErrors';

describe('isDefinitiveQueryError', () => {
    it('treats node-side query rejections as definitive (no such pool)', () => {
        expect(isDefinitiveQueryError(new Error(
            'Query failed with (6): rpc error: code = Unknown desc = osmo1abc: no such contract: unknown request',
        ))).toBe(true);
        expect(isDefinitiveQueryError(new Error(
            'Query failed with (6): Error parsing into type creator_pool::msg::QueryMsg: unknown variant `pair`',
        ))).toBe(true);
        expect(isDefinitiveQueryError(new Error('decoding bech32 failed: invalid checksum'))).toBe(true);
    });

    it('treats network trouble as transient', () => {
        expect(isDefinitiveQueryError(new Error('Failed to fetch'))).toBe(false);
        expect(isDefinitiveQueryError(new Error('timeout'))).toBe(false);
        expect(isDefinitiveQueryError(new Error('Bad status on response: 429'))).toBe(false);
        expect(isDefinitiveQueryError(new Error('Bad status on response: 502'))).toBe(false);
        expect(isDefinitiveQueryError(undefined)).toBe(false);
    });
});
