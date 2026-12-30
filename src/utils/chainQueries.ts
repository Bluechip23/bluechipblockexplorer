import { CosmWasmClient } from '@cosmjs/cosmwasm-stargate';
import { factoryAddress, rpcEndpoint, apiEndpoint } from '../components/universal/IndividualPage.const';
import { fetchIndexedPools, IndexedPool } from './indexerApi';
import { safeBigInt } from './bigintMath';
import { MID_COMMIT_NATIVE, WHALE_COMMIT_NATIVE } from './commitTiers';
import type {
    CommitStatus,
    CommitterInfo,
    CreatorEarningsResponse,
    CW20TokenInfo,
    DistributionStateResponse,
    FactoryConfig,
    FactoryNotifyStatusResponse,
    HolderDistribution,
    PoolAnalyticsResponse,
    PoolCommitResponse,
    PoolInfoResponse,
    PoolPairInfo,
    PoolSummary,
    PositionsResponse,
    ThresholdAnalytics,
    TokenHolderEntry,
    TokenType,
    WalletHolding,
} from './contractQueries';
import { isDefinitiveQueryError } from './queryErrors';

export { isDefinitiveQueryError };

// Real on-chain implementations of the pool data layer. Wire shapes are
// the interfaces in contractQueries.ts (kept in sync with the contracts).
// Types are imported `import type` only, so there is no runtime cycle
// with the dispatch layer.

let clientPromise: Promise<CosmWasmClient> | null = null;

export function getCosmWasmClient(): Promise<CosmWasmClient> {
    if (!clientPromise) {
        clientPromise = CosmWasmClient.connect(rpcEndpoint);
        // A failed connect should not poison every later call.
        clientPromise.catch(() => { clientPromise = null; });
    }
    return clientPromise;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
    return Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
    ]);
}

// One cheap probe decides chain-vs-demo mode for the session.
export async function chainAvailable(): Promise<boolean> {
    // Two attempts: a cold connect against a public RPC (TLS handshake +
    // status round-trip) can exceed a single window, and a false negative
    // here silently flips the WHOLE session to built-in demo data — a
    // completely different set of pools than the chain has.
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const client = await withTimeout(getCosmWasmClient(), 6000);
            await withTimeout(client.getHeight(), 6000);
            return true;
        } catch {
            // getCosmWasmClient self-resets on failure; retry once.
        }
    }
    return false;
}

// Public RPCs routinely drop or rate-limit a request, especially when a
// page fires several at once. Retry transient failures a couple of times
// before giving up, and bound each attempt so a hung request can't stall
// the page forever.
const QUERY_RETRY_DELAYS_MS = [400, 1200];
const QUERY_ATTEMPT_TIMEOUT_MS = 10_000;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await withTimeout(fn(), QUERY_ATTEMPT_TIMEOUT_MS);
        } catch (err) {
            if (attempt >= QUERY_RETRY_DELAYS_MS.length || isDefinitiveQueryError(err)) throw err;
            await new Promise((resolve) => setTimeout(resolve, QUERY_RETRY_DELAYS_MS[attempt]));
        }
    }
}

async function smart<T>(contract: string, msg: Record<string, unknown>): Promise<T> {
    return withRetry(async () => {
        const client = await getCosmWasmClient();
        return client.queryContractSmart(contract, msg) as Promise<T>;
    });
}

// Local copies of the tiny CommitStatus helpers (the canonical exports
// live in contractQueries; importing them here would create a runtime
// cycle with the dispatch layer).
function isFully(status: CommitStatus | null | undefined): boolean {
    if (!status) return false;
    if (status === 'fully_committed') return true;
    return typeof status === 'object' && 'fully_committed' in status;
}

function progressOf(status: CommitStatus | null | undefined): { raised: string; target: string } | null {
    if (status && typeof status === 'object' && 'in_progress' in status) return status.in_progress;
    return null;
}

async function mapLimited<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
    const out: R[] = [];
    for (let i = 0; i < items.length; i += limit) {
        out.push(...await Promise.all(items.slice(i, i + limit).map(fn)));
    }
    return out;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

let factoryConfigCache: Promise<FactoryConfig | null> | null = null;

export function chainQueryFactoryConfig(): Promise<FactoryConfig | null> {
    if (!factoryConfigCache) {
        factoryConfigCache = smart<{ factory: FactoryConfig }>(factoryAddress, { factory: {} })
            .then((r) => r.factory)
            .catch(() => { factoryConfigCache = null; return null; });
    }
    return factoryConfigCache;
}

interface PoolListEntry {
    pool_id: number;
    pool_addr: string;
    pool_token_info: [TokenType, TokenType];
}

// Enumerate the registry via the factory's paginated `pools` query, with
// the indexer's /pools as fallback for factories deployed before the
// query existed.
//
// The last successful factory listing is kept so a transient RPC failure
// re-serves it instead of swapping the whole list for the indexer's view
// (which can be stale, empty, or a different deployment) — otherwise the
// visible set of pools flaps between two sources across refetches.
let lastFactoryPools: PoolListEntry[] | null = null;

export async function chainListPools(): Promise<PoolListEntry[]> {
    try {
        const all: PoolListEntry[] = [];
        let startAfter: number | null = null;
        for (let page = 0; page < 50; page++) {
            const res: { pools: PoolListEntry[] } = await smart(factoryAddress, {
                pools: { start_after: startAfter, limit: 100 },
            });
            all.push(...res.pools);
            if (res.pools.length < 100) break;
            startAfter = res.pools[res.pools.length - 1].pool_id;
        }
        lastFactoryPools = all;
        return all;
    } catch {
        if (lastFactoryPools) return lastFactoryPools;
        const indexed = await fetchIndexedPools();
        return (indexed ?? []).map((p) => ({
            pool_id: p.pool_id ?? 0,
            pool_addr: p.address,
            pool_token_info: [
                { bluechip: { denom: 'uosmo' } },
                // The indexer stores the creator token's TokenFactory denom
                // (column name `token_address` kept for schema stability).
                { creator_token: { denom: p.token_address ?? '' } },
            ] as [TokenType, TokenType],
        }));
    }
}

let indexedPoolsCache: Promise<Map<string, IndexedPool>> | null = null;

function indexedPoolMap(): Promise<Map<string, IndexedPool>> {
    if (!indexedPoolsCache) {
        indexedPoolsCache = fetchIndexedPools()
            .then((rows) => new Map((rows ?? []).map((r) => [r.address, r])))
            .catch(() => new Map());
    }
    return indexedPoolsCache;
}

// ---------------------------------------------------------------------------
// Pool reads
// ---------------------------------------------------------------------------

export function chainQueryPoolPair(poolAddress: string): Promise<PoolPairInfo> {
    return smart<PoolPairInfo>(poolAddress, { pair: {} });
}

export function chainQueryPoolInfo(poolAddress: string): Promise<PoolInfoResponse> {
    return smart<PoolInfoResponse>(poolAddress, { pool_info: {} });
}

export function chainQueryPoolAnalytics(poolAddress: string): Promise<PoolAnalyticsResponse> {
    return smart<PoolAnalyticsResponse>(poolAddress, { analytics: {} });
}

// The native Osmosis GAMM pool this contract seeded at threshold
// crossing. `pool_id` is null pre-threshold; `lp_share_denom` is the
// `gamm/pool/{id}` share denom once seeded. THE way to route users to
// the right Osmosis pool for add/remove liquidity and to resolve LP
// balances — third-party LP lives on the native pool, not the contract.
export interface NativePoolIdResponse {
    pool_id: number | null;
    lp_share_denom: string | null;
}

export function chainQueryNativePoolId(poolAddress: string): Promise<NativePoolIdResponse> {
    return smart<NativePoolIdResponse>(poolAddress, { native_pool_id: {} });
}

// A wallet's liquidity position in a pool's native GAMM pool: its
// gamm/pool/{id} share balance (a plain bank balance) plus the estimated
// underlying amounts at current reserves (reserve * shares / total).
export interface LpPosition {
    poolAddress: string;
    tokenSymbol: string;
    gammPoolId: number;
    shareDenom: string;
    shareBalance: string;    // raw share units (GAMM shares are 18-dec)
    totalShares: string;
    osmoAmount: string;      // micro-OSMO underlying (estimated)
    tokenAmount: string;     // micro creator-token underlying (estimated)
}

async function bankTotalSupply(denom: string): Promise<bigint> {
    const url = `${apiEndpoint}/cosmos/bank/v1beta1/supply/by_denom?denom=${encodeURIComponent(denom)}`;
    const res = await fetch(url);
    if (!res.ok) return 0n;
    const body = await res.json();
    return safeBigInt(body?.amount?.amount ?? '0');
}

// LP lives on the native Osmosis pool, so a wallet's positions are its
// gamm share balances for each graduated pool — real chain state, unlike
// the contract's legacy (always-empty) position registry.
export async function chainQueryLpPositions(
    walletAddress: string,
    pools: Array<{
        poolAddress: string; tokenSymbol: string; thresholdReached: boolean;
        reserve0: string; reserve1: string;
    }>,
): Promise<LpPosition[]> {
    const client = await getCosmWasmClient();
    const positions: LpPosition[] = [];
    for (const pool of pools) {
        if (!pool.thresholdReached) continue;   // no GAMM pool pre-threshold
        try {
            const np = await chainQueryNativePoolId(pool.poolAddress);
            if (!np.pool_id || !np.lp_share_denom) continue;
            const bal = await client.getBalance(walletAddress, np.lp_share_denom);
            const shares = safeBigInt(bal?.amount ?? '0');
            if (shares === 0n) continue;
            const total = await bankTotalSupply(np.lp_share_denom);
            positions.push({
                poolAddress: pool.poolAddress,
                tokenSymbol: pool.tokenSymbol,
                gammPoolId: np.pool_id,
                shareDenom: np.lp_share_denom,
                shareBalance: shares.toString(),
                totalShares: total.toString(),
                osmoAmount: total > 0n
                    ? ((safeBigInt(pool.reserve0) * shares) / total).toString()
                    : '0',
                tokenAmount: total > 0n
                    ? ((safeBigInt(pool.reserve1) * shares) / total).toString()
                    : '0',
            });
        } catch (err) {
            console.warn(`[chain] LP position lookup failed for ${pool.poolAddress}:`, err);
        }
    }
    return positions;
}

// Symbol derived from a TokenFactory denom: factory/{pool}/{subdenom}.
function symbolFromDenom(denom: string): string {
    const parts = denom.split('/');
    const sub = parts.length === 3 ? parts[2] : denom;
    // Subdenoms are conventionally `u<symbol>` (6-dec micro prefix); strip it.
    const bare = sub.startsWith('u') && sub.length > 1 ? sub.slice(1) : sub;
    return bare.toUpperCase();
}

// The creator token is a native TokenFactory denom now — there is no CW20
// `token_info` query. Derive the display info: symbol from the subdenom,
// total supply from the bank module over LCD (0 on failure).
export async function chainQueryTokenInfo(tokenDenom: string): Promise<CW20TokenInfo> {
    let total_supply = '0';
    try {
        const url = `${apiEndpoint}/cosmos/bank/v1beta1/supply/by_denom?denom=${encodeURIComponent(tokenDenom)}`;
        const res = await fetch(url);
        if (res.ok) {
            const body = await res.json();
            total_supply = body?.amount?.amount ?? '0';
        }
    } catch {
        // Leave supply at 0 — display info stays usable.
    }
    const symbol = symbolFromDenom(tokenDenom);
    return { name: symbol, symbol, decimals: 6, total_supply };
}

export function chainQueryCreatorEarnings(poolAddress: string): Promise<CreatorEarningsResponse> {
    return smart<CreatorEarningsResponse>(poolAddress, { creator_earnings: {} });
}

export function chainQueryDistributionState(poolAddress: string): Promise<DistributionStateResponse | null> {
    return smart<DistributionStateResponse | null>(poolAddress, { distribution_state: {} });
}

export async function chainQueryPoolIsPaused(poolAddress: string): Promise<boolean> {
    const res = await smart<{ paused: boolean }>(poolAddress, { is_paused: {} });
    return !!res.paused;
}

export function chainQueryFactoryNotifyStatus(poolAddress: string): Promise<FactoryNotifyStatusResponse> {
    return smart<FactoryNotifyStatusResponse>(poolAddress, { factory_notify_status: {} });
}

// The creator pool no longer tracks LP positions — liquidity lives in the
// native Osmosis GAMM pool, so there is no `positions` query. Always
// resolves to an empty set; the field/type are retained so callers keep
// compiling. LP data for a creator token lives on Osmosis directly.
export async function chainQueryPositions(_poolAddress: string): Promise<PositionsResponse> {
    return { positions: [] };
}

export async function chainQueryPoolCreator(poolAddress: string): Promise<string | null> {
    const res = await smart<{ fee_info: { creator_wallet_address: string } }>(poolAddress, { fee_info: {} });
    return res.fee_info?.creator_wallet_address ?? null;
}

// One wallet's commit record on one pool (`committing_info`), or null if
// it never committed there. The contract returns its `Committing` struct,
// which carries the wallet as `committer`; normalise it to the same
// CommitterInfo shape the ledger pages use.
export async function chainQueryCommittingInfo(
    poolAddress: string,
    wallet: string,
): Promise<CommitterInfo | null> {
    const rec = await smart<{
        committer: string;
        total_paid_native: string;
        total_paid_bluechip: string;
        last_committed: string;
        last_payment_native: string;
        last_payment_bluechip: string;
    } | null>(poolAddress, { committing_info: { wallet } });
    if (!rec) return null;
    return {
        wallet: rec.committer ?? wallet,
        total_paid_native: rec.total_paid_native,
        total_paid_bluechip: rec.total_paid_bluechip,
        last_committed: rec.last_committed,
        last_payment_native: rec.last_payment_native,
        last_payment_bluechip: rec.last_payment_bluechip,
    };
}

// Full committer ledger, paginated. Capped at 1,000 wallets so one pool
// can't make the UI walk an unbounded range.
export async function chainQueryPoolCommits(poolAddress: string): Promise<PoolCommitResponse> {
    const committers: CommitterInfo[] = [];
    let startAfter: string | null = null;
    for (let page = 0; page < 10; page++) {
        const res: PoolCommitResponse = await smart(poolAddress, {
            pool_commits: {
                pool_contract_address: poolAddress,
                min_payment_native: null,
                after_timestamp: null,
                start_after: startAfter,
                limit: 100,
            },
        });
        committers.push(...res.committers);
        if (res.committers.length < 100) break;
        startAfter = res.committers[res.committers.length - 1].wallet;
    }
    return { page_count: committers.length, committers };
}

// ---------------------------------------------------------------------------
// Composed reads
// ---------------------------------------------------------------------------

function creatorTokenOf(assetInfos: [TokenType, TokenType] | undefined): string | null {
    for (const a of assetInfos ?? []) {
        if ('creator_token' in a && a.creator_token) return a.creator_token.denom;
    }
    return null;
}

export async function chainFetchPoolSummary(poolAddress: string): Promise<PoolSummary | null> {
    try {
        return await chainLoadPoolSummary(poolAddress);
    } catch (err) {
        console.error(`[chain] failed to load pool ${poolAddress}:`, err);
        return null;
    }
}

/**
 * Like chainFetchPoolSummary, but throws instead of returning null, so a
 * caller can tell "no pool at this address" (isDefinitiveQueryError) from
 * "couldn't reach the network".
 */
export async function chainLoadPoolSummary(poolAddress: string): Promise<PoolSummary> {
    const [pair, info, analytics, factoryCfg, indexed] = await Promise.all([
        chainQueryPoolPair(poolAddress),
        chainQueryPoolInfo(poolAddress),
        chainQueryPoolAnalytics(poolAddress),
        chainQueryFactoryConfig(),
        indexedPoolMap(),
    ]);

    const creatorTokenAddress = creatorTokenOf(pair.asset_infos);
    const token = creatorTokenAddress
        ? await chainQueryTokenInfo(creatorTokenAddress).catch(() => null)
        : null;
    const commits = await chainQueryPoolCommits(poolAddress).catch(() => null);

    const thresholdReached = isFully(analytics.threshold_status);
    const progress = progressOf(analytics.threshold_status);
    // All micro-OSMO: the in-progress target is the pool's own
    // threshold; a crossed pool falls back to the factory's current
    // threshold, then to the gross committed total.
    const target = progress?.target
        ?? factoryCfg?.commit_threshold_limit_native
        ?? analytics.total_usd_raised;
    const idx = indexed.get(poolAddress);

    return {
        poolAddress,
        creatorTokenAddress,
        tokenName: token?.name ?? 'Creator Token',
        tokenSymbol: token?.symbol ?? 'TOKEN',
        tokenDecimals: token?.decimals ?? 6,
        totalSupply: token?.total_supply ?? '0',
        reserve0: info.pool_state.reserve0,
        reserve1: info.pool_state.reserve1,
        totalLiquidity: info.pool_state.total_liquidity,
        totalFeesCollected0: info.fee_state.total_fees_collected_0,
        totalFeesCollected1: info.fee_state.total_fees_collected_1,
        totalPositions: info.total_positions,
        thresholdReached,
        raised: progress?.raised ?? target,
        target,
        totalCommitters: commits?.committers.length ?? 0,
        blockTimeLast: info.pool_state.block_time_last,
        createdAtBlock: idx?.created_height ?? 0,
        thresholdCrossedAt: idx?.threshold_crossed_at ?? null,
        totalSwapCount: analytics.analytics.total_swap_count,
        totalCommitCount: analytics.analytics.total_commit_count,
        totalVolume0: analytics.analytics.total_volume_0,
        totalVolume1: analytics.analytics.total_volume_1,
        totalLpDepositCount: analytics.analytics.total_lp_deposit_count,
        totalLpWithdrawalCount: analytics.analytics.total_lp_withdrawal_count,
        lastTradeBlock: analytics.analytics.last_trade_block,
        lastTradeTimestamp: analytics.analytics.last_trade_timestamp,
        currentPrice0to1: analytics.current_price_0_to_1,
        currentPrice1to0: analytics.current_price_1_to_0,
        feeReserve0: analytics.fee_reserve_0,
        feeReserve1: analytics.fee_reserve_1,
        totalNativeRaised: analytics.total_usd_raised,
        totalBluechipRaised: analytics.total_bluechip_raised,
    };
}

// Creator-pool summaries for the whole registry. Every registered pool is
// a commit (creator) pool now — standard pools were removed.
export async function chainFetchAllPoolSummaries(): Promise<PoolSummary[]> {
    const entries = await chainListPools();
    const summaries = await mapLimited(entries, 4, (e) => chainFetchPoolSummary(e.pool_addr));
    return summaries.filter((s): s is PoolSummary => s !== null);
}

export async function chainFindPoolsByCreator(pools: PoolSummary[], walletAddress: string): Promise<PoolSummary[]> {
    const flags = await mapLimited(pools, 6, async (p) => {
        const creator = await chainQueryPoolCreator(p.poolAddress).catch(() => null);
        return creator === walletAddress;
    });
    return pools.filter((_, i) => flags[i]);
}

export async function chainQueryWalletHoldings(walletAddress: string, pools: PoolSummary[]): Promise<WalletHolding[]> {
    const client = await getCosmWasmClient();
    const balances = await mapLimited(pools, 6, async (pool) => {
        // pool.creatorTokenAddress carries the creator token's TokenFactory
        // denom now — a holder's balance is a plain bank query.
        if (!pool.creatorTokenAddress || !pool.thresholdReached) return null;
        try {
            const coin = await client.getBalance(walletAddress, pool.creatorTokenAddress);
            if (safeBigInt(coin.amount) === 0n) return null;
            return {
                tokenAddress: pool.creatorTokenAddress,
                tokenSymbol: pool.tokenSymbol,
                tokenName: pool.tokenName,
                tokenDecimals: pool.tokenDecimals,
                balance: coin.amount,
                poolAddress: pool.poolAddress,
            };
        } catch {
            return null;
        }
    });
    return balances.filter((b): b is WalletHolding => b !== null);
}

// The creator token is a native TokenFactory denom, so holders come from
// the bank module's `denom_owners` endpoint over LCD (returns address +
// balance in one page). Walk up to 300 holders; counts saturate beyond.
export async function chainQueryHolderDistribution(tokenDenom: string): Promise<HolderDistribution | null> {
    try {
        const holders: TokenHolderEntry[] = [];
        let nextKey: string | null = null;
        for (let page = 0; page < 10; page++) {
            let url = `${apiEndpoint}/cosmos/bank/v1beta1/denom_owners/${encodeURIComponent(tokenDenom)}?pagination.limit=30`;
            if (nextKey) url += `&pagination.key=${encodeURIComponent(nextKey)}`;
            const res = await fetch(url);
            if (!res.ok) break;
            const body = await res.json();
            const owners: Array<{ address: string; balance: { amount: string } }> = body?.denom_owners ?? [];
            for (const o of owners) {
                if (safeBigInt(o.balance?.amount) > 0n) {
                    holders.push({ address: o.address, balance: o.balance.amount });
                }
            }
            nextKey = body?.pagination?.next_key ?? null;
            if (!nextKey || owners.length < 30) break;
        }

        const WHALE = 60_000_000_000n;   // 60,000 tokens (6 decimals)
        const SMALL = 100_000_000n;      // 100 tokens
        holders.sort((a, b) => (safeBigInt(b.balance) > safeBigInt(a.balance) ? 1 : -1));
        return {
            totalHolders: holders.length,
            whales: holders.filter((h) => safeBigInt(h.balance) >= WHALE).length,
            mid: holders.filter((h) => {
                const v = safeBigInt(h.balance);
                return v >= SMALL && v < WHALE;
            }).length,
            small: holders.filter((h) => safeBigInt(h.balance) < SMALL).length,
            topHolders: holders.slice(0, 5),
        };
    } catch (err) {
        console.error(`[chain] holder distribution failed for ${tokenDenom}:`, err);
        return null;
    }
}

export async function chainQueryThresholdAnalytics(
    poolAddress: string,
    committers: CommitterInfo[],
): Promise<ThresholdAnalytics | null> {
    const idx = (await indexedPoolMap()).get(poolAddress);

    const totalNative = committers.reduce<bigint>((s, c) => s + safeBigInt(c.total_paid_native), 0n);
    const avgNative = committers.length > 0 ? totalNative / BigInt(committers.length) : 0n;

    const crossedAt = idx?.threshold_crossed_at ?? null;
    const createdAt = idx?.created_at ?? null;

    return {
        thresholdCrossedAt: crossedAt,
        poolCreatedAt: createdAt,
        daysToThreshold: crossedAt !== null && createdAt !== null
            ? Math.max(0, Math.round((crossedAt - createdAt) / 86_400))
            : null,
        totalCommittersAtThreshold: committers.length,
        avgCommitValueNative: avgNative.toString(),
        totalRaisedNative: totalNative.toString(),
        walletBreakdown: {
            whaleCommitters: committers.filter((c) => safeBigInt(c.total_paid_native) >= WHALE_COMMIT_NATIVE).length,
            midCommitters: committers.filter((c) => {
                const v = safeBigInt(c.total_paid_native);
                return v >= MID_COMMIT_NATIVE && v < WHALE_COMMIT_NATIVE;
            }).length,
            smallCommitters: committers.filter((c) => safeBigInt(c.total_paid_native) < MID_COMMIT_NATIVE).length,
        },
    };
}

// ---------------------------------------------------------------------------
// Factory timelock observability (`pending_changes {}`)
// ---------------------------------------------------------------------------

// Mirrors factory `PendingChangesResponse`: every in-flight 48h-timelocked
// change in one read. The nested bodies mirror the factory's PendingConfig /
// PendingRouter / PoolUpgrade / PendingPoolConfig records; only the fields
// the explorer surfaces are typed, the rest is passed through.
export interface PendingChangesResponse {
    config: { new_config: FactoryConfig; effective_after: string } | null;
    router: { router: string; effective_after: string } | null;
    pool_upgrade: {
        new_code_id: number;
        pools_to_upgrade: number[];
        upgraded_count: number;
        effective_after: string;
        [key: string]: unknown;
    } | null;
    // (pool_id, pending) pairs; capped at 100 entries per read.
    pool_configs: Array<[number, { pool_id: number; effective_after: string; update: Record<string, unknown> }]>;
}

export function chainQueryPendingChanges(): Promise<PendingChangesResponse> {
    return smart<PendingChangesResponse>(factoryAddress, { pending_changes: {} });
}

// ---------------------------------------------------------------------------
// Router (multi-hop swaps)
// ---------------------------------------------------------------------------

export interface SwapOperationWire {
    pool_addr: string;
    offer_asset_info: TokenType;
    ask_asset_info: TokenType;
}

export interface SimulateMultiHopResponse {
    final_amount: string;
    // Output of every hop in order; the last entry equals final_amount.
    intermediate_amounts: string[];
    price_impact: string;   // Decimal string
}

export interface RouterConfig {
    factory_addr: string;
    bluechip_denom: string;
    admin: string;
}

export function chainQueryRouterConfig(routerAddr: string): Promise<RouterConfig> {
    return smart<RouterConfig>(routerAddr, { config: {} });
}

export function chainSimulateMultiHop(
    routerAddr: string,
    operations: SwapOperationWire[],
    offerAmount: string,
): Promise<SimulateMultiHopResponse> {
    return smart<SimulateMultiHopResponse>(routerAddr, {
        simulate_multi_hop: { operations, offer_amount: offerAmount },
    });
}
