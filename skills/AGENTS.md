# Skill references

`bonsai/SKILL.md` states the governing principles and routes to reference
sections as decisions arise. Keep verification and authorization binding and
the working methods proportional. Canonical guidance lives in
`docs/agent-workflow.md` and `docs/adoption.md`.

`experience-design/SKILL.md` is independently usable and optional for Bonsai
consumers. It routes consequential local choices to relevant disciplines.
Projects choose their knowledge providers and the skill needs no checker.

Keep agent setup on the project's configured checker or the published npm
package. Source builds belong in the maintainer guide.

Never edit generated files under `bonsai/reference/` directly.
Edit the canonical sources selected by `test/skill-references.ts`, then run `bun run sync-skills`.

Both public skills are canonical here; `jiggy/skills` only mirrors their complete bundles. The standalone experience-design skill retains the existing first-party license records in its generated `reference/` directory. Do not edit those notices directly; run `bun run sync-skills` after source changes.
