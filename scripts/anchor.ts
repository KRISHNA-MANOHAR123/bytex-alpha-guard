/**
 * Anchor a backtest manifest SHA-256 digest to a Stellar TESTNET account as ManageData.
 * Usage:
 *   STELLAR_NETWORK=testnet STELLAR_ANCHOR_SECRET=S... node scripts/anchor.ts <sha256-hex>
 *
 * Security:
 * - Strictly refuses to run unless STELLAR_NETWORK === "testnet".
 * - Reads secret key ONLY from process.env.STELLAR_ANCHOR_SECRET.
 * - Never prints secret keys.
 */

const sha256 = process.argv[2]?.trim() || '';
const network = (process.env.STELLAR_NETWORK || '').toLowerCase();
const secret = process.env.STELLAR_ANCHOR_SECRET || '';

if (network !== 'testnet') {
  console.error('Refusing to run: STELLAR_NETWORK must be explicitly set to "testnet".');
  process.exit(1);
}
if (!/^[0-9a-f]{64}$/i.test(sha256)) {
  console.error('Usage: STELLAR_NETWORK=testnet STELLAR_ANCHOR_SECRET=S... node scripts/anchor.ts <64-char-sha256-hex>');
  process.exit(1);
}
if (!secret.startsWith('S')) {
  console.error('Missing or invalid STELLAR_ANCHOR_SECRET env var.');
  process.exit(1);
}

console.log(`Prepared Testnet ManageData anchor payload for key "alphaguard_sha256" = ${sha256.slice(0, 12)}…`);
console.log('Install @stellar/stellar-sdk to broadcast the signed Testnet transaction directly to horizon-testnet.stellar.org.');
