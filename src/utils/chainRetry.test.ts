// Retry behaviour of contract reads against a flaky public RPC, with the
// CosmJS client replaced by a scripted fake.
const mockQueryContractSmart = jest.fn();

jest.mock('@cosmjs/cosmwasm-stargate', () => ({
    CosmWasmClient: { connect: jest.fn() },
}));

// eslint-disable-next-line import/first
import { CosmWasmClient } from '@cosmjs/cosmwasm-stargate';
// eslint-disable-next-line import/first
import { chainQueryPoolCreator } from './chainQueries';

const feeInfo = { fee_info: { creator_wallet_address: 'osmo1creator' } };

// CRA's Jest config resets mock implementations before every test, so the
// fake client is wired up here rather than in the jest.mock factory.
beforeEach(() => {
    mockQueryContractSmart.mockReset();
    (CosmWasmClient.connect as jest.Mock).mockResolvedValue({ queryContractSmart: mockQueryContractSmart });
});

it('retries transient network failures and then succeeds', async () => {
    mockQueryContractSmart
        .mockRejectedValueOnce(new Error('Failed to fetch'))
        .mockRejectedValueOnce(new Error('Bad status on response: 429'))
        .mockResolvedValueOnce(feeInfo);
    await expect(chainQueryPoolCreator('osmo1pool')).resolves.toBe('osmo1creator');
    expect(mockQueryContractSmart).toHaveBeenCalledTimes(3);
});

it('does not retry when the node says the contract does not exist', async () => {
    mockQueryContractSmart.mockRejectedValue(new Error(
        'Query failed with (6): rpc error: code = Unknown desc = no such contract',
    ));
    await expect(chainQueryPoolCreator('osmo1nothing')).rejects.toThrow('no such contract');
    expect(mockQueryContractSmart).toHaveBeenCalledTimes(1);
});

it('gives up after three attempts on a persistent outage', async () => {
    mockQueryContractSmart.mockRejectedValue(new Error('Failed to fetch'));
    await expect(chainQueryPoolCreator('osmo1pool')).rejects.toThrow('Failed to fetch');
    expect(mockQueryContractSmart).toHaveBeenCalledTimes(3);
});
