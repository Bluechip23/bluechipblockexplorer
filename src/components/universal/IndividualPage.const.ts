import { CHAIN_CONFIG, NATIVE_DENOM, NETWORK } from '../../defi/types';

// Osmosis RPC/LCD endpoints. Defaults follow the selected network
// (REACT_APP_NETWORK, testnet unless set to 'mainnet'); each value can be
// overridden individually for private nodes or load-balanced endpoints.
export const rpcEndpoint = process.env.REACT_APP_RPC_ENDPOINT || CHAIN_CONFIG.rpc;
export const apiEndpoint = process.env.REACT_APP_API_ENDPOINT || CHAIN_CONFIG.rest;
export const denom = NATIVE_DENOM;

// Deployed contract addresses (bluechip-osmosis-contract).
// Mainnet: the LIVE osmosis-1 deployment (factory code 1904, creator-pool
// code 1906, router code 1903 — instantiated via deploy_osmosis.sh; the
// addresses come from its osmosis_mainnet.state).
// Testnet: the osmo_testnet_v2 deployment on osmo-test-5.
const MAINNET_FACTORY = 'osmo13e4026ryv93zasye5p2sp3rrmtq2n89vz5dq7mdyy28z3ushquqsyqg3y4';
const MAINNET_ROUTER = 'osmo1dj65w2zj2y5pam55zmdr6tteusecdkfvmg6krg947eq4n64k9dgsl5528h';
const TESTNET_FACTORY = 'osmo1p93hcfzjnjfv0vtfxmunpqc25tq3p2vzh76hq3wxfz2zyayw4hzq4ac3vt';
const TESTNET_ROUTER = 'osmo1wwx4sw56hc7srmcv2cu2un58kg2k34t9zlmrqj2244glj26fsj6q2z8jy2';

export const factoryAddress =
    process.env.REACT_APP_FACTORY_ADDRESS || (NETWORK === 'testnet' ? TESTNET_FACTORY : MAINNET_FACTORY);
export const routerAddress =
    process.env.REACT_APP_ROUTER_ADDRESS || (NETWORK === 'testnet' ? TESTNET_ROUTER : MAINNET_ROUTER);

// Base URL of the creator-profiles service (names + link pages). Empty
// string disables profile features gracefully (pages fall back to
// pool-address-only lookups).
export const profilesApiUrl = process.env.REACT_APP_PROFILES_URL || 'http://localhost:4317';
