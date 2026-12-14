# PR #75 paired root measurement

One [review checker](https://github.com/jiggy/bonsai/commit/296c7ed35a36582e33d5d5d828acfc50e1e5da2d)
evaluated both committed trees on the same runner. The review build recognizes
the exact binding loader from each tree. The first run recorded that the
candidate's regular checker rejected the older loader. The review build kept
the regular symbol, call, and import receipt checks for both implementations.
The evaluated trees and pinned policy bytes came from Git.

| Subject | Revision | Raw tokens | Ceiling | Gap | Feedback | Actual verdict |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Integrated main | `5a150b622c34084c5b8b37ef967beaa6548821b1` | 728,801 | 24,371 | 704,430 | 18.13 s | Reject on size |
| PR #75 head | `85cbef6fb639089b00faf86a392d871fa807a5ad` | 733,242 | 24,371 | 708,871 | 18.11 s | Reject on size |

The reviewed PR merge commit is `c6ef4b37ddb54a96acc74a8c3c326852f0a737bb`.
Its tree, `ea80825e508290fae773bc4db939fbfcbb6cad79`, matches the measured
candidate's tree. Both reports have the same checker and toolchain identities,
policy, verification profile, 91 authorized pairs, 337 passing observations,
and zero unrooted production components. Both returned exit status 1.

The increase of 4,441 raw tokens and 4,441 tokens over the ceiling requires
an explicit maintainer decision. The expansion connects bounded React TSX
and copied local packages to ordinary action bindings and verifies the
installed package inputs used during execution.

- [Archived reports, policy, and digests](85cbef6-matched-root.zip)
- [Complete paired run](https://github.com/jiggy/bonsai/actions/runs/49325314926)
- [Initial comparison and older-loader rejection](https://github.com/jiggy/bonsai/actions/runs/49324698952)
