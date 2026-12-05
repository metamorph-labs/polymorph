import { Link, PageHeader, Stack } from '@polymorph/react-ui'

/**
 * The page an address under `/components/` gets when it names no component. It is a module of its
 * own because each page module composes one opener (the one-h1 law in
 * `packages/rules/src/repo-laws.test.ts`), and the component page composes its own.
 */

/** A slug as typed in the address. A malformed escape is shown as it is. */
function readable(slug: string): string {
  try {
    return decodeURIComponent(slug)
  } catch {
    return slug
  }
}

export function MissingComponentPage({ slug }: { slug: string }) {
  return (
    <Stack p={7}>
      <PageHeader
        title="We couldn’t find that component"
        description={`There’s no component called “${readable(slug)}”. Have a look through the full list instead.`}
        actions={
          <Link variant="button" buttonVariant="soft" href="/components">
            See all components
          </Link>
        }
      />
    </Stack>
  )
}
