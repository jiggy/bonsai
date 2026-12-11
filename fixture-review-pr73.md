# PR #73 fixture consolidation in the combined candidate

The original patch at `18589cdbb2e0d72db364d46c2650ea39cb3d5a82` and its applied copy at `726baad7b0794b318fbd24e953aa366e14061dee` have the same stable patch ID, `bdf990608730de64ef220945f98543abc7a2c429`. The applied copy is in PR #75. The changed fixture code creates and removes the same kinds of real projects, keeps each suite's bindings and file inventory, and uses the existing 15-second fixture policy. The authored observations and individual regression cases retain their original scope. [Original patch](https://github.com/jiggy/bonsai/commit/18589cdbb2e0d72db364d46c2650ea39cb3d5a82) · [Applied patch](https://github.com/jiggy/bonsai/commit/726baad7b0794b318fbd24e953aa366e14061dee)

| Path | Raw token difference in the original patch |
| --- | ---: |
| `test/AGENTS.md` | +23 |
| `test/domain-integration.test.ts` | −121 |
| `test/project.ts` | +58 |
| `test/resource-dependencies.test.ts` | −158 |
| `test/subprocess-ancestry.test.ts` | −170 |
| **Total** | **−368** |

The combined `6969401` job passed all 22 tests in the three affected files. They cover real execution and fault detection, read-only inspection, source and symbol provenance, and maintained-file boundaries. The same ordinary job found a separate stale fault anchor in the action-worker sensitivity test. The complete root job for `976a1e9` executed all 337 observations with zero unrooted production and recorded **606 fewer raw tokens** than alpha.3 across the full candidate. These are candidate measurements under the original policy. The actual integrated result will carry its own report. [Affected test results](https://github.com/jiggy/bonsai/actions/runs/48856349685/job/150235279607) · [Combined root report](976a1e9-root-ci.zip)
