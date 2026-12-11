# Bonsai retained-cost evidence

This reference preserves original CI downloads for selected non-release milestones.
It contains observed history and advisory calibration data. The Bonsai product and
its maintained inventory live on the normal product branches.

## Integrated #70 root check

- Source revision `729f21855c938a5c138d48421dc0f9c8707afed9` and Git tree `95553fd02467dec1a57cc879f9de8c241a1202f8`.
- [CI run 48759292344, attempt 1](https://github.com/jiggy/bonsai/actions/runs/48759292344/attempts/1) and [artifact 16510455605](https://github.com/jiggy/bonsai/actions/runs/48759292344/artifacts/16510455605).
- Original download SHA-256 `28e2a64ef7df1dab6f41ebc6fecd3fc75d60da5f20a13dbc3e5f1f3117b2a353`.
- Report SHA-256 `3b6472b0af694b470139243c22c5b3dd2c12407a88802066f4f6f30b5a690823`.
- The archive contains the full original report and replayable checkpoint. Their observation time and immutable effective-policy locator were not captured.

## Paired calibration at 10ce638

- Source revision `10ce638755f67cb8e82fdbaa388cf57b5894423f` and Git tree `e2bfc34baf4745fc3eaa9829f08088245ef13ed3`.
- [CI run 48802974384, attempt 1](https://github.com/jiggy/bonsai/actions/runs/48802974384/attempts/1) and [artifact 16530039202](https://github.com/jiggy/bonsai/actions/runs/48802974384/artifacts/16530039202).
- Original download SHA-256 `e6c225a1bd78c289d49cb19b9979bd735322364c16b3cb9be6a2ea73a024f5e0`.
- The archive contains the comparison, both full reports and policy inputs. The weighted policy was a disposable proposal. Its result has no admission authority.

## Reconstructed source history and portable references

`source-inventory-reconstruction.json` measures six exact Git trees using the
alpha.3 TypeScript checkout's lexical functions on the same six directory
roots. It reads regular Git blobs without checking out or running their code.
The scopes do not reconstruct historical configurations or the complete root
inventory. The measurements have no observed verifier result or verdict.

`alpha3-portable-references.json` compares the canonical and bundled bytes of
each released reference and records the raw lexical count of the bundle copy.
Exact byte identity describes the comparison and does not establish a policy
credit on its own.
