# Bonsai

Bonsai helps you keep an app small while keeping the things people count on.
Write down a few examples of what your app must do, like accepting an order for
two items and rejecting an empty order. Bonsai runs those examples, follows them
to the code that makes them work, and checks that all the code you keep fits
within one budget.

Bonsai works with TypeScript and some Python projects. The TSX collector supports
a [bounded standalone configuration](https://github.com/jiggy/bonsai/blob/main/docs/integrations.md#connect-maintained-react-tsx).
Rust support is experimental.

## Try it

### In your project

With [Bun](https://bun.com/) installed, run these commands in your project:

```sh
bun add --global @jigging/bonsai
bonsai init
```

Bonsai creates starter files and leaves your existing files in place. Follow
[the setup guide](adoption.md) to connect an example to your app, then run
`bonsai check`.

## See what you can change

- `bonsai explain <file>` shows which examples depend on that file.
- `bonsai impact <commitment>` shows what could go away if you removed a promise.

## Learn more

- [Read a check result and see supported projects](usage.md)
- [Keep track of what your app promises](https://github.com/jiggy/bonsai/blob/main/docs/product.md)
- [Check pull requests with GitHub Actions](github-action.md)
- [Guide a coding agent](../SKILL.md) with `npx skills add jiggy/bonsai --skill bonsai`. The standalone [experience-design skill](https://github.com/jiggy/bonsai/blob/main/skills/experience-design/SKILL.md) can be installed separately.
- [Work on Bonsai or publish a release](https://github.com/jiggy/bonsai/blob/main/docs/maintainers.md)

Bonsai is source available under [Bread License 1.0](LICENSE.md). See
[prices](PRICING.md) and [component licenses](LICENSES.md).
