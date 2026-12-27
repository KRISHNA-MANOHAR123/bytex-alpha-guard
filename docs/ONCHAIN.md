# On-Chain Evidence — AlphaGuard Quant Engine (Stellar Testnet)

## Verified Live Testnet Anchor Transaction
- **Network:** Stellar Testnet (`Test SDF Network ; September 2015`)
- **Account (Public Key):** `GBJ42II7OARXWXTM73UQS6JF3DZZM7QH37LKE735Y4A7GRLHYGEW5VGT`
- **Transaction Hash:** `34d7f1566c27dd855ea57c46ac9348490e307a089d86280fff4048d766059dbf`
- **Horizon Transaction URL:** https://horizon-testnet.stellar.org/transactions/34d7f1566c27dd855ea57c46ac9348490e307a089d86280fff4048d766059dbf
- **Ledger:** `6472292`
- **ManageData Key:** `alphaguard_sha256`
- **Anchored Manifest SHA-256 Digest:** `318ff6d4ba16fa9a682ad349817b277a50852590763b45d295adade967a649c6`
- **Default Manifest Params:** `fastSma=9, slowSma=26, slippageBps=8, makerFeeBps=2, takerFeeBps=6, latencyMs=140, partialFillPct=85, regime=synthetic_chop, seed=2027`

## How to Verify Live in the Workbench
1. Open https://krishna-manohar123.github.io/bytex-alpha-guard/
2. In **Verify Manifest Hash on Stellar Testnet**, enter:
   - Public Key: `GBJ42II7OARXWXTM73UQS6JF3DZZM7QH37LKE735Y4A7GRLHYGEW5VGT`
   - ManageData Key: `alphaguard_sha256`
3. Click **Hash & Verify on Horizon** → shows **`MATCH`** for default parameters.
4. Change any slider (e.g., Slippage) and click again → shows **`MISMATCH`**.

*Security note: the signing secret key (`S...`) lives solely in the local git-ignored `.env` file and was never printed or committed.*
