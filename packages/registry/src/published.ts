/**
 * The packages this repository publishes, by workspace name, with the name each
 * one has at the registry.
 *
 * GitHub Packages requires a package's scope to be the organisation that owns
 * it, so `@polymorph/engine` is published as `@metamorph-labs/polymorph-engine`.
 * A consumer installs it under its workspace name with an `npm:` alias, so no
 * import changes. This is the one table of those names:
 * `scripts/publish-packages.mjs` renames each package with it, and
 * `polymorph init` writes a new app's aliases from it.
 */
export const PUBLISHED_NAMES: Readonly<Record<string, string>> = {
  '@polymorph/engine': '@metamorph-labs/polymorph-engine',
  '@polymorph/react': '@metamorph-labs/polymorph-react',
  '@polymorph/react-ui': '@metamorph-labs/polymorph-react-ui',
  '@polymorph/recipes': '@metamorph-labs/polymorph-recipes',
  '@polymorph/rules': '@metamorph-labs/polymorph-rules',
  '@polymorph/solid': '@metamorph-labs/polymorph-solid',
  '@polymorph/solid-ui': '@metamorph-labs/polymorph-solid-ui',
  '@polymorph/svelte': '@metamorph-labs/polymorph-svelte',
  '@polymorph/svelte-ui': '@metamorph-labs/polymorph-svelte-ui',
  '@polymorph/vue': '@metamorph-labs/polymorph-vue',
  '@polymorph/vue-ui': '@metamorph-labs/polymorph-vue-ui',
  '@polymorph/angular': '@metamorph-labs/polymorph-angular',
  '@polymorph/angular-ui': '@metamorph-labs/polymorph-angular-ui',
  '@polymorph/elements': '@metamorph-labs/polymorph-elements',
  '@polymorph/elements-ui': '@metamorph-labs/polymorph-elements-ui',
  '@polymorph/screen': '@metamorph-labs/polymorph-screen',
  '@polymorph/project': '@metamorph-labs/polymorph-project',
  '@polymorph/tools': '@metamorph-labs/polymorph',
}

/**
 * The CLI and the MCP server as one package, which a person or an agent runs
 * and no app imports (`packages/tools`). It is published under the scope's own
 * name, `@metamorph-labs/polymorph`, and run as
 * `npx -y @metamorph-labs/polymorph@<range> <verb>`. A new app lists it under
 * that name as a dev dependency at the release's range, so `npx` resolves the
 * installed copy, and never under an alias, because nothing imports it.
 */
export const TOOLS_PACKAGE = '@polymorph/tools'

/**
 * The design project core (`packages/project`): the project format and the theme proposer, which
 * Studio's page and the tools read. It is published for a host that edits a design project. An
 * app's code never imports it, so no app install names it.
 */
export const PROJECT_PACKAGE = '@polymorph/project'
