# BlueChip Creator Explorer

Frontend for the BlueChip creator-pool contracts on **Osmosis**: discover
creator pools, commit (subscribe) to creators, trade creator tokens, provide
liquidity, track your portfolio — and publish a creator link-in-bio page with
subscription-gated links.

The app talks directly to the deployed CosmWasm contracts
([bluechip-osmosis-contract](https://github.com/Bluechip23/bluechip-osmosis-contract));
nothing here depends on a bespoke chain anymore.

## Apps in this repository

- **`/` (root)** — the explorer frontend (Create React App). `npm install && npm start`.
- **`server/`** — the creator-profiles service backing the link-in-bio pages:
  creator names, links, OSMO-priced subscription tiers and the
  subscribers-only link gate (verified server-side against the pool's
  on-chain commit ledger), and the
  subscriber feed (`/feed`: the newest links from every creator a wallet is
  committed to, in one place). See [`server/README.md`](server/README.md).
- **`indexer/`** — the event indexer that powers time-series features:
  price/volume history, buy-sell pressure, the trade feed, per-transaction
  commit history, and creator income statements. The frontend works without
  it (those panels explain how to enable it); see
  [`indexer/README.md`](indexer/README.md). Parses the Osmosis-native
  contracts' events (commit phases including the threshold-crossing split,
  async swap fills, creator claims, factory pool creation); point it at any
  Osmosis RPC and the factory address.
- **`widget/`** — the embeddable subscribe (commit) button + subscription
  gate for creator websites. A single self-contained `<script>` tag; the
  only thing a creator edits is their pool address. See
  [`widget/README.md`](widget/README.md).

## Running the explorer (connecting it to the chain)

Nothing needs configuring for the live network — the osmosis-1 contract
addresses and public endpoints are built in:

```bash
npm install
npm start          # development server on http://localhost:3000
```

```bash
CI=false npx react-app-rewired build   # production bundle in build/
```

On start the app probes the configured RPC; if it is unreachable it serves
built-in demo data and says so in the console (`REACT_APP_USE_MOCK_DATA=false`
forces the chain). To point at your own node or a different deployment, set
any of the variables below in a `.env.local` file (create it next to
`package.json`; every variable is optional):

| Variable | Default | Purpose |
| --- | --- | --- |
| `REACT_APP_NETWORK` | `mainnet` | `mainnet` (osmosis-1, the live deployment) or `testnet` (osmo-test-5, for dry-runs) |
| `REACT_APP_RPC_ENDPOINT` | network default (`https://rpc.osmosis.zone`) | Osmosis RPC endpoint |
| `REACT_APP_API_ENDPOINT` | network default (`https://lcd.osmosis.zone`) | Osmosis LCD (REST) endpoint |
| `REACT_APP_FACTORY_ADDRESS` | live deployment (per network) | BlueChip factory contract |
| `REACT_APP_ROUTER_ADDRESS` | live deployment (per network) | Multi-hop swap router contract |
| `REACT_APP_PROFILES_URL` | `http://localhost:4317` | Creator-profiles service (link-in-bio features; optional) |
| `REACT_APP_INDEXER_URL` | `http://localhost:4316` | Event indexer (price/volume history; optional) |
| `REACT_APP_USE_MOCK_DATA` | unset | `true` forces demo data; `false` forces chain |

The live osmosis-1 contracts baked into the defaults
(`src/components/universal/IndividualPage.const.ts`):

- factory `osmo13e4026ryv93zasye5p2sp3rrmtq2n89vz5dq7mdyy28z3ushquqsyqg3y4`
- router  `osmo1dj65w2zj2y5pam55zmdr6tteusecdkfvmg6krg947eq4n64k9dgsl5528h`

The GitHub Pages workflow reads every `REACT_APP_*` value above from the
repository's Actions **variables**, so the published site is configured
there rather than in code. Values end up in the public bundle: use public
or domain-restricted RPC endpoints, never a secret provider key.

## Deployment

The site deploys to GitHub Pages on push to `main`. The indexer and the
profiles service run elsewhere; [`deploy/`](deploy/) has a Docker Compose
setup (both services + Caddy for HTTPS), the environment template, the
approval-day steps for switching from testnet to mainnet, and notes on
choosing an RPC endpoint.
