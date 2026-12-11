# Local package identity probe

Bun 1.4.4 installed the explicit `file:./vendor/view` dependency as a copy with
`--backend=copyfile`, then repeated the install from the same frozen lock.
The lock pinned `local-view@file:vendor/view`. `Bun.resolveSync` found the
installed `node_modules/local-view/entry.ts`. The canonical
`vendor/view/entry.ts` was byte-identical and had a separate inode. The public
entry re-exported its value from `./value.ts`. A clean import returned `Preview`.

As a controlled negative, change only the disposable copy of `value.ts`.
The lock and selected public entry still match the canonical files. A fresh
import returns `Different`. The original source stays byte-identical to its
baseline. Restore the copied file after recording the result.

A connector for checked local package ownership needs the measured declaration
and lock, the actual resolved entry and local imports, and evidence tying the
loaded closure to the measured source. A valid match should retain exactly the
owned exports used by the application and preserve the ordinary charge for all
maintained files. Check equivalent relative resolution as well as file bytes.
Freshness must survive analysis, execution and final evidence. A declaration,
entry digest, package-name match, or test reference alone cannot supply ancestry.
Start with an observed bounded package form and keep unresolved forms incomplete.

[Bun installation and local-copy semantics](https://bun.com/docs/pm/global-cache)
