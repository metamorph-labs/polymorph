import {
  Code,
  DescriptionList,
  Heading,
  Inline,
  Link,
  PageHeader,
  Separator,
  Stack,
  Text,
} from '@polymorph/react-ui'
import type { ReactNode } from 'react'

import { keycaps, keyEffect, partName } from '../components/Contract'
import { TIER_COPY } from '../components/tiers'
import { useMeta } from '../meta'
import { Section } from '../reference/Section'
import { queryFor, testingReference, type FoundPart, type TestingRow } from '../reference/testing'
import { componentSlug, REGISTRY, TIERS } from '../registry'

/**
 * The testing reference: for every member whose behaviour contract states a role, the role and
 * the name a test finds each part by, and the keys and clicks that drive it, read from the
 * registry (`reference/testing.ts`). The contract is what the conformance law runs against every
 * web framework, so the page says what is checked and changes when a spec changes. The page adds
 * the few facts about testing that hold for every member, in its own words.
 */

const reference = testingReference(REGISTRY.components)

/** The query that finds a part, and which part it finds. */
function PartLine({ part }: { part: FoundPart }) {
  const which = part.part === 'root' ? 'the component itself' : `its ${partName(part.part)}`
  return (
    <Text size="sm">
      <Code>{queryFor(part)}</Code>
      {` finds ${which}${part.when === null ? '' : ` in the “${part.when}” state`}.`}
    </Text>
  )
}

function drives(row: TestingRow): ReactNode {
  return (
    <Stack gap={2}>
      {row.drives.map((drive) => (
        <Inline key={`${drive.input} ${drive.effect} ${drive.on ?? ''}`} gap={2} align="center">
          {drive.input === 'click' ? <Text size="sm">Click</Text> : keycaps(drive.input)}
          <Text size="sm">
            {drive.input === 'click'
              ? drive.on === undefined
                ? 'activates it'
                : `on the ${partName(drive.on)} activates it`
              : keyEffect(drive)}
          </Text>
        </Inline>
      ))}
    </Stack>
  )
}

/** Where focus goes and what closes it, in words, or `null` when the contract says nothing. */
function focusLine(row: TestingRow): string | null {
  const said: string[] = []
  if (row.focus.opens !== null)
    said.push(`Opening it moves focus to its ${partName(row.focus.opens)}.`)
  if (row.focus.closes === 'trigger') said.push('Closing it puts focus back on its trigger.')
  if (row.focus.closes === 'previous') said.push('Closing it puts focus back where it was.')
  if (row.focus.closes === 'nearest') {
    said.push('If its trigger is gone when it closes, focus goes to the nearest control.')
  }
  if (row.dismiss === 'both') said.push('Escape or a click outside closes it.')
  if (row.dismiss === 'escape') said.push('Escape closes it.')
  if (row.dismiss === 'outside') said.push('A click outside closes it.')
  if (row.dismiss === 'none') said.push('Only its own controls close it.')
  return said.length === 0 ? null : said.join(' ')
}

function Member({ row }: { row: TestingRow }) {
  const focus = focusLine(row)
  const items = [
    {
      term: 'Find it with',
      detail: (
        <Stack gap={2}>
          {row.parts.map((part) => (
            <PartLine key={part.part} part={part} />
          ))}
        </Stack>
      ),
    },
    ...(row.drives.length === 0 ? [] : [{ term: 'Keys and clicks', detail: drives(row) }]),
    ...(focus === null ? [] : [{ term: 'Focus', detail: focus }]),
  ]
  return (
    <Stack gap={3}>
      <Inline gap={3} align="baseline" wrap>
        <Heading level={3}>{row.member}</Heading>
        <Link href={`/components/${componentSlug(row.member)}`}>{`About ${row.member}`}</Link>
      </Inline>
      <DescriptionList items={items} />
    </Stack>
  )
}

export function TestingPage() {
  useMeta({
    title: 'Testing',
    description:
      'Find each Polymorph component in your tests by its role and name, and drive it with the keys and clicks a person would use.',
  })
  const tiers = TIERS.map((tier) => ({
    tier,
    rows: reference.rows.filter((row) => row.tier === tier),
  })).filter((group) => group.rows.length > 0)

  return (
    <Stack gap={8}>
      <PageHeader
        title="Testing"
        description="Your tests find a component the way someone using a screen reader does: by its role and its name. Here's that role and name for every part of every component that states one, with the keys and clicks that drive it."
      />

      <Section
        id="how"
        title="Before you start"
        lede="Everything below is read from each component's behaviour contract, the same lines the conformance tests run against every framework. When a component changes, this page changes with it."
      >
        <Stack gap={3}>
          <Text>
            In a query, <Code>name</Code> is the value you passed to the prop it names, or{' '}
            <Code>text</Code>, the words the part shows.
          </Text>
          <Text>
            A field inside a <Code>FormField</Code> takes its name from the field&rsquo;s label, so
            you find it with the label&rsquo;s words.
          </Text>
          <Text>
            While a dialog, a sheet or a menu is open, and for a moment while it closes, the page
            behind it is hidden from role queries. After you close one, wait for what you look for
            next with <Code>findByRole</Code>.
          </Text>
          <Text>
            A part that only exists in one state, like the list of options a select opens, is there
            once you&rsquo;ve put the component in that state.
          </Text>
          <Text>
            <Code>@polymorph/engine/testing</Code> gives you two checks for your screens.{' '}
            <Code>focusAfter</Code> fails when an action leaves focus on the page&rsquo;s body,
            where a keyboard user has to start again from the top. <Code>measureLayout</Code>{' '}
            reports what doesn&rsquo;t fit on the page your test drew.{' '}
            <Link href="/guides/consuming#testing-your-screens">Testing your screens</Link> shows
            both.
          </Text>
        </Stack>
      </Section>

      {tiers.map(({ tier, rows }) => (
        <Stack key={tier} gap={8}>
          <Separator />
          <Section id={tier} title={TIER_COPY[tier].title} lede={TIER_COPY[tier].lede}>
            <Stack gap={7}>
              {rows.map((row) => (
                <Member key={row.member} row={row} />
              ))}
            </Stack>
          </Section>
        </Stack>
      ))}

      <Separator />
      <Section
        id="no-role"
        title="Components with no stated role"
        lede="Their specs don't state a role for a test to find, so find them by their words, or by the role of the control inside them. Each one's page shows how it's built."
      >
        <Inline gap={3} wrap>
          {reference.unstated.map((name) => (
            <Link key={name} href={`/components/${componentSlug(name)}`}>
              {name}
            </Link>
          ))}
        </Inline>
      </Section>
    </Stack>
  )
}
