# Published skills catalog installation

The existing serialized [Refresh skills job](https://github.com/jiggy/skills/actions/runs/48762671774/attempts/2) completed on 2026-12-11. It checked out catalog `main`, verified the rebuilt bundles and published [ab515c4](https://github.com/jiggy/skills/commit/ab515c4a3a293609c467623fc220a031ee14ba25). The [published source lock](https://github.com/jiggy/skills/blob/ab515c4a3a293609c467623fc220a031ee14ba25/sources.lock.json) pins both skills to Bonsai `546d09733e37c86ba1663cabf3b4a282209f7239`.

A fresh Codex consumer installed the two complete bundles from a Git archive of that catalog revision using `skills@1.10.1`, `--agent codex --copy --yes`. Each installed directory matched an independent Git archive of its locked canonical bundle byte for byte.

| Installed file | SHA-256 |
| --- | --- |
| `bonsai/reference/adoption.md` | `6014f6baf1d455954aba0483bd29e5df1a3fac2d2208e1787ae8dfae74a3713c` |
| `bonsai/reference/usage.md` | `5a1631db8722f396fed86cff9363262c7d0505e83914c4e498b4246798db5c67` |
| `bonsai/reference/verification.md` | `1ec6b28a344bec03e46b99d6e9e41800ca57b06e28447df9a5e85b9409f13f60` |
| `experience-design/LICENSE` | `857fd3f4cdee59c33286b88930934e5fcfbf2a88061e9be778268f39b9d99065` |
| `experience-design/providers.md` | `6e7565f6d9ab3485d6364fefb7902ff39c72446fc1747489bca8a539c627ab0d` |

This observation applies to the published source revision. Later Bonsai changes need another serialized refresh after they integrate.
