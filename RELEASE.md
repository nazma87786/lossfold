# Release audit

## Technical complexity

LossFold runs the pinned official Primus TFHE code in WebAssembly. The worker computes numeric waterfalls and three-band uncovered-loss splits, and adds retained-amount and winner ciphertexts before the client opens the portfolio. The marginal-cover control runs the same circuit on the same ciphertexts with a single change to the proposed top-layer limit. A plaintext allocator is an independent result check. The app has no plaintext fallback.

The feasibility archive records 736 matches and 12 distinct rejection checks, including outputs above the normal product batch size. The browser portion covers 504 desktop and 168 emulated-mobile outputs. The remaining 64 are fresh-key Node WASM outputs. The pinned source, exact passing binaries, binary hashes, transport patch and negative cases are [reproducible](./feasibility-evidence.zip). [Release measurements](./release-evidence.json) record the app regression runs.

## Practical feasibility and utility

The six-case book demonstrates why a risk team should look beyond the portfolio total. The proposal reduces modeled retained exposure from $3.4 million to $3.1 million while two cases get worse. Severity ordering and the selectable public band map locate concentrations. An encrypted case split distinguishes amounts below layer 1, between layers, and above layer 2. The extra-limit test shows one more covered unit improves one case in the sample. The committee extract defaults to counts and releases total direction only when explicitly selected.

The workflow is a synthetic rehearsal. It proposes no insurance purchase or claim, assesses no frequency-weighted risk, and runs without a server computation service or chain fees.

## Completeness and UI

The original release design uses a slate-green workspace, compact side navigation, lime and lilac comparison marks, severity cards and cumulative payout steps. It includes editing and restoration, field validation, busy and error states, chart labels, disclosure preview, private export, keyboard navigation and responsive layouts. The case-study PDF includes linked technical records and site references. The documented target is desktop and mobile-emulated Chromium; a physical device was not part of the measured test environment.

## Originality and the trust boundary

- Limitloom evaluates encrypted inspection verdicts. LossFold reduces financial payout and retained-loss values across a stress book before opening any portfolio values. It retains and credits only Limitloom’s two checked key-import constructors. The earlier checkpoint used additional packet glue; the current app replaces it.
- GasDocket reconciles receipt assignments. LossFold computes nonlinear waterfall quantities before aggregation.
- DepotWeave selects feasible inventory allocations. LossFold exposes a paired dollar-loss trade-off and checks the marginal impact of changing one policy limit.
- QuorumHarbor produces Boolean recovery results. LossFold combines numeric severity, payout decomposition and a counts-only disclosure policy.
- The wordmark, application composition and navigation, charts, text, screenshots and PDF were produced for LossFold. No design assets from Al Amin or Rifat were reused.

CSP restricts executable content to the local site and its WASM. The Vercel configuration adds nosniff, frame and feature-policy headers. The local evaluator receives public evaluation material and ciphertexts. The secret remains in the client. Results are invalidated after changes to the loss book or terms, and an output mismatch stops release. The app-level cohort and field controls limit casual exposure rather than guaranteeing anonymity. Asset hosting and the local runtime remain in the trust model.

## Builder record

The supplied announcement evaluates technical complexity, practical feasibility and utility, and completeness and UI. It recommends posting a document attachment in the Builder help channel and describes weekly review. It specifies no per-account cap, FHE-only restriction, collaboration restriction, or numeric weighting. Separate rules and the account's official submission history remain unverified.

The last verified Pages release is preserved at [checkpoint commit 17eb23a](https://github.com/nazma87786/lossfold/tree/17eb23af1180e0216815c7ddef49800196cae63b). Its SHA-256 values are recorded alongside the current binaries. No program submission was made.
