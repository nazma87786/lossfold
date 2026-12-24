# LossFold

Stress-test a DeFi coverage proposal against encrypted loss cases. Compare what the protocol retains under two schedules, trace the payout for a selected loss, and decide what the committee receives.

[Model a loss book](https://nazma87786.github.io/lossfold/) · [Coverage case study](./LossFold.pdf) · [FHE run records](./release-evidence.json) · [Reproduce the encrypted fixtures](./feasibility-evidence.zip)

## Follow the coverage decision

1. Evaluate the six-case sample. At $100,000 per unit, baseline protocol-borne exposure is $3.4 million and proposed exposure is $3.1 million. Three cases improve, two worsen and one is unchanged.
2. Select a public coverage band to locate an attachment or gap. Open **Liquidity exit** from the severity-ranked cases. The waterfall shows a decrease in protocol-borne loss from $600,000 to $400,000.
3. Stress one more unit of the proposed Layer 2 limit. The encrypted rerun reduces exposure from 31 to 30 units in one case while leaving the modeled schedules and committee comparison intact.
4. Inspect the committee extract before saving. Its default fields are case and outcome counts. Exposure direction is optional and excludes exact amounts. The private worksheet instead contains full terms and scenario losses, with the sensitivity result when run.

A schedule sets a deductible and two nonoverlapping layers. Each layer starts at its attachment and has a fixed limit. Gaps and loss above the final layer are uncovered. Protocol-borne loss combines deductible and uncovered amounts. Cases are synthetic and equally weighted.

## Run on your device

Serve this directory locally with `python3 -m http.server 8776 --bind 127.0.0.1`. Use `http://127.0.0.1:8776/` in a current browser supporting WebCrypto, WebAssembly and module workers.

## Where the numbers come from

The client creates an ephemeral TFHE secret and independently encrypts each loss. The worker receives only the evaluation key, the ciphertext batch and the public terms. Two two-output Primus ManyLUT evaluations transform each loss into retained amounts and comparison indicators. The worker adds each lane on ciphertext. The portfolio client opens four ciphertexts. A separate call opens the selected numeric waterfall. The sensitivity control runs the same aggregate circuit over the same sealed loss book with one higher public layer limit. An independent per-unit reference checks results before they are shown or exported.

The release uses the byte-identical passing Primus TFHE builds from [revision 15eb8a37](https://github.com/primus-labs/primus-fhe/tree/15eb8a37d10edbfc63164f2474f2ebb0bd490917). The experimental NTT fixture uses input modulus 32 and output modulus 256. The release models 0–15 units per case and six cases per book. The broader regression includes 16 cases and a 240-unit upper bound. Example settings are functional fixtures and carry no production security or failure-rate claim.

The origin, browser and evaluator are trusted. The site sends only ordinary asset requests. Outputs are opened locally and a detailed waterfall reveals the case loss. An extract contains no schedule terms, labels or monetary amounts. Repeated cohorts and outside knowledge can make disclosure more revealing. The four-case minimum is a release control. Exports carry no signed attestation or publicly verifiable computation proof.

## Evidence and credits

The [release audit](./RELEASE.md) describes the functional, privacy and originality checks. The [fixture archive](./feasibility-evidence.zip) includes 736 matched independent outputs, 12 distinct negative checks, the WASM, and the source needed to rebuild the test circuit. [Release run data](./release-evidence.json) adds the product browser checks and exact binary hashes.

Nazma Akter is the project owner and account publisher. The application, product identity and case study were made in this workspace with Codex. Primus Labs and its upstream contributors provide the MIT-licensed FHE implementation. The public-key import patch and selected WASM packet and entropy glue come from [Limitloom](https://github.com/nazma87786/limitloom); their origins and notices are in the evidence archive. GitHub's commit attribution identifies the publishing account.
