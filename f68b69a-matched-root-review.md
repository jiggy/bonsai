# PR #81 paired root measurement

One unchanged checker and the policy from current main evaluated both trees
in [one hosted run](https://github.com/jiggy/bonsai/actions/runs/49330259902).

| Subject | Revision | Raw tokens | Ceiling | Gap | Feedback | Actual verdict |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Integrated main | `5a150b622c34084c5b8b37ef967beaa6548821b1` | 728,801 | 24,371 | 704,430 | 17.64 s | Reject on size |
| PR #81 head | `f68b69a1de5b3860703f2a9b0159b23694e31552` | 714,779 | 24,371 | 690,408 | 17.64 s | Reject on size |

The reviewed PR merge revision `adef6dd4a2b856d169af6db89ed799869e8b2f20`
has the same tree as the measured head, `d57e03f88b10222e2d4a535944c21aa402d667ed`.
Both checks completed the same 337 observations with zero unrooted production.
Their checker identity, toolchain, policy blob, verification profile, 91
authorized pairs, and 20-second limit match. Both commands exited 1.
The guidance changes reduce retained charge and gap by 14,022 raw tokens.

[Full reports, policy, and digests](f68b69a-matched-root.zip)
