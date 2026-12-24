import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Grid,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Typography,
} from '@mui/material';
import LocalLibraryIcon from '@mui/icons-material/LocalLibrary';
import IntegrationInstructionsIcon from '@mui/icons-material/IntegrationInstructions';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PageShell from '../components/universal/PageShell';
import SectionCard from '../components/universal/DocSectionCard';

// Plain-language explainer of the BlueChip creator-pool contract: how to use
// it, and why it matters to creators and subscribers. Numbers quoted here are
// the factory defaults (1% protocol + 5% creator commit fee, 1.2M token mint
// at threshold, 0.3% Osmosis swap fee); governance can retune them for newly
// created pools, and the live values show on each pool's page.

interface TocSub {
    title: string;
    id: string;
}

interface TocEntry {
    num: string;
    title: string;
    id: string;
    subs?: TocSub[];
}

const tocItems: TocEntry[] = [
    {
        num: '1',
        title: 'Benefits to the Creator',
        id: 'creator-benefits',
        subs: [
            { title: 'A decentralized subscription', id: 'creator-decentralized' },
            { title: 'You own the subscription', id: 'creator-ownership' },
            { title: 'One subscription, every platform', id: 'creator-multi-platform' },
            { title: 'Your own token', id: 'creator-token' },
            { title: 'Sponsors and partnerships', id: 'creator-sponsors' },
            { title: 'Creator networks', id: 'creator-networks' },
            { title: 'Crossing the threshold & your token allocation', id: 'creator-threshold' },
        ],
    },
    {
        num: '2',
        title: 'Benefits to the Subscriber',
        id: 'subscriber-benefits',
        subs: [
            { title: 'A decentralized subscription', id: 'subscriber-decentralized' },
            { title: 'Subscribe once, unlock everywhere', id: 'subscriber-everywhere' },
            { title: 'Invest while you subscribe', id: 'subscriber-invest' },
            { title: 'Transparent and verifiable', id: 'subscriber-transparent' },
        ],
    },
    {
        num: '3',
        title: 'Create a Pool',
        id: 'create-pool',
    },
    {
        num: '4',
        title: 'Utilizing the Subscription Button',
        id: 'subscription-button',
    },
    {
        num: '5',
        title: 'Interact with Pools and Tokens',
        id: 'pools-and-tokens',
        subs: [
            { title: 'Make a commit (subscribe)', id: 'make-commit' },
            { title: 'Standard trades — and when they open', id: 'standard-trade' },
            { title: 'Fees at a glance', id: 'fees' },
            { title: 'Deposit liquidity', id: 'deposit-liquidity' },
            { title: 'Remove liquidity', id: 'remove-liquidity' },
            { title: 'Collect fees', id: 'collect-fees' },
        ],
    },
];

const KEPLR_URL = 'https://www.keplr.app/get';

const tocLinkSx = {
    color: 'primary.main',
    textDecoration: 'none',
    '&:hover': { textDecoration: 'underline' },
};

const SubHeading: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
    <Typography id={id} variant="h6" gutterBottom sx={{ mt: 3, fontWeight: 'bold', scrollMarginTop: 80 }}>
        {children}
    </Typography>
);

const Bullets: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
    <Box component="ul" sx={{ mt: 0, mb: 2, pl: 3 }}>
        {items.map((item, i) => (
            <li key={i}>
                <Typography sx={{ mb: 0.5 }}>{item}</Typography>
            </li>
        ))}
    </Box>
);

const feeRows: { action: string; fee: string; goesTo: string }[] = [
    { action: 'Create a pool', fee: 'Flat OSMO creation fee (factory config)', goesTo: 'BlueChip protocol' },
    { action: 'Commit before the threshold', fee: '6% of the commit (1% + 5%)', goesTo: '5% to the creator, 1% to BlueChip' },
    { action: 'Commit that crosses the threshold', fee: '6% on the portion that fills the gap only', goesTo: 'Overshoot is refunded in the same transaction with no commit fee' },
    { action: 'Commit after the threshold', fee: '6% before the swap, then the pool swap fee', goesTo: '5% creator, 1% BlueChip, swap fee to liquidity providers' },
    { action: 'Standard buy / sell', fee: 'Pool swap fee (0.3% default) plus the Osmosis network taker fee — no commit fee', goesTo: 'Liquidity providers (swap fee), Osmosis (taker fee)' },
    { action: 'Add / remove liquidity', fee: 'No BlueChip fee', goesTo: '—' },
    { action: 'Every transaction', fee: 'Osmosis network gas (a fraction of an OSMO)', goesTo: 'Osmosis validators' },
];

const allocationRows: { who: string; amount: string; share: string; why: string }[] = [
    { who: 'Subscribers (committers)', amount: '500,000', share: '41.7%', why: 'Split pro rata by how much OSMO each wallet committed before the threshold' },
    { who: 'Creator', amount: '325,000', share: '27.1%', why: 'Minted to the creator wallet when the distribution finishes and trading opens' },
    { who: 'Trading pool seed', amount: '350,000', share: '29.2%', why: 'Paired with the raised OSMO to open the Osmosis pool; held by the pool contract, not by any person' },
    { who: 'BlueChip protocol', amount: '25,000', share: '2.1%', why: 'Protocol share that funds ongoing development' },
];

const LearnPage: React.FC = () => (
    <PageShell>
        <Grid item xs={12} md={10} lg={8}>
            <Stack spacing={2}>
                {/* Header */}
                <Card>
                    <CardContent>
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                            <LocalLibraryIcon color="primary" fontSize="large" />
                            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
                                Learn BlueChip
                            </Typography>
                        </Stack>
                        <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                            BlueChip turns a creator subscription into an on-chain contract. A creator opens a
                            pool, fans subscribe by committing OSMO to it, and once enough support comes in the
                            pool launches the creator&apos;s own token with a live trading market. This page
                            explains how the contract works and what it does for creators and their
                            subscribers.
                        </Typography>
                        <Alert severity="info">
                            BlueChip runs on <strong>Osmosis</strong>. Payments are made in <strong>OSMO</strong>,
                            wallets connect through <strong>Keplr</strong>, and creator tokens are ordinary
                            Osmosis coins you can hold, send, or trade anywhere on Osmosis. Figures below are the
                            current factory defaults; each pool&apos;s page shows its live values.
                        </Alert>

                        {/* Wallet setup: most newcomers won't have Keplr yet. */}
                        <Box
                            id="get-keplr"
                            sx={{ mt: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 1, scrollMarginTop: 80 }}
                        >
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                                <AccountBalanceWalletIcon color="primary" />
                                <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                                    Before you start: get a Keplr wallet
                                </Typography>
                            </Stack>
                            <Typography variant="body2" sx={{ mb: 1 }}>
                                You need a free <strong>Keplr</strong> wallet to subscribe, trade, or create a pool.
                                It takes about two minutes:
                            </Typography>
                            <Box component="ol" sx={{ pl: 3, mt: 0, mb: 1.5 }}>
                                <li><Typography variant="body2">Install the Keplr browser extension (Chrome, Brave, Edge, or Firefox) or the Keplr mobile app.</Typography></li>
                                <li><Typography variant="body2">Open Keplr and choose <strong>Create a new wallet</strong>.</Typography></li>
                                <li><Typography variant="body2">Write down your recovery phrase and keep it somewhere safe and offline. Anyone who has it controls your wallet, and nobody can recover it for you if it is lost.</Typography></li>
                                <li><Typography variant="body2">Add some OSMO, for example by buying it on an exchange and sending it to your Keplr Osmosis address (it starts with <code>osmo1</code>).</Typography></li>
                                <li><Typography variant="body2">Come back here and click <strong>Connect Wallet</strong> in the top right.</Typography></li>
                            </Box>
                            <Button
                                href={KEPLR_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="outlined"
                                size="small"
                                endIcon={<OpenInNewIcon fontSize="small" />}
                                sx={{ textTransform: 'none' }}
                            >
                                Get Keplr
                            </Button>
                        </Box>
                    </CardContent>
                </Card>

                {/* Table of Contents */}
                <Card>
                    <CardContent>
                        <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                            Table of Contents
                        </Typography>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                            New here?{' '}
                            <Typography component="a" href="#get-keplr" variant="body2" sx={tocLinkSx}>
                                Start by getting a Keplr wallet
                            </Typography>
                            .
                        </Typography>
                        <Box component="ol" sx={{ pl: 3, my: 0 }}>
                            {tocItems.map((item) => (
                                <li key={item.id}>
                                    <Typography component="a" href={`#${item.id}`} sx={{ ...tocLinkSx, fontWeight: 'bold' }}>
                                        {item.title}
                                    </Typography>
                                    {item.subs && (
                                        <Box component="ul" sx={{ pl: 3, mt: 0.5, mb: 1 }}>
                                            {item.subs.map((sub) => (
                                                <li key={sub.id}>
                                                    <Typography component="a" href={`#${sub.id}`} variant="body2" sx={tocLinkSx}>
                                                        {sub.title}
                                                    </Typography>
                                                </li>
                                            ))}
                                        </Box>
                                    )}
                                </li>
                            ))}
                        </Box>
                    </CardContent>
                </Card>

                {/* Section 1 */}
                <SectionCard id="creator-benefits" number="1" title="Benefits to the Creator">
                    <Typography paragraph>
                        Traditional subscriptions rent you an audience that belongs to a platform. BlueChip flips
                        that around: the subscription is a contract you control, the relationship with your
                        supporters is portable, and your community grows into an economy with your token at its
                        center.
                    </Typography>

                    <SubHeading id="creator-decentralized">A decentralized subscription</SubHeading>
                    <Bullets
                        items={[
                            <><strong>Any number of websites can connect to your single subscription.</strong> Instead
                                of a subscription that belongs to one website, yours lives on-chain, so your own sites,
                                sponsors, and partners can all plug into the same one.</>,
                            'No platform sits between you and your supporters — commits go straight to your pool contract, and your 5% creator fee lands in your wallet in the same transaction.',
                            'No payment processor can freeze your income, change your payout schedule, or de-platform your subscription.',
                            'The rules are on-chain and public: fees, thresholds, and allocations are the same for every creator and cannot be quietly changed on you. Factory changes go through a public 48-hour timelock.',
                            'Supporters anywhere in the world can subscribe with nothing more than a Keplr wallet.',
                        ]}
                    />

                    <SubHeading id="creator-ownership">You own the subscription</SubHeading>
                    <Typography paragraph>
                        Your subscriber list is your pool&apos;s on-chain commit ledger — not a database row on
                        someone else&apos;s server. If you change platforms, change websites, or a platform shuts
                        down, your subscribers and their subscription records come with you. You decide what a
                        subscription unlocks, how it is priced (with up to five named tiers on your link page), and
                        where it is honored.
                    </Typography>

                    <SubHeading id="creator-multi-platform">One subscription, every platform</SubHeading>
                    <Typography paragraph>
                        Because the subscription lives on-chain, any site can verify it. Put the BlueChip subscribe
                        button and subscription gate on your website, your blog, your shop, and your community
                        hub; link subscriber-only content from your BlueChip link page; and every one of them reads
                        the same record. A fan who subscribes in one place is a subscriber everywhere you publish —
                        no more asking people to pay separately on each platform.
                    </Typography>

                    <SubHeading id="creator-token">Your own token</SubHeading>
                    <Bullets
                        items={[
                            'Your pool mints a token in your name and with your ticker — a real Osmosis coin, tradeable on every Osmosis app.',
                            'Your supporters become stakeholders: as your work grows in demand, so does demand for your token, which aligns your community with your success.',
                            'The token is a programmable membership key. You or your partners can grant perks, early access, or tiers to anyone who holds it or has committed a given amount.',
                            'You hold a meaningful allocation (see below), giving you an asset that grows with the community you build.',
                        ]}
                    />

                    <SubHeading id="creator-sponsors">Sponsors and partnerships</SubHeading>
                    <Typography paragraph>
                        Your subscribe button is a single line of HTML, so it can be embedded on a sponsor&apos;s
                        site just as easily as on yours. That opens up partnerships that a platform-locked
                        subscription can&apos;t offer:
                    </Typography>
                    <Bullets
                        items={[
                            <><strong>Embed on sponsor sites:</strong> a sponsor can host your subscribe button,
                                sending their audience straight into your subscription — every conversion is visible
                                on-chain, so the value of the partnership is measurable, not estimated.</>,
                            <><strong>Connect sponsor sites to your subscription:</strong> sponsors can use the
                                subscription gate to give your subscribers perks on their own site — discounts,
                                exclusive products, or members-only content — making your subscription worth more
                                without you building anything.</>,
                            <><strong>Heightened bargaining power:</strong> a public, verifiable subscriber count
                                and committed-OSMO total is hard data you can bring to every sponsorship
                                conversation.</>,
                        ]}
                    />

                    <SubHeading id="creator-networks">Creator networks</SubHeading>
                    <Typography paragraph>
                        Nothing limits a subscribe button to one channel or one creator. You can connect other
                        channels you run — and other creators you collaborate with — to your subscription button
                        to build a <strong>network</strong>:
                    </Typography>
                    <Bullets
                        items={[
                            'Run several channels or shows under one pool so a single subscription covers all of them.',
                            'Partner creators can embed your button, or gate content on your subscription, to cross-promote and share audiences.',
                            'Collectives can agree to honor each other\u2019s subscriptions, so a fan of one creator discovers the whole network.',
                            'Fans can move between creators\u2019 tokens in one step through the router, which keeps value flowing inside the network.',
                        ]}
                    />

                    <SubHeading id="creator-threshold">Crossing the threshold &amp; your token allocation</SubHeading>
                    <Typography paragraph>
                        The threshold is your pool&apos;s launch moment. While it is being filled, you already earn
                        the 5% creator fee on every commit. When cumulative commits reach the pool&apos;s OSMO
                        threshold (fixed for each pool when it is created), the pool launches. A total of{' '}
                        <strong>1,200,000 tokens</strong> are minted, always split the same way. Committers are paid
                        first, in batches; once they all have their tokens, the creator, protocol, and seed portions
                        are minted and the trading pool opens:
                    </Typography>
                    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Recipient</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }} align="right">Tokens</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }} align="right">Share</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Purpose</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {allocationRows.map((row) => (
                                    <TableRow key={row.who}>
                                        <TableCell>{row.who}</TableCell>
                                        <TableCell align="right">{row.amount}</TableCell>
                                        <TableCell align="right">{row.share}</TableCell>
                                        <TableCell>{row.why}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                    <Typography paragraph>Why that allocation works in your favor:</Typography>
                    <Bullets
                        items={[
                            <><strong>A large stake from day one.</strong> 325,000 tokens — over a quarter of
                                the supply — go to you the instant the market opens, without you buying any of
                                them.</>,
                            <><strong>Value backed by a real market.</strong> The OSMO your community raised (net
                                of the 6% fees) is paired with 350,000 tokens to seed the trading pool, so your
                                allocation has a real, liquid price from the very first trade. For example, with the
                                current 500,000 OSMO threshold, about 470,000 OSMO seeds the pool, an opening price of
                                roughly 1.34 OSMO per token. At that price your 325,000 tokens are worth about
                                436,000 OSMO (a paper value: selling a large amount moves the price).</>,
                            <><strong>Lasting liquidity.</strong> The seed is held by the pool contract, not by any
                                person, so your token always has a market to buy and sell into, which protects your
                                holders and the value of your own stake.</>,
                            <><strong>Aligned supporters.</strong> The largest single slice goes to the people who
                                believed in you early, giving them a reason to keep promoting you.</>,
                            <><strong>Ongoing income.</strong> After the threshold, every commit still pays you 5%
                                before it is swapped into your token, so your income keeps growing with your
                                subscriber base. Track it under <strong>Creator Portfolio</strong>.</>,
                        ]}
                    />
                </SectionCard>

                {/* Section 2 */}
                <SectionCard id="subscriber-benefits" number="2" title="Benefits to the Subscriber">
                    <Typography paragraph>
                        Subscribing through BlueChip gives you everything a normal subscription does — access to
                        the creator&apos;s exclusive work — plus ownership, portability, and upside that ordinary
                        subscriptions never offer.
                    </Typography>

                    <SubHeading id="subscriber-decentralized">A decentralized subscription</SubHeading>
                    <Bullets
                        items={[
                            <><strong>One subscription works on any number of websites.</strong> It doesn&apos;t belong
                                to a single site: every website that connects to the creator&apos;s subscription
                                recognizes you.</>,
                            'Your subscription is recorded on-chain under your wallet. No platform account, password, or saved credit card is required, and nobody can revoke a subscription you paid for.',
                            'Most of what you pay goes to the creator\u2019s community and market, not a middleman: 5% goes straight to the creator, only 1% to the protocol.',
                            'You pay with OSMO from anywhere in the world — no card networks or regional restrictions.',
                        ]}
                    />

                    <SubHeading id="subscriber-everywhere">Subscribe once, unlock everywhere</SubHeading>
                    <Typography paragraph>
                        Commit once and every site that honors the creator&apos;s subscription recognizes you — their
                        website, their BlueChip link page, sponsor perks, and partner creators in their network.
                        Connect your wallet and the content unlocks; there is nothing else to sign up for. Your{' '}
                        <strong>Feed</strong> gathers the newest links from every creator you subscribe to in one
                        place, and one signature unlocks all of their subscriber-only content at once.
                    </Typography>

                    <SubHeading id="subscriber-invest">Invest while you subscribe</SubHeading>
                    <Bullets
                        items={[
                            <><strong>Early supporters are rewarded.</strong> Only commits made before the threshold
                                share the 500,000 tokens reserved for subscribers, split by how much each wallet
                                committed. With the current 500,000 OSMO threshold that works out to 1 token for every
                                OSMO committed, while the pool opens at roughly 1.34 OSMO per token.</>,
                            <><strong>Every post-threshold commit buys tokens.</strong> Your subscription payment
                                is swapped into the creator&apos;s token, so you keep something of value instead of
                                paying for access and walking away with nothing.</>,
                            <><strong>Your tokens are yours.</strong> Hold them, send them, sell them on any
                                Osmosis app, swap them into another creator&apos;s token, or put them to work as
                                liquidity to earn swap fees.</>,
                            <><strong>Shared upside.</strong> As the creator&apos;s audience and demand grow, the
                                token you hold can grow with them.</>,
                        ]}
                    />
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        Creator tokens trade on an open market and their price can go down as well as up. Only
                        commit what you are comfortable spending on a subscription.
                    </Alert>

                    <SubHeading id="subscriber-transparent">Transparent and verifiable</SubHeading>
                    <Typography paragraph>
                        Every commit, fee, allocation, and trade is public on Osmosis. You can see exactly how much
                        a pool has raised, how close it is to its threshold, how tokens were distributed, and how
                        the market is trading — right here on the explorer — before you commit a single OSMO.
                    </Typography>
                </SectionCard>

                {/* Section 3 */}
                <SectionCard id="create-pool" number="3" title="Create a Pool">
                    <Typography paragraph>
                        Every creator has a <strong>pool</strong>: a smart contract that keeps the subscription
                        ledger, collects commit fees, and — once its funding goal is met — mints the creator&apos;s
                        token and opens a trading market for it. A pool lives in one of two phases:
                    </Typography>
                    <Bullets
                        items={[
                            <><strong>Funding phase (pre-threshold):</strong> subscribers commit OSMO toward the
                                pool&apos;s threshold. Every commit is recorded on-chain. No token is trading yet.</>,
                            <><strong>Active phase (post-threshold):</strong> the token has been minted and
                                distributed, and an Osmosis trading pool is open. Commits now buy the creator&apos;s
                                token at the market price, and anyone can trade it.</>,
                        ]}
                    />

                    <SubHeading id="create-pool-how">How to create one</SubHeading>
                    <Typography paragraph>
                        Anyone can create a pool from <strong>Creator Portfolio</strong> in the sidebar with a
                        connected Keplr wallet. You choose a token name (3–50 characters) and a ticker symbol (3–12 letters or
                        digits); everything else — the OSMO threshold, fee split, and token allocation — comes
                        from the factory&apos;s published configuration, so every creator plays by the same rules.
                    </Typography>
                    <Bullets
                        items={[
                            'A small flat OSMO creation fee is quoted live and attached automatically; any surplus is refunded on-chain.',
                            'The wallet that creates the pool becomes the creator wallet. It receives the creator fee on every commit and the creator token allocation — keep its seed phrase safe, because nobody can recover it for you.',
                            'Your token is a native Osmosis coin created by your pool, so it is real from day one and needs no separate token contract.',
                        ]}
                    />
                </SectionCard>

                {/* Section 4 */}
                <SectionCard id="subscription-button" number="4" title="Utilizing the Subscription Button">
                    <Typography paragraph>
                        The subscription button is how you put all of this to work on your own website, a
                        sponsor&apos;s site, or a partner creator&apos;s page. It is a single script tag plus one
                        line of HTML — the only thing you change is your pool address. The same script includes a
                        subscription gate that shows content only to your subscribers.
                    </Typography>
                    <Typography paragraph>
                        The Integration Guide walks through it step by step, from the copy-and-paste widget to
                        custom buy, sell, and liquidity buttons and granting perks to subscribers.
                    </Typography>
                    <Box>
                        <Button
                            component={RouterLink}
                            to="/integration-guide"
                            variant="contained"
                            startIcon={<IntegrationInstructionsIcon />}
                            sx={{ textTransform: 'none' }}
                        >
                            Open the Integration Guide
                        </Button>
                    </Box>
                </SectionCard>

                {/* Section 5 */}
                <SectionCard id="pools-and-tokens" number="5" title="Interact with Pools and Tokens">
                    <Typography paragraph>
                        The day-to-day mechanics: subscribing, trading, the fees involved, and providing
                        liquidity.
                    </Typography>

                    <SubHeading id="make-commit">Make a commit (subscribe)</SubHeading>
                    <Typography paragraph>
                        A <strong>commit</strong> is a subscription payment in OSMO. Use the Commit button in the
                        top bar, the Commit action on any pool page, or a creator&apos;s subscribe button on their
                        own website. Each commit updates your on-chain subscription record with the creator. How long a commit
                        keeps you subscribed depends on how the creator sets up their subscription; the on-chain commit
                        record itself never expires. Don&apos;t have a wallet yet?{' '}
                        <Typography component="a" href="#get-keplr" sx={tocLinkSx}>Set up Keplr first</Typography>.
                    </Typography>
                    <Bullets
                        items={[
                            <><strong>Before the threshold</strong> your OSMO is banked toward the pool&apos;s goal
                                (minimum 115 OSMO by default). When the threshold is crossed, you receive your share
                                of the 500,000 tokens set aside for subscribers, in proportion to how much you
                                committed.</>,
                            <><strong>The commit that crosses the threshold</strong> only uses what is needed to
                                fill the gap, and the 6% fee applies only to that part. The overshoot comes back to you in
                                the same transaction with no commit fee. (The one exception: if the pool&apos;s reserve
                                for its Osmosis launch fee is still short, up to 1% of the overshoot tops it up.)</>,
                            <><strong>After the threshold</strong> your commit is swapped through the trading pool,
                                so you receive the creator&apos;s token immediately at the market price (minimum
                                25 OSMO by default). Slippage protection is built in: if the price moves against you
                                before the transaction lands, it reverts instead of filling at a worse price.</>,
                        ]}
                    />
                    <Alert severity="info" sx={{ mb: 2 }}>
                        Commits are normally final. The one exception protects subscribers: if a pool still has not
                        crossed its threshold <strong>18 months</strong> after it was created, each committer can
                        withdraw their own commit (the OSMO the pool holds for them; the 6% fees already paid are not
                        refunded). Withdrawal closes for good once the pool crosses.
                    </Alert>

                    <SubHeading id="standard-trade">Standard trades — and when they open</SubHeading>
                    <Typography paragraph>
                        A <strong>standard trade</strong> is a plain buy (OSMO → creator token) or sell (creator
                        token → OSMO) with no subscription attached. Trading opens only when both of these are true:
                    </Typography>
                    <Bullets
                        items={[
                            'The pool has crossed its OSMO threshold.',
                            'The token distribution to committers has finished. Right after the crossing, committers are paid their tokens in batches (the protocol\u2019s keeper runs this automatically, and anyone can push it forward). After the final batch the contract mints the remaining tokens, opens the Osmosis trading pool, and trading switches on by itself. This order means nobody can trade ahead of the committers.',
                        ]}
                    />
                    <Typography paragraph>
                        From then on you can trade from the pool page on this explorer, from a creator&apos;s own
                        site, or directly on any Osmosis app, because it is a standard Osmosis pool. Want to move
                        from one creator&apos;s token into another&apos;s? The <strong>router</strong> does it in
                        a single transaction (up to three hops through OSMO) and reverts the whole route if the
                        final amount would come up short.
                    </Typography>

                    <SubHeading id="fees">Fees at a glance</SubHeading>
                    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Action</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Fee</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Goes to</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {feeRows.map((row) => (
                                    <TableRow key={row.action}>
                                        <TableCell>{row.action}</TableCell>
                                        <TableCell>{row.fee}</TableCell>
                                        <TableCell>{row.goesTo}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    <SubHeading id="deposit-liquidity">Deposit liquidity</SubHeading>
                    <Typography paragraph>
                        Once a pool is active, anyone can become a <strong>liquidity provider (LP)</strong> by
                        adding OSMO and the creator token to its trading pool. Open the pool page and choose{' '}
                        <strong>Provide Liquidity</strong>, enter the OSMO you want to add, and the panel works out
                        the matching amount of the creator token at the pool&apos;s current ratio. You receive LP shares that represent
                        your slice of the pool, and the position shows up under My Holdings and on any Osmosis app.
                    </Typography>
                    <Alert severity="info" sx={{ mb: 2 }}>
                        The seed liquidity created at launch is held by the pool contract itself, not by the creator or
                        anyone else, and there is no function for withdrawing it, so the creator cannot &quot;rug&quot;
                        the market. Your liquidity sits next to it. (The only way it can ever move is the
                        protocol&apos;s emergency withdrawal, which first pauses the pool publicly and waits out a
                        timelock, 24 hours under the current settings.)
                    </Alert>

                    <SubHeading id="remove-liquidity">Remove liquidity</SubHeading>
                    <Typography paragraph>
                        Your own liquidity is always yours to withdraw. From the same Provide Liquidity panel (or
                        the positions table under My Holdings), choose how much of your position to remove and you
                        get back your share of OSMO and creator tokens at the pool&apos;s current ratio. There is no
                        lock-up and no BlueChip withdrawal fee.
                    </Typography>

                    <SubHeading id="collect-fees">Collect fees</SubHeading>
                    <Typography paragraph>
                        Every trade pays the pool&apos;s swap fee (0.3% by default), and that fee is added
                        straight into the pool. Because your LP shares are a percentage of the pool, your
                        position grows with trading volume automatically — there is no separate claim step and
                        nothing to harvest. You <strong>collect</strong> your earned fees simply by removing
                        liquidity: what you withdraw includes your share of every fee earned while you were in.
                    </Typography>
                </SectionCard>
            </Stack>
        </Grid>
    </PageShell>
);

export default LearnPage;
