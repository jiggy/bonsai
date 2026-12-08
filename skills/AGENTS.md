# Skill references

`bonsai/SKILL.md` starts the consuming agent's request workflow. Keep routine
fixes actionable through fresh verification and let trials resume from their
recorded decision rule. Canonical guidance lives in `docs/agent-workflow.md` and
`docs/adoption.md`.

`bonsai/scripts/trial-rule.ts` saves exact bytes to a new file and verifies them
against the checksum from the handoff. The installed helper uses Bun and Node
built-ins and runs without the source checkout or checker.

Keep agent setup on the project's configured checker or the published npm
package. Source builds belong in the maintainer guide.

Never edit generated files under `bonsai/reference/` directly.
Edit the canonical sources selected by `test/skill-references.ts`, then run `bun run sync-skills`.
