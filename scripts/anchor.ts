import { Horizon, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';

const sha256 = process.argv[2]?.trim() || '';
const network = (process.env.STELLAR_NETWORK || '').toLowerCase();
const secret = process.env.STELLAR_ANCHOR_SECRET || '';
const horizonUrl = process.env.STELLAR_HORIZON_URL || 'https://horizon-testnet.stellar.org';

if (network !== 'testnet') {
  console.error('Refusing to run: STELLAR_NETWORK must be "testnet".');
  process.exit(1);
}
if (!/^[0-9a-f]{64}$/i.test(sha256)) {
  console.error('Usage: node --env-file=.env scripts/anchor.ts <64-char-sha256-hex>');
  process.exit(1);
}
if (!secret.startsWith('S')) {
  console.error('Missing or invalid STELLAR_ANCHOR_SECRET in environment.');
  process.exit(1);
}

try {
  const server = new Horizon.Server(horizonUrl);
  const kp = Keypair.fromSecret(secret);
  const account = await server.loadAccount(kp.publicKey());

  const tx = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.manageData({ name: 'alphaguard_sha256', value: sha256 }))
    .setTimeout(30)
    .build();
  tx.sign(kp);

  const res = await server.submitTransaction(tx);
  console.log('Account:', kp.publicKey());
  console.log('Tx Hash:', res.hash);
  console.log('Horizon URL:', `${horizonUrl}/transactions/${res.hash}`);
  console.log('Ledger:', res.ledger);
} catch (err) {
  console.error('Testnet anchor failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
