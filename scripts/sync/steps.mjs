/**
 * What `pnpm sync` runs and what it says at the end. Pure: `scripts/sync.mjs` runs the steps
 * and reads the tree, and `packages/rules/src/sync.test.ts` holds this module.
 */

/**
 * Every generator, in the order one's output is another's input.
 *
 * `shells` comes first: it writes the Vue, Svelte, Solid and Angular members and the elements
 * from the descriptions, and the registry refuses a member a framework map calls native whose
 * shell is not generated. `registry` then reads the whole tree, generated members included. The
 * native contracts are generated from the registry's members, the native red rules' icon tables
 * and the native token sources from `design/`, and an example app's screens from its specs with
 * the contracts in place. The spec reference and the agents' plugin are written last, because the
 * plugin's skills quote the card and the reference.
 */
export const STEPS = [
  {
    script: 'shells',
    writes: 'the Vue, Svelte, Solid and Angular members and the elements',
    from: 'packages/shells/src/members/',
  },
  { script: 'registry', writes: 'registry/ and the system card', from: 'the whole tree' },
  {
    script: 'native:contracts',
    writes: 'the Swift and Kotlin contracts',
    from: 'the specs and the React members',
  },
  {
    script: 'native:lint',
    writes: "the native red rules' icon tables",
    from: 'design/icons.json',
  },
  { script: 'emit:native', writes: 'the native token sources', from: 'design/' },
  {
    script: 'emit:ios-statics',
    writes: "the iOS token tests' example statics",
    from: 'the example pairings',
  },
  {
    script: 'emit:examples',
    writes: "every example app's emitted screens",
    from: 'each app’s screen specs',
  },
  {
    script: 'spec:reference',
    writes: 'docs/screen-spec.md',
    from: 'packages/spec/src/reference.ts',
  },
  {
    script: 'project:schema',
    writes: "the project format's JSON Schemas",
    from: 'packages/project/src/shape.ts',
  },
  {
    script: 'agents',
    writes: "the coding agents' plugin, its marketplaces and server.json",
    from: 'packages/cli/src/plugin.ts and the skill texts',
  },
]

/** A path a consumer of a published or native package can see a change in. */
const CONSUMER_VISIBLE = /^(?:packages\/[^/]+\/(?:src|bin)\/|platforms\/|design\/)/

/** A path that is a test, a fixture or a generated file, which no changeset describes. */
const NOT_A_SURFACE =
  /(?:\.test\.[a-z]+$|\.states\.[a-z]+$|(?:^|\/)fixtures\/|(?:^|\/)[Gg]enerated\/)/

/** Whether a change to a path is one a changeset describes. */
export const needsChangeset = (path) => CONSUMER_VISIBLE.test(path) && !NOT_A_SURFACE.test(path)

/**
 * What is still the author's to write by hand, from facts `scripts/sync.mjs` reads off the tree.
 *
 * `changed` lists every path that differs from the base branch, tracked or not. `placeholders`
 * lists `path:line` of each `DECIDE` marker the scaffolder left. `card` holds the card's length
 * and its ceiling. `pending` lists members in a native pending list.
 */
export function advice({ changed, placeholders, card, pending }) {
  const owed = []

  const surface = changed.filter(needsChangeset)
  const changesets = changed.filter(
    (path) => /^\.changeset\/[^/]+\.md$/.test(path) && path !== '.changeset/README.md',
  )
  if (surface.length > 0 && changesets.length === 0) {
    owed.push({
      what: 'a changeset',
      why: `${surface.length} changed file${surface.length === 1 ? '' : 's'} in a package, a platform or design/, the first ${surface[0]}, and no new file in .changeset/`,
      how: 'pnpm changeset, if a consumer can see the change (a patch for an optional addition; .changeset/README.md)',
    })
  }

  if (placeholders.length > 0) {
    owed.push({
      what: 'a decision in a wiring list or a map',
      why: `${placeholders.length} DECIDE placeholder${placeholders.length === 1 ? '' : 's'}, the first at ${placeholders[0]}`,
      how: 'decide each from the spec: native, adapted with `as`, or absent with a reason and a substitute',
    })
  }

  if (pending.length > 0) {
    owed.push({
      what: 'a native rendering, or the decision that there is none',
      why: `in a pending list: ${pending.join(', ')}`,
      how: 'write the SwiftUI or Compose member and take it off the list with its pinned count (docs/native.md)',
    })
  }

  if (card !== null) {
    const room = card.ceiling - card.length
    if (room < 0) {
      owed.push({
        what: "the system card's ceiling",
        why: `the card is ${card.length} characters, ${-room} over ${card.ceiling}`,
        how: 'shorten what was added, or raise the ceiling by one step in packages/registry/src/card-budget.ts in a change of its own',
      })
    } else if (room < card.warn) {
      owed.push({
        what: "the system card's ceiling, soon",
        why: `the card is ${card.length} characters, ${room} under ${card.ceiling}`,
        how: 'raise the ceiling by one step in packages/registry/src/card-budget.ts in a change of its own',
      })
    }
  }

  const sized = changed.some((path) =>
    /^packages\/(?:engine|recipes|react|react-ui|vue|vue-ui|svelte|svelte-ui|solid|solid-ui|angular|angular-ui|elements|elements-ui|screen)\/src\//.test(
      path,
    ),
  )
  if (sized) {
    owed.push({
      what: 'a look at the size budgets',
      why: 'a published package changed, and `pnpm sync` builds nothing',
      how: 'pnpm build:packages && pnpm size; a ceiling rises only by `pnpm size --rebase --reason "<why>"`',
    })
  }

  return owed
}
