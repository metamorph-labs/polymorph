---
'@polymorph/tools': patch
---

The `AGENTS.md` block that `polymorph init` and `polymorph agents` write names the project's
typecheck, lint and build as the checks a change passes, for the scripts its `package.json` has,
and says that only the typecheck catches a prop a member does not take. `validate` and `check`
run the red rules, which read no types, so an agent that ran only them could finish a screen
whose member received a prop it does not take.
