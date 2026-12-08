# Skill references

`bonsai/SKILL.md` routes agents to the canonical intent, delivery, and gate workflows.
Keep agent setup on the project's configured checker or the published npm
package. Source builds belong in the maintainer guide.

Never edit generated files under `bonsai/reference/` directly.
Edit the canonical sources selected by `test/skill-references.ts`, then run `bun run sync-skills`.
