# LossFold

Confidential DeFi coverage rehearsal. Compare two public coverage schedules against one to six independently encrypted, synthetic loss scenarios. Open portfolio exposure or a selected numeric waterfall locally. Share a committee report containing only outcome counts.

[Open LossFold](https://nazma87786.github.io/lossfold/) · [Project brief](./LossFold.pdf) · [Feasibility evidence and executable harness](./feasibility-evidence.zip) · [Release QA](./release-evidence.json)

## Try the example

1. Leave the six seed scenarios and the scale of $100,000 per unit. Run the encrypted comparison. The baseline exposes 34 units and the proposal exposes 31. Three scenarios improve, two worsen and one is unchanged.
2. Open **Liquidity exit**. Select a bar segment to inspect its amount. The baseline retains $600,000 and the proposal retains $400,000 for that scenario.
3. Change the proposed Layer 2 limit from three to four. The previous results and exports become unavailable until you rerun. Baseline exposure is still 34 units and proposed exposure falls to 30.
4. Review the counts-only disclosure preview. Download its JSON report. The separately labelled private worksheet includes the names, losses, coverage terms and exact portfolio totals. Committee disclosure requires four or more scenarios.

The schedules have a deductible and two nonoverlapping layers. A layer has a public attachment point and limit. Gaps and exposure above the last layer count as uncovered. “Out-of-pocket” combines the deductible and uncovered loss. Reported portfolio sums treat all scenarios equally. They are not probability estimates or insurance quotes.

## Run locally

Use a current browser with WebAssembly, Web Crypto and module workers. Serve this directory as static files on a loopback address.

```sh
python3 -m http.server 8776 --bind 127.0.0.1
```

Open `http://127.0.0.1:8776/`. There is no install step, backend, account setup or wallet integration.

## Cryptographic boundary

- The client module creates a temporary TFHE secret and uses fresh browser randomness to encrypt each scenario. The evaluator gets the public evaluation key, ciphertexts and public coverage schedules. It exposes no decrypt function. Changing coverage or the display scale can reuse the sealed loss batch.
- The pinned Primus TFHE implementation runs two two-output ManyLUT operations per loss for the portfolio. The outputs are each schedule's out-of-pocket amount and each schedule's better-outcome indicator. The worker sums each lane on ciphertext and returns four ciphertexts. With six scenarios the largest exposure sum is 90 units.
- Scenario inspection evaluates separate numeric outputs for deductible, the two payouts and uncovered loss. The client opens the selected scenario only. The four amounts reconstruct that scenario's loss.
- The captured builds use an experimental NTT profile with message moduli 32 in and 256 out. The stress harness covers up to 16 scenarios and 240 units. The release uses the unchanged, byte-verified passing binaries. Functional fixtures have no production parameter or decryption-failure assurances. Use synthetic data.
- The local client independently checks opened results with a per-unit allocation reference. Disagreement clears results and blocks export. The reference is a check. All displayed results originate from the encrypted evaluator.
- The browser, origin and local evaluator are trusted. Neither the results nor JSON exports authenticate an external evaluator. The counts-only committee report excludes policy terms, identifier labels, losses and monetary amounts. Counts can still leak information with small cohorts, prior knowledge or repeated disclosures. The minimum cohort is an app-level control.
- Evaluations, input data, decrypted values and keys remain in browser memory. The host serves static code and receives ordinary asset requests. Exports are user-initiated local files.

## Evidence and attribution

The portable evidence bundle contains the exact harness, binary hashes, builds, test inputs, independent oracle outputs and rejection logs. Across fresh sessions it records **736** correct outputs and **12** distinct rejection checks. Earlier failed parameter compositions are preserved in the evidence. The release QA records product control checks in addition to the cryptographic evidence.

**Project owner and publishing namespace:** Nazma Akter, `nazma87786`. The new interface, identity, coverage workflow, documentation and PDF were produced with Codex in this workspace. GitHub's upload commit identifies the publishing account.

**Primus FHE:** Primus Labs and upstream contributors, [revision 15eb8a37](https://github.com/primus-labs/primus-fhe/tree/15eb8a37d10edbfc63164f2474f2ebb0bd490917), used under the MIT license. The evaluation-key import patch and selected WASM transport and entropy glue originate in the [Limitloom repository](https://github.com/nazma87786/limitloom). Their origin, patch and upstream notices are retained in the evidence bundle. LossFold has an independently produced interface, scenario model, output design and disclosure flow.

The supplied official Builder announcement sets technical complexity, practical feasibility and utility, and completeness and UI as the evaluation criteria. It recommends a document attachment in the Builder help channel and describes weekly review. It does not specify a submission cap, FHE-only rule or collaboration rule. The account's prior submission history and any separate restrictions remain unverified.
