# Check UX review

The review addressed dim and wrapped blockers, inconsistent output streams,
provisional findings that obscured their cause, and generic recovery advice.
The [original review](https://github.com/jiggy/bonsai/blob/546d09733e37c86ba1663cabf3b4a282209f7239/docs/check-ux-review.md)
records the findings, applied changes, and checks for each case.

The current [command reference](usage.md) owns exit codes, output formats,
and options. [Check presentation](../test/check-presentation.test.ts) tests
semantic color and wrapped alerts through terminals. [CLI presentation](../test/cli-presentation.test.ts)
covers shared rendering. [Native CLI tests](../test/native-cli.test.ts) retain
the default and explicit-engine comparisons, runtime recovery, and checks that
failed analysis prevents candidate execution.
