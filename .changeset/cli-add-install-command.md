---
'@polymorph/cli': patch
'@polymorph/tools': patch
---

`polymorph add` ends with the command that installs what it added: the packages it wrote into
`package.json`, by name, and `pnpm install`, `npm install`, `yarn install` or `bun install`, as
the project's lockfile or `packageManager` field names. With no `package.json` to add them to, it
gives each package with its range. When it added no package, it says nothing to run.
